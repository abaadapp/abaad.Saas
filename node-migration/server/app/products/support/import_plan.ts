/**
 * C14 — تحليلُ ملفّ الاستيراد (ProductImportExportController::detectColumns وanalyze): أيُّ عمودٍ لأيّ حقل، وماذا يُصنع بكلّ صفّ.
 * دوالُّ نقيّة: ما تحتاجه من القاعدة يُمرَّر إليها.
 */
import { isArr, str, type PhpArray, type PhpValue } from '../../core/validation/php.js'
import { roundN } from '../../t5/round.js'
import type { Row } from './db.js'

/** الحقلُ وتسميتُه كما تعرضها شاشةُ المطابقة (بالعربيّة دائمًا) */
export const FIELDS: Record<string, string> = {
  name: 'الاسم', category: 'القسم', sku: 'SKU', barcode: 'الباركود', price: 'السعر', cost: 'التكلفة', quantity: 'الكمية',
  alert_qty: 'حد التنبيه', tax: 'الضريبة %', discount: 'الخصم %', status: 'الحالة', tracks_stock: 'مرتبط بالمخزون',
  pos_enabled: 'نقطة البيع', published: 'المتجر الإلكتروني',
}
const ALIASES: Record<string, string[]> = {
  name: ['الاسم', 'اسم', 'المنتج', 'الصنف', 'name', 'product', 'item'],
  category: ['القسم', 'قسم', 'التصنيف', 'الفئة', 'category', 'dept'],
  barcode: ['الباركود', 'باركود', 'barcode', 'ean', 'upc'],
  sku: ['sku', 'رمز', 'الرمز', 'code', 'الكود'],
  pos_enabled: ['نقطة البيع', 'point of sale', 'sold in pos', 'pos channel'],
  published: ['المتجر الإلكتروني', 'المتجر على الإنترنت', 'online store', 'online shop', 'website', 'published'],
  cost: ['التكلفة', 'تكلفة', 'سعر الشراء', 'cost', 'purchase'],
  price: ['السعر', 'سعر', 'البيع', 'price', 'sale'],
  alert_qty: ['حد التنبيه', 'الحد الأدنى', 'حد', 'alert', 'min', 'reorder'],
  tracks_stock: ['مرتبط بالمخزون', 'مرتبط', 'ربط', 'tracks', 'track stock', 'stock link', 'linked'],
  quantity: ['الكمية', 'كمية', 'المخزون', 'الرصيد', 'quantity', 'qty', 'stock'],
  tax: ['الضريبة', 'ضريبة', 'tax', 'vat'],
  discount: ['الخصم', 'خصم', 'discount'],
  status: ['الحالة', 'حالة', 'status', 'active'],
}
const OFF = ['معطل', 'معطّل', 'غير مفعل', 'غير مفعّل', 'inactive', 'disabled', '0', 'لا']
const UNLINKED = ['لا', 'غير مرتبط', 'غير مرتبط بالمخزون', 'no', 'false', '0', 'off']
const HIDDEN = ['لا', 'غير متاح', 'مخفي', 'معطل', 'معطّل', 'no', 'false', '0', 'off', 'hidden']

export const phpTrim = (s: string) => s.replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')
export const cellText = (v: PhpValue | undefined) => phpTrim(str(v))
export const norm = (s: string) => phpTrim(s.toLowerCase())
const NUMERIC = /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/
export type Index = Record<string, number | null>

/** ترويسةُ النسبة لا ترويسةُ مالٍ فيها كلمةُ «ضريبة»: «السعر شامل الضريبة» و«مبلغ الضريبة» لا تُسنَدان وحدَهما */
const isRate = (head: string) => {
  const s = head.replace(/_/g, ' ').replace(/(?:ال)?قيمة (?:ال)?مضافة|value[ -]added/g, '')
  return /ضريب|(?<![a-z])(vat|tax)/.test(s)
    && !/سعر|مبلغ|قيمة|إجمالي|اجمالي|مجموع|بيع|ريال|شامل|قبل|بعد|بدون|رقم|معف|إعفاء|اعفاء|price|amount|amt|value|total|incl|excl|gross|number|exempt|omr/.test(s)
    && !/(^|\s)(مع|net|with|ex|id|no)(\s|\.|$)/.test(s)
}
export function detectColumns(row: PhpValue[]): { isHeader: boolean; index: Index } {
  const cells = row.map(cellText)
  const found: Record<string, number> = {}
  for (const [i, cell] of cells.entries()) {
    const low = cell.toLowerCase()
    if (low === '') continue
    for (const [key, names] of Object.entries(ALIASES)) {
      if (key in found || Object.values(found).includes(i)) continue
      if (key === 'tax' ? isRate(low) : names.some((n) => low.includes(n.toLowerCase()))) found[key] = i
    }
  }
  const hasNumber = cells.some((c) => c !== '' && NUMERIC.test(c.replaceAll(',', '')))
  const keys = Object.keys(FIELDS)
  if (Object.keys(found).length && !hasNumber) {
    const index: Index = Object.fromEntries(keys.map((k) => [k, found[k] ?? null]))
    index.name ??= 0
    return { isHeader: true, index }
  }
  return { isHeader: false, index: Object.fromEntries(keys.map((k, i) => [k, i < cells.length ? i : null])) }
}

