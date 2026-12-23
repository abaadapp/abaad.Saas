/**
 * C14 — ProductImportExportController: رفعُ ملفّ المنتجات، ومطابقةُ أعمدته، ومعاينتُه، وتطبيقُه دفعةً واحدة، والتراجعُ عن آخر دفعة.
 * الملفُّ يعيش في الجلسة بين الخطوات (ImportSession)؛ والكمّيّاتُ تكتب رفوفَها وقيودَها كحفظ المنتج، ويحمل سجلُّ الدفعة ما يلزم لردّها.
 */
import { now, stamp } from '../console/clock.js'
import { fit, LedgerRefused, post } from '../console/support/ledger.js'
import * as V from '../core/validation/generated/admin_product_import_export_controller.js'
import { isArr, jsonDecode, PhpArray, str, toJs, type PhpValue } from '../core/validation/php.js'
import { ValidationException, type LaravelRequest } from '../core/validation/index.js'
import { logActivity } from '../settings/activity.js'
import { limitCap, limitUsed } from '../settings/business.js'
import { back, routeUrl, type Ctx, type Handler, type Reply } from '../settings/http.js'
import { may } from '../settings/permissions.js'
import { amendSession } from '../settings/session.js'
import * as T5 from '../t5/stock.js'
import { analyze, cellText, columnsOf, detectColumns, FIELDS, norm, phpTrim, rowsOf, split, STATED_BY, type Index, type Payload, type Plan, type Planned, type World } from './support/import_plan.js'
import { all, create, exists, first, lockShop, NOW, phpFloat, phpInt, pool, refuse, run, save, transaction, value, type Q, type Row } from './support/db.js'
import { readSheet, Unreadable } from './support/sheet/index.js'
import * as Stock from './support/stock.js'

const KEY = 'product_import'
const EXTENSIONS = ['csv', 'xls', 'xlsx', 'xlsm'], MAX_ROWS = 2000
const toIndex = (c: Ctx, text: string, type: string, replace?: Record<string, unknown>): Reply => ({
  to: routeUrl('admin.products.index'), toast: { msg: c.t(text, replace), type },
})
const expired = (c: Ctx) => toIndex(c, 'انتهت الجلسة. أعد رفع الملف.', 'warning')
const toPreview = (): Reply => ({ to: routeUrl('admin.products.import.preview') })

// ───────── الجلسة ─────────
/** ImportSession::get — من صفّ الجلسة كما كتبه PHP، فلا يضيع عددٌ طويل؛ وما كان لغير صاحبه يُنسى */
async function stored(c: Ctx): Promise<Payload | null> {
  const raw = await value(pool(c), 'select payload from sessions where id = $1', [c.sid])
  const session = jsonDecode(Buffer.from(raw ?? '', 'base64').toString('utf8') || 'null')
  const p = isArr(session) ? session.get(KEY) : null
  if (!isArr(p)) return null
  if (phpInt(p.get('business_id')) !== c.bid || phpInt(p.get('user_id')) !== Number(c.user.id)) {
    await amendSession(c.sid, { forget: [KEY] })
    return null
  }
  const plain = (key: string) => toJs(p.get(key) ?? null)
  return {
    all: p.get('all') as PhpArray, has_header: plain('has_header'), index: plain('index'), branch_id: plain('branch_id'),
    options: plain('options'), file: plain('file'), truncated: plain('truncated'), sheets: plain('sheets'),
  }
}
const keep = (c: Ctx, p: Payload) => amendSession(c.sid, { put: { [KEY]: { business_id: c.bid, user_id: Number(c.user.id), ...p } } })
const optionsOf = (request: LaravelRequest) => ({
  prices_include_tax: request.boolean('prices_include_tax'),
  branch_mode: request.input('branch_mode') === 'columns' ? 'columns' : 'single',
})

