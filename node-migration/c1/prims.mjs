// C1 — مطابقة الأوّليّات: متّجهات مولَّدة ببذرة ثابتة، PHP الحقيقيّ مقابل TypeScript.   node c1/prims.mjs [اسم…]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { NOW, POC, V, dec, enc, mulberry32, php } from './lib/codec.mjs'
import { GEN, setPatterns } from './lib/prim-vectors.mjs'
const P = await V('php.ts'), T = await V('timelib.ts')
const opt = async (f) => { try { return await V(f) } catch (e) { if (/Cannot find|ERR_MODULE_NOT_FOUND/.test(String(e.code ?? e.message))) return {}; throw e } }
const A = await V('arr.ts')
const [U, X, N, C] = [await opt('strings.ts'), await opt('pcre.ts'), await opt('normalise.ts'), await opt('custom_rules.ts')]
// كلّ تعبيرٍ نمطيّ في القواعد المجرودة، وما تستعمله الإغلاقات
const pats = new Set(['~^https://[^\\s]+$~i', "/^[A-Za-z .'’\\-]+$/u", "/^[A-Za-z0-9 ,.'’\\-\\/#()]+$/u", '/\\A[\\pL\\pM]+\\z/u', '/\\A[\\pL\\pM\\pN_-]+\\z/u', '/^\\w+\\s?\\d*$/u', '/^\\w+\\s?\\d*$/', '/a.b$/', '/^a.*b/s',
  // ما لا يستعمله النظام اليوم وينقله المحوّل
  '/\\x41\\x{42}/u', '/\\x41B/', '/\\xe9/', '/\\xe9/u', '/bar\\Z/', '/bar\\z/', '/bar$/', '/bar$/D', '/^bar$/m', '/\\bfoo\\b/', '/\\bfoo\\b/u', '/foo\\B/', '/foo\\B/u', '/\\bé/u', '/\\e\\f\\r/', '/[\\e\\f]/', '/\\t\\n/', '/\\0/', '/^\\p{^L}+$/u', '/^\\P{^L}+$/u', '/^\\P{L}+$/u', '/^\\p{Arabic}/u', '/[]x]/', '/[-a]b/', '/[^-a]b/', '/[-a]b/u', '/^[^-a]b/u', '/[a-]b/u', '/[+--]/u', '/^\\p{Lu}/u', '/^\\p{^Lu}+$/u', '/((?>a)b)/', '/[&~!#%,:;<=>@`]b/', '/[&&]b/u', '/a.b/', '/[^]x]/', '/[\\w-]+$/', '/[a\\-z]b/', '/[\\^a]/', '/a++b/', '/a{2}+b/', '/(?>a+)b/', '/(?:ab)+?$/', '/(ab){2}/', '/a{2,}b/', '/a{,2}b/', '/a{x/', '/{/', '/a??b/', '/^(?!foo)/', '/(?<=foo)bar/', '/(?<!foo)bar/', '/(?P<n>a)(?<m>b)++x?/', '{^a}', '(^a)', '~a b # c\n b~x', '/^\\p{Latin}/u', '/^\\P{Arabic}/u', '/a\\/b/i', '  /^a/i ', '/\\#\\@\\_/', '/\\D\\W\\S/', '/[^\\d\\s]/u', '/\\h/', '/a|b|/', '/\\(/'])
