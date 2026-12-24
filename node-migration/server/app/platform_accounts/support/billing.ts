/** C12 — app/Support/Billing.php: فاتورةُ التجديد والترقية، والسدادُ وما يمنحه، والإلغاء. ومعها WhatsAppPacks::settle وInvoiceCorrectionsSwitch */
import { loadShop } from '../../settings/business.js'
import { K } from '../constants.js'
import { archiveInvoice } from './archive.js'
import * as AddonOrders from './addon_orders.js'
import * as Agreements from './agreements.js'
import { extend, nextNumber } from './cycle.js'
import { DomainException, now, num, parse, stamp, type Casts, type P, type Row } from './ctx.js'
import { paperLanguage } from './design.js'
import { freeze, planName, worded } from './paper.js'
import { assertPlanFits, planPriceFor } from './pricing.js'
const B = K.Billing
export const SUB: Casts = { starts_at: 'date', ends_at: 'date', amount: 'dec3' }
export const BUSINESS: Casts = { starts_at: 'date', ends_at: 'date', is_demo: 'bool' }
export const GRANTED = `status not in ('${B.SUB_PENDING}', '${B.SUB_CANCELLED}') and ends_at is not null`
/** أحدثُ دورةٍ مُنحت فعلًا */
export const latestGranted = (x: P, businessId: any) => x.one(`select * from subscriptions where business_id = $1 and ${GRANTED} order by ends_at desc limit 1`, [businessId])

