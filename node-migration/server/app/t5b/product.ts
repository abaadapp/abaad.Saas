/**
 * T5B — المنتج بلا صور ولا وصفات ولا مقاسات، منقولًا من ProductController:
 *   POST   /admin/products              store    (إنشاءٌ + رصيدٌ افتتاحيّ بقيدٍ مدين inventory دائن capital)
 *   PUT    /admin/products/:id          update   (تعديلٌ + تسويةُ الكمّيّة على الفرع النشط بقيد التعديل اليدويّ)
 *   PATCH  /admin/products/:id/quick    quickUpdate
 *   POST   /admin/products/:id/toggle   toggle
 *   DELETE /admin/products/:id          destroy  (حذفٌ ناعم؛ صنفٌ له رصيد يحتاج ack_stock)
 * يبقى 501 بلا كتابة: صور (image/images)، مسوّدة تركيب (composition)، ربطٌ ببوتيك (boutique_id أو صنفٌ مرتبطٌ ببوتيك)، متجرٌ بكرت هديّة، اتّفاقٌ/إضافاتٌ في الباقة.
 * ملاحظاتٌ على Laravel (LARAVEL-DIFFERENCES): رمز المنتج والباركود المولَّدان عشوائيّان (يُقارَنان بالقالب)؛ تعديلٌ بلا حقل quantity يجعله 0 (`$data['quantity'] ?? 0`).
 */
import type { HttpContext } from '@adonisjs/core/http'
import { db, laravelBase } from '../t4/env.js'
import * as T5 from '../t5/stock.js'
import * as Plan from '../t5/plan.js'
import { currentBranchId } from '../t5/shared.js'
import { T5C } from '../t5/validate.js'
import { may } from '../t4/permissions.js'
import { STAMP } from '../t3/sale.js'
import { float14, round3 } from '../t3/money.js'
import { Bad, C, ClosedPeriod, enter, fill, NotPorted, notPorted, nowStamp, one, recordLoss, rules, tx, type Entry, type Q } from './kit.js'

const WEBSITE_SOLD_OUT: number[] = (T5C.WEBSITE_SOLD_OUT_BUSINESSES ?? []).map(Number)
const f = (v: any): number => { const n = Number.parseFloat(String(v ?? 0)); return Number.isNaN(n) ? 0 : n }
const intOf = (v: any) => Math.trunc(Number(String(v).trim()))
/** Request::boolean — FILTER_VALIDATE_BOOLEAN */
const phpBool = (v: any) => (v === true || (typeof v === 'string' && ['1', 'true', 'on', 'yes'].includes(v.toLowerCase())) || v === 1)
/** (string) في PHP لقيمةٍ مُدخَلة */
const phpStr = (v: any) => (v === null || v === undefined ? '' : typeof v === 'number' ? (Number.isInteger(v) ? String(v) : float14(v)) : v === true ? '1' : v === false ? '' : String(v))

type Col = 'text' | 'int' | 'bool' | 'dec3' | 'num'
const COLS: Record<string, Col> = {
  name: 'text', name_en: 'text', description: 'text', description_en: 'text', sku: 'text', barcode: 'text', category_id: 'int', boutique_id: 'int',
  price: 'dec3', cost: 'dec3', quantity: 'int', alert_qty: 'int', tax: 'num', discount: 'num',
  tracks_stock: 'bool', active: 'bool', published: 'bool', pos_enabled: 'bool', website_sold_out: 'bool', description_web_enabled: 'bool', description_pos_enabled: 'bool',
}
const SQLT: Record<Col, string> = { text: 'text', int: 'bigint', bool: 'boolean', dec3: 'numeric', num: 'numeric' }
const sqlVal = (col: string, v: any) => (v === null || v === undefined ? null : COLS[col] === 'bool' ? (v ? 'true' : 'false') : COLS[col] === 'dec3' || COLS[col] === 'num' || COLS[col] === 'int' ? phpStr(v).trim() : String(v))

