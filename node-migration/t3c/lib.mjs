// T3C — عدّة المقارنة المشتركة: كلّ حالة تُنفَّذ على Laravel وتُلتقط كتابتُها في القاعدة كلّها، ثمّ تُردّ القاعدة، ثمّ تُنفَّذ على AdonisJS من الحال نفسها،
// وتُقارَن الكتابتان صفًّا بصفّ وعمودًا بعمود والردّان (أو التحويل والوميض في صفحات Inertia) حرفًا بحرف. تبقى كتابة AdonisJS فيتراكم التاريخ.
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { q, db, L, N, POC, sleep } from '../t2/lib.mjs'
import { snapshot, changes } from '../t3/lib.mjs'
import { login as loginPlain } from '../t2/lib.mjs'
/** الدخول يحفظ معرّف الجلسة: الوميض يُقرأ من جلسة هذا الدخول لا من أحدث جلسةٍ للمستخدم نفسه */
export async function login(key) { const jar = await loginPlain(key); jar.sid = await sidOf(jar); return jar }
export { q, db, L, N, POC, sleep, snapshot, changes }

export const results = []; export const groups = {}
export const check = (group, name, ok, detail) => {
  results.push({ group, name, ok: !!ok, detail: ok ? undefined : detail }); groups[group] = groups[group] ?? { passed: 0, failed: 0 }; groups[group][ok ? 'passed' : 'failed']++
  if (!ok) console.log('  ✗', group, name, JSON.stringify(detail)?.slice(0, 1200))
  if (!ok && process.env.MUTATE_FAILFAST) { console.log('KILLED_BY', group, name); process.exit(3) }
}

/** طلب JSON (الصندوق): الردّ نصٌّ يُقارَن حرفًا */
export async function api(base, jar, method, path, body, opts = {}) {
  const headers = { Referer: L + '/pos', Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/json' }
  if (jar) { headers.Cookie = jar.ck(); if (!opts.noCsrf && jar.c['XSRF-TOKEN']) headers['X-XSRF-TOKEN'] = decodeURIComponent(jar.c['XSRF-TOKEN']) }
  if (process.env.T3C_TRACE) console.error('→', method, base.slice(-4), path)
  const r = await fetch(base + path, { method, redirect: 'manual', signal: AbortSignal.timeout(60000), headers, body: body === undefined ? undefined : JSON.stringify(body) })
  if (jar) jar.ab(r)
  const text = await r.text(); let json = null; try { json = JSON.parse(text) } catch {}
  return { status: r.status, location: r.headers.get('location'), text, json, generic: r.headers.get('x-t3-generic') === '1' }
}
/** طلب صفحة (Inertia كما يرسله المتصفّح): الردّ تحويلٌ ووميضٌ في الجلسة */
export async function page(base, jar, method, path, body, opts = {}) {
  const headers = { Cookie: jar.ck(), Referer: L + (opts.referer ?? '/admin/finance/receivables'), 'X-Requested-With': 'XMLHttpRequest', Accept: 'text/html, application/xhtml+xml', 'X-Inertia': 'true', 'Content-Type': 'application/json' }
  if (!opts.noCsrf && jar.c['XSRF-TOKEN']) headers['X-XSRF-TOKEN'] = decodeURIComponent(jar.c['XSRF-TOKEN'])
  if (process.env.T3C_TRACE) console.error('→', method, base.slice(-4), path)
  const r = await fetch(base + path, { method, redirect: 'manual', signal: AbortSignal.timeout(60000), headers, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) })
  jar.ab(r)
  const text = await r.text(); let json = null; try { json = JSON.parse(text) } catch {}
  return { status: r.status, location: r.headers.get('location'), text, json, generic: r.headers.get('x-t3-generic') === '1', flash: await flashOf(jar) }
}
// last_activity بالثواني: جلستان لمستخدمٍ واحد في الثانية نفسها كانتا تُحلّان إلى جلسةٍ واحدة فيُقرأ الوميض من جلسةٍ غير جلسة الجار
// (سبب فشل R-update-perm/R-quick المتقطّع: قُرئ توست نجاحٍ قديم من جلسة inventory_a الأولى بينما كان الردّ الفعليّ رفضًا ولم يُكتب شيء).
// الآن: لا تُعطى جلسةٌ سبق أن نُسبت إلى جارٍ آخر.
const CLAIMED = new Set()
export async function sidOf(jar) {
  const rows = await q('select id from sessions where user_id = $1 order by last_activity desc, id desc', [jar.id])
  const sid = rows.find((r) => !CLAIMED.has(r.id))?.id ?? rows[0]?.id
  if (sid) CLAIMED.add(sid)
  return sid
}
async function flashOf(jar) {
  const sid = jar.sid ?? await sidOf(jar)
  const row = (await q(`select convert_from(decode(payload, 'base64'), 'UTF8')::jsonb as p from sessions where id = $1`, [sid]))[0]?.p ?? {}
  const bag = row.errors?.default ?? row.errors ?? null
  const messages = bag?.messages ?? bag ?? {}
  const reduce = (t) => /^SQLSTATE\[\w+\]/.exec(String(t))?.[0] ?? t
  const texts = Object.fromEntries(Object.entries(messages ?? {}).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, [v].flat().map(reduce)]))
  return { errors: texts, errorKeys: Object.keys(messages ?? {}).sort(), toast: row.toast ?? null }
}