export async function price(x: P, business: Row, cycle: string): Promise<number> {
  const a = (await loadShop(Number(business.id), x.plain))?.agreement ?? null
  if (a !== null && a.renewal_price !== null && a.cycle === cycle && Number(a.reference_plan_id ?? 0) === Number(business.plan_id ?? 0)) return num(a.renewal_price)
  return planPriceFor(x, business, await x.find('plans', business.plan_id), cycle)
}
export async function pendingRenewal(x: P, businessId: any): Promise<Row | null> {
  return x.one(`select s.*, i.number as invoice_number from subscriptions s left join invoices i on i.id = s.invoice_id where s.business_id = $1 and s.status = $2 order by s.id desc limit 1`, [businessId, B.SUB_PENDING])
}
async function noneOpen(x: P, business: Row): Promise<void> {
  const open = await pendingRenewal(x, business.id)
  if (open) throw new DomainException(x.__('للمتجر فاتورةُ تجديد :n بانتظار السداد. سجّل سدادها أو ألغِها قبل إصدار غيرها.', { n: open.invoice_number ?? '—' }))
}
export async function issue(x: P, business: Row, amount: number, given: Row | null = null): Promise<Row> {
  const plan = given ?? (await x.find('plans', business.plan_id))
  return x.create('invoices', { number: await nextNumber(x), business_id: business.id, plan_id: plan?.id ?? business.plan_id, amount, issued_at: stamp(), status: B.UNPAID, kind: B.KIND_SUBSCRIPTION, note: plan?.name ?? null })
}
const locked = async (x: P, business: Row): Promise<Row> => (await x.lock('businesses', business.id)) ?? x.findOrFail('businesses', business.id)
export async function renew(x: P, given: Row, cycle: string): Promise<{ subscription: Row; invoice: Row }> {
  return x.tx(async () => {
    const business = await locked(x, given)
    await noneOpen(x, business)
    const amount = await price(x, business, cycle), invoice = await issue(x, business, amount), plan = await x.find('plans', business.plan_id), lang = await paperLanguage(x)
    await freeze(x, invoice, 'renewal', [{ type: 'plan', code: 'plan:' + (business.plan_id ?? ''), unit: amount, name: await worded(x, 'تجديد اشتراك — :p', { p: plan ? planName(plan, lang) : '—' }) }], cycle)
    const subscription = await x.create('subscriptions', { business_id: business.id, plan_id: business.plan_id, starts_at: null, ends_at: null, amount, payment_status: 'غير مدفوع', status: B.SUB_PENDING, invoice_id: invoice.id, cycle })
    await x.log('created', 'أصدر فاتورة تجديد ' + invoice.number + ' لـ' + business.name + ' — بانتظار السداد', { business_id: null, subject_id: business.id })
    return { subscription, invoice }
  })
}
export async function upgrade(x: P, given: Row, to: Row, cycle: string): Promise<{ subscription: Row; invoice: Row }> {
  return x.tx(async () => {
    const business = await locked(x, given)
    if (Number(business.plan_id ?? 0) === Number(to.id)) throw new DomainException(x.__('المتجر على «:p» أصلًا — جدّد اشتراكه بدل ترقيته.', { p: to.name }))
    await noneOpen(x, business)
    const amount = await planPriceFor(x, business, to, cycle), invoice = await issue(x, business, amount, to), name = planName(to, await paperLanguage(x))
    await freeze(x, invoice, 'upgrade', [{ type: 'plan', code: 'plan:' + to.id, unit: amount, name: await worded(x, 'ترقية الاشتراك إلى :p', { p: name }) }], cycle, name)
    const subscription = await x.create('subscriptions', {
      business_id: business.id, plan_id: to.id, from_plan_id: business.plan_id, starts_at: null, ends_at: null, amount, payment_status: 'غير مدفوع', status: B.SUB_PENDING, invoice_id: invoice.id, cycle,
    })
    await x.log('created', 'أصدر فاتورة ترقية ' + invoice.number + ' لـ' + business.name + ' إلى «' + to.name + '» — تسري بالسداد', { business_id: null, subject_id: business.id })
    return { subscription, invoice }
  })
}
/** ‎`archive`‎: ما يُحفظ بعد إيداع السداد (أصلُ الفاتورة PDF) — غيرُ منقول؛ حالتُه عند Laravel «missing» وتُعاد أرشفتُه من ملفّ الشركة */
export async function markPaid(x: P, given: Row): Promise<Row> {
  await x.tx(async () => {
    const invoice = await x.lock('invoices', given.id)
    if (!invoice || invoice.status === B.PAID) return
    if (invoice.status === B.CANCELLED) throw new DomainException(x.__('الفاتورة :n ملغاة، فلا يُسجَّل سدادها.', { n: invoice.number }))
    await Agreements.assertInvoiceSigned(x, invoice)
    if ((invoice.kind ?? B.KIND_SUBSCRIPTION) === B.KIND_SUBSCRIPTION) {
      const renewal = await x.one('select * from subscriptions where invoice_id = $1 limit 1 for update', [invoice.id])
      if (renewal) await start(x, invoice, renewal); else await settleLegacy(x, invoice)
    }
    await x.save('invoices', invoice, { status: B.PAID })
    await settlePack(x, invoice)
    await AddonOrders.settle(x, invoice)
    await x.log('created', 'سجّل سداد الفاتورة: ' + invoice.number, { business_id: null, subject_id: invoice.id })
  })
  const paid = (await x.find('invoices', given.id))!
  if (paid.status === B.PAID) await x.afterCommit(async () => void (await archiveInvoice(x, paid.id))) // نسخةُ الفاتورة النهائيّة بعد الإيداع
  return paid
}
async function start(x: P, invoice: Row, renewal: Row): Promise<void> {
  if (Number(renewal.business_id) !== Number(invoice.business_id)) throw new DomainException(x.__('تجديد هذه الفاتورة لمتجرٍ آخر، فلم يُسجَّل السداد.'))
  if (renewal.status !== B.SUB_PENDING) throw new DomainException(x.__('تجديد الفاتورة :n ليس بانتظار السداد، فلم يُسجَّل السداد.', { n: invoice.number }))
  const business = (await x.lock('businesses', invoice.business_id))!, isUpgrade = renewal.from_plan_id !== null, expected = isUpgrade ? renewal.from_plan_id : renewal.plan_id
  if (expected && Number(expected) !== Number(business.plan_id ?? 0)) throw new DomainException(x.__('تغيّرت باقة المتجر بعد إصدار الفاتورة :n. ألغِها وأصدر فاتورة تجديد بالباقة الحالية.', { n: invoice.number }))
  const today = now().startOf('day'), from = !isUpgrade && business.ends_at && parse(business.ends_at) > now() ? parse(business.ends_at) : today
  const ends = extend(from, renewal.cycle), D = 'yyyy-MM-dd'
  await x.save('subscriptions', renewal, { starts_at: from.toFormat(D), ends_at: ends.toFormat(D), payment_status: 'مدفوع', status: B.SUB_ACTIVE }, SUB)
  const after: Row = { starts_at: business.starts_at ?? today.toFormat(D), ends_at: ends.toFormat(D), status: 'نشط' }
  if (isUpgrade) after.plan_id = renewal.plan_id
  await saveBusiness(x, business, after)
  await x.log('updated', 'فُعّل تجديد ' + business.name + ' حتى ' + ends.toFormat(D) + ' بسداد ' + invoice.number, { business_id: null, subject_id: business.id })
}
/** Business::saving: الباقةُ من قطاع المتجر */
export async function saveBusiness(x: P, business: Row, changes: Row): Promise<boolean> {
  const plan = 'plan_id' in changes ? changes.plan_id : business.plan_id, sector = 'sector_id' in changes ? changes.sector_id : business.sector_id
  if (String(plan) !== String(business.plan_id) || String(sector) !== String(business.sector_id)) await assertPlanFits(x, sector, plan)
  return x.save('businesses', business, changes, BUSINESS)
}
async function settleLegacy(x: P, invoice: Row): Promise<void> {
  if (!invoice.created_at) return
  const at = parse(invoice.created_at)
  const found = await x.q(`select * from subscriptions where business_id = $1 and invoice_id is null and payment_status = 'غير مدفوع' and amount = $2 and created_at between $3 and $4 limit 2 for update`,
    [invoice.business_id, invoice.amount, stamp(at.minus({ seconds: 5 })), stamp(at.plus({ seconds: 5 }))])
  if (found.length === 1) await x.save('subscriptions', found[0], { payment_status: 'مدفوع' }, SUB)
}
export async function cancelRenewal(x: P, given: Row): Promise<Row> {
  return x.tx(async () => {
    const invoice = (await x.lock('invoices', given.id))!, renewal = await x.one('select * from subscriptions where invoice_id = $1 limit 1 for update', [invoice.id])
    if (invoice.status !== B.UNPAID || !renewal || renewal.status !== B.SUB_PENDING) throw new DomainException(x.__('لا تُلغى إلا فاتورة تجديدٍ بانتظار السداد.'))
    await x.save('invoices', invoice, { status: B.CANCELLED })
    await x.save('subscriptions', renewal, { status: B.SUB_CANCELLED }, SUB)
    await Agreements.supersedeForInvoice(x, invoice)
    await x.log('deleted', 'ألغى فاتورة التجديد: ' + invoice.number, { business_id: null, subject_id: invoice.id })
    return invoice
  })
}
/** WhatsAppPacks::settle — رصيدُ الرسائل يُزاد بسداد فاتورتها */
async function settlePack(x: P, invoice: Row): Promise<void> {
  const W = K.WhatsAppPacks, pack = await x.one('select * from whatsapp_message_packs where invoice_id = $1 and status = $2 limit 1', [invoice.id, W.INVOICED])
  const business = pack ? await x.find('businesses', pack.business_id) : null
  if (!pack || !business) return
  if (Number(pack.messages) > 0) await x.exec('update businesses set whatsapp_message_credits = whatsapp_message_credits + $1 where id = $2', [Number(pack.messages), business.id])
  await x.save('whatsapp_message_packs', pack, { status: W.PAID, decided_at: stamp() }, { decided_at: 'datetime' })
  await x.log('created', 'أُضيفت ' + pack.messages + ' رسالة إلى رصيد «' + business.name + '»', { business_id: null, subject_id: business.id, subject_type: 'business' })
}

/** InvoiceCorrectionsSwitch::set */
export async function setCorrections(x: P, on: boolean): Promise<{ changed: boolean; now: boolean }> {
  const S = K.InvoiceCorrectionsSwitch, subject = 'App\\Models\\Setting'
  return x.tx(async () => {
    let row = await x.one('select * from settings where business_id is null and key = $1 order by id desc limit 1 for update', [S.KEY])
    const was = row?.value !== '0'
    if (was === on) return { changed: false, now: on }
    const value = on ? '1' : '0'
    if (row) await x.save('settings', row, { value })
    else row = await x.create('settings', { business_id: null, key: S.KEY, value })
    await x.log('settings', (on ? S.TURNED_ON : S.TURNED_OFF) + ' — كان ' + (was ? 'مشغّلًا' : 'موقوفًا') + ' وصار ' + (on ? 'مشغّلًا' : 'موقوفًا'), { subject_type: subject, subject_id: row.id })
    return { changed: true, now: on }
  })
}