/** Model::isDirty لقيمةٍ واحدة — originalIsEquivalent كما في Laravel: null، cast عشريّ/منطقيّ، التطابق الصارم، ثمّ القيم الرقميّة بـstrcmp على نصّيهما */
async function isDirty(c: Q, col: string, orig: any, now: any): Promise<boolean> {
  if (now === null || now === undefined) return !(orig === null || orig === undefined)
  if (orig === null || orig === undefined) return true
  switch (COLS[col]) {
    case 'bool': return Boolean(orig) !== Boolean(now)
    case 'dec3': {
      const r = (await c.query('select round($1::numeric, 3)::text a, round($2::numeric, 3)::text b', [phpStr(now).trim(), String(orig)])).rows[0]
      return r.a !== r.b
    }
    default: {
      const a = phpStr(now); const b = typeof orig === 'number' ? String(orig) : String(orig)
      if (a === b) return false
      const num = (s: string) => /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/.test(s)
      return !(num(a) && num(b) && a === b)
    }
  }
}

async function writeColumns(c: Q, table: 'products', id: number, orig: any, data: Record<string, any>): Promise<string[]> {
  const sets: string[] = []; const vals: any[] = []
  for (const [k, v] of Object.entries(data)) {
    if (!(await isDirty(c, k, orig[k], v))) continue
    vals.push(sqlVal(k, v)); sets.push(`${k} = $${vals.length + 1}::${SQLT[COLS[k]]}`)
  }
  if (sets.length) await c.query(`update ${table} set ${sets.join(', ')}, updated_at = ${STAMP} where id = $1`, [id, ...vals])
  return Object.keys(data).filter((k, i) => i >= 0 && sets.some((s) => s.startsWith(k + ' =')))
}

const category = async (bid: number, v: any) => v === null || v === undefined || !/^\d+$/.test(phpStr(v).trim()) ? false : !!(await db.query('select 1 from categories where business_id = $1 and id = $2', [bid, intOf(v)])).rowCount
const unique = async (bid: number, col: 'sku' | 'barcode', v: any, ignore: number | null) =>
  !(await db.query(`select 1 from products where business_id = $1 and ${col} = $2 and deleted_at is null${ignore ? ' and id <> $3' : ''} limit 1`, ignore ? [bid, String(v), ignore] : [bid, String(v)])).rowCount

/** القواعد المشتركة بين الإنشاء والتعديل — بترتيب ProductController */
async function validateProduct(e: Entry, ignore: number | null, withImagesRules: boolean) {
  const { body, bid, M } = e
  const ext: Record<string, string[]> = {}
  if (body.category_id !== null && body.category_id !== undefined && Object.hasOwn(body, 'category_id') && /^\s*[+-]?\d+\s*$/.test(String(body.category_id)) && !(await category(bid, body.category_id))) ext.category_id = ['exists']
  if (typeof body.sku === 'string' && body.sku !== '' && [...body.sku].length <= 100 && !(await unique(bid, 'sku', body.sku, ignore))) ext.sku = ['unique']
  if (typeof body.barcode === 'string' && body.barcode !== '' && [...body.barcode].length <= 100 && !(await unique(bid, 'barcode', body.barcode, ignore))) ext.barcode = ['unique']
  void withImagesRules
  return rules(body, {
    name: ['required', 'string', 'max:255'],
    name_en: ['nullable', 'string', 'max:255'],
    description: ['nullable', 'string'],
    description_en: ['nullable', 'string'],
    description_pos_enabled: ['nullable', 'boolean'],
    description_web_enabled: ['nullable', 'boolean'],
    website_sold_out: ['nullable', 'boolean'],
    category_id: ['nullable', 'integer', 'ext'],
    boutique_id: ['nullable', 'integer'],
    sku: ['nullable', 'string', 'max:100', 'ext'],
    barcode: ['nullable', 'string', 'max:100', 'ext'],
    price: ['required', 'numeric', 'min:0'],
    cost: ['nullable', 'numeric', 'min:0'],
    quantity: ['nullable', 'integer', 'min:0'],
    alert_qty: ['nullable', 'integer', 'min:0'],
    tracks_stock: ['nullable', 'boolean'],
    tax: ['nullable', 'numeric', 'min:0', 'max:100'],
    discount: ['nullable', 'numeric', 'min:0', 'max:100'],
  }, e.locale, { 'category_id.exists': M.unknown_category }, ext)
}

