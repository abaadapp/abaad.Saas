/**
 * الاسترجاعُ التجاريّ غيرُ تعديل الضريبة.
 *
 * الإلغاءُ والمرتجعُ يقعان كما كانا دائمًا: المالُ والمخزونُ والنقاطُ والبوتيكات، وقيدُ البيع يُعكس كلُّه. ثمّ يُسأل عن ضريبته وحدَها:
 *   استوفت شروطَها   تبقى مخفَّضةً كما عكسها القيد، وتُكتب في السجلّ برقم مستندٍ معدِّل
 *   لم تستوفها       تعود إلى 2300 مستحقّةً (مدين 1255 ضريبة مرتجعات بانتظار المراجعة / دائن 2300)، ولا يُمنع أحدٌ من شيء
 * ثمّ يقرّر من يملك «إقفال الدفاتر»: تُخفَّض (مدين 2300 / دائن 1255)، أو تبقى على المتجر (مدين 5900 / دائن 1255).
 *
 * الشروطُ من اللائحة التنفيذيّة لضريبة القيمة المضافة (deploy/vat-returns/README.md): 48 الإلغاءُ والإرجاعُ خلال ثلاثة أشهرٍ إن سُلّمت البضاعة وعادت،
 * و49 الخصمُ بسياسةٍ معلنة. خلف مفتاحٍ مطفأ VAT_RETURN_REVIEW، ولمتجرٍ مسجَّلٍ في الضريبة وحدَه.
 */
import { Ctx, num, type Row } from '../../console/ctx.js'
import { day, now, parse, stamp } from '../../console/clock.js'
import { ensureSystemAccounts, openOr, post } from '../../console/support/ledger.js'
import { round3 } from '../../t3/money.js'

const MONTHS = 3
export const HELD_SOURCE = 'ضريبة بانتظار المراجعة', DECIDED_SOURCE = 'قرار ضريبة مرتجع'
/** «all» أو أرقامُ متاجر. لا شيءَ مكتوب = مطفأ */
export const switched = (bid: number): boolean => { const v = (process.env.VAT_RETURN_REVIEW ?? '').trim(); return v === 'all' || v.split(',').map((s) => s.trim()).includes(String(bid)) }
type Read = { one: (sql: string, v?: any[]) => Promise<Row | null> }
/** أهو مسجَّلٌ في الضريبة؟ كما في invoices/vat.ts: من لم يُجب قطّ فالقديمُ مسجَّلٌ والجديدُ لا */
const registered = async (x: Read, bid: number): Promise<boolean> => {
  const said = await x.one("select value from settings where business_id = $1 and key = 'vat_enabled' limit 1", [bid])
  return said && said.value !== null ? said.value === '1' : (await x.one("select 1 from businesses where id = $1 and created_at < '2026-10-25 00:00:00'", [bid])) !== null
}
/** مفتاحُه مفتوحٌ وهو مسجَّلٌ في الضريبة الآن: وإلّا فلا يتغيّر عليه شيء */
export const reviews = async (x: Read, bid: number): Promise<boolean> => switched(bid) && (await registered(x, bid))

export type Why = 'late' | 'not_back' | 'no_policy' | 'no_date'
export type Case = {
  kind: 'order' | 'invoice' | 'note'; order_id?: number | null; invoice_id?: number | null; note_id?: number | null; reference: string
  /** cancel وreturn مادّتُهما 48، وdiscount مادّتُه 49، وerror تصحيحُ خطأٍ في الفاتورة نفسها */
  basis: 'cancel' | 'return' | 'discount' | 'error'
  supplied: string | null; delivered: boolean; back?: boolean; policy?: boolean; delivery?: number
  /** طلبٌ يخرج من تقرير شهره بإلغائه: يُكتب ولو كان بلا ضريبة، أو بلا قيد */
  sold?: { net: number; tax: number }; branchId?: number | null; userId: number | null
}
/** لماذا لا تُخفَّض من تلقاء نفسها؟ null: استوفت ما يُعرف من شروطها */
export function why(c: Pick<Case, 'basis' | 'supplied' | 'delivered' | 'back' | 'policy'>, today = day(now())): Why | null {
  if (c.basis === 'discount') return c.policy ? null : 'no_policy'
  // لم تُسلَّم: شرطُ الأشهر الثلاثة لما سُلّم وحدَه
  if (!c.delivered) return null
  if (c.back === false) return 'not_back'
  if (!c.supplied) return 'no_date'
  return today > day(parse(c.supplied).plus({ months: MONTHS })) ? 'late' : null
}
/** حسابُ الضريبة التي تنتظر: يُفتح مع أوّل حالة، لمن فُتح له المفتاح وحدَه */
export const PENDING = { key: 'vat_returns_pending', code: '1255', name: 'ضريبة مرتجعات بانتظار المراجعة' }
async function pending(x: Ctx, bid: number): Promise<Row> {
  const find = () => x.one('select * from accounts where business_id = $1 and system_key = $2 limit 1', [bid, PENDING.key]), had = await find()
  if (had) return had
  await ensureSystemAccounts(x, bid)
  const beside = (await x.one("select parent_id from accounts where business_id = $1 and system_key = 'receivable' limit 1", [bid]))!
  let code = PENDING.code
  for (let n = 1; await x.one('select 1 from accounts where business_id = $1 and code = $2 limit 1', [bid, code]); n++) code = `${PENDING.code}-${n}`
  return x.insert('accounts', { active: true, business_id: bid, parent_id: beside.parent_id, code, name: PENDING.name, type: 'أصل', normal_side: 'debit', system_key: PENDING.key })
}
/** قبل أن يُعكس شيء، والمتجرُ مقفول: آخرُ قيدٍ فيه. ما يُكتب بعده هو ما أنقصه هذا الإلغاء */
export async function mark(x: Ctx, bid: number): Promise<number | null> {
  if (!(await reviews(x, bid))) return null
  await x.q('select id from businesses where id = $1 for update', [bid])
  return num((await x.one('select coalesce(max(id), 0) as n from journal_entries where business_id = $1', [bid]))!.n)
}
/** رقمُ المستند المعدِّل. الإشعارُ الدائنُ له رقمُه */
const numbered = async (x: Ctx, bid: number, kind: string): Promise<string | null> =>
  kind === 'note' ? null : 'ADJ-' + String(num((await x.one("select coalesce(max(substring(number from '^ADJ-(\\d+)')::bigint), 0) as n from vat_returns where business_id = $1 and number like 'ADJ-%'", [bid]))!.n) + 1).padStart(6, '0')