export const upload: Handler = async (c, request) => {
  await request.validateSet(V.upload())
  const file = request.file('file')!
  if (!EXTENSIONS.includes(file.clientExtension().toLowerCase()))
    return back({ msg: `${c.t('صيغة غير مدعومة. المدعوم:')} ${EXTENSIONS.join('، ')}`, type: 'danger' })
  const asked = phpInt(request.input('branch_id'))
  const mine = asked !== 0 && (await exists(pool(c), 'select 1 from branches where business_id = $1 and id = $2 and deleted_at is null', [c.bid, asked]))
  const branch = mine ? asked : await Stock.activeBranch(c, pool(c))
  let sheet
  try {
    sheet = readSheet(file.bytes())
  } catch (e) {
    if (e instanceof Unreadable) return back({ msg: c.t('تعذّر قراءة الملف. تأكد أنه ملف صالح.'), type: 'danger' })
    throw e
  }
  const data = sheet.rows.filter((r) => r.some((v) => cellText(v) !== ''))
  if (!data.length) return back({ msg: c.t('الملف فارغ.'), type: 'warning' })
  const map = detectColumns(data[0])
  await keep(c, {
    all: PhpArray.list(data.slice(0, MAX_ROWS + 1).map((r) => PhpArray.list(r))),
    truncated: Math.max(0, data.length - (MAX_ROWS + 1)),
    has_header: map.isHeader, index: map.index, branch_id: branch, options: optionsOf(request),
    file: file.name, sheets: sheet.sheets,
  })
  return toPreview()
}
export const remap: Handler = async (c, request) => {
  const p = await stored(c)
  if (!p) return expired(c)
  await request.validateSet(V.remap())
  const width = Math.max(0, ...rowsOf(p).slice(0, 5).map((r) => r.length))
  const column = (field: string): number | null => {
    const v = request.input(`mapping.${field}`)
    const n = v === null || v === '' ? -1 : phpInt(isArr(v) ? v.size && 1 : v)
    return n < 0 || n >= width ? null : n
  }
  const index: Index = Object.fromEntries(Object.keys(FIELDS).map((f) => [f, column(f)]))
  await keep(c, { ...p, has_header: request.all.has('has_header') ? request.boolean('has_header') : p.has_header, index, options: optionsOf(request) })
  return toPreview()
}
export const cancel: Handler = async (c) => {
  await amendSession(c.sid, { forget: [KEY] })
  return toIndex(c, 'أُلغيت عملية الاستيراد', 'warning')
}

// ───────── المعاينة ─────────
async function world(c: Ctx): Promise<World> {
  const q = pool(c)
  const named = async (sql: string) => (await all(q, sql, [c.bid])).map((r) => ({ id: Number(r.id), name: String(r.name) }))
  const rate = await value(q, "select value from settings where business_id = $1 and key = 'vat_rate' limit 1", [c.bid])
  return {
    t: c.t,
    rate: rate === null ? 5 : phpFloat(rate),
    branches: await named('select id, name from branches where business_id = $1 and deleted_at is null'),
    categories: await named('select id, name from categories where business_id = $1'),
    products: (await all(q, 'select id, name, sku, barcode, quantity from products where business_id = $1 and deleted_at is null', [c.bid])).map((r) => ({
      id: Number(r.id), name: r.name, sku: r.sku, barcode: r.barcode, quantity: Number(r.quantity),
    })),
  }
}
/** مصفوفةُ PHP بمفاتيح أعداد: قائمةٌ متى تتابعت من الصفر، وإلّا كائن */
const keyed = <T>(entries: [number, T][]) =>
  entries.every(([k], i) => k === i) ? entries.map(([, v]) => v) : Object.fromEntries(entries)

