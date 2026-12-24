/**
 * T5A — شاشات قراءة المنتجات والمخزون والإضافات. قراءةٌ فقط: لا كتابة في أيّ حال (يُثبَت باختبار لقطة القاعدة).
 * كلّ ما لا يمكن توليده بأمانة يُردّ 501 «غير منقول» ولا يُختلق (انظر notPorted ولكلّ مسارٍ سببه).
 */
import { DIAGNOSTICS } from '../core/diagnostics.js'
import type { HttpContext } from '@adonisjs/core/http'
import { db, K } from '../t4/env.js'
import T4Controller, { guard, localeFor, renderShell } from './t4_controller.js'
import * as P from '../t4/permissions.js'
import { NotPorted } from '../t3/sale.js'
import { statusAt } from '../t5/round.js'
import { featureMap } from '../t5/plan.js'
import { normalizeQueryString, buildQuery, paginateMeta, phpInt, phpJson, phpTrim, resolvePage } from '../t5/php.js'
import { branchesRows, currentBranchId, inTransit, inventory } from '../t5/shared.js'
import { books } from '../t5/stock.js'
import { roundN } from '../t5/round.js'
import { ln } from '../t5/shared.js'
import { T5C } from '../t5/validate.js'
import { tr } from '../t5/lang.js'
import * as V from '../t5/product_view.js'

const STAMP_TZ = K.APP_TZ

/** TrimStrings: Str::trim يحذف المسافات ومحارف FEFF/200B/200E من الطرفين */
const laravelTrim = (s: string) => s.replace(/^[\s\uFEFF\u200B\u200E]+|[\s\uFEFF\u200B\u200E]+$/gu, '')

/** الاستعلام كأزواج مرتّبة (PHP يُبقي آخر قيمةٍ لمفتاحٍ مكرّر في موضعها الأوّل) — القيم كما تصلها بعد TrimStrings (للروابط) */
type Pairs = Array<[string, string | null]>
function queryPairs(ctx: HttpContext): Pairs {
  const out: Pairs = []
  for (const [k, v] of new URL(ctx.request.completeUrl(true)).searchParams) {
    const t = laravelTrim(v)
    const val = t === '' ? null : t
    const key = k.replace(/[. ]/g, '_') // parse_str
    const at = out.findIndex(([x]) => x === key)
    if (at >= 0) out[at][1] = val
    else out.push([key, val])
  }
  return out
}
/** قيمة مفتاح بعد TrimStrings وConvertEmptyStringsToNull: undefined حين لا يوجد أو يصير null */
const queryOf = (pairs: Pairs) => (k: string): string | undefined => pairs.find(([x]) => x === k)?.[1] ?? undefined
/** Request::only: المفاتيح الموجودة فقط، وقيمتها null إن كانت فارغة */
const only = (pairs: Pairs, keys: string[]) => Object.fromEntries(keys.filter((k) => pairs.some(([x]) => x === k)).map((k) => [k, queryOf(pairs)(k) ?? null]))

/** Search::term */
const searchTerm = (get: (k: string) => string | undefined) => phpTrim((get('q') ?? '').replaceAll('%', ''))
/** مصفوفة PHP الفارغة تُرمَّز [] لا {} */
const assoc = (o: Record<string, any>) => (Object.keys(o).length ? o : [])
const isNumeric = (v: any) => typeof v === 'number' || (typeof v === 'string' && /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/.test(v))
/** strcmp على بايتات UTF-8 (Collator غير متوفّر في PHP المرجعيّ المحلّيّ — انظر LARAVEL-DIFFERENCES) */
const strcmp = (a: string, b: string) => Math.sign(Buffer.compare(Buffer.from(a), Buffer.from(b)))
/**
 * مفتاح واحد لترتيب النصوص في InMemory::sort:
 *   collator (الافتراضيّ — يطابق الإنتاج: PHP فيه intl فيستعمل Collator('ar')) · bytes (يطابق Laravel المرجعيّ المحلّيّ بلا intl: strcmp).
 * عدّة الاختبار تضبط T5_SORT_ORDER=bytes صراحةً عند مقارنتها بالمرجع المحلّيّ.
 */
const SORT_MODE = process.env.T5_SORT_ORDER === 'bytes' ? 'bytes' : 'collator'
const arCollator = new Intl.Collator('ar')
const textCmp = (a: string, b: string) => (SORT_MODE === 'bytes' ? strcmp(a, b) : Math.sign(arCollator.compare(a, b)))
export const sortMode = () => SORT_MODE
const phpLower = (s: string) => s.toLowerCase()

function notPorted(ctx: HttpContext, why: string) {
  return ctx.response.status(501).header('X-T5-Not-Ported', encodeURIComponent(why)).send('T5: not ported — ' + why)
}

/** Request::expectsJson */
function expectsJson(ctx: HttpContext): boolean {
  const accept = (ctx.request.header('accept') ?? '').split(',')[0].split(';')[0].trim().toLowerCase()
  const ajax = ctx.request.header('x-requested-with')?.toLowerCase() === 'xmlhttprequest'
  const any = accept === '' || accept === '*/*' || accept === '*'
  return /[\/+]json$/.test(accept) || (ajax && !ctx.request.header('x-pjax') && any)
}
const jsonOut = (ctx: HttpContext, status: number, body: unknown) => (ctx.response.removeHeader('location'), ctx.response).status(status).header('content-type', 'application/json').send(phpJson(body))