const REFUSED = ['a^a', '/a', '', '/a/U', '/a/g', '/\\pL/', '/\\p/u', '/\\p{}/u', '/(a)\\1/', '/[\\W]/', '/[[:alpha:]]/', '/[abc/', '/[a/', '/\\K/', '/[\\b]/', '/[\\Z]/', '/(?#x)a/', '/(?i)a/', '/\\x/', '/\\N/', '/(?>a(?>b))/', '/(a)++/'].filter((p) => { try { X.pregMatch(p, 'a'); return true } catch { return false } })
JSON.stringify(JSON.parse(readFileSync(resolve(POC, 'c1/rules.json'), 'utf8')).sites.map((s) => s.sets), (_, v) => { if (typeof v === 'string' && /^(not_)?regex:/.test(v)) pats.add(v.replace(/^(not_)?regex:/, '')); return v })
setPatterns([...pats])
const cached = process.argv.includes('--cached'), first = process.argv.includes('--first')
const only = process.argv.slice(2).filter((x) => !x.startsWith('--'))
// بلدٌ غير عُمان لقاعدة الهاتف: ‎META_WHATSAPP_COUNTRY_CODE=971 node c1/prims.mjs waphone custphone‎
const tag = process.env.META_WHATSAPP_COUNTRY_CODE ? 'prims-country' : 'prims'
const dir = resolve(POC, 'c1/results'); mkdirSync(dir, { recursive: true })
const list = (a) => P.PhpArray.list(a)
const wide = (n) => (Math.abs(n) > 2 ** 53 ? 'فوق 2^53' : n) // مواضعُ لا يميّزها number، ولا يبلغها تاريخٌ حقيقيّ
const TS = {
  dates2: (s) => list([wide(T.strtotime(s, NOW)), wide(T.carbonParse(s, NOW)?.sse ?? null), T.strtotime(s, NOW) !== false && T.parsedDateIsReal(s), T.carbonParse(s, NOW)?.us ?? null]),
  // بلا «!»: ما لم يُذكر يُؤخذ من الآن
  dfmt: (f, t) => T.formatTime({ sse: t, us: 0 }, f),
  cff3: (f, s) => { const d = T.createFromFormat(f, s, NOW, 'Asia/Muscat'); return d ? list([wide(d.sse), d.us]) : false }, cff2: (f, s) => TS.cff(f, s),
  strtotime: (s) => T.strtotime(s, NOW), carbon: (s) => T.carbonParse(s, NOW)?.sse ?? null, date: (s) => T.strtotime(s, NOW) !== false && T.parsedDateIsReal(s),
  cff: (f, s) => { const d = T.createFromFormat('!' + f, s, NOW, 'UTC'); return d ? list([d.sse, T.formatTime(d, f, d.tz)]) : false },
  csv: (s) => list(P.strGetcsv(s)), snake: P.snake, studly: P.studly, ucfirst: P.ucfirst, upper: P.upper, lower: P.lower, is: P.strIs, trim: P.trim, mblen: P.mbStrlen, strlen: P.strlen,
  fstr: P.str, is_numeric: P.isNumeric, int: (s) => { const b = P.filterInt(s); return b === false ? false : Number.isSafeInteger(Number(b)) ? Number(b) : b }, toint: P.toInt, loose: P.looseEq, same: P.identical,
  cmp: (a, b) => Math.sign(P.smartCompare(a, b)), bignum: (a, b) => P.decCmp(P.dec(a), P.dec(b)),
  jsonv: P.jsonValidate, jsond: (s) => { try { return P.jsonDecode(s) } catch { return null } }, jsone: P.jsonEncode,
  url: U.isUrl, email: U.isEmail, email_rfc: U.isEmail, preg: (p, s) => X.pregMatch(p, s) !== null,
  strtrim: N.strTrim, norm: N.normalizeNumber, ascii: N.toAscii, parsestr: N.parseStr,
  aget: (a, k) => A.get(a, k, '-'), scheme: C.urlScheme, forget: (a, k) => { A.forget(a, k); return a }, dget: (a, k) => { const v = A.dataGet(a, k.split('.')); return v === A.MISSING ? '-' : v }, dset: (a, k, v) => A.dataSet(a, k.split('.'), v),
  safelink: C.safeLink, printer: C.printerAddress, platmail: C.platformEmail, waphone: C.whatsappPhone, custphone: C.customerPhoneRefusal,
}
const rng = mulberry32(20261223)
const lines = [], all = [] // all: ‎--cached‎ بأسماء يقرأ متّجهاتها وحدها
if (cached) for (const l of readFileSync(resolve(dir, `${tag}.in.jsonl`), 'utf8').trimEnd().split('\n')) { all.push(!only.length || only.includes(l.slice(6, l.indexOf('"', 6)))); if (all.at(-1)) lines.push(l) }
else for (const [name, gen] of Object.entries(GEN)) {
  if ((only.length && !only.includes(name)) || !TS[name]) { if (!TS[name]) console.log(`-- ${name}: لا مقابل بعد`); continue }
  for (const a of gen(rng)) { lines.push(JSON.stringify({ f: name, a: a.map(enc) })) }
}
const [i, o] = [resolve(dir, `${tag}.in.jsonl`), resolve(dir, `${tag}.out.jsonl`)]
if (!cached) writeFileSync(i, lines.join('\n') + '\n')
if (!cached) php([resolve(POC, 'c1/prim-oracle.php'), i, o])
const out = readFileSync(o, 'utf8').trimEnd().split('\n').filter((_, k) => !cached || all[k])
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
  if (JSON.stringify(p) !== JSON.stringify(r)) { if (process.env.C1_BY) (globalThis.by ??= {})[a[0]] = (globalThis.by[a[0]] ?? "") || `${l.slice(0, 120)} php=${out[k].slice(0, 60)} ts=${JSON.stringify(r).slice(0, 160)}`; if (first) { console.log(`KILLED ${f} ${l.slice(0, 200)}`); process.exit(1) } stat[f].bad++; bad++; if (stat[f].bad <= Number(process.env.C1_SHOW ?? 12)) console.log(`DIFF ${f} ${JSON.stringify(a)}\n   php=${JSON.stringify(p)}\n   ts =${JSON.stringify(r)}`) }
})
if (globalThis.by) console.log(Object.values(globalThis.by).join("\n"))
for (const c of 'eIOPpTZcrBoWXx') try { T.formatTime({ sse: 0, us: 0 }, c, 'UTC'); REFUSED.push(`date:${c}`) } catch (e) { if (!/غير منقول/.test(e.message)) REFUSED.push(`date:${c}`) }
for (const [v, ok] of [['@9223372036854775807', true], ['@9223372036854775808', false], ['@-9223372036854775808 -9999 sec', false]]) if ((T.strtotime(v, NOW) !== false) !== ok) REFUSED.push(v)
if (REFUSED.length) { console.log(`تعابير غير منقولة قُبلت بلا خطأ: ${REFUSED.join('  ')}`); bad++; if (first) process.exit(1) }
console.log(Object.entries(stat).map(([k, v]) => `${k}=${v.n}${v.bad ? `(${v.bad} فرق)` : ''}`).join(' '))
console.log(`prims: ${lines.length} متّجهًا، ${bad} فرق`)
process.exit(bad ? 1 : 0)