const DIGITS: Record<string, string> = { ...Object.fromEntries([...'٠١٢٣٤٥٦٧٨٩'].map((d, i) => [d, String(i)])), '٫': '.', '،': '', ',': '' }
/** أوّلُ عددٍ في النصّ، بأرقامه العربيّة وفواصله */
export function amount(v: string): number {
  const m = /-?\d+(?:\.\d+)?/.exec(phpTrim(v).replace(/[٠-٩٫،,]/g, (ch) => DIGITS[ch]))
  return m ? Number(m[0]) : 0
}
// ألفاظٌ بعينها لا ما يشبهها: «خاضع لنسبة الصفر» صفر، و«لا تعفى» لا تُفهم فتُرفض
const EXEMPT = /^(معفى|معفي|معفاة|معفاه)( من الضريبة)?$|^غير خاضعة?( للضريبة)?$|^(بدون|بلا)( ضريبة)?$|^(لا|no|none|false)$|صفر|^(tax |vat )?exempt$|(^|\s)zero/
const TAXED = /^(نعم|yes|true|taxable|standard)$|^خاضعة?( للضريبة)?$/
/** ما يُكتب حول النسبة ولا يغيّرها */
const AROUND = /[%٪]|(?:ال)?قيمة (?:ال)?مضافة|(?:ال)?ضريبة|(?:في ال|بال)(?:مئة|مائة)|percent|\b(?:vat|tax)\b/g
/**
 * خانةُ الضريبة كما يقصدها كاتبُها: null «اتبع نسبة المتجر» (فارغةٌ أو شرطة)، و'shop' خاضعٌ بلفظه، وعددٌ نسبتُه و0 معفى. وما لا يُفهم
 * undefined: يُرفض صفُّه ويُقال، ولا يُعفى بصمت. وخليّةُ Excel بتنسيق «%» تصل كسرًا بلا علامته: 0.05 هي 5%. ولا يُقبل كسرٌ إلّا لنسبة
 * المتجر (`shop`) أو لنسبة الصنف نفسِه (`own`): 0.525 سعرٌ أو مبلغٌ في عمودٍ أُسنِد خطأً، لا 52.5%.
 */
export function taxOf(cell: PhpValue | undefined, shop: number, own: number | null): number | 'shop' | null | undefined {
  if (typeof cell === 'boolean') return cell ? 'shop' : 0
  const s = norm(cellText(cell).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\u00a0/g, ' '))
  if (/^[-–—]*$/.test(s)) return null
  const bare = s.replace(AROUND, ' ').replace(/[٠-٩٫،,]/g, (ch) => (/[٫،,]/.test(ch) ? '.' : DIGITS[ch])).trim()
  if (!/\d/.test(s.replace(/[٠-٩]/g, '0'))) return EXEMPT.test(s) ? 0 : TAXED.test(s) ? 'shop' : undefined
  if (!/^\+?(\d+\.?\d*|\.\d+)$/.test(bare)) return undefined
  const n = Number(bare)
  if (n > 0 && n < 1 && !/[%٪]/.test(s) ) { const shown = roundN(n * 100, 2); return shown === 5 || shown === shop || shown === own ? shown : n === own ? n : undefined }
  return n > 100 ? undefined : n
}
const whole = (v: string) => Math.trunc(amount(v)) + 0