/** حرّاس المجموعة ثمّ سياق الصفحة المشترك. لعميل JSON تُترجَم الرفوض إلى أشكال Laravel (غير المُنقَّحة: لا استثناء ولا مسار ملفّ) */
async function enter(ctx: HttpContext, routeName: string) {
  let g: any
  const json = expectsJson(ctx)
  try {
    g = await guard(ctx, routeName)
  } catch (err: any) {
    if (json && err?.status === 403) return { stop: jsonOut(ctx, 403, { message: String(err.message) }) }
    throw err
  }
  if ('stop' in g) {
    if (json && ctx.response.getStatus() === 302) {
      const to = String(ctx.response.getHeader('location') ?? '')
      if (new URL(to, 'http://x').pathname === '/') return { stop: jsonOut(ctx, 401, { message: 'Unauthenticated.' }) }
      if (to.endsWith('/subscription-expired')) return { stop: jsonOut(ctx, 403, { ok: false, blocked: 'subscription_expired', message: ((T5C as any).ACCESS[await localeFor(null, {})] ?? (T5C as any).ACCESS.ar).subscription_expired }) }
    }
    return { stop: g.stop }
  }
  if (Object.hasOwn(g.session, 'impersonator_id')) return { stop: notPorted(ctx, 'support session') }
  return { user: g.user, session: g.session, locale: await localeFor(g.user, g.session), bid: Number(g.user.business_id) }
}

async function page(ctx: HttpContext, e: { user: any; session: any }, component: string, props: Record<string, any>) {
  let planFeatures: Record<string, boolean>
  try {
    planFeatures = await featureMap(e.user.business)
  } catch (err) {
    if (err instanceof NotPorted) return notPorted(ctx, err.message)
    throw err
  }
  // Inertia\Response::getUrl: fullUrl() بالاستعلام المطبَّع (مفاتيح مرتّبة) لا كما كُتب
  const raw = ctx.request.url(true)
  const qs = raw.includes('?') ? normalizeQueryString(raw.slice(raw.indexOf('?'))) : ''
  if (qs === null) return notPorted(ctx, 'bracketed query keys (parse_str arrays)')
  const pathOnly = ctx.request.url(false)
  ;(ctx.request as any).url = (withQs?: boolean) => (withQs && qs ? pathOnly + '?' + qs : pathOnly)
  return renderShell(ctx, e.user, e.session, component, props, null, planFeatures)
}

/** InMemory::sort — مقارنة رقميّة إن كان الطرفان رقميَّين وإلّا strcmp؛ الفرز ثابت */
function inMemorySort<T>(rows: T[], get: (k: string) => string | undefined, keys: Record<string, (r: T) => any>): T[] {
  const key = get('sort') ?? ''
  if (!Object.hasOwn(keys, key)) return rows
  const value = keys[key]
  const dir = get('dir') === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const va = value(a), vb = value(b)
    const cmp = isNumeric(va) && isNumeric(vb) ? Math.sign(Number(va) - Number(vb)) : textCmp(String(va ?? ''), String(vb ?? ''))
    return cmp * dir
  })
}


/** Search::fold — مفرد: أحرف صغيرة، طيّ الهمزات والألف المقصورة والتاء المربوطة والأرقام الهنديّة، حذف التشكيل، ضمّ المسافات */
const FOLD_FROM = 'أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'
const FOLD_TO = 'اااايهوي01234567890123456789'
const DROP = [...Array.from({ length: 0x065f - 0x064b + 1 }, (_, i) => String.fromCodePoint(0x064b + i)), String.fromCodePoint(0x0670), String.fromCodePoint(0x0640)]
function foldWords(text: string): string {
  let t = text.toLowerCase()
  const from = [...FOLD_FROM], to = [...FOLD_TO]
  t = [...t].map((ch) => { const i = from.indexOf(ch); return i >= 0 ? to[i] : ch }).join('')
  for (const d of DROP) t = t.replaceAll(d, '')
  return t.replace(/\s+/gu, ' ')
}
/** Search::escape */
const like = (t: string) => t.replaceAll('!', '!!').replaceAll('%', '!%').replaceAll('_', '!_')
/** Search::folded لـpgsql */
const foldSql = (col: string) => `translate(${col}, '${FOLD_FROM}${DROP.join('')}', '${FOLD_TO}')`
/** عدد المعاملات التي يستعملها الشرط (الترتيب يضيف معاملات بعده فقط) */
const countBinds = (_c: string[], _b: any[], where: string) => { const m = [...where.matchAll(/\$(\d+)/g)].map((x) => Number(x[1])); return m.length ? Math.max(...m) : 1 }

const INV_STATUSES = ['متوفر', 'منخفض', 'نفد المخزون']
const INV_SORTS = ['name', 'qty', 'cost', 'value']