/** ما يبقى 501 دائمًا في T5B (قبل أيّ كتابة) */
async function assertScope(e: Entry, product: any | null) {
  const { body, bid } = e
  if (body.image !== undefined || body.images !== undefined || body.originals !== undefined) throw new NotPorted('product images (T5C)')
  if (body.composition !== undefined && body.composition !== null) throw new NotPorted('composition draft: variants/recipe/add-ons (T5C)')
  if ((body.boutique_id !== undefined && body.boutique_id !== null) || (product && product.boutique_id !== null)) throw new NotPorted('boutique-linked product')
  if (C.GIFT_CARD_BUSINESSES.map(Number).includes(bid)) throw new NotPorted('gift-card product shop')
}

/** Demo::activeBranchId */
const activeBranch = async (c: Q, bid: number, session: any): Promise<number | null> => (await currentBranchId(bid, session)) ?? ((await c.query('select id from branches where business_id = $1 and deleted_at is null order by id limit 1', [bid])).rows[0]?.id ?? null)

/** BranchStock::refuseOverdraw */
async function refuseOverdraw(c: Q, e: Entry, branchId: number | null, product: any, delta: number) {
  if (!branchId || delta >= 0) return
  const have = Number((await c.query('select quantity from branch_stocks where branch_id = $1 and product_id = $2', [branchId, product.id])).rows[0]?.quantity ?? 0)
  if (have + delta >= 0) return
  const name = (await c.query('select name from branches where business_id = $1 and id = $2', [e.bid, branchId])).rows[0]?.name ?? ''
  throw one('quantity', fill(e.M.overdraw, { branch: name, product: product.name, have, need: -delta }))
}

/** StockLedger::note — حركةٌ ثمّ القيد: افتتاحيّ (inventory/capital) أو تعديلٌ يدويّ (فاقد/زيادة) بقيمة |الفرق| × تكلفة الصنف الحاليّة */
async function noteMovement(c: Q, e: Entry, branchId: number | null, product: any, delta: number, type: string) {
  if (delta === 0 || !(product.tracks_stock ?? true)) return
  const mv = (await c.query(
    `insert into inventory_movements (business_id, branch_id, product_id, product_name, sku, type, quantity, employee_name, note, updated_at, created_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,null,${STAMP},${STAMP}) returning id`,
    [e.bid, branchId, product.id, product.name, product.sku, type, (delta > 0 ? '+' : '') + delta, e.user.name])).rows[0]
  if (product.boutique_id !== null) throw new NotPorted('boutique piece')
  const value = round3(Math.abs(delta) * f(product.cost))
  if (value <= 0) return
  const label = String(product.name)
  const at = await nowStamp(c)
  if (type === C.OPENING) {
    const { post } = await import('../t3/sale.js')
    await post(c, e.bid, e.M.opening_desc + label, [{ account: 'inventory', debit: value }, { account: 'capital', credit: value }], at, C.OPENING, branchId, Number(e.user.id), Number(mv.id), C.MOVEMENT_MODEL)
    return
  }
  if (type === C.MANUAL) {
    await recordLoss(c, { bid: e.bid, value, loss: delta < 0, description: e.M.manual_desc + label, at, branchId, userId: Number(e.user.id), employee: e.user.name, expenseType: C.MANUAL, sourceable: { type: C.MOVEMENT_MODEL, id: Number(mv.id) } })
  }
}

const one404 = (ctx: HttpContext) => ctx.response.status(404).send('Not Found')
const find = async (bid: number, id: any) => (/^\d+$/.test(String(id)) ? (await db.query('select * from products where business_id = $1 and id = $2 and deleted_at is null', [bid, Number(id)])).rows[0] ?? null : null)

// ═══ POST /admin/products/:id/toggle ═══
export async function toggle(ctx: HttpContext) {
  const e = await enter(ctx, 'admin.products.toggle')
  if ('stop' in e) return e.stop
  const p = await find(e.bid, ctx.params.id)
  if (!p) return one404(ctx)
  const next = !p.active
  await db.query(`update products set active = $2, updated_at = ${STAMP} where id = $1`, [p.id, next])
  await e.log('updated', (next ? 'فعّل المنتج: ' : 'عطّل المنتج: ') + p.name, Number(p.id), 'product')
  await e.toast(fill(next ? e.M.toggle_on : e.M.toggle_off, { name: p.name }), 'success')
  return e.back()
}

