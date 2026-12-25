/**
 * C13 — شاشاتُ المخزون والإضافات: PageController::inventoryIndex، وInventoryController::stocktake، وStockAdjustmentController::index، وAddonController::index.
 * كانت في t5a_controller وتردّ 501 لجلسة الدعم، ولمرشّح الفترة، ولمتجرٍ فيه بوتيك، ولرابطٍ فيه أقواس؛ وهنا خلف باب القسم وبخدماته بلا استثناء.
 */
import { isArr, str, toJs, type PhpValue } from '../core/validation/php.js'
import type { LaravelRequest } from '../core/validation/index.js'
import { ensureSystemAccounts } from '../console/support/ledger.js'
import { screenOf } from '../purchases/period.js'
import { perPage } from '../purchases/http.js'
import { ln } from '../reports/context.js'
import { sorted } from '../reports/lists.js'
import { Period } from '../reports/period.js'
import { compile } from '../reports/sql.js'
import type { Ctx, Handler } from '../settings/http.js'
import { paginateMeta, resolvePage, phpInt } from '../t5/php.js'
import { boutiqueLinks, boutiqueOptions, productOptions, stockItemOptions } from '../t5/product_view.js'
import { roundN } from '../t5/round.js'
import { branchesRows, currentBranchId, inTransit, inventory } from '../t5/shared.js'
import { books } from '../t5/stock.js'
import { C as T5B } from '../t5b/kit.js'
import { queryOf, reportCtx } from '../website/base.js'
import { addonPayloads } from './support/catalog.js'
import { all, pool, transaction, value, type Row } from './support/db.js'
import { queryText } from './support/list.js'
import { queryPairs } from './support/query.js'
import { ledgerOn } from './support/stock.js'

const phpTrim = (s: string) => s.replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')
/** Search::term */
const termOf = (request: LaravelRequest) => phpTrim(queryText(request, 'q').replaceAll('%', ''))
const pageOf = (request: LaravelRequest) => request.input('page')
/** مصفوفةُ PHP الفارغة تُرمَّز ‎[]‎ */
const assoc = (o: Row) => (Object.keys(o).length ? o : [])
const direction = (request: LaravelRequest) => (request.input('dir') === 'asc' ? 'asc' : 'desc')
const path = (c: Ctx) => c.http.request.completeUrl(false)

const STATUSES = ['متوفر', 'منخفض', 'نفد المخزون'], INVENTORY_SORTS = ['name', 'qty', 'cost', 'value'], INVENTORY_PAGE = 25
export const inventoryIndex: Handler = async (c, request) => {
  const here = await currentBranchId(c.bid, c.session)
  const every: Row[] = await inventory(c.bid, here, c.locale)
  const term = termOf(request), needle = term.toLowerCase(), stock = queryText(request, 'stock'), sort = queryText(request, 'sort')
  const status = STATUSES.includes(stock) ? stock : null
  const rows = sorted(
    every.filter((i) => (needle === '' || `${i.name} ${i.name_en ?? ''} ${i.sku ?? ''}`.toLowerCase().includes(needle)) && (status === null || i.status === status)),
    { sort, dir: direction(request) },
    { name: (i) => i.name, qty: (i) => i.qty, cost: (i) => i.cost, value: (i) => i.value }
  )
  const raw = pageOf(request)
  const page = Math.max(1, phpInt(raw === null ? 1 : str(raw)))
  const items = rows.slice((page - 1) * INVENTORY_PAGE, page * INVENTORY_PAGE)
  const transit = await inTransit(c.bid)
  return {
    page: 'Admin/Inventory/Index',
    props: {
      inventory: items,
      pagination: paginateMeta(rows.length, INVENTORY_PAGE, page, items.length, path(c), queryPairs(request)),
      filters: { q: term, stock: status, sort: INVENTORY_SORTS.includes(sort) ? sort : null, dir: direction(request) },
      sorts: INVENTORY_SORTS,
      summary: { count: every.length, value: roundN(every.reduce((s, r) => s + r.value, 0), 3) },
      inTransit: { ...transit, products: assoc(transit.products) },
      branches: await branchesRows(c.bid),
      currentBranchId: here,
    },
  }
}

export const stocktake: Handler = async (c) => {
  const here = await currentBranchId(c.bid, c.session), shelf = await books(pool(c) as any, c.bid)
  const items = (await inventory(c.bid, here, c.locale)).map((i: Row) => ({ ...i, stock: assoc(shelf[i.id] ?? {}) }))
  return { page: 'Admin/Inventory/Stocktake', props: { items, branches: await branchesRows(c.bid), currentBranch: here } }
}

