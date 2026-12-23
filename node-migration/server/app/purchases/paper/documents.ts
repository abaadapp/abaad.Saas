/** C11 — أوراقُ المشتريات: DocumentRenderer::generic وDocumentPaper (أمر الشراء، سند الاستلام، فاتورة المورّد). تعمل لغيرها متى أُضيف قالبُها في c11/blade2ts.php */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { diskPath } from '../../console/support/files.js'
import { currencyFor, format, type Currency } from '../../console/support/money.js'
import { sniffMime } from '../../core/validation/mime.js'
import { trans } from '../../core/validation/translator.js'
import { settingKey, templateValues } from '../../settings/templates.js'
import { round3 } from '../../t3/money.js'
import { laravelBase } from '../../t4/env.js'
import { K } from '../constants.js'
import { num, phpTrim, type Row, type Tx } from '../ctx.js'
import { setting } from '../support/settings.js'
import { draw } from './runtime.js'
import { tokens } from './theme.js'

export type DocumentType = 'purchase' | 'grn' | 'supplier_invoice'
const VIEW: Record<DocumentType, string> = { purchase: 'documents.v1.purchase', grn: 'documents.v1.grn', supplier_invoice: 'documents.v1.supplier-invoice' }
const SCALE: Record<string, number> = { 'صغير': 0.9, 'كبير': 1.14 }
const INLINE_MAX = 4194304
/** Flysystem: ما لا يُعرف من محتواه (فارغٌ أو نصّ) يُعرف من امتداده */
const BY_EXTENSION: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', txt: 'text/plain', bin: 'application/octet-stream' }
/** الصورةُ مضمَّنةً في الورقة، أو رابطُها إن كبرت أو غابت */
function inline(raw: string | null): string | null {
  if (raw === null || raw === '') return null
  if (raw.startsWith('http') || raw.startsWith('data:')) return raw
  const file = diskPath('public', raw)
  if (existsSync(file) && statSync(file).size <= INLINE_MAX) {
    const bytes = readFileSync(file)
    return `data:${sniffMime(bytes) ?? BY_EXTENSION[raw.split('.').pop()!.toLowerCase()] ?? 'image/jpeg'};base64,${bytes.toString('base64')}`
  }
  return `${laravelBase}/storage/${raw}`
}

/** Business::getLogoAttribute — النموذجُ يعيد رابطًا لا العمودَ الخام */
const logoUrl = (raw: string | null) => (!raw || raw === '0' ? null : raw.startsWith('http') ? raw : `/storage/${raw}`)

/** `locale` لغةُ الورقة: قد تغاير لغةَ الشاشة (InvoiceBranding::render) */
export async function generic(x: Tx, type: DocumentType, doc: (p: Pen) => Promise<Row>, locale = x.locale): Promise<string> {
  const saved = await x.q('select key, value from settings where business_id = $1 order by id', [x.bid])
  const get = (key: string): string | null => saved.find((r) => r.key === key)?.value ?? null
  const fields = new Map(saved.filter((r) => String(r.key).startsWith(settingKey(type, ''))).map((r) => [r.key as string, r.value as string | null]))
  const tpl = templateValues(type, fields) as Row
  const row = await x.one('select * from businesses where id = $1', [x.bid])
  const scale = SCALE[tpl.font] ?? 1
  const cover = phpTrim(await setting(x, K.BRAND.COVER)) || null
  // الشعارُ المطفأ لا يُقرأ أصلًا، ومعه الاسمُ الإنجليزيّ كما في Laravel
  const business =
    row && !tpl.show_logo ? Object.fromEntries(['name', 'type', 'city', 'phone', 'email', 'address'].map((k) => [k, row[k] ?? ''])) : row && { ...row, logo: logoUrl(row.logo) }
  return draw(VIEW[type], locale, {
    paper: 'A4',
    tokens: tokens({ primary: get(K.BRAND.PRIMARY), accent: get(K.BRAND.ACCENT) }, scale),
    coverImage: inline(cover),
    doc: await doc(await pen(x, locale)),
    tpl,
    business,
    headerNote: phpTrim(tpl.header),
    scale,
    vatNumber: phpTrim(get('vat_number')),
    crNumber: phpTrim(get('cr_number')),
    paperUrl: '',
    showPrices: Boolean(tpl.show_prices ?? true),
    showParties: Boolean(tpl.show_customer || tpl.show_supplier),
  })
}

