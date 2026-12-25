// C15 — يُحمَّل قبل خادم البناء (node --import): يُدخل الطفراتِ في ملفّات الباب، ويوقف الساعةَ والعشوائيَّ فيُقارَن الردُّ بايتًا ببايت، ويفتح بابَ تحكّمٍ محلّيًّا:
//   ‎/on?i=‎ يشغّل طفرةً ويبدأ العشوائيَّ من أوّله ويعيد ما مُرّ به منذ آخر سؤال · ‎/list‎ الطفراتُ كلُّها. لا يعرفه خادمُ التشغيل: لا يُحمَّل إلّا من hand.mjs
import { registerHooks, syncBuiltinESMExports } from 'node:module'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'
import { instrument, S } from './hand_ast.mjs'
const E = process.env, WHAT = new RegExp(E.C15_HAND_FILES), at = Number(E.C15_HAND_NOW)
// مصافحةُ القاعدة تأخذ عشوائيَّها من الأصل: وصلةٌ جديدةٌ في الخلفيّة لا تزيح ما يُقارَن
const real = crypto.randomBytes, back = () => /node_modules\/pg/.test(new Error().stack)
let n = 0; const sha = (x) => crypto.createHash('sha256').update('c15|' + x).digest()
crypto.randomBytes = (size, cb) => { if (back()) return real(size, cb); let b = Buffer.alloc(0); while (b.length < size) b = Buffer.concat([b, sha(n++)]); b = b.subarray(0, size); return cb ? void setImmediate(cb, null, b) : b }
crypto.randomInt = (a, b) => (b === undefined ? (sha(n++).readUInt32BE() % a) : a + (sha(n++).readUInt32BE() % (b - a)))
crypto.randomUUID = () => sha(n++).toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12}).*/, '$1-$2-$3-$4-$5')
crypto.randomFillSync = (b) => { crypto.randomBytes(b.byteLength).copy(Buffer.from(b.buffer ?? b, b.byteOffset ?? 0, b.byteLength)); return b }
syncBuiltinESMExports(); Math.random = () => sha(n++).readUInt32BE() / 2 ** 32
if (at) { const D = Date; globalThis.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(at) } static now() { return at } } }
const NOLIB = E.C15_HAND_NOLIB === '1' // حزمةُ الضمّ غيرُ مثبَّتة
registerHooks({ resolve(spec, ctx, next) { if (NOLIB && spec === 'pdf-lib') throw new Error('غائبة'); return next(spec, ctx) }, load(url, ctx, next) { if (!WHAT.test(url)) return next(url, ctx); const f = fileURLToPath(url); return { format: 'module', shortCircuit: true, source: instrument(f, readFileSync(f, 'utf8'), E.C15_HAND_ROOT) } } })
S.on = Number(E.C15_HAND_ON ?? 0)
createServer((q, r) => { const u = new URL(q.url, 'http://x'); if (u.pathname === '/list') return r.end(JSON.stringify(S.list)); const h = [...S.hits]; S.hits.clear(); S.on = Number(u.searchParams.get('i') ?? 0); n = 0; r.end(JSON.stringify(h)) }).listen(Number(E.C15_HAND_PORT), '127.0.0.1').unref()
