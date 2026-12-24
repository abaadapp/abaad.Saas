import { generated, has } from '../generated.js'
import { command, OK } from '../define.js'
import { type Ctx, type Row, env, num } from '../ctx.js'
import { now, parse, stamp, type DateTime } from '../clock.js'
import { activity } from '../support/activity.js'
import { round3 } from '../../t3/money.js'

const PAYMOB = 'Paymob', BOUNCED = 'مرتجع', ISSUED = 'صادرة', FIRST = 'مؤكّد'
type Door = { source: 'reconcile' | 'payment'; payment: number | null; at: DateTime }

/** CustomerInvoice::outstandingSql — ما بقي على الفاتورة بعد الإشعارين والتحصيلات الحيّة */
const OUTSTANDING = `(i.total + (select coalesce(sum(d.amount), 0) from customer_debit_notes d where d.customer_invoice_id = i.id)
  - (select coalesce(sum(a.amount), 0) from customer_payment_allocations a join customer_payments p on p.id = a.customer_payment_id where a.customer_invoice_id = i.id and p.cancelled_at is null and (p.cheque_status is null or p.cheque_status <> '${BOUNCED}'))
  - (select coalesce(sum(n.amount), 0) from customer_credit_notes n where n.customer_invoice_id = i.id))`

/** أُنشئ بعد أن فُتحت الميزةُ للمتجر؟ (ما قبلها لا يعود وحده) */
const sinceOpened = (since: string | null, at: string | null) => since === null || (at !== null && parse(at) >= parse(since))
/** CustomerInvoicePreparations::linkCounts */
async function linkCounts(x: Ctx, l: Row, since: string | null): Promise<boolean> {
  if (!l.customer_payment_id || !l.customer_invoice_id || !l.paid_at || l.cancelled_at !== null) return false
  if (l.expires_at !== null && parse(l.paid_at) > parse(l.expires_at)) return false
  if (!sinceOpened(since, l.paid_at)) return false
  const p = await x.one('select business_id, cancelled_at from customer_payments where id = $1', [l.customer_payment_id])
  return p !== null && p.cancelled_at === null && Number(p.business_id) === Number(l.business_id)
}
/** CustomerInvoicePreparations::door — ما الذي سدّدها ومتى: رابطٌ موثَّق، أو تحصيلٌ مسجَّل، أو فاتورةٌ صدرت بلا مبلغ */
async function door(x: Ctx, prep: Row, invoice: Row, since: string | null): Promise<Door | null> {
  let link: Row | null = null, payment: Row | null = null
  for (const l of await x.q(`select * from customer_payment_links where business_id = $1 and customer_invoice_id = $2 and status = 'paid' order by paid_at desc`, [prep.business_id, prep.customer_invoice_id])) if (await linkCounts(x, l, since)) { link = l; break }
  for (const p of await x.q(`select * from customer_payments where business_id = $1 and method <> $3 and id in (select customer_payment_id from customer_payment_allocations where customer_invoice_id = $2) order by id desc`, [prep.business_id, prep.customer_invoice_id, PAYMOB])) if (p.cancelled_at === null && p.cheque_status !== BOUNCED && sinceOpened(since, p.created_at)) { payment = p; break }
  if (link && (payment === null || parse(link.paid_at) >= parse(payment.created_at))) return { source: 'reconcile', payment: Number(link.customer_payment_id), at: parse(link.paid_at) }
  if (payment) return { source: 'payment', payment: Number(payment.id), at: parse(payment.created_at) }
  return num(invoice.total) <= 0.0005 && invoice.issued_by_at !== null && sinceOpened(since, invoice.issued_by_at) ? { source: 'payment', payment: null, at: parse(invoice.issued_by_at) } : null
}
const fresh = (at: DateTime) => at > now().minus({ hours: 2 })
const live = (prep: Row, d: Door) => d.source === 'reconcile' || fresh(d.at) || (prep.scheduled_for !== null && parse(prep.scheduled_for) >= now().startOf('day'))

