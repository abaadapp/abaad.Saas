// طفرات التواريخ الثماني الباقية (c1/survived-mutants.json) على ما يصل حقولَ التاريخ في النظام فعلًا: ‎<input type=date|datetime-local|month>‎، وما يرسله عميل JSON (ISO بـZ أو ‎+04:00‎)،
// وما يكتبه مستوردٌ بيده، وtoday/tomorrow/now في القواعد نفسها. (1) المحرّك أمام PHP على هذه الصيغ  (2) كلّ طفرةٍ أمام المحرّك: أتغيّر جوابًا واحدًا؟  (3) برهان الثلاث المكافئة.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { NOW, POC, V, dec, enc, php } from './lib/codec.mjs'
const SRC = resolve(POC, 'server/app/core/validation'), code = readFileSync(resolve(SRC, 'timelib.ts'), 'utf8')
const M = [
  ['685', 'if (!u) return', 'if (false) return'],
  ['986', 'r.haveSp && r.spType === SP_WEEKDAY) r.sp', 'r.haveSp || r.spType === SP_WEEKDAY) r.sp'],
  ['1152', '(r.d < 0 && diff < 0)', '(r.d <= 0 && diff < 0)'],
  ['1199 أ', 'cur === after && t.haveZone && cur', 'cur === after || t.haveZone && cur'],
  ['1199 ب', 't.haveZone && cur >= 0', 't.haveZone || cur >= 0'],
  ['1199 ج', 'cur >= 0 && t.dst !== 0', 'cur >= 0 || t.dst !== 0'],
  ['1207', 't.sse - earlier < transition(', 't.sse - earlier <= transition('],
  ['1213', 't.sse - actual < at\n', 't.sse - actual <= at\n'],
  ['ضابطة: إزاحة مسقط', '? 14064 : 14400', '? 14064 : 10800'], // يجب أن تُرى، وإلّا فالفحص لا يرى شيئًا
]
const texts = ['today', 'tomorrow', 'yesterday', 'now', '', '0000-00-00', '2026-02-30', '2026-13-01'], z = (n) => String(n).padStart(2, '0')
for (let d = Date.UTC(2019, 11, 25); d < Date.UTC(2036, 0, 10); d += 864e5) {
  const [y, m, k] = [new Date(d).getUTCFullYear(), z(new Date(d).getUTCMonth() + 1), z(new Date(d).getUTCDate())], n = d / 864e5
  const h = z(n % 24), i = z((n * 7) % 60)
  texts.push(`${y}-${m}-${k}`, [`${y}-${m}-${k}T${h}:${i}`, `${y}-${m}-${k} ${h}:${i}:00`, `${y}-${m}-${k}T${h}:${i}:09.000Z`, `${y}-${m}-${k}T${h}:${i}:00+04:00`][n % 4], [`${k}/${m}/${y}`, `${k}-${m}-${y}`, `${k}.${m}.${y}`, `${y}/${m}/${k}`, `${Number(k)}/${Number(m)}/${y}`][n % 5])
  if (k === '01') texts.push(`${y}-${m}`)
}
const run = (T) => texts.map((s) => { try { return JSON.stringify([T.strtotime(s, NOW), T.carbonParse(s, NOW), T.strtotime(s, NOW) !== false && T.parsedDateIsReal(s)]) } catch (e) { return `! ${e.message}` } })
const T = await V('timelib.ts'), mine = run(T)
const [i, o] = ['in', 'out'].map((x) => resolve(POC, `c1/results/date-usage.${x}`))
writeFileSync(i, texts.map((s) => JSON.stringify({ f: 'dates2', a: [enc(s)] })).join('\n') + '\n'); php([resolve(POC, 'c1/prim-oracle.php'), i, o])
let bad = 0
readFileSync(o, 'utf8').trimEnd().split('\n').forEach((l, k) => { const [a, sse, real, us] = dec(JSON.parse(l).r).values(), want = JSON.stringify([a, sse === null ? null : { sse, us }, real]); if (want !== mine[k]) { if (bad++ < 5) console.log(`DIFF ${JSON.stringify(texts[k])} php=${want} ts=${mine[k]}`) } })
console.log(`${texts.length} نصًّا من صيغ النظام أمام PHP: ${bad} فرق`)
for (const [k, [line, a, b]] of M.entries()) {
  if (code.split(a).length !== 2) throw new Error(`السطر ${line}: «${a}» ليس وحيدًا`)
  const dir = resolve(SRC, '..', `mut_usage${k}`); cpSync(SRC, dir, { recursive: true })
  try { writeFileSync(resolve(dir, 'timelib.ts'), code.replace(a, () => b)); process.env.C1_DIR = `mut_usage${k}`; const n = run(await V('timelib.ts')).filter((x, q) => x !== mine[q]).length; if (line.startsWith('ضابطة') ? !n : n) bad++; console.log(`  السطر ${line}: ${n} جوابًا تغيّر`) } finally { rmSync(dir, { recursive: true }) }
}
// البراهين
const grammar = readFileSync(resolve(SRC, 'timelib_data.ts'), 'utf8'), words = (name) => [...new RegExp(`^${name} = (.*)$`, 'm').exec(grammar)[1].matchAll(/'([^']+)'/g)].map((m) => m[1])
const plain = ['ms', 'µs', 'weeks', 'week', ...['msec', 'millisecond', 'µsec', 'microsecond', 'usec', 'sec', 'second', 'min', 'minute', 'hour', 'day', 'fortnight', 'forthnight', 'month', 'year'].flatMap((u) => [u, `${u}s`]), ...['dayfulls', 'dayfull', 'dayabbr', 'dayspecial'].flatMap(words)]
const unknown = plain.filter((u) => T.strtotime(`+1 ${u}`, NOW) === false)
console.log(`685: كلُّ وحدةٍ تقبلها القواعد (${new Set(plain).size}) معروفة: ${unknown.length ? 'لا ' + unknown : 'نعم'} — فالحارس لا يُبلغ`)
const reads = code.split('\n').filter((l) => /spAmount/.test(l) && !/spAmount(:| =)/.test(l))
console.log(`986: spAmount لا يُقرأ إلّا في ${reads.length} موضع «${reads[0]?.trim()}» وهو داخل شرط SP_WEEKDAY`)
let gap = 0; for (const wb of [0, 1]) for (let diff = -6; diff <= 6; diff++) if ((diff < 0 || diff <= -wb) !== diff <= -wb) gap++
console.log(`1152: عند r.d = 0 يختلف الشرطان في ${gap} حالة من 26`)
process.exit(bad || unknown.length || reads.length !== 1 || gap ? 1 : 0)