const FK = { order_id: 'orders', customer_invoice_id: 'customer_invoices', customer_payment_id: 'customer_payments', journal_entry_id: 'journal_entries', order_item_id: 'order_items',
  parent_item_id: 'customer_invoice_items', reverses_id: 'journal_entries', customer_credit_note_id: 'customer_credit_notes', customer_invoice_item_id: 'customer_invoice_items', transaction_id: 'transactions', order_edit_id: 'order_edits', order_line_removal_id: 'order_line_removals', product_id: 'products' }
const SRC = { Order: 'orders', CustomerPayment: 'customer_payments', CustomerInvoice: 'customer_invoices', CustomerCreditNote: 'customer_credit_notes', StockAdjustment: 'stock_adjustments', InventoryMovement: 'inventory_movements', Product: 'products', Expense: 'expenses' }
const SUBJ = { order: 'orders', customer_payment: 'customer_payments', customer_invoice: 'customer_invoices', customer_credit_note: 'customer_credit_notes', product: 'products' }
const ACCOUNTS = new Map((await q('select id, business_id, system_key, code from accounts')).map((a) => [Number(a.id), `${a.system_key ?? a.code}`]))

/** T5B: قناعٌ اختياريّ لحقولٍ عشوائيّة (مرجع SHR-… ورمز المنتج المولَّد) — null لسائر التجارب */
export let MASK = null
export const setMask = (f) => { MASK = f }
/** صورةٌ قابلة للمقارنة: بلا معرّفات متسلسلة ولا طوابع؛ المفاتيح الأجنبيّة لما كُتب للتوّ تصير ترتيبًا */
export function shape(ch) {
  const ord = {}
  for (const [t, d] of Object.entries(ch)) ord[t] = new Map(d.added.map((r) => r.id).sort((a, b) => a - b).map((id, i) => [id, `${t}#${i + 1}`]))
  const map = (t, v) => (v === null || v === undefined ? v : ord[t]?.get(v) ?? v)
  const row = (t, r) => {
    const o = {}
    for (const [k, v] of Object.entries(r)) {
      if (k === 'id' || k === 'created_at' || k === 'updated_at') continue
      if (/_at$/.test(k)) o[k] = v === null ? null : 'SET'
      else if (k === 'account_id') o[k] = ACCOUNTS.get(Number(v)) ?? v
      else if (FK[k]) o[k] = map(FK[k], v)
      else if (k === 'sourceable_id' && v !== null) o[k] = map(SRC[String(r.sourceable_type).split('\\').pop()], v)
      else if (k === 'subject_id' && v !== null) o[k] = r.subject_type === 'customer' ? v : map(SUBJ[r.subject_type] ?? 'orders', v)
      else o[k] = v
    }
    return MASK ? MASK(t, o) : o
  }
  const out = {}
  for (const [t, d] of Object.entries(ch)) {
    out[t] = {
      added: d.added.sort((a, b) => a.id - b.id).map((r) => row(t, r)),
      changed: d.changed.sort((a, b) => Number(a.id) - Number(b.id)).map((c) => ({ id: c.id, from: row(t, c.from), to: row(t, c.to) })),
      removed: d.removed,
    }
  }
  return out
}
/** http://host و http://host/ هما الوجهة نفسها */
const loc = (l) => (l === null || l === undefined ? l : l.replace(/^(https?:\/\/[^/]+)\/$/, '$1'))
export function diff(a, b, path = '') {
  if (JSON.stringify(a) === JSON.stringify(b)) return null
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return { path, laravel: a, node: b }
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = diff(a[k], b[k], path + '/' + k); if (d) return d }
  return { path, laravel: a, node: b }
}