// ═══ DELETE /admin/products/:id ═══
export async function destroy(ctx: HttpContext) {
  const e = await enter(ctx, 'admin.products.destroy')
  if ('stop' in e) return e.stop
  const p = await find(e.bid, ctx.params.id)
  if (!p) return one404(ctx)
  const onHand = Math.trunc(Number(p.quantity))
  if (onHand !== 0 && !phpBool(e.body.ack_stock)) {
    await e.toast(fill(e.M.stock_warning, { name: p.name, qty: onHand }), 'warning', { confirm: { url: laravelBase + '/admin/products/' + p.id, label: e.M.delete_anyway } })
    return e.back()
  }
  await e.log('deleted', 'حذف المنتج: ' + p.name, Number(p.id), 'product')
  await db.query(`update products set deleted_at = ${STAMP}, updated_at = ${STAMP} where id = $1`, [p.id])
  await e.toast(e.M.p_deleted, 'success', { undo: { url: laravelBase + '/admin/products/' + p.id + '/restore', label: p.name } })
  return e.to('/admin/products')
}

// ═══ PATCH /admin/products/:id/quick ═══
export async function quick(ctx: HttpContext) {
  const e = await enter(ctx, 'admin.products.quick')
  if ('stop' in e) return e.stop
  const p0 = await find(e.bid, ctx.params.id)
  if (!p0) return one404(ctx)
  try {
    await assertScope(e, p0)
    const errors = rules(e.body, { price: ['nullable', 'numeric', 'min:0'], quantity: ['nullable', 'integer', 'min:0'] }, e.locale)
    if (Object.keys(errors).length) return await e.fail(new Bad(errors))
    const out = await tx(e.locale, async (c) => {
      const locked = (await c.query('select * from products where business_id = $1 and id = $2 and deleted_at is null for update', [e.bid, p0.id])).rows[0]
      if (!locked) return 'gone' as const
      await c.query('select id from businesses where id = $1 for update', [e.bid])
      const data: Record<string, any> = {}
      if (e.body.price !== undefined && e.body.price !== null) data.price = e.body.price
      const branch = await activeBranch(c, e.bid, e.session)
      let delta = 0
      if (e.body.quantity !== undefined && e.body.quantity !== null && (locked.tracks_stock ?? true)) {
        const nq = intOf(e.body.quantity); const old = Number(locked.quantity)
        if (nq !== old && !may(e.user, 'stock.adjust')) throw one('quantity', e.M.no_adjust_permission)
        await T5.ensureAllocated(c, e.bid, locked.id, old)
        await refuseOverdraw(c, e, branch, locked, nq - old)
        data.quantity = nq
        await T5.adjust(c, e.bid, branch, locked.id, nq - old)
        delta = nq - old
      }
      const changed = await writeColumns(c, 'products', Number(locked.id), locked, data)
      void changed
      const after = (await c.query('select * from products where id = $1', [locked.id])).rows[0]
      await noteMovement(c, e, branch, after, delta, C.MANUAL)
      return 'ok' as const
    })
    if (out === 'gone') return one404(ctx)
    await e.log('updated', 'عدّل سريعًا: ' + p0.name, Number(p0.id))
    await e.toast(e.M.saved, 'success')
    return e.back()
  } catch (err) {
    if (err instanceof Bad) return await e.fail(err)
    if (err instanceof ClosedPeriod) return await e.closed(err.message)
    if (err instanceof NotPorted) return notPorted(ctx, err.message)
    throw err
  }
}