export type Payload = {
  all: PhpArray; has_header: boolean; index: Index; branch_id: number | null; file: string; truncated: number; sheets: string[]
  options: { prices_include_tax: boolean; branch_mode: string }
}
export const rowsOf = (p: Payload): PhpValue[][] => p.all.values().map((r) => (isArr(r) ? r.values() : []))
export function split(p: Payload): { header: string[]; raw: PhpValue[][] } {
  const all = rowsOf(p)
  return p.has_header ? { header: (all[0] ?? []).map(cellText), raw: all.slice(1) } : { header: [], raw: all }
}
export type World = {
  t: (text: string) => string
  /** نسبةُ المتجر */
  rate: number
  /** أتُضاف الضريبةُ فوق السعر المحفوظ؟ لا في متجرٍ بلا ضريبة، ولا في متجرٍ سعرُه شاملٌ لها: فلا تُستخرج من سعر الملفّ */
  taxOnTop: boolean
  branches: { id: number; name: string }[]
  categories: { id: number; name: string }[]
  products: { id: number; name: string; sku: string | null; barcode: string | null; quantity: number; tax: number | null }[]
}
export type Planned = {
  name: string; category: string; categoryDisplay: string; categoryNew: boolean; categoryId: number | null; sku: string; barcode: string
  price: number; cost: number; quantity: number; branchQty: [number, number][]; alertQty: number; tax: number | null; discount: number
  active: boolean; tracksStock: boolean; posEnabled: boolean; published: boolean
  status: 'new' | 'update' | 'invalid' | 'dup_file'; note: string; targetId: number | null; stated: Record<string, boolean>
  grossPrice: number; currentQty: number | null
}
export type Plan = { rows: Planned[]; newCategories: string[]; branchColumns: [number, number][] }