/** بعد أن وقع: كم نقص من 2300، وهل يبقى ناقصًا؟ من الدفتر نفسِه، فلا يُحسب مرّتين ما أنقصه إشعارٌ قبله */
export async function settle(x: Ctx, bid: number, after: number | null, c: Case): Promise<Row | null> {
  if (after === null) return null
  const moved = (await x.one(`select coalesce(sum(l.debit - l.credit) filter (where a.system_key = 'tax_payable'), 0) as tax, coalesce(sum(l.debit - l.credit) filter (where a.type = 'إيراد' and coalesce(a.system_key, '') <> 'boutique_shares'), 0) as net, count(*) as lines
    from journal_entries e join journal_lines l on l.journal_entry_id = e.id join accounts a on a.id = l.account_id where e.business_id = $1 and e.id > $2`, [bid, after]))!
  const unposted = num(moved.lines) === 0 && !!c.sold, tax = unposted ? round3(c.sold!.tax) : round3(num(moved.tax)), delivery = round3(c.delivery ?? 0), net = unposted ? round3(c.sold!.net) : round3(num(moved.net) - delivery)
  if (tax < 0.0005 && (!c.sold || (Math.abs(net) < 0.0005 && delivery < 0.0005))) return null
  // ما لا ضريبةَ فيه، وما لم يُقيَّد بيعُه قطّ: لا شيءَ في 2300 يُسأل عنه
  const reason = unposted || tax < 0.0005 ? null : why(c), at = now()
  const row: Row = { business_id: bid, kind: c.kind, order_id: c.order_id ?? null, customer_invoice_id: c.invoice_id ?? null, customer_credit_note_id: c.note_id ?? null, reference: c.reference, supplied_on: c.supplied?.slice(0, 10) ?? null, happened_on: day(at), net, delivery, tax: Math.max(0, tax), why: reason, state: reason ? 'held' : 'lowered', created_by: c.userId }
  if (reason) row.held_entry_id = (await post(x, { bid, description: `${HELD_SOURCE} — ${c.reference}`, date: at, source: HELD_SOURCE, branchId: c.branchId ?? null, userId: c.userId, lines: [{ account: await pending(x, bid), debit: tax }, { account: 'tax_payable', credit: tax }] })).id
  else if (tax >= 0.0005) row.number = await numbered(x, bid, c.kind)
  return x.insert('vat_returns', row)
}
/** قرارُ من يملك الدفاتر: مرّةً واحدة، وبقيدٍ في يومه */
export async function decide(x: Ctx, bid: number, id: number, allow: boolean, note: string, userId: number): Promise<Row | null> {
  return x.tx(async () => {
    await x.q('select id from businesses where id = $1 for update', [bid])
    const r = await x.one('select * from vat_returns where business_id = $1 and id = $2 for update', [bid, id])
    if (!r || r.state !== 'held') return null
    const at = await openOr(x, bid, now()), tax = round3(num(r.tax)), held = await pending(x, bid)
    const e = await post(x, { bid, description: `${DECIDED_SOURCE} — ${r.reference} — ${note}`.slice(0, 255), date: at, source: DECIDED_SOURCE, userId, lines: [{ account: allow ? 'tax_payable' : 'other_expenses', debit: tax }, { account: held, credit: tax }] })
    await x.q('update vat_returns set state = $2, number = $3, decision_entry_id = $4, decided_on = $5, decided_by = $6, decision_note = $7, updated_at = $8 where id = $1', [id, allow ? 'allowed' : 'kept', allow ? await numbered(x, bid, r.kind) : null, e.id, day(at), userId, note, stamp()])
    return r
  })
}
/** ما يُقال قبل الضغط: الضريبةُ التي ستبقى حتى تُراجع، أو null */
export async function warnOrder(x: Read, bid: number, number: string): Promise<{ tax: number; on: string | null; why: Why } | null> {
  if (!(await reviews(x, bid))) return null
  const o = await x.one('select status, tax, left_shop_at::text, ordered_at::text, created_at::text from orders where business_id = $1 and number = $2 limit 1', [bid, number])
  if (!o || num(o.tax) <= 0 || o.status === 'ملغي') return null
  const c = orderCase(o), reason = why(c)
  return reason && { tax: round3(num(o.tax)), on: c.supplied?.slice(0, 10) ?? null, why: reason }
}
const LEFT = ['خرج للتوصيل', 'تعذّر التوصيل', 'تم التسليم', 'تم الاستلام', 'مكتمل']
/** تاريخُ توريد الطلب يومُ خروجه من المحلّ إن عُرف، وإلّا يومُ بيعه */
export const orderCase = (o: Row): Pick<Case, 'basis' | 'supplied' | 'delivered'> => ({ basis: 'cancel', supplied: o.left_shop_at ?? o.ordered_at ?? o.created_at ?? null, delivered: LEFT.includes(o.status) || o.left_shop_at !== null })

