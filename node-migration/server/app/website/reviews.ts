/** C9 — تقييماتُ المتجر: Admin\Marketing\ReviewController */
import * as rules from '../core/validation/generated/admin_marketing_review_controller.js'
import { isArr, isNumeric, str, trim, type PhpValue } from '../core/validation/php.js'
import type { LaravelRequest } from '../core/validation/index.js'
import { roundN } from '../t5/round.js'
import { back, modelNotFound, type Ctx, type Handler } from '../settings/http.js'
import { idParam } from '../settings/rows.js'
import { count, exec, falsy, insert, log, meta, nowText, pageOf, row, rows, save, toInt, type Row } from './base.js'
import { K } from './constants.js'
import { bounds, periodOf, periodScreen } from './marketing.js'
import type { Period } from '../reports/period.js'

const R = K.Review, PENDING = 'معلّق', PUBLISHED = 'منشور', CUSTOMERS = 500
const SORTS: Record<string, string> = { author: 'display_author', rating: 'rating', status: 'status' }
/** ‎Pagination::perPage‎ */
export function perPage(request: LaravelRequest, dflt: number, max = 100): number {
  const raw = request.input('per_page')
  if (raw === null || !isNumeric(raw)) return dflt
  const n = toInt(raw)
  return n < 1 ? dflt : Math.min(max, n)
}
/** ‎Builder::flattenValue‎: المصفوفةُ في شرطٍ تُقرأ قيمتُها الأولى */
const head = (v: PhpValue): PhpValue => { let x: PhpValue | undefined = v; while (isArr(x)) x = x.values()[0]; return x ?? null }
/** ‎$request->only(...$keys)‎ */
export const only = (request: LaravelRequest, keys: string[]): Row => Object.fromEntries(keys.filter((k) => request.all.has(k)).map((k) => { const v = request.input(k); return [k, isArr(v) ? v.values() : v] }))
export function sortParams(request: LaravelRequest, sorts: Record<string, string>) {
  const key = str(request.input('sort'))
  return { sort: Object.hasOwn(sorts, key) ? key : null, dir: request.input('dir') === 'asc' ? 'asc' : 'desc' }
}
async function summary(bid: number, p: Period) {
  const [within, params] = bounds(p, 'created_at', 1)
  const s = (await row(`select count(*) as total, sum(case when status = '${PUBLISHED}' then 1 else 0 end) as published, sum(case when status = '${PUBLISHED}' then rating else 0 end) as stars from reviews where business_id = $1${within}`, [bid, ...params]))!
  const published = toInt(s.published)
  return { count: s.total, pending: await count('select count(*) from reviews where business_id = $1 and status = $2', [bid, PENDING]), published, average: published ? roundN(Number(s.stars) / published, 2) : 0 }
}
export const index: Handler = async (c, request) => {
  const { bid } = c, p = periodOf(c, request), params: unknown[] = [bid], bind = (v: unknown) => `$${params.push(v)}`
  let where = 'reviews.business_id = $1'
  const term = trim(str(request.input('q')).replaceAll('%', ''))
  if (!falsy(term)) { const like = bind(`%${term}%`); where += ` and (reviews.comment ilike ${like} or reviews.author_name ilike ${like} or customers.name ilike ${like})` }
  const [within, dates] = bounds(p, 'reviews.created_at', params.length)
  params.push(...dates); where += within
  const status = request.input('status'), rating = request.input('rating'), type = request.input('type')
  if (!falsy(status)) where += ` and reviews.status = ${bind(str(head(status)))}`
  if (!falsy(rating)) where += ` and reviews.rating = ${bind(isArr(rating) ? 1 : toInt(rating))}`
  if (type === R.TYPE_ORDER || type === R.TYPE_PRODUCT) where += ` and reviews.type = ${bind(type)}`
  const from = 'from reviews left join customers on customers.id = reviews.customer_id and customers.deleted_at is null', sort = sortParams(request, SORTS)
  const page = pageOf(request, perPage(request, 20)), total = await count(`select count(*) ${from} where ${where}`, params)
  // الاستعلامُ بنصّ Laravel نفسه: المتعادلون بلا مُرجِّحٍ يخرجون بترتيب الخطّة، فتُترك واحدةً في النظامين
  const by = sort.sort ? `"${SORTS[sort.sort]}" ${sort.dir}` : 'reviews.id desc'
  const found = await rows(`select reviews.*, coalesce(customers.name, reviews.author_name) as display_author, customers.name as customer_name ${from} where ${where} order by ${by} limit ${page.size} offset ${page.offset}`, params)
  const related = async (sql: string, key: string) => new Map((await rows(sql, [found.map((r) => r[key]).filter((v) => v !== null)])).map((r) => [r.id, r]))
  const orders = await related('select id, number from orders where id = any($1)', 'order_id'), items = await related('select id, name, variant_name from order_items where id = any($1)', 'order_item_id')
  const goods = await related('select id, name from products where id = any($1) and deleted_at is null', 'product_id')
  const customers = await rows(`select id, name from customers where business_id = $1 and deleted_at is null order by name limit ${CUSTOMERS + 1}`, [bid])
  const products = await rows('select id, name from products where business_id = $1 and deleted_at is null order by name', [bid])
  const option = (r: Row) => ({ value: r.id, label: r.name })
  return {
    page: 'Admin/Marketing/Reviews',
    props: {
      reviews: found.map((r) => {
        const ofProduct = r.type === R.TYPE_PRODUCT
        const line = items.get(r.order_item_id), item = !line ? null : trim(line.variant_name ?? '') === '' ? (line.name ?? '') : `${line.name} — ${line.variant_name}`, good = goods.get(r.product_id)?.name ?? null
        return {
          id: r.id, author: falsy(r.customer_name) ? (falsy(r.author_name) ? c.t('زائر') : r.author_name) : r.customer_name, product: ofProduct ? (item ?? good) : good, kind: ofProduct ? R.TYPE_PRODUCT : R.TYPE_ORDER,
          order: orders.get(r.order_id)?.number ?? null, verified: ofProduct && r.order_id !== null && r.order_item_id !== null, rating: r.rating, comment: r.comment, status: r.status, reply: r.reply,
          replied_at: r.replied_at?.slice(0, 10) ?? null, at: r.created_at?.slice(0, 10) ?? null, byCustomer: r.order_id !== null,
        }
      }),
      pagination: meta(c, request, page, total, found.length), filters: { ...p.params, ...sort, ...only(request, ['q', 'status', 'rating', 'type']) }, period: await periodScreen(c, p), sorts: Object.keys(SORTS),
      products: products.map(option), customers: customers.slice(0, CUSTOMERS).map(option), customersCapped: customers.length > CUSTOMERS, summary: await summary(bid, p),
    },
  }
}
async function find(c: Ctx): Promise<Row> {
  const id = c.http.params.id
  const r = await row('select * from reviews where business_id = $1 and id = $2', [c.bid, idParam(id)])
  if (!r) throw modelNotFound('Review', id)
  return r
}
const about = (r: Row) => ({ subject_id: r.id, subject_type: 'review' })
export const store: Handler = async (c, request) => {
  const data = await request.validateSet(rules.store({ bid: c.bid }))
  await insert('reviews', { ...data, business_id: c.bid })
  await log(c, 'created', `سجّل تقييمًا بـ${str(data.rating)} نجوم`)
  return back({ msg: c.t('سُجّل التقييم معلَّقًا'), type: 'success' })
}
export const status: Handler = async (c, request) => {
  const r = await find(c), { status: to } = await request.validateSet(rules.status()), from = r.status
  await save('reviews', r, { status: to })
  await log(c, 'updated', `التقييم: من «${from}» إلى «${to}»`, about(r))
  const silent = to === PUBLISHED && trim(r.comment ?? '') === ''
  return back({ msg: silent ? c.t('نُشر — ونجومُه تُحتسب في المعدّل. ولا يظهر في قسم الآراء: لا تعليق فيه.') : c.t('صار التقييم :status', { status: to }), type: to === 'مرفوض' ? 'warning' : 'success' })
}
export const reply: Handler = async (c, request) => {
  const r = await find(c), data = await request.validateSet(rules.reply()), text = trim(str(data.reply))
  if (text === '') {
    await save('reviews', r, { reply: null, replied_at: null })
    await log(c, 'updated', 'حذف ردَّه على تقييم', about(r))
    return back({ msg: c.t('حُذف الردّ'), type: 'warning' })
  }
  await save('reviews', r, { reply: text, replied_at: nowText(), status: r.status === PENDING ? PUBLISHED : r.status })
  await log(c, 'updated', 'ردّ على تقييم', about(r))
  if (r.status === PUBLISHED && r.comment !== null && r.comment !== '') return back({ msg: c.t('نُشر الردّ'), type: 'success' })
  return back({
    msg: r.status !== PUBLISHED ? c.t('حُفظ الردّ — ولن يقرأه أحد: التقييم مرفوضٌ ومحجوب. انشره ليظهرا معًا.') : c.t('حُفظ الردّ — ولن يقرأه أحد: التقييم نجومٌ بلا كلام، ولا يُعرض في قسم الآراء إلا ما فيه تعليق.'),
    type: 'warning',
  })
}
export const destroy: Handler = async (c) => {
  const r = await find(c)
  await log(c, 'deleted', 'حذف تقييمًا', { subject_id: r.id })
  await exec('delete from reviews where id = $1', [r.id])
  return back({ msg: c.t('حُذف التقييم'), type: 'warning' })
}