// ═══ PUT /admin/products/:id ═══
export async function update(ctx: HttpContext) {
  const e = await enter(ctx, 'admin.products.update')
  if ('stop' in e) return e.stop
  const p0 = await find(e.bid, ctx.params.id)
  if (!p0) return one404(ctx)
  const { body, M } = e
  try {
    await assertScope(e, p0)
    const errors = await validateProduct(e, Number(p0.id), false)
    if (Object.keys(errors).length) return await e.fail(new Bad(errors))
    // $data = ما صُدِّق عليه من المفاتيح الموجودة
    const keys = ['name', 'name_en', 'description', 'description_en', 'description_pos_enabled', 'description_web_enabled', 'category_id', 'sku', 'barcode', 'price', 'cost', 'quantity', 'alert_qty', 'tracks_stock', 'tax', 'discount']
    const data: Record<string, any> = {}
    for (const k of keys) if (Object.hasOwn(body, k)) data[k] = body[k]
    data.name_en = data.name_en ?? null
    for (const k of ['active', 'published', 'pos_enabled']) if (Object.hasOwn(body, k)) data[k] = phpBool(body[k])
    if (Object.hasOwn(body, 'website_sold_out') && WEBSITE_SOLD_OUT.includes(e.bid)) data.website_sold_out = phpBool(body.website_sold_out)
    for (const k of ['description_pos_enabled', 'description_web_enabled']) if (Object.hasOwn(body, k)) data[k] = phpBool(body[k])
    data.cost = data.cost ?? 0
    if (Object.hasOwn(body, 'tracks_stock')) data.tracks_stock = phpBool(body.tracks_stock)
    data.quantity = data.quantity ?? 0
    data.alert_qty = data.alert_qty ?? 10
    data.tax = (data.tax ?? '') === '' ? null : data.tax
    data.discount = data.discount ?? 0

    const finalName = await tx(e.locale, async (c) => {
      const locked = (await c.query('select * from products where business_id = $1 and id = $2 and deleted_at is null for update', [e.bid, p0.id])).rows[0]
      if (!locked) throw new NotPorted('product deleted concurrently')
      await c.query('select id from businesses where id = $1 for update', [e.bid])
      const oldQty = Number(locked.quantity)
      if (!(data.tracks_stock ?? (locked.tracks_stock ?? true))) data.quantity = oldQty
      if (intOf(data.quantity) !== oldQty && !may(e.user, 'stock.adjust')) throw one('quantity', M.no_adjust_permission)
      const branch = await activeBranch(c, e.bid, e.session)
      await T5.ensureAllocated(c, e.bid, locked.id, oldQty)
      await refuseOverdraw(c, e, branch, locked, intOf(data.quantity) - oldQty)
      await writeColumns(c, 'products', Number(locked.id), locked, data)
      const after = (await c.query('select * from products where id = $1', [locked.id])).rows[0]
      await T5.adjust(c, e.bid, branch, locked.id, Number(after.quantity) - oldQty)
      await noteMovement(c, e, branch, after, Number(after.quantity) - oldQty, C.MANUAL)
      return after.name as string
    })
    await e.log('updated', 'عدّل المنتج: ' + finalName, Number(p0.id))
    await e.toast(M.p_updated, 'success')
    return e.to('/admin/products/' + p0.id + '/edit')
  } catch (err) {
    if (err instanceof Bad) return await e.fail(err)
    if (err instanceof ClosedPeriod) return await e.closed(err.message)
    if (err instanceof NotPorted) return notPorted(ctx, err.message)
    throw err
  }
}

// ═══ POST /admin/products ═══
const initials = (name: string): string | null => {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length >= 2) {
    let letters = ''
    for (const w of words) { const m = /[A-Za-z]/.exec(w); if (m) letters += m[0].toUpperCase(); if (letters.length === 3) break }
    return letters.length >= 2 ? letters : null
  }
  const latin = (words[0] ?? '').replace(/[^A-Za-z]/g, '')
  return latin.length >= 2 ? latin.slice(0, 3).toUpperCase() : null
}
async function skuPrefix(bid: number): Promise<string> {
  const seen = new Map<string, number>()
  for (const r of (await db.query('select sku from products where business_id = $1 and sku is not null order by id desc limit 50', [bid])).rows) {
    const m = /^([A-Za-z]{2,5})-\d+$/.exec(String(r.sku)); if (m) { const p = m[1].toUpperCase(); seen.set(p, (seen.get(p) ?? 0) + 1) }
  }
  if (seen.size) { let best = ''; let n = -1; for (const [k, v] of seen) if (v > n) { best = k; n = v } return best }
  const b = (await db.query('select name, name_en from businesses where id = $1', [bid])).rows[0]
  for (const nm of [b?.name_en, b?.name]) { const l = initials(String(nm ?? '')); if (l !== null) return l }
  return 'SKU'
}
const rand = (max: number) => Math.floor(Math.random() * (max + 1))

