// C15 — قياسُ المحرّك: إقلاع، p50/p95 لكلّ عائلة، تزامن 1/2/4، ذاكرة (PSS)، وألفُ ورقة.  node c15/bench.mjs [--n 1000] [--part time|mix|leak|flags]
import './ts.mjs'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1] }
const OUT = import.meta.dirname + '/../results/c15/pdf', { PdfEngine } = await import('../server/app/pdf/engine/engine.ts')
const all = readFileSync(`${OUT}/jobs.jsonl`, 'utf8').trim().split('\n').map((l) => JSON.parse(l)), by = (re, n = 12) => all.filter((j) => re.test(j.id)).slice(0, n)
const SETS = { 'فاتورة/إيصال A4': by(/^(orderReceipt|taxInvoice|customerInvoice)-/), 'شريط حراريّ': by(/^(orderThermal|receipt|sheet)-/), 'تقريرٌ قصير': by(/^pdf-ReportDownload-(vat|staff|branches|bank|customers)-/), 'قائمةٌ طويلة (10–23 صفحة)': by(/^(financeReport|ordersReport|pdf-SalesRegister)-ar-1$/) }
const mix = [...SETS['فاتورة/إيصال A4'], ...SETS['شريط حراريّ'], ...SETS['تقريرٌ قصير']]
/** PSS لكلّ عمليّات المتصفّح (المشترك لا يُعدّ مرّتين) */
const pss = (pid) => { const kids = {}; for (const p of readdirSync('/proc')) if (/^\d+$/.test(p)) try { const s = readFileSync(`/proc/${p}/stat`, 'utf8'); (kids[s.slice(s.lastIndexOf(')') + 2).split(' ')[1]] ??= []).push(p) } catch {} ; let t = 0, n = 0; const go = (p) => { try { t += Number(/^Pss:\s+(\d+)/m.exec(readFileSync(`/proc/${p}/smaps_rollup`, 'utf8'))[1]); n++ } catch {} ; (kids[p] ?? []).forEach(go) }; go(String(pid)); return [Math.round(t / 1024), n] }
const q = (v, p) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * p))], ms = (x) => x.toFixed(0) + 'ms'
const extra = (arg('args', '') || '').split(' ').filter(Boolean), mk = (o = {}) => new PdfEngine({ queue: 1e6, recycle: 0, args: [...(process.env.ABAAD_PDF_NO_SANDBOX === '1' ? ['--no-sandbox'] : []), ...extra], ...o })
const watch = (e) => { let peak = 0; const t = setInterval(() => { if (e.pid) peak = Math.max(peak, pss(e.pid)[0]) }, 60); return () => { clearInterval(t); return peak } }
const part = arg('part', 'time')
if (part === 'time') {
  const cold = []; for (let i = 0; i < 5; i++) { const e = mk(), t = performance.now(); await e.render(mix[0]); cold.push(performance.now() - t); await e.stop() }
  console.log(`إقلاعٌ وأوّلُ ورقة: وسيط ${ms(q(cold, .5))}`)
  const e = mk({ parallel: 1 }); await e.render(mix[0]); await new Promise((r) => setTimeout(r, 1500)); const [idle, n] = pss(e.pid); console.log(`خاملًا: ${idle} MB في ${n} عمليّات`)
  for (const [k, js] of Object.entries(SETS)) { const v = [], end = watch(e); for (let r = 0; r < (js.length > 6 ? 5 : 4); r++) for (const j of js) { const t = performance.now(); await e.render(j); v.push(performance.now() - t) } console.log(`${k}: p50 ${ms(q(v, .5))} · p95 ${ms(q(v, .95))} · ذروة ${end()} MB (${v.length})`) }
  await e.stop()
}
if (part === 'leak') {
  const N = Number(arg('n', 1000)), x = mk({ parallel: 2 }); await x.render(mix[0]); const pid = x.pid; await new Promise((r) => setTimeout(r, 1000)); const row = [pss(pid)[0]], end = watch(x), v = []
  for (let k = 0; k < N; k += 100) { await Promise.all(Array.from({ length: 100 }, async (_, i) => { await x.render(mix[(k + i) % mix.length]) })); const t = performance.now(); await x.render(mix[0]); v.push(Math.round(performance.now() - t)); row.push(pss(pid)[0]) }
  console.log(`${N} ورقة، العمليّةُ نفسُها: ${x.pid === pid} · PSS كلَّ 100: ${row.join(' ')} MB · ذروة ${end()} · زمنُ الورقة نفسِها: ${v.join(' ')}ms`); await x.stop()
}
if (part === 'flags') {
  // كلُّ وسيطٍ يُرفع وحده فيظهر ما كان يوفّره؛ ثمّ ما يمكن أن يُزاد. الخاملُ بعد ثانيةٍ ونصف من ورقة، والذروةُ في مزيجٍ قصير
  const { ARGS } = await import('../server/app/pdf/engine/engine.ts'), drop = (re) => ARGS.filter((a) => !re.test(a)), few = mix.filter((_, i) => i % 2 === 0)
  const V = [['كما هو', ARGS], ['بلا jitless وحدّ الذاكرة', drop(/js-flags/)], ['+ حدّ عمليّات العرض 2', [...ARGS, '--renderer-process-limit=2']], ['بلا إطفاء العزل والمزايا', drop(/disable-features/)], ['بلا disable-gpu', drop(/disable-gpu/)], ['الأدنى: headless وحده', ['--headless']], ['+ no-zygote', [...ARGS, '--no-zygote']], ['+ in-process-gpu', [...ARGS, '--in-process-gpu']], ['+ single-process', [...ARGS, '--single-process', '--no-zygote']]]
  for (const [n, base] of V) { const x = mk({ parallel: 1, base }); try { await x.render(mix[0]); await new Promise((r) => setTimeout(r, 1500)); const [i, k] = pss(x.pid), end = watch(x), v = []; for (const j of few) { const t = performance.now(); await x.render(j); v.push(performance.now() - t) } console.log(`${n}: خاملًا ${i} MB في ${k} · ذروة ${end()} MB · p50 ${ms(q(v, .5))}`) } catch (e) { console.log(`${n}: سقط — ${e.constructor.name}`) } await x.stop() }
}
if (part === 'mix') for (const c of (arg('c', '1,2,4')).split(',').map(Number)) { const x = mk({ parallel: c }); await x.render(mix[0]); const end = watch(x), t = performance.now(); await Promise.all(Array.from({ length: 120 }, (_, i) => x.render(mix[i % mix.length]))); console.log(`تزامن ${c}: ${(120000 / (performance.now() - t)).toFixed(1)} ورقة/ث · ذروة ${end()} MB`); await x.stop() }
if (part === 'limit') { // حدُّ عمليّات العرض: ثلاثُ جولاتٍ متناوبة؛ ثمّ أسوأُ حال: قائمتان طويلتان معًا
  const { ARGS } = await import('../server/app/pdf/engine/engine.ts'), long = SETS['قائمةٌ طويلة (10–23 صفحة)']
  for (let r = 0; r < 3; r++) for (const [n, base] of [['بحدّ 2', [...ARGS, '--renderer-process-limit=2']], ['بلا حدّ', ARGS]]) { const x = mk({ parallel: 2, base }); await x.render(mix[0]); const end = watch(x), t = performance.now(); await Promise.all(Array.from({ length: 60 }, (_, i) => x.render(mix[i % mix.length]))); console.log(`${n}: ${(60000 / (performance.now() - t)).toFixed(1)} ورقة/ث · ذروة ${end()} MB`); await x.stop() }
  for (const c of [1, 2]) { const x = mk({ parallel: c }), end = watch(x), t = performance.now(); await Promise.all(Array.from({ length: 6 }, (_, i) => x.render(long[i % long.length]))); console.log(`قوائمُ طويلة، تزامن ${c}: ذروة ${end()} MB · ${((performance.now() - t) / 6).toFixed(0)}ms للورقة`); await new Promise((r) => setTimeout(r, 1500)); console.log(`  بعدها خاملًا: ${pss(x.pid)[0]} MB`); await x.stop() }
}
process.exit(0)