export const preview: Handler = async (c) => {
  const p = await stored(c)
  if (!p) return toIndex(c, 'لا يوجد ملف للمعاينة. ارفع ملفًا أولًا.', 'warning')
  const w = await world(c)
  const plan = analyze(p, w)
  const { header, raw } = split(p)
  const count = (...s: string[]) => plan.rows.filter((r) => s.includes(r.status)).length
  const counts = { total: plan.rows.length, new: count('new'), update: count('update'), skip: count('invalid', 'dup_file') }
  const width = Math.max(header.length, ...raw.slice(0, 5).map((r) => r.length))
  const stated = (key: string) => plan.rows.some((r) => r.status === 'update' && r.stated[key]) || (key === 'quantity' && plan.branchColumns.length > 0)
  const branches = await all(pool(c), 'select id, name from branches where business_id = $1 and deleted_at is null order by id', [c.bid])
  return {
    page: 'Admin/Products/ImportPreview',
    props: {
      rows: plan.rows.map((r) => ({ ...r, branchQty: keyed(r.branchQty) })),
      counts,
      untouched: counts.update > 0 ? Object.keys(FIELDS).filter((k) => !stated(k)).map((k) => FIELDS[k]) : [],
      branchName: branches.find((b) => Number(b.id) === p.branch_id)?.name ?? null,
      newCategories: plan.newCategories,
      file: p.file,
      mayAdjustStock: may(c.user, 'stock.adjust'),
      fileColumns: Array.from({ length: width }, (_, i) => ({
        index: i,
        label: (header[i] ?? '') !== '' ? header[i] : `${c.t('العمود')} ${i + 1}`,
        sample: [...cellText(raw[0]?.[i])].slice(0, 24).join(''),
      })),
      mapping: p.index,
      fields: Object.entries(FIELDS).map(([key, label]) => ({ key, label })),
      options: p.options,
      hasHeader: p.has_header,
      branchColumns: keyed(plan.branchColumns),
      branchNames: keyed(branches.map((b) => [Number(b.id), b.name])),
      taxRate: w.rate,
      truncated: p.truncated,
      sheets: p.sheets.length > 1 ? p.sheets : [],
    },
  }
}

// ───────── التطبيق ─────────
type Undo = { created: number[]; created_categories: number[]; updated: Row[]; created_branch: Row[] }
type Batch = { added: number; updated: number; undo: Undo }
const noteText = (c: Ctx, text: string, file: string) => phpTrim(c.t(text) + (file !== '' ? `: ${file}` : ''))
/** قيمُ الصنف قبل التعديل كما يقرؤها النموذج (‎$product->only()‎) */
const readable = (p: Row, keys: string[]): Row =>
  Object.fromEntries(keys.map((k) => [k, ['category_id', 'quantity', 'alert_qty'].includes(k) && p[k] !== null ? Number(p[k]) : p[k]]))

/** تعديلُ الكمّيّة: لكلّ فرعٍ فرقُه، والإجماليُّ من الرفوف متى جاءت الأعمدةُ بالفروع */
async function moveStock(c: Ctx, tx: Q, plan: Plan, r: Planned, p: Row, old: number, branch: number | null, note: string) {
  if (!may(c.user, 'stock.adjust'))
    throw refuse(c, { file: c.t('الملف يغيّر كمية منتجات قائمة، وليس لديك صلاحية تسوية كمية المخزون. احذف عمود الكمية من الملف أو اطلب الصلاحية.') })
  await T5.ensureAllocated(tx, c.bid, p.id, old)
  const deltas: [number, number][] = [], movements: number[] = []
  for (const [at, qty] of allocation(r, branch)) {
    const delta = plan.branchColumns.length
      ? qty - phpInt(await value(tx, 'select quantity from branch_stocks where branch_id = $1 and product_id = $2', [at, p.id]))
      : r.quantity - old
    if (delta === 0) continue
    await Stock.refuseOverdraw(c, tx, at, p, delta, 'file')
    await T5.adjust(tx, c.bid, at, p.id, delta)
    const id = await Stock.note(c, tx, at, p, delta, Stock.MANUAL, { note })
    if (id !== null) movements.push(id)
    deltas.push([at, delta])
  }
  let quantity = r.quantity
  if (plan.branchColumns.length) {
    quantity = phpInt(await value(tx, 'select sum(quantity) from branch_stocks where product_id = $1', [p.id]))
    await save(tx, 'products', p, { quantity })
  }
  return { deltas, movements, quantity }
}
const allocation = (r: Planned, branch: number | null): [number, number][] =>
  r.branchQty.length ? r.branchQty : branch ? [[branch, r.quantity]] : []

