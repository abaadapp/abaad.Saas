/** C11 — SupplierBillMode وSupplierBillNature: طريقةُ سندات الموردين في المتجر، وطبيعةُ الشراء على السند */
import { ValidationException } from '../../core/validation/index.js'
import { stamp } from '../../console/clock.js'
import { K } from '../constants.js'
import { Forbidden, key, lockShop, now, num, PERM, phpTrim, Refused, type Row, type Tx } from '../ctx.js'

const { KEY, MONTHLY, DIRECT, LEGACY_SAUD, LEGACY } = K.MODE
export type Mode = typeof MONTHLY | typeof DIRECT
const isMode = (v: unknown): v is Mode => v === MONTHLY || v === DIRECT

export function parseMode(raw: unknown): { mode: Mode | null; since: string | null } {
  let data: any = null
  if (typeof raw === 'string')
    try {
      data = JSON.parse(raw)
    } catch {
      data = null
    }
  const mode = data !== null && typeof data === 'object' ? data.mode : null
  return isMode(mode) ? { mode, since: typeof data.since === 'string' ? data.since : null } : { mode: null, since: null }
}
/** من يُسأل عن طريقة متجره: طلبُ المشتريات، والحركةُ الماليّة، ودرجُ الصندوق */
export type Shop = { bid: number; x: { one: Tx['one'] } }
const shopOf = (x: Tx | Shop): Shop => ('x' in x ? x : { bid: x.bid, x })
const stored = ({ x, bid }: Shop) => x.one('select id, value from settings where business_id = $1 and key = $2 order by id desc limit 1', [bid, KEY])
async function current(x: Tx | Shop) {
  if (!K.MODES_ENABLED) return parseMode(null)
  return parseMode((await stored(shopOf(x)))?.value)
}
/** ما اختاره المتجر، أو null: لم يختر أو أُوقفت الميزةُ من المنصّة */
export const chosen = async (x: Tx | Shop): Promise<Mode | null> => (await current(x)).mode
export const since = async (x: Tx): Promise<string | null> => (await current(x)).since
export async function modeOf(x: Tx | Shop): Promise<string> {
  return (await chosen(x)) ?? ((K.SAUD_BUSINESSES as readonly number[]).includes(x.bid) ? LEGACY_SAUD : LEGACY)
}
/** متجرٌ أُنشئ من تاريخٍ يحدّده المالكُ يختار طريقتَه قبل أوّل سند. وفارغُه لا يُلزم أحدًا */
export async function mustChooseFirst(x: Tx): Promise<boolean> {
  const from = K.MODE_REQUIRED_FROM as string | null
  return from !== null && (await modeOf(x)) === LEGACY && (await x.one('select 1 from businesses where id = $1 and created_at >= $2', [x.bid, from])) !== null
}
/** السدادُ من حسابٍ يُختار: النمطُ المباشر، وصفّةُ متجر سعود القديمة */
export async function paysFromChosenAccount(x: Tx): Promise<boolean> {
  const mode = await modeOf(x)
  return mode === DIRECT || mode === LEGACY_SAUD
}
export const hasSettlements = async (x: Tx): Promise<boolean> =>
  (await chosen(x)) !== null || (await x.one('select 1 from supplier_settlements where business_id = $1 limit 1', [x.bid])) !== null
export const canReversePayments = async (x: Tx): Promise<boolean> => (await modeOf(x)) !== LEGACY

/** SupplierBillMode::set — لصاحب النشاط، وتسري على ما بعدها */
export async function setMode(x: Tx, mode: string | null): Promise<string | null> {
  if (!x.may(PERM.ACCOUNTING_POLICY_TOGGLE)) throw new Forbidden(x.__('اختيارُ طريقة سندات الموردين لصاحب النشاط، أو لمن مُنح ذلك باسمه.'))
  if (mode !== null && !K.MODES_ENABLED)
    throw ValidationException.withMessages({ mode: x.__('أوقفت إدارةُ المنصّة هذه الميزة — لا تُشغَّل الآن.') }, x.locale)
  return x.tx(async () => {
    await lockShop(x)
    const row = await stored(shopOf(x))
    const was = parseMode(row?.value).mode
    if (was === mode) return mode
    const value = mode === null ? null : JSON.stringify({ mode, since: now().toFormat("yyyy-MM-dd'T'HH:mm:ssZZ") })
    if (row) await x.q('update settings set value = $2, updated_at = $3 where id = $1', [row.id, value, stamp()])
    else await x.insert('settings', { business_id: x.bid, key: KEY, value })
    await x.log('settings', `غيّر طريقة سندات الموردين: من «${was ?? 'لم تُختر'}» إلى «${mode ?? 'لم تُختر'}» — تسري على السندات الجديدة وحدها`, { id: x.bid, type: 'business' })
    return mode
  })
}

// ───── SupplierBillNature ─────
const N = K.NATURE
export type NatureData = { purchase_nature?: string | null; expense_type?: string | null; purchase_order_id?: unknown; product_id?: unknown; branch_id?: unknown }
const empty = (v: unknown) => v === null || v === undefined || v === '' || v === '0' || v === 0 || v === false
export async function assertNature(x: Tx, d: NatureData): Promise<void> {
  const nature = d.purchase_nature ?? null
  if (nature === null || nature === '') return
  const refuse = (text: string, vars = {}): never => {
    throw new Refused(x.__(text, vars))
  }
  if ((await chosen(x)) === null) refuse('اختر طريقة سندات الموردين من «إعدادات المشتريات» أوّلًا قبل تحديد طبيعة الشراء.')
  if (nature === N.BOUTIQUE) refuse('بضاعة البوتيك لا تُسجَّل بسند مورّد: تكلفتها تُستحقّ عند البيع وتُسدَّد بورقة تسوية البوتيك.')
  if (nature === N.FIXED_ASSET) refuse('الأصول الثابتة لا تُسجَّل بسند مورّد بعد — سجّلها من «الأصول الثابتة».')
  if (!(N.SUPPORTED as readonly string[]).includes(nature)) refuse('طبيعة الشراء غير معروفة.')
  if (nature === N.OPERATING && phpTrim(d.expense_type) === '') refuse('اختر نوع المصروف للمشتريات التشغيلية.')
  if (nature === N.STOCK && empty(d.branch_id)) refuse('اختر الفرع للمشتريات المخزونية.')
  if (nature !== N.STOCK && !empty(d.purchase_order_id)) refuse('السند المرتبط بأمر شراء يُسجَّل «مخزونيًّا» — الاستلام قيّد المخزون بالفعل.')
  if (nature !== N.STOCK && !empty(d.product_id)) {
    const p = await x.one('select name, cost from products where business_id = $1 and id = $2 and deleted_at is null limit 1', [x.bid, key(d.product_id)])
    if (p && num(p.cost) > 0) refuse('الصنف «:p» له تكلفة في بطاقته — سجّل شراءه «مخزونيًّا» لئلّا تُحتسب تكلفته مرّتين.', { p: p.name })
  }
}
/** سندُ بضاعةٍ لم يُعتمد لها استلامٌ بعد: لا يُسدَّد */
export async function unreceivedStock(x: Tx, invoice: Row): Promise<boolean> {
  if (invoice.purchase_nature !== N.STOCK) return false
  if (!invoice.purchase_order_id) return true
  const got = await x.one(
    `select (select sum(received_quantity) from purchase_order_items where purchase_order_id = o.id) as n from purchase_orders o where o.business_id = $1 and o.id = $2`,
    [x.bid, invoice.purchase_order_id]
  )
  return !got || num(got.n) <= 0
}
