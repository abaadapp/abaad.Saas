/** C8 — بياناتُ تسليم مهمّة الفاتورة من اللوحة: PreparationController::invoiceDetails وCustomerInvoicePreparations::save لمهمّةٍ ظهرت */
import type { PoolClient } from 'pg'
import { ValidationException, type LaravelRequest } from '../core/validation/index.js'
import * as rules from '../core/validation/generated/admin_preparation_controller.js'
import { isArr, PhpArray, fromJs, trim } from '../core/validation/php.js'
import { carbonParse, formatTime } from '../core/validation/timelib.js'
import { logActivity, NOW } from '../settings/activity.js'
import { Abort, back, type Ctx, type Reply } from '../settings/http.js'
import { exists, first, idParam, saveRow, transaction } from '../settings/rows.js'
import { C } from './constants.js'
import { customOccasions, oneOf } from './order_detail.js'
import { invoicesOn } from './preparation.js'
import { notFor } from './support/board.js'
import { reveals } from './support/card_identity.js'
import { isFilled, phpBool } from './support/php.js'
import * as Jobs from './support/print_jobs.js'
import { scopeOf, worksAt } from './support/scope.js'

type Row = Record<string, any>
const SUBJECT = 'customer_invoice_preparation'
const LABELS = C.BOARD.TASK_FIELDS as Record<string, string>
const refuse = (c: Ctx, field: string, text: string, vars?: Row): never => {
  throw ValidationException.withMessages({ [field]: c.t(text, vars) }, c.locale)
}
/** العمودُ كما يُقارَن: الموعدُ إلى دقيقته، والمنطقيُّ 1 أو 0، والنصُّ مقصوصًا */
const comparable = (p: Row): Row =>
  Object.fromEntries(
    Object.keys(LABELS).map((k) => {
      const v = p[k]
      if (k === 'scheduled_for') return [k, v === null ? '' : String(v).slice(0, 16)]
      return [k, typeof v === 'boolean' ? (v ? '1' : '0') : trim(String(v ?? ''))]
    })
  )

/** CustomerInvoicePreparations::normalize */
async function normalise(tx: PoolClient, c: Ctx, input: Row, invoice: Row): Promise<Row> {
  const text = (k: string) => (isFilled(input[k]) ? trim(String(input[k])) : null)
  const type = String(input.fulfillment_type ?? '')
  const data: Row = {
    branch_id: Number(input.branch_id),
    fulfillment_type: type,
    scheduled_for: formatTime(carbonParse(String(input.scheduled_for))!, 'Y-m-d H:i:s'),
    recipient_name: text('recipient_name'),
    recipient_phone: text('recipient_phone'),
    delivery_address: type === 'delivery' ? text('delivery_address') : null,
    delivery_notes: text('delivery_notes'),
    internal_notes: text('internal_notes'),
    is_gift: phpBool(input.is_gift),
    occasion_type: text('occasion_type'),
    occasion_text: input.occasion_type === 'other' ? text('occasion_text') : null,
    card_message: text('card_message'),
    sender_name: text('sender_name'),
    hide_sender: phpBool(input.hide_sender),
    card_identity_confirmed_at: null,
  }
  if (!data.hide_sender || data.card_message === null) return data
  const customer = await first(
    'select name, phone from customers where id = $1',
    [invoice.customer_id],
    tx
  )
  const names = [data.sender_name, invoice.customer_name, customer?.name].filter((n) => n && n !== '0')
  const shows = (name: string, recipient = '') =>
    reveals(data.card_message, name, customer?.phone ?? '', recipient)
  if (names.some((n) => shows(n, data.recipient_name ?? '')) || shows('')) {
    if (!phpBool(input.card_identity_confirmed))
      refuse(
        c,
        'preparation.card_message',
        'رسالة البطاقة قد تحتوي على اسم المرسل أو رقمه مع أنه اختار إخفاء اسمه — عدّلها أو أكّد طباعتها كما هي.'
      )
    data.card_identity_confirmed_at = (await first(`select to_char(${NOW}, 'YYYY-MM-DD HH24:MI:SS') as at`, [], tx))!.at
  }
  return data
}

type Effect = { changed: string[]; reprinted: boolean }
const TASK = `select *, to_char(scheduled_for, 'YYYY-MM-DD HH24:MI:SS') as scheduled_for,
  to_char(card_identity_confirmed_at, 'YYYY-MM-DD HH24:MI:SS') as card_identity_confirmed_at from customer_invoice_preparations`
