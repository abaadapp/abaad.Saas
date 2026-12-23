// C1 — مطابقة الأوّليّات: متّجهات مولَّدة ببذرة ثابتة، PHP الحقيقيّ مقابل TypeScript.   node c1/prims.mjs [اسم…]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { NOW, POC, V, dec, enc, mulberry32, php } from './lib/codec.mjs'
import { GEN, setPatterns } from './lib/prim-vectors.mjs'
const P = await V('php.ts'), T = await V('timelib.ts')
const opt = async (f) => { try { return await V(f) } catch (e) { if (/Cannot find|ERR_MODULE_NOT_FOUND/.test(String(e.code ?? e.message))) return {}; throw e } }
const [U, X, N, C] = [await opt('strings.ts'), await opt('pcre.ts'), await opt('normalise.ts'), await opt('custom_rules.ts')]
// كلّ تعبيرٍ نمطيّ في القواعد المجرودة، وما تستعمله الإغلاقات
const pats = new Set(['~^https://[^\\s]+$~i', "/^[A-Za-z .'’\\-]+$/u", "/^[A-Za-z0-9 ,.'’\\-\\/#()]+$/u", '/\\A[\\pL\\pM]+\\z/u', '/\\A[\\pL\\pM\\pN_-]+\\z/u', '/^\\w+\\s?\\d*$/u', '/^\\w+\\s?\\d*$/', '/a.b$/', '/^a.*b/s'])
JSON.stringify(JSON.parse(readFileSync(resolve(POC, 'c1/rules.json'), 'utf8')).sites.map((s) => s.sets), (_, v) => { if (typeof v === 'string' && /^(not_)?regex:/.test(v)) pats.add(v.replace(/^(not_)?regex:/, '')); return v })
setPatterns([...pats])
const cached = process.argv.includes('--cached'), first = process.argv.includes('--first')
const only = process.argv.slice(2).filter((x) => !x.startsWith('--'))
const dir = resolve(POC, 'c1/results'); mkdirSync(dir, { recursive: true })
const list = (a) => P.PhpArray.list(a)
const TS = {
  strtotime: (s) => T.strtotime(s, NOW), carbon: (s) => T.carbonParse(s, NOW)?.sse ?? null, date: (s) => T.strtotime(s, NOW) !== false && T.parsedDateIsReal(s),
  cff: (f, s) => { const d = T.createFromFormat('!' + f, s, NOW, 'UTC'); return d ? list([d.sse, T.formatTime(d, f, 'UTC')]) : false },
  csv: (s) => list(P.strGetcsv(s)), snake: P.snake, studly: P.studly, ucfirst: P.ucfirst, upper: P.upper, lower: P.lower, is: P.strIs, trim: P.trim, mblen: P.mbStrlen, strlen: P.strlen,
  fstr: P.str, is_numeric: P.isNumeric, int: (s) => { const b = P.filterInt(s); return b === false ? false : Number.isSafeInteger(Number(b)) ? Number(b) : b }, loose: P.looseEq, same: P.identical,
  cmp: (a, b) => Math.sign(P.smartCompare(a, b)), bignum: (a, b) => P.decCmp(P.dec(a), P.dec(b)),
  jsonv: P.jsonValidate, jsond: (s) => { try { return P.jsonDecode(s) } catch { return null } }, jsone: P.jsonEncode,
  url: U.isUrl, email: U.isEmail, email_rfc: U.isEmail, preg: (p, s) => X.pregMatch(p, s) !== null,
  strtrim: N.strTrim, norm: N.normalizeNumber, ascii: N.toAscii, parsestr: N.parseStr,
  safelink: C.safeLink, printer: C.printerAddress, platmail: C.platformEmail, waphone: C.whatsappPhone, custphone: C.customerPhoneRefusal,
}
const rng = mulberry32(20261223)
const lines = []
if (cached) for (const l of readFileSync(resolve(dir, 'prims.in.jsonl'), 'utf8').trimEnd().split('\n')) lines.push(l)
else for (const [name, gen] of Object.entries(GEN)) {
  if ((only.length && !only.includes(name)) || !TS[name]) { if (!TS[name]) console.log(`-- ${name}: لا مقابل بعد`); continue }
  for (const a of gen(rng)) { lines.push(JSON.stringify({ f: name, a: a.map(enc) })) }
}
const [i, o] = [resolve(dir, 'prims.in.jsonl'), resolve(dir, 'prims.out.jsonl')]
if (!cached) writeFileSync(i, lines.join('\n') + '\n')
if (!cached) php([resolve(POC, 'c1/prim-oracle.php'), i, o])
const out = readFileSync(o, 'utf8').trimEnd().split('\n')
if (out.length !== lines.length) { console.error('oracle stopped early', out.length, lines.length); process.exit(2) }
// ترتيب مفاتيح الكائن لا يعني شيئًا في الترميز؛ والأعداد العائمة تُقارن قيمةً
const canon = (v) => (v && typeof v === 'object' ? (v.$a ? { $a: v.$a.map(([k, x]) => [k, canon(x)]) } : v.$f !== undefined ? { $f: String(Number(v.$f === 'INF' ? Infinity : v.$f === '-INF' ? -Infinity : v.$f)) } : v) : v)
const stat = {}
let bad = 0
lines.forEach((l, k) => {
  const { f, a } = JSON.parse(l)
  let r
  try { r = { r: canon(enc(TS[f](...a.map((x) => dec(x))))) } } catch (e) { r = { t: e.php ? e.php.split('\\').pop() : `TS ${e.stack.split('\n').slice(0, 3).join(' ')}` } }
  const p = JSON.parse(out[k])
  if ('r' in p) p.r = canon(p.r)
  stat[f] ??= { n: 0, bad: 0 }
  stat[f].n++
  if (JSON.stringify(p) !== JSON.stringify(r)) { if (first) { console.log(`KILLED ${f} ${l.slice(0, 200)}`); process.exit(1) } stat[f].bad++; bad++; if (stat[f].bad <= Number(process.env.C1_SHOW ?? 12)) console.log(`DIFF ${f} ${JSON.stringify(a)}\n   php=${JSON.stringify(p)}\n   ts =${JSON.stringify(r)}`) }
})
console.log(Object.entries(stat).map(([k, v]) => `${k}=${v.n}${v.bad ? `(${v.bad} فرق)` : ''}`).join(' '))
console.log(`prims: ${lines.length} متّجهًا، ${bad} فرق`)
process.exit(bad ? 1 : 0)
