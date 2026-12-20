/**
 * T3C — إلغاء بيعةٍ نقديّة من الصندوق بردّ نقاطها، منقولًا من Laravel:
 *   DELETE /admin/orders/:number ← OrderController::destroy (المالك وحده) ← OrderCorrection::cancel:
 *   إرجاع المخزون بندًا بندًا (تعديل فاتورة)، إعادة استعمال الكوبون وحذف استعماله لكلّ عميل، ردّ النقاط المستبدَلة وسحب المكتسبة،
 *   حذف حركة البيع (ليّنًا)، عكس قيود البيع والتكلفة، حالة «ملغي»، سطر order_edits، وسجلّ النشاط.
 *
 * شرط النقل (وإلّا 501 بلا كتابة): بيعةُ صندوق مكتملة مدفوعة بلا فاتورة عميل ولا إشعار دائن، أصنافٌ بسيطة بلا بوتيك ولا إضافات ولا تركيبات ولا مقاسات،
 *   حركاتها الماليّة حركة البيع وحدها، نقاطها بلا قيود إرجاع (EarnedPointsOnReturn)، بلا فترةٍ مقفلة ولا إقرارٍ ضريبيّ مقدَّم.
 * المرتجع الجزئيّ للبنود (OrderEdit/CustomerInvoices::creditNote) لم يُنقل: لا مسار له هنا.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { db, K, laravelBase } from '../t4/env.js'
import { flash } from '../t4/session_write.js'
import { guard, localeFor } from '../controllers/t4_controller.js'
import { float14 } from '../t3/money.js'
import { NotPorted, S, STAMP } from '../t3/sale.js'
import { T } from './consts.js'
import { D } from '../t3d/consts.js'
import { assertOpen, ClosedPeriod, Danger, filedCovering, setLocale } from '../t3d/period.js'
import { assertUnderLock, billedRefusal, issueCancelNote } from '../t3d/billed.js'

const f = (v: any): number => { if (v === null || v === undefined) return 0; const n = Number.parseFloat(String(v)); return Number.isNaN(n) ? 0 : n }
const cut = (s: string, n: number) => [...s].slice(0, n).join('')
const BOUTIQUE_ACCRUAL = 'حصة بوتيك يوم البيع'
const S_CANCELLED = K.ORDER_CANCELLED

export async function cancelSale(ctx: HttpContext) {
  const g = await guard(ctx, 'admin.orders.destroy', true)
  if ('stop' in g) return g.stop
  const { user, session, sid } = g
  const notPorted = (why: string) => ctx.response.status(501).send('T3C: not ported — ' + why)
  const status = (n: number, msg: string) => ctx.response.status(n).send(msg)
  if (Object.hasOwn(session, 'impersonator_id')) return notPorted('support session')
  if (session[S.CASHIER_KEY]) return notPorted('chosen cashier')
  // Permissions::isOwner: مدير المتجر بلا صلاحيّاتٍ يدويّة
  if (!(user.role === 'admin' && !Array.isArray(user.permissions))) return status(403, 'This action is unauthorized.')
  const bid = Number(user.business_id)
  const locale = await localeFor(user, session)
  const M = T.MESSAGES[locale] ?? T.MESSAGES.ar
  const back = ctx.request.header('referer') ?? session._previous?.url ?? laravelBase + '/'
  const number = ctx.params.number as string

  const order0 = (await db.query('select *, ordered_at::text as ordered_at_t, created_at::text as created_at_t from orders where business_id = $1 and is_held = false and number = $2 limit 1', [bid, number])).rows[0]
  if (!order0) return status(404, 'Not Found')
  // قواعد التحقّق للإجابات (pieces/lines) تخصّ البوتيك وحده — أيّ إجابةٍ مرسلة لم تُنقل
  const body = ctx.request.all() as Record<string, any>
  for (const k of ['pieces', 'lines']) if (body[k] !== undefined && body[k] !== null && !(typeof body[k] === 'object' && Object.keys(body[k]).length === 0)) return notPorted('boutique answers')

  // RuntimeException: يُعرض كما هو — back()->with('toast', danger)->withErrors(['order' => …])
  const danger = async (msg: string) => {
    if (sid) await flash(sid, { toast: { msg, type: 'danger' }, errors: { default: { format: ':message', messages: { order: [msg] } } } })
    return ctx.response.redirect().status(303).toPath(back)
  }
  const client = await db.connect()
  setLocale(client, locale)
  try {
    // OrderCorrection::cancel: إقرارٌ ضريبيٌّ قُدِّم يشمل يوم البيعة ← يُرفض قبل أيّ شيء (حتى لطلبٍ ملغى)
    const filed = await filedCovering(client, bid, String(order0.ordered_at_t ?? order0.created_at_t))
    if (filed !== null) return await danger(D.MESSAGES[locale === 'en' ? 'en' : 'ar'].filed_cancel.replace(':date', filed))
    // ثمّ: ملغى سلفًا ← لا شيء؛ وإلّا فرفض الفاتورة الحاملة (BilledOrderCancel::refusal) قبل المعاملة
    if (order0.status !== S_CANCELLED) {
      try {
        const why = await billedRefusal(client, order0, locale)
        if (why !== null) return await danger(why)
      } catch (e) { if (e instanceof NotPorted) return notPorted(e.message); throw e }
    }
    await client.query('begin')
    try {
      await cancelInTransaction(client, user, order0, M, ctx.request.ip(), locale)
      await client.query('commit')
    } catch (e) {
      await client.query('rollback')
      if (e instanceof NotPorted) return notPorted(e.message)
      if (e instanceof Danger || e instanceof ClosedPeriod) return await danger(e.message)
      throw e
    }
  } finally { client.release() }
  if (sid) await flash(sid, { toast: { msg: M.cancel_toast, type: 'success' } })
  // DELETE عبر Inertia: التحويل 303 كما يحوّل وسيط Inertia الـ302 لطرائق PUT/PATCH/DELETE
  void locale
  return ctx.response.redirect().status(303).toPath(back)
}

async function cancelInTransaction(c: any, user: any, order0: any, M: Record<string, string>, ip: string, locale: string) {
  const bid = Number(user.business_id)
  const logIn = (subjectType: string, subjectId: number, description: string, action: string, icon: string, color: string) => c.query(
    `insert into activity_logs (business_id, user_id, user_name, impersonator_id, impersonator_name, action, subject_type, subject_id, description, icon, color, ip, created_at, updated_at)
     values ($1,$2,$3,null,null,$8,$4,$5,$6,$9,$10,$7,${STAMP},${STAMP})`,
    [bid, user.id, user.name, subjectType, subjectId, cut(description, 255), ip, action, icon, color])
  const fresh = (await c.query('select * from orders where id = $1 for update', [order0.id])).rows[0]
  // OrderCorrection::cancel يعود بلا كتابةٍ لطلبٍ ملغى سلفًا
  if (order0.status === S_CANCELLED || fresh.status === S_CANCELLED) return 'already'

  // ── نطاق النقل ──
  const id = Number(fresh.id)
  if (fresh.channel !== S.CHANNEL_POS || fresh.status !== S.COMPLETED) throw new NotPorted('not a completed till sale')
  const onInvoice = (await c.query('select 1 from customer_invoice_orders where order_id = $1', [id])).rowCount > 0
  // الآجل بفاتورة عميل يبقى «غير مدفوع» (والنقديّ «مدفوع»): الفاتورة الحاملة تُسأل بعد قليل
  if (fresh.payment_status !== (onInvoice ? 'غير مدفوع' : 'مدفوع')) throw new NotPorted('not a paid sale')
  const any = async (sql: string, p: any[]) => (await c.query(sql, p)).rowCount > 0
  if (await any('select 1 from customer_credit_notes where order_id = $1', [id]) || await any('select 1 from customer_credit_note_orders where order_id = $1', [id])) throw new NotPorted('order has a credit note')
  const items = (await c.query('select * from order_items where order_id = $1 order by id', [id])).rows
  if (items.some((i: any) => i.variant_id !== null || i.standalone_addon_id !== null || i.custom_details !== null || i.season_id !== null || i.boutique_id !== null || i.boutique_policy !== null || i.boutique_accrued !== null || i.boutique_settlement_id !== null || i.boutique_accrual_entry_id !== null)) throw new NotPorted('order item beyond a plain product')
  if (await any('select 1 from order_item_addons a join order_items i on i.id = a.order_item_id where i.order_id = $1', [id])) throw new NotPorted('order has add-ons')
  if (items.length && await any('select 1 from recipe_items where product_id = any($1)', [items.map((i: any) => i.product_id).filter((x: any) => x !== null)])) throw new NotPorted('recipes present')
  if (await any('select 1 from boutique_component_dues where order_id = $1', [id]) || await any('select 1 from order_line_removals where order_id = $1', [id])) throw new NotPorted('order has boutique dues or removals')
  if (await any(`select 1 from transactions where order_id = $1 and (kind is distinct from 'sale')`, [id])) throw new NotPorted('order has settlement transactions')
  if (await any('select 1 from point_transactions where order_id = $1 and source_key is not null', [id])) throw new NotPorted('order points were corrected by a credit note')
  if (await any('select 1 from journal_entries where sourceable_type = $1 and sourceable_id = $2 and reversed_at is null and reverses_id is null and source not in ($3, $4, $5)', [S.SOURCEABLE, id, S.SALE, S.SALE_COST, BOUTIQUE_ACCRUAL])) throw new NotPorted('order has other live journal entries')

  const totalBefore = f(fresh.total)

  // ── المخزون: بندًا بندًا بترتيب المعرّف ──
  const productIds = [...new Set(items.map((i: any) => Number(i.product_id)).filter(Boolean))].sort((a: any, b: any) => a - b)
  if (productIds.length) await c.query('select id from products where business_id = $1 and id = any($2) order by id for update', [bid, productIds])
  if (fresh.coupon_code) await c.query('select id from coupons where business_id = $1 and code = $2 for update', [bid, fresh.coupon_code])
  await c.query('select id from businesses where id = $1 for update', [bid])
  for (const item of items) {
    const delta = Number(item.quantity)
    if (delta === 0 || !item.product_id) continue
    const p = (await c.query('select * from products where business_id = $1 and id = $2 and deleted_at is null for update', [bid, item.product_id])).rows[0]
    if (!p) continue
    if (!(p.tracks_stock ?? true)) continue
    const branchId = fresh.branch_id
    if (branchId && !(await c.query('select 1 from branch_stocks where product_id = $1 limit 1', [p.id])).rowCount) {
      const main = (await c.query('select id from branches where business_id = $1 and deleted_at is null order by id limit 1', [bid])).rows[0]?.id
      if (main) await c.query(`insert into branch_stocks (business_id, branch_id, product_id, quantity, updated_at, created_at) values ($1,$2,$3,$4,${STAMP},${STAMP})`, [bid, main, p.id, p.quantity])
    }
    await c.query(`update products set quantity = quantity + $2, updated_at = ${STAMP} where id = $1`, [p.id, delta])
    if (branchId) {
      const moved = await c.query(`update branch_stocks set quantity = quantity + $3, updated_at = ${STAMP} where branch_id = $1 and product_id = $2`, [branchId, p.id, delta])
      if (!moved.rowCount) await c.query(`insert into branch_stocks (business_id, branch_id, product_id, quantity, updated_at, created_at) values ($1,$2,$3,$4,${STAMP},${STAMP})`, [bid, branchId, p.id, delta])
    }
    await c.query(
      `insert into inventory_movements (business_id, branch_id, product_id, product_name, sku, type, quantity, employee_name, note, updated_at, created_at) values ($1,$2,$3,$4,$5,'تعديل فاتورة',$6,$7,null,${STAMP},${STAMP})`,
      [bid, branchId, p.id, p.name, p.sku, '+' + delta, user.name])
  }

  // ── الكوبون: releaseCoupon ──
  if (fresh.coupon_code !== null && fresh.coupon_code !== '') {
    await c.query(`update coupons set used_count = used_count - 1, updated_at = ${STAMP} where business_id = $1 and code = $2 and used_count > 0`, [bid, fresh.coupon_code])
    await c.query('delete from coupon_redemptions where order_id = $1', [id])
  }

  // ── النقاط: reverseLoyalty ──
  const customer = fresh.customer_id ? (await c.query('select * from customers where business_id = $1 and id = $2 and deleted_at is null', [bid, fresh.customer_id])).rows[0] : null
  if (customer) {
    const earned = Number(fresh.points_earned); const redeemed = Number(fresh.redeemed_points)
    let pointsEarned = earned; let redeemedPoints = redeemed
    // EarnedPointsOnReturn::dueOf = 0: لا قيود إرجاع (فُحص أعلاه)
    if (earned > 0) {
      const take = Math.min(earned, Number(customer.points))
      if (take > 0) {
        const now = (await c.query(`update customers set points = points - $2, updated_at = ${STAMP} where id = $1 returning points`, [customer.id, take])).rows[0].points
        await c.query(`insert into point_transactions (business_id, customer_id, order_id, type, points, balance_after, note, updated_at, created_at) values ($1,$2,$3,'redeem',$4,$5,$6,${STAMP},${STAMP})`,
          [bid, customer.id, id, -take, Number(now), 'إلغاء فاتورة ' + fresh.number])
      }
      pointsEarned = 0
    }
    if (redeemed > 0) {
      const now = (await c.query(`update customers set points = points + $2, updated_at = ${STAMP} where id = $1 returning points`, [customer.id, redeemed])).rows[0].points
      await c.query(`insert into point_transactions (business_id, customer_id, order_id, type, points, balance_after, note, updated_at, created_at) values ($1,$2,$3,'earn',$4,$5,$6,${STAMP},${STAMP})`,
        [bid, customer.id, id, redeemed, Number(now), 'ردّ نقاط فاتورة ملغاة ' + fresh.number])
      redeemedPoints = 0
    }
    if (pointsEarned !== earned || redeemedPoints !== redeemed) await c.query(`update orders set points_earned = $2, redeemed_points = $3, updated_at = ${STAMP} where id = $1`, [id, pointsEarned, redeemedPoints])
  }

  // BilledOrderCancel::assertUnderLock — تحت قفل المتجر وبعد أقفال الرفّ وقبل أوّل قيد
  await assertUnderLock(c, fresh, locale, Danger)

  // ── الحركات الماليّة (حذفٌ ليّن) وقيود البيع (عكس) ──
  await c.query(`update transactions set deleted_at = ${STAMP}, updated_at = ${STAMP} where order_id = $1 and deleted_at is null`, [id])
  const live = (await c.query('select id from journal_entries where sourceable_type = $1 and sourceable_id = $2 and reversed_at is null and reverses_id is null and source <> $3 order by id', [S.SOURCEABLE, id, BOUTIQUE_ACCRUAL])).rows
  for (const { id: entryId } of live) {
    const original = (await c.query('select * from journal_entries where id = $1 for update', [entryId])).rows[0]
    if (!original || original.reversed_at) continue
    if ((await c.query('select count(*)::int n from journal_lines where journal_entry_id = $1', [entryId])).rows[0].n < 2) continue
    await c.query('select id from businesses where id = $1 for update', [bid])
    // Ledger::reverse ← Ledger::post: لا قيدَ بتاريخ اليوم في فترةٍ مقفلة
    await assertOpen(c, bid, (await c.query(`select ((now() at time zone '${K.APP_TZ}')::date)::text d`)).rows[0].d)
    const n = (await c.query(`select coalesce(max(substr(number, 4)::int), 0) as n from journal_entries where business_id = $1 and number like 'JV-%' and substr(number, 4) ~ '^[0-9]+$'`, [bid])).rows[0].n
    const tail = ' — ' + M.cancel_reason
    const description = cut(cut(M.rev_desc + original.description, Math.max(0, 255 - [...tail].length)) + tail, 255)
    const rev = (await c.query(
      `insert into journal_entries (business_id, branch_id, number, entry_date, description, source, sourceable_type, sourceable_id, created_by, updated_at, created_at)
       values ($1,$2,$3,(now() at time zone '${K.APP_TZ}')::date,$4,$5,$6,$7,$8,${STAMP},${STAMP}) returning id`,
      [bid, original.branch_id, 'JV-' + String(Number(n) + 1).padStart(6, '0'), description, cut(M.rev_source + original.source, 30), original.sourceable_type, original.sourceable_id, user.id])).rows[0].id
    await c.query(`insert into journal_lines (journal_entry_id, account_id, debit, credit, memo, updated_at, created_at) select $1, account_id, credit, debit, memo, ${STAMP}, ${STAMP} from journal_lines where journal_entry_id = $2 order by id`, [rev, entryId])
    const sums = (await c.query('select sum(debit) = sum(credit) as balanced from journal_lines where journal_entry_id = $1', [rev])).rows[0]
    if (!sums.balanced) throw new Error('unbalanced reversal')
    await c.query(`update journal_entries set posted = true, posted_at = ${STAMP}, updated_at = ${STAMP} where id = $1`, [rev])
    await c.query(`update journal_entries set reverses_id = $2, updated_at = ${STAMP} where id = $1`, [rev, entryId])
    await c.query(`update journal_entries set reversed_at = ${STAMP}, updated_at = ${STAMP} where id = $1`, [entryId])
  }

  // ── الحالة، فإشعارُ الدائن على الفاتورة الحاملة، فسطر التصحيح والنشاط ──
  await c.query(`update orders set status = $2, updated_at = ${STAMP} where id = $1`, [id, S_CANCELLED])
  await issueCancelNote(c, user, fresh, M.cancel_reason, logIn)
  await c.query(
    `insert into order_edits (business_id, order_id, order_item_id, kind, subject, order_total_before, order_total_after, reason, user_id, employee_name, updated_at, created_at)
     values ($1,$2,null,'إلغاء',$3,$4::numeric,$4::numeric,$5,$6,$7,${STAMP},${STAMP})`,
    [bid, id, fresh.number, fresh.total, M.cancel_reason, user.id, user.name])
  await logIn('order', id, 'أُلغي الطلب ' + fresh.number + ' بقيمة ' + float14(totalBefore) + ' — ' + M.cancel_reason + ' — أُلغي أثره المالي', 'deleted', 'trash-2', 'danger')
  return 'cancelled'
}