const SORTS: Record<string, string> = { number: 'a.number', reason: 'a.reason', delta: 'a.quantity_delta', date: 'a.adjusted_at' }
export const adjustments: Handler = async (c, request) => {
  await transaction(c, (tx) => ensureSystemAccounts(ledgerOn(c, tx), c.bid))
  const reader = reportCtx(c)
  const period = Period.fromQuery({ now: reader.now, locale: reader.locale }, queryOf(request), 'all')
  const params: unknown[] = [c.bid], bind = (v: unknown) => `$${params.push(v)}`
  const bound = compile(period.bound('a.adjusted_at'))
  const within = bound.text.replace(/\$(\d+)/g, (_, n) => `$${Number(n) + 1}`)
  params.push(...bound.values)
  const every = await all(pool(c), `select a.quantity_delta, a.cost_at_time from stock_adjustments a where a.business_id = $1${within}`, params)

  let where = `a.business_id = $1${within}`
  // ‎where('reason', $array)‎ يربط أوّلَ قيمةٍ فيها
  const asked = request.input('reason'), given = isArr(asked) ? (asked.values()[0] as PhpValue) : asked
  const term = termOf(request), reason = given === null || given === undefined ? '' : str(given), sort = queryText(request, 'sort')
  if (term !== '' && term !== '0') {
    const like = bind(`%${term}%`)
    where += ` and (a.number ilike ${like} or a.notes ilike ${like} or exists (select 1 from products px where px.id = a.product_id and px.deleted_at is null and px.name ilike ${like}))`
  }
  if (reason !== '' && reason !== '0') where += ` and a.reason = ${bind(reason)}`
  const order = Object.hasOwn(SORTS, sort) ? `${SORTS[sort]} ${direction(request)}` : 'a.adjusted_at desc, a.id desc'
  const per = perPage(request, 20), raw = pageOf(request), page = resolvePage(raw === null ? undefined : str(raw))
  const total = Number(await value(pool(c), `select count(*) from stock_adjustments a where ${where}`, params))
  // المتعادلون في عمود الترتيب يرتّبهم المخطّط في Laravel: الاستعلامُ بشكل استعلامه، ثمّ تُغنى صفوفُه بمعرّفاتها
  const ids = (await all(pool(c), `select a.id from stock_adjustments a where ${where} order by ${order} limit ${per} offset ${(page - 1) * per}`, params)).map((r) => Number(r.id))
  const detail = new Map(
    (
      await all(
        pool(c),
        `select a.*, to_char(a.adjusted_at, 'YYYY-MM-DD') as at, p.name as pname, p.name_en as pname_en, p.sku as psku, u.name as uname, b.name as bname
           from stock_adjustments a left join products p on p.id = a.product_id and p.deleted_at is null
           left join users u on u.id = a.created_by and u.deleted_at is null left join branches b on b.id = a.branch_id and b.deleted_at is null
          where a.id = any($1::bigint[])`,
        [ids]
      )
    ).map((r) => [Number(r.id), r])
  )
  const rows = ids.map((id) => detail.get(id)!)
  const impact = (a: Row) => roundN(Number(a.quantity_delta) * Number(a.cost_at_time), 3)
  const sum = (side: (n: number) => boolean) => every.filter((a) => side(Number(a.quantity_delta))).reduce((s, a) => s + impact(a), 0)
  const shelf = await books(pool(c) as any, c.bid)
  const products = await all(pool(c), 'select id, name, sku, quantity, cost from products where business_id = $1 and deleted_at is null order by name', [c.bid])
  const only = Object.fromEntries(['q', 'reason'].filter((k) => request.all.has(k)).map((k) => [k, toJs(request.input(k))]))
  return {
    page: 'Admin/Inventory/Adjustments',
    props: {
      adjustments: rows.map((a) => ({
        id: Number(a.id), number: a.number, product: a.pname === null ? '—' : ln(reader.locale, a.pname, a.pname_en), sku: a.psku, branch: a.bname,
        delta: Number(a.quantity_delta), cost: Number(a.cost_at_time), value: impact(a), reason: a.reason, notes: a.notes, author: a.uname, at: a.at,
      })),
      pagination: paginateMeta(total, per, page, rows.length, path(c), queryPairs(request)),
      filters: { ...only, sort: Object.hasOwn(SORTS, sort) ? sort : null, dir: direction(request), ...period.params },
      period: await screenOf(period, reader),
      sorts: Object.keys(SORTS),
      reasons: T5B.REASONS,
      branches: (await all(pool(c), 'select id, name from branches where business_id = $1 and deleted_at is null order by id', [c.bid])).map((b) => ({ id: Number(b.id), name: b.name })),
      currentBranchId: await currentBranchId(c.bid, c.session),
      products: products.map((p) => ({
        value: Number(p.id), label: p.sku && p.sku !== '0' ? `${p.name} — ${p.sku}` : p.name, quantity: Number(p.quantity), stock: assoc(shelf[Number(p.id)] ?? {}), cost: Number(p.cost),
      })),
      summary: { count: every.length, loss: roundN(Math.abs(sum((n) => n < 0)), 3), gain: roundN(sum((n) => n > 0), 3) },
      today: await value(pool(c), "select to_char(now() at time zone 'Asia/Muscat', 'YYYY-MM-DD')"),
    },
  }
}

export const addonsIndex: Handler = async (c) => {
  const own = (await all(pool(c), 'select id from addons where business_id = $1 order by id', [c.bid])).map((a) => a.id)
  const addons = await addonPayloads(pool(c), c.locale, own)
  const owners = new Map(
    (await all(pool(c), 'select id, name from products where business_id = $1 and deleted_at is null and id = any($2::bigint[])', [c.bid, addons.map((a) => a.product_id).filter((x) => x !== null)])).map((p) => [Number(p.id), p.name])
  )
  return {
    page: 'Admin/Addons/Index',
    props: {
      addons: addons.map((a) => ({ ...a, owner_name: a.product_id === null ? null : (owners.get(a.product_id) ?? null) })),
      stockItems: await stockItemOptions(c.bid, c.locale),
      products: await productOptions(c.bid),
      boutiques: await boutiqueOptions(c.bid, c.shop.business, c.locale),
      boutiqueLinks: await boutiqueLinks(c.bid, c.shop.business, c.locale),
    },
  }
}