async function importRows(c: Ctx, tx: Q, plan: Plan, p: Payload): Promise<Batch> {
  const undo: Undo = { created: [], created_categories: [], updated: [], created_branch: [] }
  const batch: Batch = { added: 0, updated: 0, undo }
  const note = noteText(c, 'استيراد ملف', p.file)
  await T5.lockShelves(tx, c.bid, plan.rows.filter((r) => r.status === 'update').map((r) => r.targetId))
  await lockShop(tx, c.bid)
  const made = new Map<string, number>()
  for (const r of plan.rows) {
    if (r.status !== 'new' && r.status !== 'update') continue
    let category = r.categoryId
    if (!category && r.category !== '') {
      const key = norm(r.category)
      if (!made.has(key)) {
        const row = await create(tx, 'categories', { business_id: c.bid, name: r.category })
        made.set(key, Number(row.id))
        undo.created_categories.push(Number(row.id))
      }
      category = made.get(key)!
    }
    const fields = columnsOf(r, category)
    if (r.status === 'new') {
      const row = await create(tx, 'products', { ...fields, business_id: c.bid, quantity: r.tracksStock ? r.quantity : 0, image: null })
      for (const [at, qty] of r.tracksStock ? allocation(r, p.branch_id) : []) {
        await T5.adjust(tx, c.bid, at, row.id, qty)
        await Stock.note(c, tx, at, row, qty, Stock.OPENING, { note })
        undo.created_branch.push({ product_id: Number(row.id), branch_id: at, qty })
      }
      undo.created.push(Number(row.id))
      batch.added++
      continue
    }
    const product = await first(tx, 'select * from products where business_id = $1 and id = $2 and deleted_at is null', [c.bid, r.targetId])
    if (!product) continue
    // ما لا يذكره الملفّ لا يُمسّ
    for (const [column, field] of Object.entries(STATED_BY)) if (!r.stated[field]) delete fields[column]
    const before = readable(product, [...Object.keys(fields), 'quantity'])
    const old = Number(product.quantity)
    const counts = r.stated.quantity && (fields.tracks_stock ?? product.tracks_stock)
    const row = await save(tx, 'products', product, counts ? { ...fields, quantity: r.quantity } : fields)
    const moved = counts && r.quantity !== old ? await moveStock(c, tx, plan, r, row, old, p.branch_id, note) : null
    undo.updated.push({
      id: Number(row.id), before, deltas: keyed(moved?.deltas ?? []),
      moved: counts ? (moved?.quantity ?? r.quantity) - old : 0, movements: moved?.movements ?? [],
    })
    batch.updated++
  }
  if (batch.added || batch.updated)
    await create(tx, 'import_batches', {
      business_id: c.bid, user_id: c.user.id, type: 'products', file: p.file, added: batch.added, updated: batch.updated, payload: JSON.stringify(undo),
    })
  return batch
}
export const confirm: Handler = async (c) => {
  const p = await stored(c)
  if (!p) return expired(c)
  const plan = analyze(p, await world(c))
  const incoming = plan.rows.filter((r) => r.status === 'new').length
  const cap = limitCap(c.shop, 'products')
  if (cap !== null && (await limitUsed(pool(c), c.bid, 'products')) + incoming > cap)
    return back({ msg: c.t('الملف يتجاوز حدّ باقة «:plan»: :cap منتجًا. رقِّ الباقة أو احذف أصنافًا.', { plan: c.shop.plan!.name, cap }), type: 'danger' })
  let batch: Batch
  try {
    batch = await transaction(c, (tx) => importRows(c, tx, plan, p))
  } catch (e) {
    if (e instanceof ValidationException) return back({ msg: Object.values(e.errors).flat()[0], type: 'danger' })
    throw e
  }
  await amendSession(c.sid, { forget: [KEY] })
  const { added, updated } = batch
  await logActivity(pool(c), c, 'updated', `استيراد المنتجات من ملف: ${p.file} — أُضيف ${added}، حُدِّث ${updated}`)
  return toIndex(c, 'تم الاستيراد: أُضيف :added منتجًا وحُدِّث :updated', 'success', { added, updated })
}

