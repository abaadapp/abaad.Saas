// C15 — قياسُ المحرّك: إقلاع، p50/p95 لكلّ عائلة، تزامن 1/2/4، ذاكرة (PSS)، وألفُ ورقة.  node c15/bench.mjs [--n 1000] [--part time|leak|flags] [--args "..."]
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
const extra = (arg('args', '') || '').split(' ').filter(Boolean), mk = (o = {}) => new PdfEngine({ queue: 1e6, recycle: 0, args: ['--no-sandbox', ...extra], ...o })
const watch = (e) => { let peak = 0; const t = setInterval(() => { if (e.pid) peak = Math.max(peak, pss(e.pid)[0]) }, 60); return () => { clearInterval(t); return peak } }
const part = arg('part', 'time')
if (part === 'time') {
  const cold = []; for (let i = 0; i < 5; i++) { const e = mk(), t = performance.now(); await e.render(mix[0]); cold.push(performance.now() - t); await e.stop() }
  console.log(`إقلاعٌ وأوّلُ ورقة: وسيط ${ms(q(cold, .5))}`)
  const e = mk({ parallel: 1 }); await e.render(mix[0]); await new Promise((r) => setTimeout(r, 1500)); const [idle, n] = pss(e.pid); console.log(`خاملًا: ${idle} MB في ${n} عمليّات`)
  for (const [k, js] of Object.entries(SETS)) { const v = [], end = watch(e); for (let r = 0; r < (js.length > 6 ? 5 : 4); r++) for (const j of js) { const t = performance.now(); await e.render(j); v.push(performance.now() - t) } console.log(`${k}: p50 ${ms(q(v, .5))} · p95 ${ms(q(v, .95))} · ذروة ${end()} MB (${v.length})`) }
  await e.stop()
  for (const c of [1, 2, 4]) { const x = mk({ parallel: c }); await x.render(mix[0]); const end = watch(x), t = performance.now(), v = []; await Promise.all(Array.from({ length: 160 }, async (_, i) => { await x.render(mix[i % mix.length]); v.push(1) })); const s = (performance.now() - t) / 1000; console.log(`تزامن ${c}: ${(160 / s).toFixed(1)} ورقة/ث · ذروة ${end()} MB`); await x.stop() }
}
if (part === 'leak') {
  const N = Number(arg('n', 1000)), x = mk({ parallel: 2 }); await x.render(mix[0]); const pid = x.pid; await new Promise((r) => setTimeout(r, 1000)); const row = [pss(pid)[0]], end = watch(x), v = []
  for (let k = 0; k < N; k += 100) { await Promise.all(Array.from({ length: 100 }, async (_, i) => { await x.render(mix[(k + i) % mix.length]) })); const t = performance.now(); await x.render(mix[0]); v.push(Math.round(performance.now() - t)); row.push(pss(pid)[0]) }
  console.log(`${N} ورقة، العمليّةُ نفسُها: ${x.pid === pid} · PSS كلَّ 100: ${row.join(' ')} MB · ذروة ${end()} · زمنُ الورقة نفسِها: ${v.join(' ')}ms`); await x.stop()
}
if (part === 'flags') { const x = mk({ parallel: 1 }); await x.render(mix[0]); await new Promise((r) => setTimeout(r, 1500)); const [i, n] = pss(x.pid), end = watch(x), v = []; for (const j of mix) { const t = performance.now(); await x.render(j); v.push(performance.now() - t) } console.log(`${arg('name', extra.join(' ') || 'كما هو')}: خاملًا ${i} MB/${n} · ذروة ${end()} MB · p50 ${ms(q(v, .5))}`); await x.stop() }
process.exit(0)