export async function store(ctx: HttpContext) {
  const e = await enter(ctx, 'admin.products.store')
  if ('stop' in e) return e.stop
  const { body, M, bid } = e
  try {
    await assertScope(e, null)
    const errors = await validateProduct(e, null, true)
    if (Object.keys(errors).length) return await e.fail(new Bad(errors))
    try { if (await Plan.reached(e.user.business, 'products')) {
      const cap = await Plan.cap(e.user.business, 'products')
      const plan = (await db.query('select name from plans where id = $1', [e.user.business.plan_id])).rows[0]?.name
      return await e.fail(one('name', fill(M.plan_limit, { plan, cap: cap as number, label: M.plan_label })))
    } } catch (err) { if (err instanceof NotPorted) throw err; throw err }

    const keys = ['name', 'name_en', 'description', 'description_en', 'description_pos_enabled', 'description_web_enabled', 'website_sold_out', 'category_id', 'sku', 'barcode', 'price', 'cost', 'quantity', 'alert_qty', 'tracks_stock', 'tax', 'discount']
    const data: Record<string, any> = {}
    for (const k of keys) if (Object.hasOwn(body, k)) data[k] = body[k]
    delete data.website_sold_out
    data.cost = data.cost ?? 0
    data.tracks_stock = Object.hasOwn(body, 'tracks_stock') ? phpBool(body.tracks_stock) : true
    data.quantity = data.tracks_stock ? (data.quantity ?? 0) : 0
    data.alert_qty = data.alert_qty ?? 10
    data.tax = (data.tax ?? '') === '' ? null : data.tax
    data.discount = data.discount ?? 0
    if (!data.sku) { const prefix = await skuPrefix(bid); do { data.sku = prefix + '-' + String(1 + rand(99998)).padStart(5, '0') } while ((await db.query('select 1 from products where business_id = $1 and sku = $2', [bid, data.sku])).rowCount) }
    if (!data.barcode) { do { data.barcode = '628' + String(rand(9999999999)).padStart(10, '0') } while ((await db.query('select 1 from products where business_id = $1 and barcode = $2', [bid, data.barcode])).rowCount) }
    const flag = (k: string, d: boolean) => (Object.hasOwn(body, k) ? phpBool(body[k]) : d)
    data.active = flag('active', true); data.published = flag('published', true); data.pos_enabled = flag('pos_enabled', true)
    data.website_sold_out = WEBSITE_SOLD_OUT.includes(bid) && flag('website_sold_out', false)
    data.description_web_enabled = flag('description_web_enabled', true); data.description_pos_enabled = flag('description_pos_enabled', false)

    await tx(e.locale, async (c) => {
      await c.query('select id from businesses where id = $1 for update', [bid])
      const cols = Object.keys(data); const vals = cols.map((k) => sqlVal(k, data[k]))
      const ins = await c.query(
        `insert into products (business_id, image, ${cols.join(', ')}, updated_at, created_at) values ($1, null, ${cols.map((k, i) => `$${i + 2}::${SQLT[COLS[k]]}`).join(', ')}, ${STAMP}, ${STAMP}) returning *`,
        [bid, ...vals])
      const product = ins.rows[0]
      const branch = await activeBranch(c, bid, e.session)
      await T5.adjust(c, bid, branch, product.id, intOf(data.quantity ?? 0))
      await noteMovement(c, e, branch, product, intOf(data.quantity ?? 0), C.OPENING)
    })
    await e.log('created', 'أضاف منتجًا: ' + data.name)
    await e.toast(M.p_added, 'success')
    return e.to('/admin/products')
  } catch (err) {
    if (err instanceof Bad) return await e.fail(err)
    if (err instanceof ClosedPeriod) return await e.closed(err.message)
    if (err instanceof NotPorted) return notPorted(ctx, err.message)
    throw err
  }
}