/** ردّ القاعدة إلى ما قبل العمليّة: حذف المضاف (الأبناء قبل الآباء بالمحاولة المتكرّرة)، إعادة المحذوف، ثمّ رجوع المعدَّل */
export async function undo(ch, before) {
  const tryAll = async (jobs) => {
    let pending = jobs
    for (let pass = 0; pass < 12 && pending.length; pass++) {
      const next = []
      for (const j of pending) { try { await j() } catch (e) { if (pass === 11) throw e; next.push(j) } }
      pending = next
    }
  }
  await tryAll(Object.entries(ch).filter(([, d]) => d.added.length).map(([t, d]) => () => q(`delete from "${t}" where id = any($1)`, [d.added.map((r) => r.id)])))
  await tryAll(Object.entries(ch).filter(([, d]) => d.removed.length).flatMap(([t, d]) => d.removed.map((id) => () => q(`insert into "${t}" select * from jsonb_populate_record(null::"${t}", $1::jsonb)`, [before[t].get(String(id))]))))
  for (const [t, d] of Object.entries(ch)) for (const c of d.changed) {
    const cols = Object.keys(c.from)
    await q(`update "${t}" x set ${cols.map((k) => `"${k}" = r."${k}"`).join(', ')} from jsonb_populate_record(null::"${t}", $1::jsonb) r where x.id = $2`, [JSON.stringify(c.from), c.id])
  }
}

const rawText = async (ch, table, col) => (ch[table]?.added.length ? (await q(`select ${col}::text t from "${table}" where id = $1 order by 1`, [ch[table].added[0].id]))[0].t : null)

/**
 * حالةٌ واحدة على النظامين من الحال نفسها.
 * run(base): دالّة تنفّذ الطلب وتعيد {status, location, text, json, generic, flash?}. keep: 'node' تبقى كتابة AdonisJS؛ 'none' تُردّ.
 * notPorted: يُنتظر من AdonisJS 501 بلا كتابة.
 */