// ───────── التراجع ─────────
/** Ledger::reverse — قيدٌ معاكس يحمل مرجعَ الأصل، والأصلُ يُختم معكوسًا */
async function reverse(c: Ctx, tx: Q, entryId: unknown, reason: string): Promise<void> {
  const original = await first(tx, 'select * from journal_entries where id = $1 for update', [entryId])
  if (!original || original.reversed_at) return
  const rows = await all(tx, 'select l.debit, l.credit, l.memo, l.account_id from journal_lines l where l.journal_entry_id = $1 order by l.id', [original.id])
  if (rows.length < 2) return
  const accounts = new Map((await all(tx, 'select * from accounts where id = any($1::bigint[])', [rows.map((l) => l.account_id)])).map((a) => [a.id, a]))
  const tail = reason ? ` — ${reason}` : ''
  const source = original.sourceable_id === null ? null : { type: original.sourceable_type, id: Number(original.sourceable_id), business_id: c.bid }
  const made = await post(Stock.ledgerOn(c, tx), {
    bid: c.bid,
    description: fit(fit(c.t('عكس: ') + original.description, Math.max(0, 255 - [...tail].length)) + tail),
    lines: rows.map((l) => ({ account: accounts.get(l.account_id)!, debit: Number(l.credit), credit: Number(l.debit), memo: l.memo })),
    date: now(), source: fit(c.t('عكس ') + original.source, 30), branchId: original.branch_id, userId: Number(c.user.id), from: source, unwinding: true,
  })
  await run(tx, 'update journal_entries set reverses_id = $2, updated_at = $3 where id = $1', [made.id, original.id, stamp()])
  await run(tx, 'update journal_entries set reversed_at = $2, updated_at = $2 where id = $1', [original.id, stamp()])
}
async function reverseEntriesOf(c: Ctx, tx: Q, movements: unknown[], reason: string): Promise<void> {
  const chosen = movements.map(phpInt).filter(Boolean)
  if (!chosen.length) return
  const entries = await all(tx, "select id from journal_entries where business_id = $1 and sourceable_type = 'App\\Models\\InventoryMovement' and sourceable_id = any($2::bigint[]) and reversed_at is null and reverses_id is null order by id", [c.bid, chosen])
  for (const e of entries) await reverse(c, tx, e.id, reason)
}
const shelvesOf = (u: Row): [number, number][] => Object.entries(u.deltas ?? {}).map(([k, v]) => [Number(k), phpInt(v)])
const movedStock = (u: Row) => phpInt(u.moved) !== 0 || shelvesOf(u).some(([, d]) => d !== 0)

