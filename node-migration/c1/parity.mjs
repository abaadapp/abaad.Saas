// C1 — مطابقة المحقّق: كلّ موضعٍ في الجرد × سياقاته × لغتين × متّجهاته، Laravel الحقيقيّ مقابل محرّك TypeScript على القاعدة المعزولة نفسها.
//   node c1/parity.mjs [--only نمط] [--scale 0.2] [--seed n] [--show 10]
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createRequire } from 'node:module'
import { NOW, POC, V, dec, enc, mulberry32 } from './lib/codec.mjs'
import { DIR } from './lib/fixtures.mjs'
import { vectors } from './lib/gen.mjs'
import { toRules } from './lib/load.mjs'
const pg = createRequire(resolve(POC, 'server/package.json'))('pg')
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1] }
const { Validator, ValidationException } = await V('validator.ts'), { UploadedFile } = await V('files.ts')
const only = arg('only'), scale = Number(arg('scale', 1)), seed = Number(arg('seed', 1)), show = Number(arg('show', 10)), workers = Number(arg('jobs', 3))
const inv = JSON.parse(readFileSync(resolve(POC, 'c1/rules.json'), 'utf8'))
const dir = resolve(POC, 'c1/results'); mkdirSync(dir, { recursive: true })
const rows = []
for (const s of inv.sites) {
  if (only && !new RegExp(only, 'i').test(s.id)) continue
  for (const set of s.sets) {
    const r = mulberry32([...(s.id + set.context)].reduce((a, c) => (Math.imul(a, 31) + c.codePointAt(0)) | 0, seed))
    let i = 0
    for (const d of vectors(set.rules, r, { scale })) rows.push({ s: s.id, c: set.context, l: i++ % 2 ? 'en' : 'ar', d: enc(d), set })
  }
}
const { set: _s, ...x0 } = rows[0] ?? {}; void _s; void x0
const t0 = Date.now()
const size = Math.ceil(rows.length / workers)
const outs = await Promise.all(Array.from({ length: workers }, (_, w) => w).map((w) => new Promise((ok, bad) => {
  const part = rows.slice(w * size, (w + 1) * size)
  if (!part.length) return ok([])
  const [i, o] = [resolve(dir, `parity${w}.in.jsonl`), resolve(dir, `parity${w}.out.jsonl`)]
  writeFileSync(i, part.map(({ s, c, l, d }) => JSON.stringify({ s, c, l, d })).join('\n') + '\n')
  spawn('php', [resolve(POC, 'c1/oracle.php'), i, o], { stdio: 'inherit', env: { ...process.env, TZ: 'UTC', LD_PRELOAD: process.env.C1_FAKETIME_LIB, FAKETIME: '2026-12-23 08:00:00' } }).on('exit', () => {
    const l = readFileSync(o, 'utf8').trimEnd().split('\n')
    l.length === part.length ? ok(l) : bad(new Error(`oracle ${w}: ${l.length}/${part.length} — ${JSON.stringify(part[l.length])?.slice(0, 400)}`))
  })
})))
const php = outs.flat()
console.log(`oracle: ${rows.length} vectors in ${((Date.now() - t0) / 1000).toFixed(1)}s`)
const env = readFileSync(resolve(POC, 'laravel-ref/.env'), 'utf8'), E = (k) => new RegExp(`^${k}=(.*)$`, 'm').exec(env)[1].trim().replace(/^"|"$/g, '')
const db = new pg.Pool({ host: E('DB_HOST'), port: Number(E('DB_PORT')), database: E('DB_DATABASE'), user: E('DB_USERNAME'), password: E('DB_PASSWORD'), max: 8 })
const file = (f) => new UploadedFile({ path: f.error ? '' : resolve(DIR, f.path), name: f.name, error: f.error })
const pairs = (p) => new Map((p ?? []).map(([k, v]) => [k, v]))
const canon = (v) => (v && typeof v === 'object' ? (Array.isArray(v) ? v.map(canon) : v.$f !== undefined ? { $f: String(Number(v.$f)) } : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, canon(x)]))) : v)
const loaded = new Map()
async function ts({ set, l, d }) {
  let rules = loaded.get(set)
  if (!rules) loaded.set(set, (rules = toRules(set.rules)))
  const v = new Validator(dec(d, file), rules, pairs(set.messages?.[l]), pairs(set.attributes?.[l]), { locale: l, db, now: NOW, currentPassword: (p) => p === 'c1-Current-9' })
  try { return { ok: enc(await v.validatePhp()) } } catch (e) {
    if (e instanceof ValidationException) return { e: Object.entries(e.errors).map(([k, m]) => [enc(k), m.map(enc)]), m: enc(e.message) }
    if (e.php) return { t: e.php.split('\\').pop() }
    if (e.code && e.severity) return { t: 'QueryException' }
    return { t: `TS ${e.stack.split('\n').slice(0, 4).join(' ')}` }
  }
}
const t1 = Date.now()
const res = new Array(rows.length)
let next = 0
await Promise.all(Array.from({ length: 8 }, async () => { while (next < rows.length) { const i = next++; res[i] = await ts(rows[i]).catch((e) => ({ t: `TS! ${e.stack.split('\n').slice(0, 4).join(' ')}` })) } }))
console.log(`engine: ${((Date.now() - t1) / 1000).toFixed(1)}s`)
const bad = new Map(), kinds = { ok: 0, e: 0, t: 0 }
const sites = new Set(), perRule = {}
let n = 0
rows.forEach((r, i) => {
  const p = JSON.parse(php[i]), why = p.why; delete p.why
  sites.add(r.s)
  kinds['ok' in p ? 'ok' : 'e' in p ? 'e' : 't']++
  if (JSON.stringify(canon(p)) === JSON.stringify(canon(res[i]))) return
  n++
  // يُجمع الفرق بحسب أوّل حقلٍ مختلف كي لا يغرق السببُ الواحد غيرَه
  const k = p.t || res[i].t ? `${p.t ?? '-'} / ${res[i].t?.slice(0, 160) ?? '-'}` : `${r.s}`
  if (!bad.has(k)) bad.set(k, [])
  bad.get(k).push([r, p, res[i], why])
})
let shown = 0
for (const [k, l] of [...bad].sort((a, b) => b[1].length - a[1].length)) {
  if (shown++ >= show) break
  const [r, p, t, why] = l[0]
  const diff = p.e && t.e ? [p.e.filter((x) => !t.e.some((y) => JSON.stringify(x) === JSON.stringify(y))), t.e.filter((x) => !p.e.some((y) => JSON.stringify(x) === JSON.stringify(y)))] : [p, t]
  const keys = new Set((p.e ?? t.e ?? []).map((x) => String(x[0]).split('.')[0]))
  console.log(`DIFF ×${l.length} [${k}] ${r.s} ${r.c} ${r.l}\n  d  =${JSON.stringify({ $a: (r.d.$a ?? []).filter(([a]) => keys.size === 0 || keys.has(String(a))) }).slice(0, 700)}\n  php=${JSON.stringify(diff[0]).slice(0, 600)} ${why ?? ''}\n  ts =${JSON.stringify(diff[1]).slice(0, 600)}`)
}
// عدّ القواعد المشمولة: كم متّجهًا مرّ على مجموعةٍ فيها القاعدة
for (const r of rows) for (const k of (r.set._names ??= [...new Set(r.set.rules.flatMap(([, x]) => names(x)))])) perRule[k] = (perRule[k] ?? 0) + 1
function names(x) { return x === null ? [] : typeof x === 'string' ? (/^(not_)?regex:/.test(x) ? [x.split(':')[0]] : x.split('|').map((y) => y.split(':')[0])) : Array.isArray(x) ? x.flatMap(names) : x.db ? [x.db.split(':')[0] + '+where()'] : 'when' in x ? ['Rule::when', ...names(x.rules)] : x.closure ? ['closure'] : [x.class.split('\\').pop()] }
writeFileSync(resolve(dir, 'parity.json'), JSON.stringify({ vectors: rows.length, sites: sites.size, differences: n, laravel_outcomes: kinds, vectors_per_rule: perRule }, null, 1))
console.log(`parity: ${sites.size} موضعًا، ${rows.length} متّجهًا (مقبول ${kinds.ok}، مرفوض ${kinds.e}، 500 ${kinds.t})، ${n} فرق`)
await db.end()
process.exit(n ? 1 : 0)