/** سياقُ C3 على معاملةٍ مفتوحةٍ أصلًا: ‎tx‎ فيه نقطةُ حفظٍ لا ‎begin‎ */
const within = (client: any, locale: string): Ctx => Object.assign(new Ctx(client, locale, () => {}), { depth: 1 }) as unknown as Ctx
/** بابا CustomerInvoices::cancel و::creditNote المولَّدين: لمتجرٍ فيه سياسةٌ مكتوبةٌ أو قطعُ بوتيك (invoices/boutique.ts، policied) */
export async function invoiceSettled(client: any, locale: string, bid: number, after: number | null, c: Omit<Case, 'supplied' | 'delivered' | 'reference' | 'branchId'> & { note?: string | null; order?: number | null }): Promise<void> {
  if (after === null) return
  const x = within(client, locale), i = (await x.one('select number, issued_at, branch_id from customer_invoices where business_id = $1 and id = $2', [bid, c.invoice_id]))!, o = c.order ? await x.one('select * from orders where business_id = $1 and id = $2', [bid, c.order]) : null
  await settle(x, bid, after, { ...c, reference: c.note ? `${c.note} — ${i.number}` : i.number, supplied: (o && orderCase(o).supplied) || i.issued_at, delivered: true, branchId: i.branch_id })
}
/** بابا OrderCorrection::cancel المولَّد: قبل عكس القيد، وبعد كلّ ما يتبعه */
export const orderMark = (client: any, locale: string, bid: number) => mark(within(client, locale), bid)
export async function orderCancelled(client: any, locale: string, bid: number, orderId: number, after: number | null, left: boolean, userId: number | null): Promise<void> {
  if (after === null) return
  const x = within(client, locale), o = (await x.one('select * from orders where business_id = $1 and id = $2', [bid, orderId]))!
  // قطعةُ بوتيكٍ لم تعد أو لم يُتحقَّق منها: لم تُسترجع البضاعة كلُّها
  const missing = await x.one(`select 1 from boutique_component_dues where order_id = $1 and kept_state in ('lost', 'unverified') union all select 1 from boutique_piece_checks where order_id = $1 and condition in ('lost', 'unverified')
    union all select 1 from boutique_returns where order_id = $1 and condition not in ('sellable', 'damaged') limit 1`, [orderId])
  await settle(x, bid, after, { ...orderCase(o), delivered: left, back: !missing, kind: 'order', order_id: orderId, reference: o.number, delivery: num(o.delivery_fee), sold: { net: num(o.subtotal) - num(o.discount), tax: num(o.tax) }, branchId: o.branch_id === null ? null : Number(o.branch_id), userId })
}
/** نسخةٌ أُخذت بنظامٍ لا يعرف هذا الجدول: تبقى حالاتُه، ويسقط منها ما لم يعد له أصلٌ في المستعاد */
export async function pruneVatReturns(q: (sql: string, v: any[]) => Promise<unknown>, bid: number): Promise<void> {
  await q(`delete from vat_returns v where v.business_id = $1 and (
      (v.kind = 'order' and not exists (select 1 from orders o where o.id = v.order_id and o.business_id = $1 and o.status = 'ملغي'))
      or (v.kind = 'invoice' and not exists (select 1 from customer_invoices i where i.id = v.customer_invoice_id and i.business_id = $1 and i.cancelled_at is not null))
      or (v.kind = 'note' and not exists (select 1 from customer_credit_notes n where n.id = v.customer_credit_note_id and n.business_id = $1))
      or (v.held_entry_id is not null and not exists (select 1 from journal_entries e where e.id = v.held_entry_id and e.business_id = $1)))`, [bid])
  await q(`update vat_returns v set state = 'held', number = null, decision_entry_id = null, decided_on = null, decided_by = null, decision_note = null where v.business_id = $1 and v.state in ('allowed', 'kept') and not exists (select 1 from journal_entries e where e.id = v.decision_entry_id and e.business_id = $1)`, [bid])
}