/** أوّلُ صنفٍ بكلّ قيمة (`??=`) */
function indexBy(rows: World['products'], value: (p: World['products'][number]) => string | null): Map<string, number> {
  const out = new Map<string, number>()
  for (const p of rows) {
    const key = norm(value(p) ?? '')
    if (key !== '' && !out.has(key)) out.set(key, p.id)
  }
  return out
}
const MATCHED = ['name', 'category', 'sku', 'barcode', 'price', 'cost', 'alert_qty', 'tax', 'discount', 'status', 'tracks_stock', 'pos_enabled', 'published']
export function analyze(p: Payload, w: World): Plan {
  const { header, raw } = split(p)
  const { index: idx, options } = p
  // أعمدةُ الفروع: ترويسةٌ باسم الفرع؛ والاسمان المتساويان للأخير منهما
  const branchColumns: [number, number][] = []
  if (options.branch_mode === 'columns')
    for (const [i, cell] of header.entries()) {
      const branch = w.branches.findLast((b) => norm(b.name) === norm(cell))
      if (branch) branchColumns.push([i, branch.id])
    }
  const categoryByName = new Map(w.categories.map((c) => [norm(c.name), c.id]))
  const bySku = indexBy(w.products, (x) => x.sku), byBarcode = indexBy(w.products, (x) => x.barcode), byName = indexBy(w.products, (x) => x.name)
  const stockOf = new Map(w.products.map((x) => [x.id, x.quantity]))
  const taxes = new Map(w.products.map((x) => [x.id, x.tax]))
  const seenSku = new Set<string>(), seenBarcode = new Set<string>(), newCategories = new Map<string, string>()

  const rows = raw.map((r): Planned => {
    const get = (k: string) => (idx[k] === null || idx[k] === undefined ? '' : cellText(r[idx[k]!]))
    const [name, category, sku, barcode, priceRaw] = ['name', 'category', 'sku', 'barcode', 'price'].map(get)
    const grossPrice = amount(priceRaw), cost = amount(get('cost')), discount = amount(get('discount'))
    const byBranch = new Map<number, number>()
    for (const [col, branch] of branchColumns) byBranch.set(branch, (byBranch.get(branch) ?? 0) + whole(cellText(r[col])))
    const quantity = branchColumns.length ? [...byBranch.values()].reduce((a, b) => a + b, 0) : whole(get('quantity'))
    const categoryId = category === '' ? null : (categoryByName.get(norm(category)) ?? null)
    const categoryNew = category !== '' && categoryId === null
    if (categoryNew) newCategories.set(norm(category), category)
    const nSku = norm(sku), nBar = norm(barcode), nName = norm(name)
    const found = bySku.get(nSku) ?? byBarcode.get(nBar) ?? (nSku === '' && nBar === '' ? (byName.get(nName) ?? null) : null), own = found === null ? null : (taxes.get(found) ?? null)
    const readTax = taxOf(idx.tax === null || idx.tax === undefined ? null : r[idx.tax], w.rate, own)
    let status: Planned['status'] = 'new', note = 'سيُضاف', targetId: number | null = null
    const verdict = (s: Planned['status'], n: string) => { status = s; note = n }
    if (name === '') verdict('invalid', 'بدون اسم — يُتجاهل')
    else if (idx.price === null) verdict('invalid', 'لم يُسنَد عمود السعر — يُتجاهل')
    else if (priceRaw === '' || !/[\d٠-٩]/.test(priceRaw)) verdict('invalid', 'سعر غير صالح — يُتجاهل')
    else if (readTax === undefined) verdict('invalid', 'ضريبة غير صالحة — يُتجاهل')
    else if (grossPrice < 0 || cost < 0 || quantity < 0) verdict('invalid', 'قيمة سالبة — يُتجاهل')
    else if (nSku !== '' && seenSku.has(nSku)) verdict('dup_file', 'SKU مكرر داخل الملف — يُتجاهل')
    else if (nBar !== '' && seenBarcode.has(nBar)) verdict('dup_file', 'باركود مكرر داخل الملف — يُتجاهل')
    else {
      targetId = found
      if (targetId !== null) verdict('update', 'موجود — سيُحدَّث')
    }
    if ((status as string) !== 'invalid') {
      if (nSku !== '') seenSku.add(nSku)
      if (nBar !== '') seenBarcode.add(nBar)
    }
    // نسبةُ الصنف القائم تبقى ما لم يكتب الملفُّ غيرَها. و«خاضع» لصنفٍ معفى تعيده إلى نسبة المتجر، ولا تمسّ نسبةً خاصّة
    const toShop = readTax === 'shop' && own === 0
    const tax = typeof readTax === 'number' ? readTax : null
    // والتي في السعر الشامل: المكتوبة، ثمّ نسبةُ الصنف، ثمّ المتجر
    const rate = tax ?? (toShop ? null : own) ?? w.rate
    const price = options.prices_include_tax && w.taxOnTop && rate > 0 ? roundN(grossPrice / (1 + rate / 100), 3) : grossPrice
    const says = (list: string[], k: string) => list.includes(norm(get(k)))
    return {
      name, category, categoryDisplay: category !== '' ? category : w.t('بدون قسم'), categoryNew, categoryId, sku, barcode,
      price, cost, quantity, branchQty: [...byBranch], alertQty: get('alert_qty') === '' ? 10 : whole(get('alert_qty')), tax, discount,
      active: !says(OFF, 'status'), tracksStock: !says(UNLINKED, 'tracks_stock'), posEnabled: !says(HIDDEN, 'pos_enabled'), published: !says(HIDDEN, 'published'),
      status, note: w.t(note), targetId,
      stated: { ...Object.fromEntries(MATCHED.map((k) => [k, get(k) !== ''])), tax: tax !== null || toShop, quantity: branchColumns.length > 0 || get('quantity') !== '' },
      grossPrice, currentQty: targetId === null ? null : (stockOf.get(targetId) ?? 0),
    }
  })
  return { rows, newCategories: [...newCategories.values()], branchColumns }
}
/** حقولُ المنتج من الصفّ */
export const columnsOf = (r: Planned, categoryId: number | null): Row => ({
  name: r.name, category_id: categoryId,
  sku: r.sku === '' || r.sku === '0' ? null : r.sku, barcode: r.barcode === '' || r.barcode === '0' ? null : r.barcode,
  price: r.price, cost: r.cost, alert_qty: r.alertQty, tax: r.tax, discount: r.discount,
  active: r.active, tracks_stock: r.tracksStock, pos_enabled: r.posEnabled, published: r.published,
})
/** العمودُ ⇐ الحقلُ الذي يذكره الملفّ */
export const STATED_BY: Record<string, string> = {
  name: 'name', category_id: 'category', sku: 'sku', barcode: 'barcode', price: 'price', cost: 'cost', alert_qty: 'alert_qty',
  tax: 'tax', discount: 'discount', active: 'status', tracks_stock: 'tracks_stock', pos_enabled: 'pos_enabled', published: 'published',
}