async function giveBack(c: Ctx, tx: Q, u: Row, reason: string): Promise<boolean> {
  const found = await first(tx, 'select * from products where business_id = $1 and id = $2 and deleted_at is null', [c.bid, u.id])
  if (!found) return false
  const { quantity: _, ...before } = u.before
  let product = await save(tx, 'products', found, before)
  const moved = phpInt(u.moved ?? shelvesOf(u).reduce((n, [, d]) => n + d, 0))
  if (moved !== 0) product = (await first(tx, `update products set quantity = quantity - $2, updated_at = ${NOW} where id = $1 returning *`, [product.id, moved]))!
  const exact = Object.hasOwn(u, 'movements')
  if (exact) await reverseEntriesOf(c, tx, Object.values(u.movements ?? []), reason)
  for (const [branch, delta] of shelvesOf(u)) {
    await T5.adjust(tx, c.bid, branch, product.id, -delta)
    await Stock.note(c, tx, branch, product, -delta, Stock.MANUAL, { note: reason, post: !exact })
  }
  return true
}
/** صنفٌ أنشأه الملفّ: يُمحى ما لم يُبَع أو تتحرّك بضاعتُه بعده. يعيد اسمَه إن بقي */
async function removeCreated(c: Ctx, tx: Q, id: number, reason: string): Promise<'gone' | 'removed' | { kept: string }> {
  const product = await first(tx, 'select * from products where business_id = $1 and id = $2 and deleted_at is null', [c.bid, id])
  if (!product) return 'gone'
  const sold = await exists(tx, 'select 1 where exists (select 1 from order_items where product_id = $1) or exists (select 1 from boutique_component_dues where product_id = $1)', [id])
  const movements = await all(tx, 'select id, type from inventory_movements where business_id = $1 and product_id = $2', [c.bid, id])
  if (sold || movements.some((m) => m.type !== Stock.OPENING)) return { kept: product.name }
  await reverseEntriesOf(c, tx, movements.map((m) => m.id), reason)
  await run(tx, 'delete from branch_stocks where product_id = $1', [id])
  await run(tx, 'delete from products where id = $1', [id])
  return 'removed'
}
async function unwind(c: Ctx, tx: Q, batchId: unknown, payload: Row) {
  const updated: Row[] = Object.values(payload.updated ?? []), created = (Object.values(payload.created ?? []) as unknown[]).map(phpInt)
  await T5.lockShelves(tx, c.bid, [...updated.map((u) => u.id), ...created])
  await lockShop(tx, c.bid)
  const batch = await first(tx, 'select * from import_batches where id = $1', [batchId])
  if (!batch || batch.undone_at) return null
  for (const u of updated)
    if (!Object.hasOwn(u, 'movements') && shelvesOf(u).some(([, d]) => d !== 0) && (await exists(tx, 'select 1 from products where business_id = $1 and id = $2 and deleted_at is null', [c.bid, u.id])))
      throw new LedgerRefused(c.t('هذا الاستيراد أقدم من تسجيل قيوده، فلا يمكن تحديد المبالغ التي قُيّدت يومها بيقين. تراجع عنه يدويًّا بتسوية مخزونٍ مراجَعة، أو راجع الدعم.'))
  const reason = noteText(c, 'تراجع عن استيراد', str((payload.file ?? '') as PhpValue))
  let removed = 0, restored = 0
  const blocked: string[] = []
  for (const u of updated) if (await giveBack(c, tx, u, reason)) restored++
  for (const id of created) {
    const out = await removeCreated(c, tx, id, reason)
    if (out === 'removed') removed++
    else if (out !== 'gone') blocked.push(out.kept)
  }
  for (const id of Object.values(payload.created_categories ?? []))
    await run(tx, 'delete from categories where business_id = $1 and id = $2 and not exists (select 1 from products where category_id = $2 and deleted_at is null)', [c.bid, id])
  await run(tx, `update import_batches set undone_at = ${NOW}, updated_at = ${NOW} where id = $1`, [batch.id])
  return { removed, restored, blocked }
}
export const undo: Handler = async (c) => {
  const batch = await first(pool(c), "select * from import_batches where business_id = $1 and type = 'products' and undone_at is null order by id desc limit 1", [c.bid])
  if (!batch) return back({ msg: c.t('لا يوجد استيراد يمكن التراجع عنه.'), type: 'warning' })
  const payload: Row = batch.payload ?? {}
  if ((Object.values(payload.updated ?? []) as Row[]).some(movedStock) && !may(c.user, 'stock.adjust'))
    return back({ msg: c.t('التراجع يعيد كميات منتجات قائمة، وليس لديك صلاحية تسوية كمية المخزون.'), type: 'danger' })
  let done
  try {
    done = await transaction(c, (tx) => unwind(c, tx, batch.id, payload))
  } catch (e) {
    if (e instanceof LedgerRefused) return back({ msg: c.t('تعذّر التراجع، ولم يتغيّر شيء: ') + e.message, type: 'danger' })
    throw e
  }
  if (done === null) return toIndex(c, 'هذا الاستيراد أُلغي من قبل.', 'warning')
  const { removed, restored, blocked } = done
  await logActivity(pool(c), c, 'updated', `تراجع عن استيراد المنتجات: ${batch.file} — حُذف ${removed}، أُعيد ${restored}`)
  let msg = c.t('تم التراجع: حُذف :removed منتجًا وأُعيد :restored', { removed, restored })
  if (blocked.length) msg += ` · ${c.t('بقي :n لوجود مبيعات عليه:', { n: blocked.length })} ${blocked.slice(0, 3).join('، ')}`
  return { to: routeUrl('admin.products.index'), toast: { msg, type: blocked.length ? 'warning' : 'success' } }
}