async function save(tx: PoolClient, c: Ctx, invoice: Row, input: Row): Promise<Effect> {
  if (invoice.status === 'ملغاة')
    refuse(c, 'preparation', 'الفاتورة ملغاة — لا تُرسل إلى التجهيز.')
  if (await exists('select 1 from customer_invoice_orders where customer_invoice_id = $1 limit 1', [invoice.id], tx))
    refuse(c, 'preparation', 'هذه الفاتورة تغطّي طلبات تُجهَّز من لوحة التجهيز أصلًا.')
  const data = await normalise(tx, c, input, invoice)
  const p = (await first(`${TASK} where customer_invoice_id = $1 for update`, [invoice.id], tx))!
  if ((C.BOARD.TASK_CLOSED as string[]).includes(p.status))
    refuse(c, 'preparation', 'سُلّمت هذه المهمّة — لا تُعدَّل بعد التسليم.')
  if (notFor(data.fulfillment_type).includes(p.status))
    refuse(
      c,
      'preparation.fulfillment_type',
      'المهمّة «:status» — لا يتغيّر نوع التسليم تحت هذه الحال. انقلها إلى حالٍ تصلح للنوع الجديد أولًا.',
      { status: c.t(p.status) }
    )
  const before = comparable(p)
  const saved = await saveRow(tx, 'customer_invoice_preparations', p, data)
  c.wrote ||= Object.keys(saved).length > 0
  const now = { ...p, ...data }
  const after = comparable(now)
  const changed = Object.keys(LABELS).filter((k) => after[k] !== before[k])
  const effect: Effect = { changed: [], reprinted: false }
  if (!changed.length) return effect
  const labels = [...new Set(changed.map((k) => LABELS[k]))]
  effect.changed = labels.map((l) => c.t(l))
  const job = await Jobs.jobFor(c, Number(p.id), tx)
  if (job && ['printed', 'requested', 'claimed'].includes(job.status)) {
    await Jobs.reissue(tx, c, now)
    effect.reprinted = true
  } else if (job && String(p.branch_id) !== String(data.branch_id))
    await Jobs.follow(tx, c, job, data.branch_id)
  await logActivity(
    tx,
    c,
    'updated',
    `عدّل تجهيز الفاتورة ${invoice.number || `#${invoice.id}`}: ${labels.join('، ')}`,
    { subjectId: Number(p.id), subjectType: SUBJECT }
  )
  return effect
}

export async function details(c: Ctx, request: LaravelRequest): Promise<Reply> {
  if (!invoicesOn(c)) throw new Abort(404)
  const { allowed } = await scopeOf(c)
  const p = await first(
    `${TASK} where business_id = $1 and id = $2 and activated_at is not null and ($3::bigint[] is null or branch_id = any($3))`,
    [c.bid, idParam(c.http.params.id), allowed]
  )
  if (!p) throw new Abort(404, 'No query results for model [App\\Models\\CustomerInvoicePreparation].')
  // ما وصل يُعدّ مطلوبًا كلُّه
  const sent = request.input('preparation')
  const wanted = isArr(sent) ? sent : sent === null ? new PhpArray() : PhpArray.list([sent])
  wanted.set('enabled', fromJs(true))
  request.all.set('preparation', wanted)
  const set = rules.invoiceDetails({ bid: c.bid })
  const occasions = [...Object.keys(C.OCCASIONS), ...(await customOccasions(c.bid))]
  const { preparation: input } = await request.validateSet({
    ...set,
    rules: { ...set.rules, 'preparation.occasion_type': ['nullable', oneOf(occasions)] },
  })
  for (const branch of new Set([Number(p.branch_id ?? 0), Number(input.branch_id)].filter(Boolean)))
    if (!(await worksAt(c, branch)))
      refuse(
        c,
        'preparation.branch_id',
        'لست مُسنَدًا إلى هذا الفرع — لا تُنقل المهمّة إليه ولا منه إلّا ممّن يعمل فيه.'
      )
  const invoice = (await first('select * from customer_invoices where id = $1', [
    p.customer_invoice_id,
  ]))!
  const effect = await transaction((tx) => save(tx, c, invoice, input))
  if (!effect.changed.length)
    return back({ msg: c.t('لم يتغيّر شيء في بيانات التسليم.'), type: 'info' })
  const msg = effect.reprinted
    ? c.t('حُفظت بيانات التسليم — وكُتبت ورقة داخلية جديدة لطابور الصندوق، فالمطبوعة قبل التعديل لم تعد صحيحة.')
    : c.t('حُفظت بيانات التسليم: :what', { what: effect.changed.join('، ') })
  return back({ msg, type: 'success' })
}