import { execFileSync } from 'node:child_process'
/** تقارير Laravel (كشف الحساب، الأعمار، ميزان المراجعة) على القاعدة الحاليّة — تُحسب بشيفرة Laravel نفسها */
export const reportNow = () => execFileSync('php', [resolve(POC, 't3c/report.php')], { maxBuffer: 64 * 1024 * 1024, env: process.env }).toString()
export async function both(group, name, run, { keep = 'node', expect, notPorted = false, raw = [] } = {}) {
  const b0 = await snapshot()
  // Node يبدأ من المتسلسلات نفسها التي بدأ منها Laravel، فتُقارَن المعرّفاتُ الجديدة حرفيًّا (أثبتها C8: c8/t3d-sequences.patch)
  const seqs = await q("select sequencename n, last_value v, start_value s from pg_sequences where schemaname = 'public'")
  const lr = await run(L); const lch = await changes(b0)
  const lrep = Object.keys(lch).length ? reportNow() : null
  const lraw = await Promise.all(raw.map(([t, c]) => rawText(lch, t, c)))
  await undo(lch, b0)
  for (const x of seqs) await q(`select setval('public."${x.n}"', ${x.v ?? x.s}, ${x.v != null})`)
  const clean = await changes(b0)
  check(group, name + ' — undo restores the database exactly', Object.keys(clean).length === 0, clean)
  const nr = await run(N); const nch = await changes(b0); const nrep = Object.keys(nch).length ? reportNow() : null
  const nraw = await Promise.all(raw.map(([t, c]) => rawText(nch, t, c)))
  if (keep === 'none') await undo(nch, b0)

  // notPorted: 501 مسمّى بلا كتابة حيث المسار ما زال غير منقول على هذا الفرع؛ وحيث نُقل (الشجرة المدموجة) لا يُقبل «أيّ شيء» بل تُقارَن الحالة بـLaravel كاملةً كأيّ حالة منقولة
  if (notPorted && nr.status === 501) {
    check('N', name + ' — refused as not ported (501) and nothing written', nr.status === 501 && Object.keys(nch).length === 0, { status: nr.status, text: nr.text.slice(0, 200), wrote: Object.keys(nch) })
    if (keep !== 'none' && Object.keys(nch).length) await undo(nch, b0)
    return { lr, nr, lch, nch }
  }
  if (nr.status === 501) { check(group, name + ' — ported', false, nr.text); return { lr, nr, lch, nch } }
  check(group, name + ' — same status', lr.status === nr.status, { laravel: lr.status, node: nr.status, lt: lr.text.slice(0, 300), nt: nr.text.slice(0, 300) })
  if (lr.flash || nr.flash) {
    check(group, name + ' — same redirect', loc(lr.location) === loc(nr.location), { laravel: lr.location, node: nr.location })
    check(group, name + ' — same toast', JSON.stringify(lr.flash?.toast ?? null) === JSON.stringify(nr.flash?.toast ?? null), { laravel: lr.flash?.toast, node: nr.flash?.toast })
    check(group, name + ' — same error messages', JSON.stringify(lr.flash?.errors ?? {}) === JSON.stringify(nr.flash?.errors ?? {}), { laravel: lr.flash?.errors, node: nr.flash?.errors })
  } else if (lr.json?.errors || nr.json?.errors) check(group, name + ' — same error messages and body (JSON)', JSON.stringify(lr.json ?? null) === JSON.stringify(nr.json ?? null), { laravel: lr.json, node: nr.json })
  else if (lr.status === 302 || lr.status === 303) check(group, name + ' — same redirect', loc(lr.location) === loc(nr.location), { laravel: lr.location, node: nr.location })
  else if (![419, 403, 404, 500].includes(lr.status)) check(group, name + ' — same response body, byte for byte', lr.text === nr.text, { laravel: lr.text.slice(0, 700), node: nr.text.slice(0, 700) })
  if (lrep !== null || nrep !== null) check(group, name + ' — the reports (statement, aging, balances, trial balance) are identical to the baisa', lrep === nrep, lrep === null || nrep === null ? { laravel: lrep === null, node: nrep === null } : repDiff(lrep, nrep))
  const d = diff(shape(lch), shape(nch))
  check(group, name + ' — same rows written, column for column', d === null, d)
  raw.forEach(([t, c], i) => { if (lraw[i] !== null || nraw[i] !== null) check(group, name + ` — same ${t}.${c} text`, lraw[i] === nraw[i], { laravel: lraw[i], node: nraw[i] }) })
  if (expect) await expect({ lr, nr, lch, nch })
  return { lr, nr, lch, nch }
}

export const nothing = (group) => ({ lch, nch }) => check(group, 'refusal writes nothing on either system', Object.keys(lch).length === 0 && Object.keys(nch).length === 0, { laravel: Object.keys(lch), node: Object.keys(nch) })
export const setting = async (bid, key, value) => { await q('delete from settings where business_id = $1 and key = $2', [bid, key]); if (value !== null) await q(`insert into settings (business_id, key, value, created_at, updated_at) values ($1,$2,$3,now(),now())`, [bid, key, value]) }
export const vat = async (mode) => { for (const bid of [1, 2]) { await setting(bid, 'vat_enabled', mode === 'off' ? null : '1'); await setting(bid, 'tax_mode', mode.startsWith('inclusive') ? 'inclusive' : mode === 'off' ? null : 'exclusive'); await setting(bid, 'vat_rate', mode.endsWith('7.5') ? '7.5' : null) } }

export function finish(file, start0) {
  const failed = results.filter((r) => !r.ok)
  const timing = Date.now() - start0
  const summary = { total: results.length, passed: results.length - failed.length, failed: failed.length, seconds: Math.round(timing / 1000), timing_ms: timing, groups }
  writeFileSync(file, JSON.stringify({ summary, failed: failed.slice(0, 50), results }, null, 1))
  console.log(JSON.stringify(summary))
}

function repDiff(a, b) { try { return diff(JSON.parse(a), JSON.parse(b)) } catch { return { a: a.slice(0, 300), b: b.slice(0, 300) } } }