export default class T5aController {
  /** GET /admin/products/stock-feed — ProductController::stockFeed */
  async stockFeed(ctx: HttpContext) {
    const e = await enter(ctx, 'admin.products.stockFeed')
    if ('stop' in e) return e.stop
    const rows = (await db.query('select id, quantity, alert_qty, tracks_stock from products where business_id = $1 and deleted_at is null order by id', [e.bid])).rows
    const time = new Intl.DateTimeFormat('en-GB', { timeZone: STAMP_TZ, hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date())
    return ctx.response.status(200).header('content-type', 'application/json').send(phpJson({
      products: rows.map((p: any) => ({ id: Number(p.id), qty: Number(p.quantity), stock_status: statusAt(p.tracks_stock ?? true, Number(p.quantity), Number(p.alert_qty)) })),
      updated_at: time,
    }))
  }

  /** GET /admin/inventory — PageController::inventoryIndex */
  async inventoryIndex(ctx: HttpContext) {
    const e = await enter(ctx, 'admin.inventory.index')
    if ('stop' in e) return e.stop
    const pairs = queryPairs(ctx)
    const get = queryOf(pairs)
    const here = await currentBranchId(e.bid, e.session)
    const all = await inventory(e.bid, here, e.locale)

    // InventoryList::rows
    const term = searchTerm(get)
    const needle = phpLower(phpTrim(term))
    let rows = needle === '' ? all : all.filter((i: any) => phpLower(`${i.name} ${i.name_en ?? ''} ${i.sku ?? ''}`).includes(needle))
    const stock = get('stock') ?? ''
    const status = INV_STATUSES.includes(stock) ? stock : null
    if (status) rows = rows.filter((i: any) => i.status === status)
    rows = inMemorySort(rows, get, { name: (i: any) => i.name, qty: (i: any) => i.qty, cost: (i: any) => i.cost, value: (i: any) => i.value })

    // InMemory::page — (int) على النصّ، بلا سقف أعلى
    const perPage = 25
    const pageNo = Math.max(1, phpInt(get('page') ?? 1))
    const items = rows.slice((pageNo - 1) * perPage, pageNo * perPage)
    const path = ctx.request.completeUrl(false)
    const sort = get('sort')
    return page(ctx, e, 'Admin/Inventory/Index', {
      inventory: items,
      pagination: paginateMeta(rows.length, perPage, pageNo, items.length, path, pairs),
      filters: { q: term, stock: status, sort: sort !== undefined && INV_SORTS.includes(sort) ? sort : null, dir: get('dir') === 'asc' ? 'asc' : 'desc' },
      sorts: INV_SORTS,
      summary: { count: all.length, value: roundN(all.reduce((s: number, r: any) => s + r.value, 0), 3) },
      inTransit: await inTransit(e.bid).then((t) => ({ ...t, products: assoc(t.products) })),
      branches: await branchesRows(e.bid),
      currentBranchId: here,
    })
  }

  /** GET /admin/inventory/stocktake — InventoryController::stocktake */
  async stocktake(ctx: HttpContext) {
    const e = await enter(ctx, 'admin.inventory.stocktake')
    if ('stop' in e) return e.stop
    const here = await currentBranchId(e.bid, e.session)
    const bk = await books(db, e.bid)
    const items = (await inventory(e.bid, here, e.locale)).map((i: any) => ({ ...i, stock: assoc(bk[i.id] ?? {}) }))
    return page(ctx, e, 'Admin/Inventory/Stocktake', { items, branches: await branchesRows(e.bid), currentBranch: here })
  }

  /** GET /admin/inventory/adjustments — StockAdjustmentController::index */
  async adjustments(ctx: HttpContext) {
    const e = await enter(ctx, 'admin.inventory.adjustments')
    if ('stop' in e) return e.stop
    const pairs = queryPairs(ctx)
    const get = queryOf(pairs)
    const bid = e.bid

    // Ledger::ensureSystemAccounts: يكتب حساباتٍ ناقصة في طلب قراءة. هنا: إن كان الدفتر كاملًا لا شيء يُكتب (كما Laravel)، وإلّا لا نكتب ونردّ 501
    const keys = new Set((await db.query('select system_key from accounts where business_id = $1 and system_key is not null', [bid])).rows.map((r: any) => r.system_key))
    const have = (await db.query('select 1 from accounts where business_id = $1 limit 1', [bid])).rowCount
    if (!have || (T5C.CHART_KEYS as string[]).some((k) => !keys.has(k))) return notPorted(ctx, 'Ledger::ensureSystemAccounts would write the chart of accounts')

    // ReportingPeriod::fromQuery($q, 'all'): المنقول فقط «كل الفترات» (الافتراضيّ، range=all، period=all)
    const periodKey = get('period')
    const rangeKey = get('range')
    if (periodKey !== undefined && periodKey !== 'all') return notPorted(ctx, 'ReportingPeriod kinds other than all')
    if (periodKey === undefined && rangeKey !== undefined && ['today', 'week', 'month', 'year'].includes(rangeKey)) return notPorted(ctx, 'ReportingPeriod presets other than all')
    const byPeriod = periodKey === 'all'
    const t = (text: string) => tr(e.locale, text)
    const nowYear = Number(new Intl.DateTimeFormat('en-CA', { timeZone: STAMP_TZ, year: 'numeric' }).format(new Date()))
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: STAMP_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
    const sources: Array<[string, string, boolean]> = [
      ['orders', 'ordered_at', false], ['journal_entries', 'entry_date', false], ['expenses', 'spent_at', true], ['transactions', 'occurred_at', true],
      ['supplier_invoices', 'issued_at', false], ['bank_statement_lines', 'date', false], ['purchase_orders', 'ordered_at', false],
      ['stock_adjustments', 'adjusted_at', false], ['activity_logs', 'created_at', false], ['inventory_movements', 'created_at', false],
    ]
    let first: number | null = null
    for (const [table, col, soft] of sources) {
      const r = (await db.query(`select min(${col})::text as m from ${table} where business_id = $1${soft ? ' and deleted_at is null' : ''}`, [bid])).rows[0]?.m
      if (r) first = first === null ? Number(String(r).slice(0, 4)) : Math.min(first, Number(String(r).slice(0, 4)))
    }
    const firstYear = Math.max(1970, Math.min(first ?? nowYear, nowYear))
    const years: number[] = []
    for (let y = nowYear; y >= firstYear; y--) years.push(y)
    const params = byPeriod ? { period: 'all' } : { range: 'all' }
    const period = {
      kind: 'all', range: byPeriod ? null : 'all', label: t('كل الفترات'), params, from: null, to: null, live: !byPeriod, next_boundary: null,
      capabilities: { presets: T5C.RANGES, yesterday: true, previous_week: true, previous_month: true, previous_year: true, month: true, month_range: true, year: true, custom: true, all: true },
      years,
    }

    // الاستعلام
    const SORTS: Record<string, string> = { number: 'a.number', reason: 'a.reason', delta: 'a.quantity_delta', date: 'a.adjusted_at' }
    const binds: any[] = [bid]
    let where = 'a.business_id = $1'
    const term = searchTerm(get)
    if (term) {
      binds.push('%' + term + '%')
      where += ` and (a.number ilike $${binds.length} or a.notes ilike $${binds.length} or exists (select 1 from products px where px.id = a.product_id and px.deleted_at is null and px.name ilike $${binds.length}))`
    }
    const reason = get('reason')
    if (reason !== undefined && reason !== '0') { binds.push(reason); where += ` and a.reason = $${binds.length}` }
    const sortKey = get('sort')
    const dir = get('dir') === 'asc' ? 'asc' : 'desc'
    const order = sortKey !== undefined && Object.hasOwn(SORTS, sortKey) ? `${SORTS[sortKey]} ${dir}` : 'a.adjusted_at desc, a.id desc'
    const rawPer = pairs.find(([k]) => k === 'per_page')?.[1]
    let perPage = 20
    if (rawPer !== undefined && rawPer !== null && rawPer !== '' && isNumeric(rawPer)) { const asked = phpInt(rawPer); if (asked >= 1) perPage = Math.min(100, asked) }
    const pageNo = resolvePage(get('page'))
    const total = Number((await db.query(`select count(*) c from stock_adjustments a where ${where}`, binds)).rows[0].c)
    // الترتيب بعمودٍ يتكرّر (reason مثلًا) بلا كاسر تعادل في Laravel: ترتيب المتعادلين يقرّره المخطّط. نُبقي الاستعلام بشكل استعلام Laravel (select * … order by … limit … offset …) ثمّ نُغني الصفوف بمعرّفاتها
    const ordered = (await db.query(`select a.id from stock_adjustments a where ${where} order by ${order} limit ${perPage} offset ${(pageNo - 1) * perPage}`, binds)).rows.map((r: any) => Number(r.id))
    const detail = new Map<number, any>(
      (
        await db.query(
          `select a.id, a.number, a.quantity_delta, a.cost_at_time, a.reason, a.notes, to_char(a.adjusted_at, 'YYYY-MM-DD') as at,
                  p.name as pname, p.name_en as pname_en, p.sku as psku, u.name as uname, b.name as bname
             from stock_adjustments a
             left join products p on p.id = a.product_id and p.deleted_at is null
             left join users u on u.id = a.created_by and u.deleted_at is null
             left join branches b on b.id = a.branch_id and b.deleted_at is null
            where a.id = any($1)`,
          [ordered]
        )
      ).rows.map((r: any) => [Number(r.id), r])
    )
    const rows = ordered.map((id) => detail.get(id)!)
    const impact = (a: any) => roundN(roundN(Number(a.quantity_delta), 3) * roundN(Number(a.cost_at_time), 3), 3)
    const all = (await db.query('select quantity_delta, cost_at_time from stock_adjustments where business_id = $1', [bid])).rows
    const loss = all.filter((a: any) => Number(a.quantity_delta) < 0).reduce((s: number, a: any) => s + impact(a), 0)
    const gain = all.filter((a: any) => Number(a.quantity_delta) > 0).reduce((s: number, a: any) => s + impact(a), 0)
    const bk = await books(db, bid)
    const products = (await db.query('select id, name, sku, quantity, cost from products where business_id = $1 and deleted_at is null order by name', [bid])).rows
    return page(ctx, e, 'Admin/Inventory/Adjustments', {
      adjustments: rows.map((a: any) => ({
        id: Number(a.id), number: a.number, product: a.pname !== null ? ln(e.locale, a.pname, a.pname_en) : '—', sku: a.pname !== null ? a.psku : null, branch: a.bname,
        delta: roundN(Number(a.quantity_delta), 3), cost: roundN(Number(a.cost_at_time), 3), value: impact(a), reason: a.reason, notes: a.notes, author: a.uname, at: a.at,
      })),
      pagination: paginateMeta(total, perPage, pageNo, rows.length, ctx.request.completeUrl(false), pairs),
      filters: { ...only(pairs, ['q', 'reason']), sort: sortKey !== undefined && Object.hasOwn(SORTS, sortKey) ? sortKey : null, dir, ...params },
      period,
      sorts: Object.keys(SORTS),
      reasons: T5C.REASONS,
      branches: (await db.query('select id, name from branches where business_id = $1 and deleted_at is null order by id', [bid])).rows.map((b: any) => ({ id: Number(b.id), name: b.name })),
      currentBranchId: await currentBranchId(bid, e.session),
      products: products.map((p: any) => ({ value: Number(p.id), label: p.sku ? p.name + ' — ' + p.sku : p.name, quantity: Number(p.quantity), stock: assoc(bk[Number(p.id)] ?? {}), cost: Number(p.cost) })),
      summary: { count: all.length, loss: roundN(Math.abs(loss), 3), gain: roundN(gain, 3) },
      today,
    })
  }

  /** GET /admin/addons — AddonController::index (للمتجر بلا بوتيكات؛ ما سواه 501) */
  async addons(ctx: HttpContext) {
    const e = await enter(ctx, 'admin.addons.index')
    if ('stop' in e) return e.stop
    const bid = e.bid
    const biz = e.user.business
    if (Boolean(biz?.boutiques_enabled) || (await db.query('select 1 from boutiques where business_id = $1 limit 1', [bid])).rowCount) return notPorted(ctx, 'boutiques in the addons screen (Boutiques::options, BoutiqueDues, Vat)')
    if ((await db.query('select 1 from products where business_id = $1 and boutique_id is not null limit 1', [bid])).rowCount) return notPorted(ctx, 'boutique-owned stock items')
    const addons = (await db.query('select a.*, p.id as ip_id, p.name as ip_name, p.boutique_id as ip_boutique from addons a left join products p on p.id = a.inventory_product_id and p.deleted_at is null where a.business_id = $1 order by a.id', [bid])).rows
    const ownerIds = [...new Set(addons.filter((a: any) => a.product_id !== null).map((a: any) => Number(a.product_id)))]
    const owners = new Map<number, string>(ownerIds.length ? (await db.query('select id, name from products where business_id = $1 and deleted_at is null and id = any($2)', [bid, ownerIds])).rows.map((r: any) => [Number(r.id), r.name]) : [])
    const pa = (await db.query('select addon_id, product_id from product_addons where addon_id = any($1) order by sort_order, id', [addons.map((a: any) => Number(a.id))])).rows
    const each = (a: any) => (a.inventory_product_id ? (a.inventory_quantity === null ? 1 : Math.max(0, roundN(Number(a.inventory_quantity), 3))) : 0)
    const payload = addons.map((a: any) => {
      const scope = a.product_id !== null ? 'product' : a.scope === 'selected' ? 'selected' : 'all'
      return {
        value: Number(a.id), label: a.name, name_en: a.name_en, price: roundN(Number(a.price), 3), active: Boolean(a.active), pos_enabled: Boolean(a.pos_enabled ?? true), web_enabled: Boolean(a.web_enabled ?? false),
        private: a.product_id !== null, product_id: a.product_id === null ? null : Number(a.product_id), scope,
        inventory_product_id: a.inventory_product_id === null ? null : Number(a.inventory_product_id),
        inventory_quantity: a.inventory_product_id ? each(a) : null,
        ...(a.ip_id ? { source: 'stock', stock_name: a.ip_name, boutique_id: null, boutique_name: null, boutique_due: null } : { source: 'shop', stock_name: null, boutique_id: null, boutique_name: null, boutique_due: null }),
        product_ids: scope === 'selected' ? pa.filter((r: any) => Number(r.addon_id) === Number(a.id)).map((r: any) => Number(r.product_id)) : [],
        owner_name: a.product_id !== null ? owners.get(Number(a.product_id)) ?? null : null,
      }
    })
    const stock = (await db.query('select id, name, sku, quantity, price from products where business_id = $1 and deleted_at is null and id not in (select distinct product_id from recipe_items where business_id = $1) order by name', [bid])).rows
    const prods = (await db.query('select id, name, sku from products where business_id = $1 and deleted_at is null order by name', [bid])).rows
    return page(ctx, e, 'Admin/Addons/Index', {
      addons: payload,
      stockItems: stock.map((p: any) => ({ value: Number(p.id), label: p.sku ? p.name + ' — ' + p.sku : p.name, quantity: Number(p.quantity), boutique: false, boutique_id: null, boutique_name: null, price: roundN(Number(p.price), 3) })),
      products: prods.map((p: any) => ({ value: Number(p.id), label: p.sku ? p.name + ' — ' + p.sku : p.name })),
      boutiques: [],
      boutiqueLinks: { hosts: false, allowed: false, reason: null },
    })
  }

  /** GET /admin/products — ProductController::index عبر ProductsList */
  async productsIndex(ctx: HttpContext) {
    // T4: اختبار الشريط الجانبيّ يطلب صفحة الدخول بترويسة x-t4-passthrough — يبقى سلوك T4 كما كان (جسم Laravel الملتقَط)
    if (DIAGNOSTICS && ctx.request.header('x-t4-passthrough')) return new T4Controller().entry(ctx)
    const e = await enter(ctx, 'admin.products.index')
    if ('stop' in e) return e.stop
    const pairs = queryPairs(ctx)
    const get = queryOf(pairs)
    const bid = e.bid
    const biz = e.user.business
    const holds = Boolean(biz?.boutiques_enabled) || (await db.query('select 1 from boutiques where business_id = $1 limit 1', [bid])).rowCount! > 0
    const boutiques = holds
      ? (await db.query('select id, name, name_en, active from boutiques where business_id = $1 order by name, id', [bid])).rows.map((b: any) => ({ value: Number(b.id), label: e.locale === 'en' ? b.name_en || b.name : b.name, active: Boolean(b.active) }))
      : []

    // ما لا يُولَّد بأمانة: مسارات الصور، قاموس تعريب الأقسام، وعمود «راكد»، وآخر استيرادٍ يُرمَّز بتاريخ UTC
    const stockFilter = get('stock')
    if (stockFilter === 'راكد') return notPorted(ctx, 'stock filter «راكد» (order items lookup)')
    if ((await db.query("select 1 from products where business_id = $1 and deleted_at is null and image is not null and image <> '' limit 1", [bid])).rowCount) return notPorted(ctx, 'product images (ImageVariants / Storage::url)')
    if ((await db.query("select 1 from import_batches where business_id = $1 and type = 'products' and undone_at is null limit 1", [bid])).rowCount) return notPorted(ctx, 'last import batch (UTC ISO timestamp)')
    if (T5C.WEBSITE_SOLD_OUT_BUSINESSES.includes(bid) && (await db.query('select 1 from products where business_id = $1 and website_sold_out = true limit 1', [bid])).rowCount) return notPorted(ctx, 'website sold-out flag')
    if (e.locale === 'en') {
      const needs = await db.query("select 1 from categories where business_id = $1 and (name_en is null or name_en = '' or (name_en ~ '[\\u0600-\\u06FF]' and name_en !~ '[A-Za-z]')) limit 1", [bid])
      if (needs.rowCount) return notPorted(ctx, 'category names without an English name (Lexicon::translate)')
    }

    // الاستعلام: ListFilters::products ثمّ Sort::apply (والترتيب الافتراضيّ بـSearch::rank) ثمّ id تنازليًّا
    const binds: any[] = [bid]
    const conds = ['p.business_id = $1', 'p.deleted_at is null']
    const term = searchTerm(get)
    const fold = (text: string) => phpTrim(foldWords(text))
    const words = fold(term) === '' ? [] : fold(term).split(' ').slice(0, 8)
    for (const w of words) {
      binds.push('%' + like(w) + '%')
      conds.push('(' + ['name', 'name_en', 'sku', 'barcode'].map((c) => `${foldSql('p.' + c)} ilike $${binds.length} escape '!'`).join(' or ') + ')')
    }
    const category = get('category')
    if (category !== undefined && category !== '0') { binds.push(category); conds.push(`exists (select 1 from categories c where c.id = p.category_id and c.name = $${binds.length})`) }
    const status = get('status')
    if (status !== undefined) conds.push(status === 'active' ? 'p.active = true' : 'p.active = false')
    const boutiqueRaw = get('boutique')
    if (boutiqueRaw !== undefined && holds) {
      if (boutiqueRaw === 'own') conds.push('p.boutique_id is null')
      else if (/^[0-9]+$/.test(boutiqueRaw)) {
        const b = (await db.query('select id from boutiques where business_id = $1 and id = $2', [bid, boutiqueRaw])).rows[0]
        if (b) { binds.push(Number(b.id)); conds.push(`p.boutique_id = $${binds.length}`) }
      }
    }
    if (stockFilter && stockFilter !== '0') {
      if (['نفد المخزون', 'منخفض', 'متوفر'].includes(stockFilter)) conds.push('p.tracks_stock = true')
      if (stockFilter === 'نفد المخزون') conds.push('p.quantity <= 0')
      else if (stockFilter === 'منخفض') conds.push('p.quantity < p.alert_qty and p.quantity > 0')
      else if (stockFilter === 'متوفر') conds.push('p.quantity >= p.alert_qty')
    }
    const SORTS: Record<string, string> = { name: 'name', price: 'price', cost: 'cost', qty: 'quantity', active: 'active' }
    const sortKey = get('sort')
    const dir = get('dir') === 'asc' ? 'asc' : 'desc'
    let order: string
    if (sortKey !== undefined && Object.hasOwn(SORTS, sortKey)) order = `p.${SORTS[sortKey]} ${dir}, p.id desc`
    else {
      const folded = fold(term)
      if (folded === '') order = 'p.id desc'
      else {
        const exact = like(folded)
        const test = (cols: string[], pattern: string) => { const ph: string[] = []; for (const c of cols) { binds.push(pattern); ph.push(`${foldSql('p.' + c)} ilike $${binds.length} escape '!'`) } return '(' + ph.join(' or ') + ')' }
        const code = test(['sku', 'barcode'], exact)
        const name = test(['name', 'name_en'], exact)
        const start = test(['name', 'name_en'], exact + '%')
        order = `case when ${code} then 0 when ${name} then 1 when ${start} then 2 else 3 end, p.id desc`
      }
    }
    const perPage = 12
    const pageNo = resolvePage(get('page'))
    const where = conds.join(' and ')
    const total = Number((await db.query(`select count(*) c from products p where ${where}`, binds.slice(0, countBinds(conds, binds, where)))).rows[0].c)
    const rows = (
      await db.query(
        `select p.*, c.name as cat_name, c.name_en as cat_name_en, bq.name as bq_name, bq.name_en as bq_name_en
           from products p left join categories c on c.id = p.category_id left join boutiques bq on bq.id = p.boutique_id
          where ${where} order by ${order} limit ${perPage} offset ${(pageNo - 1) * perPage}`,
        binds
      )
    ).rows
    const catLabel = (name: string | null, en: string | null) => (e.locale === 'en' && en && !(/\p{Script=Arabic}/u.test(en) && !/[A-Za-z]/.test(en)) ? en : String(name ?? ''))
    const items = rows.map((p: any) => ({
      id: Number(p.id), name: p.name, cat: p.cat_name ?? '—', label: ln(e.locale, p.name, p.name_en),
      cat_label: p.cat_name !== null ? catLabel(p.cat_name, p.cat_name_en) : '—',
      price: roundN(Number(p.price), 3), cost: roundN(Number(p.cost), 3), qty: Number(p.quantity), sku: p.sku, barcode: p.barcode, image: '',
      stock_status: statusAt(p.tracks_stock ?? true, Number(p.quantity), Number(p.alert_qty)), active: Boolean(p.active),
      pos_enabled: Boolean(p.pos_enabled ?? true), published: Boolean(p.published ?? true), website_sold_out: false,
      alert: p.alert_qty === null ? null : Number(p.alert_qty), tax: p.tax === null ? 0 : Number(p.tax), discount: p.discount === null ? 0 : Number(p.discount),
      tracks_stock: Boolean(p.tracks_stock ?? true),
      ...(holds ? { boutique: p.bq_name !== null ? (e.locale === 'en' ? p.bq_name_en || p.bq_name : p.bq_name) : null } : {}),
    }))
    const cats = (await db.query('select c.*, (select count(*) from products x where x.category_id = c.id and x.deleted_at is null) as n from categories c where c.business_id = $1 order by c.id', [bid])).rows
    const color = (c: string | null) => (c && c.startsWith('#') ? c : (T5C.CATEGORY_COLORS[c ?? ''] ?? T5C.CATEGORY_COLORS.primary))
    const first = (await db.query('select id from branches where business_id = $1 and deleted_at is null order by id limit 1', [bid])).rows[0]?.id
    const cur = await currentBranchId(bid, e.session)
    return page(ctx, e, 'Admin/Products/Index', {
      products: items,
      mayAdjustStock: P.may(e.user, 'stock.adjust'),
      pagination: paginateMeta(total, perPage, pageNo, items.length, ctx.request.completeUrl(false), pairs),
      categories: cats.map((c: any) => ({ id: Number(c.id), name: c.name, name_en: c.name_en, label: catLabel(c.name, c.name_en), products: Number(c.n), icon: c.icon, color: color(c.color) })),
      filters: { ...only(pairs, ['q', 'category', 'status', 'stock', 'boutique']), sort: sortKey !== undefined && Object.hasOwn(SORTS, sortKey) ? sortKey : null, dir },
      boutiques,
      sorts: Object.keys(SORTS),
      branches: (await db.query('select id, name from branches where business_id = $1 and deleted_at is null order by id', [bid])).rows.map((b: any) => ({ id: Number(b.id), name: b.name })),
      currentBranchId: cur ?? (first === undefined ? null : Number(first)),
      lastImport: null,
    })
  }

  /** يلفّ قراءةً تحمل NotPorted (سبب مكتوب) فيردّ 501 بلا كتابة ولا تقريب */
  private async guarded(ctx: HttpContext, fn: () => Promise<any>) {
    try {
      return await fn()
    } catch (err) {
      if (err instanceof NotPorted) return notPorted(ctx, err.message)
      throw err
    }
  }

  /** GET /admin/products/create — PageController::productsCreate */
  async productsCreate(ctx: HttpContext) {
    const e = await enter(ctx, 'admin.products.create')
    if ('stop' in e) return e.stop
    return this.guarded(ctx, async () => {
      const { bid, locale, user } = e
      const biz = user.business
      const props = {
        categories: await V.categoriesProp(bid, locale),
        composition: await V.compositionBlank(bid, locale),
        websiteStatus: T5C.WEBSITE_SOLD_OUT_BUSINESSES.includes(bid) ? 'available' : null,
        boutiques: await V.boutiqueOptions(bid, biz, locale),
        addonsDisplay: await V.addonsDisplay(bid, user),
        addonBoutiqueLinks: await V.boutiqueLinks(bid, biz, locale),
        galleryMax: V.GALLERY_MAX,
        galleryLimits: V.galleryLimits(),
      }
      return page(ctx, e, 'Admin/Products/Create', props)
    })
  }

  /** GET /admin/products/{id} — PageController::productsShow */
  async productsShow(ctx: HttpContext) {
    const e = await enter(ctx, 'admin.products.show')
    if ('stop' in e) return e.stop
    const id = V.resolveId(String(ctx.params.id))
    if (id.kind === 'unported') return notPorted(ctx, 'non-decimal product id (shared with other Laravel routes / PHP numeric casts)')
    return this.guarded(ctx, async () => {
      const { bid, locale, user, session } = e
      const found = await V.productRow(bid, id.id, locale)
      if (!found) return ctx.response.abort('Not Found', 404)
      const { row: product } = found
      const cur = await V.currencyOf(bid, session)
      const hidden = P.productsOnly(user) && (await V.holdsBoutiques(bid, user.business))
      const margin = product.price - product.cost
      const marginPct = product.price > 0 ? roundN((margin / product.price) * 100, 0) : 0
      const pct = Object.is(marginPct, -0) ? '-0' : String(marginPct)
      const stats = [
        { label: tr(locale, 'الكمية المتوفرة'), value: V.trn(locale, ':n قطعة', product.qty), icon: 'package', color: 'primary' },
        hidden ? null : { label: tr(locale, 'إجمالي المبيعات'), value: V.trn(locale, ':n قطعة', await V.productSold(product.id)), icon: 'shopping-cart', color: 'success', hint: 'منذ البداية' },
        { label: tr(locale, 'سعر التكلفة'), value: V.money(locale, cur, product.cost), icon: 'wallet', color: 'info' },
        hidden ? null : { label: tr(locale, 'هامش الربح'), value: pct + '%', icon: 'trending-up', color: 'primary', trend: V.money(locale, cur, margin), up: true },
      ].filter((x) => x !== null)
      return page(ctx, e, 'Admin/Products/Show', {
        product,
        stats,
        movements: hidden ? null : await V.productMovements(bid, product.id, product.name),
        thumbs: [''],
        description: String(found.raw.description ?? ''),
        descriptionEn: String(found.raw.description_en ?? ''),
      })
    })
  }

  /** GET /admin/products/{id}/edit — PageController::productsEdit */
  async productsEdit(ctx: HttpContext) {
    const e = await enter(ctx, 'admin.products.edit')
    if ('stop' in e) return e.stop
    const id = V.resolveId(String(ctx.params.id))
    if (id.kind === 'unported') return notPorted(ctx, 'non-decimal product id (shared with other Laravel routes / PHP numeric casts)')
    return this.guarded(ctx, async () => {
      const { bid, locale, user } = e
      const found = await V.productRow(bid, id.id, locale)
      if (!found) return ctx.response.abort('Not Found', 404)
      const { row: product, raw } = found
      const biz = user.business
      const props = {
        product,
        mayAdjustStock: P.may(user, 'stock.adjust'),
        categories: await V.categoriesProp(bid, locale),
        description: String(raw.description ?? ''),
        descriptionEn: String(raw.description_en ?? ''),
        websiteStatus: T5C.WEBSITE_SOLD_OUT_BUSINESSES.includes(bid) ? (!raw.published ? 'hidden' : raw.website_sold_out ? 'sold_out' : 'available') : null,
        composition: await V.compositionPayload(bid, raw, locale),
        gallery: [{ id: null, url: '', main: true, placeholder: true }],
        galleryMax: V.GALLERY_MAX,
        galleryLimits: V.galleryLimits(),
        boutiques: await V.boutiqueOptions(bid, biz, locale),
        boutiqueId: raw.boutique_id ? Number(raw.boutique_id) : null,
        boutiqueParts: await V.boutiqueParts(bid, raw, locale),
        addonsDisplay: await V.addonsDisplay(bid, user),
        addonBoutiqueLinks: await V.boutiqueLinks(bid, biz, locale),
      }
      return page(ctx, e, 'Admin/Products/Edit', props)
    })
  }

  /** مسارات لا يُولَّد مضمونها بأمانة بعد — كلّ سبب مكتوب */
  async notYet(ctx: HttpContext) {
    const name = String(ctx.route?.name ?? '')
    const e = await enter(ctx, name)
    if ('stop' in e) return e.stop
    return notPorted(ctx, 'T5A: this screen needs unported sections (' + name + ')')
  }
}

// تُصدَّر للاختبار والتجميع
export { buildQuery, resolvePage }