/** ما تُكتب به الورقة: لغتُها وعملةُ المتجر */
export type Pen = { t: (key: string, vars?: Record<string, unknown>) => string; money: (v: unknown) => string }
async function pen(x: Tx, locale: string): Promise<Pen> {
  const currency: Currency = await currencyFor(x, x.bid)
  const t: Pen['t'] = (key, vars) => trans(locale, key, vars)
  return { t, money: (v) => format({ __: t } as unknown as Tx, num(v), currency) }
}
const filled = (v: unknown) => phpTrim(v) !== ''
const truthy = (v: unknown) => v !== null && v !== undefined && v !== '' && v !== '0'
const day = (v: unknown) => (v === null || v === undefined ? null : String(v).slice(0, 10))
/** الكمّيّةُ بلا أصفارٍ زائدة */
export function quantity(v: unknown): string {
  const n = num(v)
  return Number.isInteger(n) ? String(n) : round3(n).toFixed(3).replace(/0+$/, '').replace(/\.$/, '')
}
const packing = (unit: unknown, per: unknown) => {
  const name = phpTrim(unit)
  return name === '' ? '' : num(per) > 1 ? `${name} × ${quantity(per)}` : name
}
const line = (p: Pen, i: Row) => ({ name: i.name, qty: quantity(i.quantity), unit: p.money(i.cost), total: p.money(num(i.cost) * num(i.quantity)) })
const party = (...lines: unknown[]) => [{ cap: 'المورّد', lines: lines.filter(truthy) }]

export const forPurchase = (po: Row, items: Row[], supplier: Row | null) => async (p: Pen): Promise<Row> => {
  const optional = (label: string, v: unknown) => (num(v) > 0 ? [{ label, value: p.money(v) }] : [])
  const days = po.payment_terms_days
  return {
    title: p.t('أمر شراء'),
    number: truthy(po.number) ? po.number : p.t('مسودة'),
    status: po.status ?? '',
    date: day(po.ordered_at),
    meta: [
      { label: 'تاريخ الاستلام المتوقع', value: day(po.expected_delivery_at) },
      { label: 'شروط الدفع', value: days === null || days === undefined || days === '' ? '' : num(days) === 0 ? p.t('مستحق فورًا') : p.t('صافي :n يومًا', { n: Math.trunc(num(days)) }) },
      { label: 'طريقة الدفع', value: po.payment_method ? p.t(po.payment_method) : '' },
      { label: 'مرجع المورّد', value: po.supplier_reference ?? '' },
      { label: 'الحالة', value: po.status ?? '' },
    ].filter((m) => filled(m.value)),
    branch: null,
    employee: null,
    parties: party(truthy(po.supplier_name) ? po.supplier_name : supplier?.name, supplier?.phone, supplier?.email),
    items: items.map((i) => ({ ...line(p, i), note: packing(i.purchase_unit, i.units_per_purchase_unit) })),
    totals: [
      { label: 'المجموع الفرعي', value: p.money(po.items_subtotal) },
      ...optional('الخصم', po.supplier_discount),
      ...optional('الشحن', po.shipping_cost),
      ...optional('الضريبة', po.tax),
      { label: 'الإجمالي', value: p.money(po.total), grand: true },
    ],
    notes: po.notes ?? '',
  }
}
export const forGrn = (note: Row, items: Row[], names: { supplier: string | null; branch: string | null; order: string | null }) => async (p: Pen): Promise<Row> => ({
  title: p.t('سند استلام بضاعة'),
  number: note.number,
  status: note.status,
  date: day(note.received_at),
  branch: names.branch,
  employee: note.receiver,
  parties: party(names.supplier, truthy(names.order) ? `${p.t('أمر الشراء')}: ${names.order}` : null),
  items: items.map((i) => line(p, i)),
  totals: [{ label: 'الإجمالي', value: p.money(items.reduce((s, i) => s + num(i.cost) * num(i.quantity), 0)), grand: true }],
  notes: note.notes ?? '',
})
export const forSupplierInvoice = (i: Row, outstanding: number, supplier: Row | null, order: string | null) => async (p: Pen): Promise<Row> => ({
  title: p.t('فاتورة مورّد'),
  number: String(i.supplier_ref),
  status: i.approval_status || '',
  date: day(i.issued_at),
  branch: null,
  employee: null,
  meta: [
    { label: 'تاريخ الإصدار', value: day(i.issued_at) },
    { label: 'تاريخ الاستحقاق', value: day(i.due_at) },
    { label: 'أمر الشراء', value: order ?? '' },
    { label: 'حالة السداد', value: i.status || '' },
  ].filter((m) => filled(m.value)),
  parties: party(supplier?.name, supplier?.phone, supplier?.email),
  items: [],
  totals: [
    { label: 'المجموع الفرعي', value: p.money(i.subtotal) },
    ...(num(i.tax) > 0 ? [{ label: 'الضريبة', value: p.money(i.tax) }] : []),
    { label: 'الإجمالي', value: p.money(i.total), grand: true },
    ...(num(i.paid) > 0 || outstanding > 0
      ? [
          { label: 'المسدَّد', value: p.money(i.paid) },
          { label: 'الباقي', value: p.money(outstanding), due: outstanding > 0 },
        ]
      : []),
  ],
  notes: i.notes ?? '',
})
