/** C14 — ProductsList::query: بحثُ القائمة ومرشِّحاتُها وترتيبُها (ListFilters::products، Search::match/rank، Sort::apply) */
import { isArr, str } from '../../core/validation/php.js'
import type { LaravelRequest } from '../../core/validation/index.js'
import { NOW, pool, first, type Row } from './db.js'
import type { Ctx } from '../../settings/http.js'

const FROM = 'أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', TO = 'اااايهوي01234567890123456789'
const MARKS = [...Array.from({ length: 21 }, (_, i) => 0x064b + i), 0x0670, 0x0640].map((n) => String.fromCodePoint(n)).join('')
const phpTrim = (s: string) => s.replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')
/** Search::fold */
export function fold(text: string): string {
  const from = [...FROM], to = [...TO]
  const mapped = [...text.toLowerCase()].filter((ch) => !MARKS.includes(ch)).map((ch) => (from.includes(ch) ? to[from.indexOf(ch)] : ch))
  return phpTrim(mapped.join('').replace(/[ \t\n\v\f\r]+/g, ' '))
}
const escape = (s: string) => s.replace(/[!%_]/g, '!$&')
const folded = (column: string) => `translate(${column}, '${FROM}${MARKS}', '${TO}')`

/** قيمةُ استعلامٍ نصًّا؛ والمصفوفةُ خطأُ تحويلٍ في PHP */
export function queryText(request: LaravelRequest, key: string): string {
  const v = request.input(key)
  if (isArr(v)) throw new Error('Array to string conversion')
  return str(v)
}
export const SORTS: Record<string, string> = { name: 'name', price: 'price', cost: 'cost', qty: 'quantity', active: 'active' }
export const sortParams = (request: LaravelRequest, sorts: Record<string, string>) => {
  const key = queryText(request, 'sort')
  return { sort: Object.hasOwn(sorts, key) ? key : null, dir: request.input('dir') === 'asc' ? 'asc' : 'desc' }
}
const truthy = (s: string) => s !== '' && s !== '0'
const STOCK: Record<string, string> = {
  'نفد المخزون': 'p.quantity <= 0',
  'منخفض': 'p.quantity < p.alert_qty and p.quantity > 0',
  'متوفر': 'p.quantity >= p.alert_qty',
  'راكد': `p.quantity > 0 and not exists (select 1 from order_items i join orders o on o.id = i.order_id where i.product_id = p.id and o.ordered_at >= ${NOW} - interval '90 days')`,
}
export type Listing = { from: string; order: string; params: unknown[]; filterParams: number }
/** جملةُ القائمة: ‎`from … where`‎ وترتيبُها ومعاملاتُها (ما بعد `filterParams` للترتيب وحده) */
export async function listing(c: Ctx, request: LaravelRequest, holdsBoutiques: boolean): Promise<Listing> {
  const params: unknown[] = [c.bid]
  const bind = (v: unknown) => `$${params.push(v)}`
  const matches = (columns: string[], pattern: string) =>
    columns.map((col) => `${folded(`p.${col}`)} ilike ${bind(pattern)} escape '!'`).join(' or ')
  const term = fold(phpTrim(queryText(request, 'q').replaceAll('%', '')))
  const where = ['p.business_id = $1', 'p.deleted_at is null']
  for (const word of term === '' ? [] : term.split(' ').slice(0, 8))
    where.push(`(${matches(['name', 'name_en', 'sku', 'barcode'], `%${escape(word)}%`)})`)
  const category = queryText(request, 'category')
  if (truthy(category)) where.push(`exists (select 1 from categories c where c.id = p.category_id and c.name = ${bind(category)})`)
  const status = queryText(request, 'status')
  if (status !== '') where.push(`p.active = ${status === 'active'}`)
  const boutique = await boutiqueScope(c, request.input('boutique'), holdsBoutiques)
  if (boutique === 'own') where.push('p.boutique_id is null')
  else if (boutique) where.push(`p.boutique_id = ${bind(boutique.id)}`)
  const stock = queryText(request, 'stock')
  if (Object.hasOwn(STOCK, stock)) where.push(`p.tracks_stock = true and ${STOCK[stock]}`)
  const filterParams = params.length
  const { sort, dir } = sortParams(request, SORTS)
  const names = ['name', 'name_en']
  const order =
    sort !== null
      ? `p.${SORTS[sort]} ${dir}, `
      : term !== ''
        ? `case when (${matches(['sku', 'barcode'], escape(term))}) then 0 when (${matches(names, escape(term))}) then 1 when (${matches(names, `${escape(term)}%`)}) then 2 else 3 end, `
        : ''
  return { from: `from products p where ${where.join(' and ')}`, order: `${order}p.id desc`, params, filterParams }
}
/** Boutiques::scope — `null` للكلّ، و«own» لأصناف المحلّ، أو بوتيكٌ من المتجر */
export async function boutiqueScope(c: Ctx, raw: unknown, holds: boolean): Promise<Row | 'own' | null> {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null
  const value = phpTrim(String(raw))
  if (value === '' || !holds) return null
  if (value === 'own') return 'own'
  if (!/^\d{1,18}$/.test(value)) return null
  return first(pool(c), 'select * from boutiques where business_id = $1 and id = $2', [c.bid, value])
}