/** CustomerInvoicePreparations::due — مدفوعةٌ كلُّها، طُلب تجهيزُها، ولم تظهر، ولا طلبَ خلفها */
async function due(x: Ctx, history: boolean, each: (prep: Row, d: Door) => Promise<void>) {
  for (let last = 0; ;) {
    const preps = await x.q(`select c.* from customer_invoice_preparations c where c.activated_at is null and c.business_id in (select id from businesses where customer_invoice_preparation_enabled = true)
      and exists (select 1 from customer_invoices i where i.id = c.customer_invoice_id and i.status = $2 and ${OUTSTANDING} <= 0.0005 and not exists (select 1 from customer_invoice_orders o where o.customer_invoice_id = i.id))
      and c.id > $1 order by c.id limit 100`, [last, ISSUED])
    for (const prep of preps) {
      const invoice = (await x.one('select * from customer_invoices where id = $1', [prep.customer_invoice_id]))!
      const since = (await x.one('select customer_invoice_preparation_enabled_at as s from businesses where id = $1', [prep.business_id]))!.s
      const d = await door(x, prep, invoice, since)
      if (d !== null && (history || live(prep, d))) await each(prep, d)
    }
    if (preps.length < 100) return
    last = Number(preps.at(-1)!.id)
  }
}

/** ما بعد الظهور في Laravel رسالتا واتساب: إغلاقُ جلسة طلبٍ (WhatsAppOrders::prepared)، وإشعارُ الحال (handlePreparation). كلاهما لمسار T11 ولم يُنقل بعد */
class NeedsWhatsApp extends Error {}
const whatsappHere = has('whatsapp', 'WhatsAppAutomation') && has('whatsapp', 'WhatsAppOrders')
async function assertNoWhatsApp(x: Ctx, prep: Row) {
  if (whatsappHere) return
  if (await x.one('select 1 from whatsapp_order_sessions where customer_invoice_id = $1 limit 1', [prep.customer_invoice_id])) throw new NeedsWhatsApp('WhatsAppOrders::prepared is not ported')
  if (noticesOn(Number(prep.business_id))) throw new NeedsWhatsApp('WhatsAppAutomation::handlePreparation is not ported')
}
/** config whatsapp.invoice_task_notices_businesses — افتراضُه في الكود المتجر 5 */
const noticesOn = (bid: number) => (env('WHATSAPP_INVOICE_TASK_NOTICES_BUSINESSES', '5') ?? '').split(',').map((v) => Math.trunc(num(v))).filter((v) => v !== 0).includes(bid)

