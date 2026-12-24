// ترميز قيم PHP في JSON بين الجانبين بلا فقد: {"$a":[[مفتاح،قيمة]…]} مصفوفة، {"$f":"1.5"} float، {"$i":"…"} int كبير، {"$b":"base64"} نصٌّ ببايتات فاسدة، {"$file":{…}} ملفّ مرفوع
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
export const POC = resolve(import.meta.dirname, '../..')
await import(pathToFileURL(createRequire(resolve(POC, 'server/package.json')).resolve('@poppinss/ts-exec')).href)
/** وحدةٌ من المحرّك؛ C1_DIR يشير إلى نسخةٍ محرَّفة منه (c1/mutate.mjs) */
export const V = (f) => import(pathToFileURL(resolve(POC, 'server/app/core', process.env.C1_DIR ?? 'validation', f.replace(/\.ts$/, '.js'))).href)
const { PhpArray, PhpFloat, fromBytes, toBytes, validUtf8 } = await V('php.ts')
export const enc = (v) => {
  if (v === undefined) return null
  if (v instanceof PhpArray) return { $a: [...v.entries()].map(([k, x]) => [enc(k), enc(x)]) }
  if (v instanceof PhpFloat) return { $f: Object.is(v.value, -0) ? '-0' : String(v.value) }
  if (typeof v === 'bigint' || (typeof v === 'number' && Number.isInteger(v) && !Number.isSafeInteger(v))) return { $i: String(BigInt(v)) }
  if (typeof v === 'number' && !Number.isInteger(v)) return { $f: String(v) }
  if (typeof v === 'string' && !validUtf8(v)) return { $b: toBytes(v).toString('base64') }
  if (v && typeof v === 'object' && v.toCodec) return v.toCodec()
  return v
}
export const dec = (v, file) => {
  if (v === null || typeof v !== 'object') return v
  if (v.$a) return PhpArray.of(v.$a.map(([k, x]) => [dec(k), dec(x, file)]))
  if (v.$f !== undefined) { const n = Number(v.$f === 'INF' ? Infinity : v.$f === '-INF' ? -Infinity : v.$f); return Number.isInteger(n) || !Number.isFinite(n) ? new PhpFloat(n) : n }
  if (v.$i !== undefined) { const b = BigInt(v.$i); return Number.isSafeInteger(Number(b)) ? Number(b) : b }
  if (v.$b !== undefined) return fromBytes(Buffer.from(v.$b, 'base64'))
  if (v.$file !== undefined) return file(v.$file)
  throw new Error('codec ' + JSON.stringify(v))
}
export const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

/** php بوقتٍ مجمَّد (libfaketime، C1_FAKETIME_LIB من c1/run.sh) — كي تتطابق «now/today» على الجانبين بلا محاكاة Carbon */
export const FROZEN = '2026-12-23 12:00:00' // Asia/Muscat
export const php = (args, opts = {}) => execFileSync('php', ['-d', 'memory_limit=2G', ...args], { stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1e9, ...opts, env: { ...process.env, TZ: 'UTC', LD_PRELOAD: process.env.C1_FAKETIME_LIB, FAKETIME: '2026-12-23 08:00:00.250000' } })
export const NOW = { sse: Number(php(['-r', 'echo time();']).toString()), us: 250000 }
if (NOW.sse !== Date.UTC(2026, 11, 23, 8) / 1000) { console.error('الوقت غير مجمَّد: اضبط C1_FAKETIME_LIB (انظر c1/run.sh)'); process.exit(2) }