/** CustomerInvoicePreparations::activate */
async function activate(x: Ctx, invoiceId: number, d: Door, quiet: boolean): Promise<boolean> {
  let shown: { bid: number; id: number } | null = null
  const done = await x.tx(async () => {
    const prep = await x.one('select * from customer_invoice_preparations where customer_invoice_id = $1 limit 1 for update', [invoiceId])
    if (!prep || prep.activated_at !== null) return false
    const invoice = (await x.one('select * from customer_invoices where id = $1 limit 1 for update', [invoiceId]))!
    // blocker: يُسأل ثانيةً تحت القفل — ما تبدّل منذ قُرئت القائمةُ لا يُفعَّل
    const enabled = (await x.one('select customer_invoice_preparation_enabled as e from businesses where id = $1', [prep.business_id]))?.e
    const left = (await x.one(`select ${OUTSTANDING} as left from customer_invoices i where i.id = $1`, [invoiceId]))!.left
    if (Number(invoice.business_id) !== Number(prep.business_id) || !enabled || invoice.status !== ISSUED || round3(Math.max(0, num(left))) > 0.0005) return false
    if (await x.one('select 1 from customer_invoice_orders where customer_invoice_id = $1 limit 1', [invoiceId])) return false
    if (!quiet) await assertNoWhatsApp(x, prep)
    await x.update('customer_invoice_preparations', prep, { activated_at: stamp(), activation_source: d.source, activation_payment_id: d.payment, activated_by: null, activation_error: null, status: FIRST, status_changed_at: stamp() }, { activated_at: 'datetime', status_changed_at: 'datetime' })
    const bid = Number(prep.business_id), about = { subject_id: Number(prep.id), subject_type: 'customer_invoice_preparation', business_id: bid }
    if (!quiet) await queuePaper(x, prep, about)
    await activity(x, 'created', `وصلت الفاتورة ${invoice.number ?? ''} إلى لوحة التجهيز بعد سدادها`, about)
    if (!quiet) shown = { bid, id: Number(prep.id) }
    return true
  })
  // DB::afterCommit: زبونُ واتساب يُبلَّغ برقم طلبه، ثمّ رسالةُ الحال — ولا يُسقطان المهمّة (كلتاهما تبتلع خطأها وتُبلّغه)
  const s = shown as { bid: number; id: number } | null
  if (s && whatsappHere) await generated('whatsapp', x, async ({ classOf }) => {
    await classOf('App\\Support\\WhatsAppOrders').prepared(invoiceId)
    await classOf('App\\Support\\WhatsAppAutomation').handlePreparation(s.bid, s.id, null, FIRST)
  })
  return done
}
/** PrintJobs::queueInvoiceInternal — ورقةٌ داخليّة لطابعة الصندوق المعيَّن في فرعها، مرّةً */
async function queuePaper(x: Ctx, prep: Row, about: { subject_id: number; subject_type: string; business_id: number }) {
  const key = 'customer-invoice-internal:' + prep.id
  if (await x.one('select 1 from print_jobs where dedupe_key = $1 limit 1', [key])) return
  const device = prep.branch_id === null ? null : await x.one(`select d.id from pos_devices d where d.business_id = $1 and d.status = 'نشط' and d.branch_id = $2 and exists (select 1 from pos_peripherals p where p.pos_device_id = d.id and p.active = true and p.type = 'طابعة' and p.auto_print_customer_invoices = true) order by d.id limit 1`, [prep.business_id, prep.branch_id])
  await x.insert('print_jobs', { business_id: about.business_id, branch_id: prep.branch_id, pos_device_id: device?.id ?? null, kind: 'customer_invoice_internal', subject_type: about.subject_type, subject_id: prep.id, dedupe_key: key, status: 'pending' })
  await activity(x, 'created', 'كُتبت ورقة «فاتورة عميل — نسخة داخلية» لطابعة الصندوق', about)
}

/** ReconcileCustomerInvoicePreparations */
export default command({
  name: 'customer-invoices:reconcile-preparations',
  description: 'إعادةُ تفعيل مهامّ التجهيز لفواتير سُدّدت ولم تظهر',
  options: [{ name: 'history', description: 'يعيد معه ما سُدّد قديمًا وفات موعدُه' }, { name: 'dry-run', description: 'يعدّ ولا يكتب' }],
  async run(x, input) {
    if (input.flag('dry-run')) {
      const out = new Map<number, { live: number; history: number }>()
      await due(x, true, async (prep, d) => { const bid = Number(prep.business_id); if (!out.has(bid)) out.set(bid, { live: 0, history: 0 }); out.get(bid)![live(prep, d) ? 'live' : 'history']++ })
      let l = 0, h = 0
      for (const [bid, n] of out) { x.line(`#${bid} ${(await x.one('select name from businesses where id = $1', [bid]))!.name} — تعود وحدها: ${n.live}، ولا تعود إلا بـ--history: ${n.history}`); l += n.live; h += n.history }
      x.info(`المجموع — وحدها: ${l}، بالأمر: ${h}`)
      return OK
    }
    let done = 0
    await due(x, input.flag('history'), async (prep, d) => {
      try { if (await activate(x, Number(prep.customer_invoice_id), d, !fresh(d.at))) done++ } catch (e: any) {
        x.report(e)
        if (e instanceof NeedsWhatsApp) return // تُترك لـLaravel كما هي: لا تفعيلَ بلا رسالته، ولا «خطأ» يُكتب عليها
        await x.q('update customer_invoice_preparations set activation_error = $2, updated_at = $3 where customer_invoice_id = $1 and activated_at is null', [prep.customer_invoice_id, x.__('تعذّر إرسال المهمّة إلى لوحة التجهيز — ستُعاد المحاولة.'), stamp()]).catch((inner) => x.report(inner))
      }
    })
    x.info('ظهرت: ' + done)
    return OK
  },
})
