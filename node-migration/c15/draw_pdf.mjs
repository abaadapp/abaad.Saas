// C15 الطبقة B — يرسم jobs.jsonl بالمحرّك:  node c15/draw_pdf.mjs [--only re] [--parallel n]
import './ts.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1] }
const OUT = import.meta.dirname + '/../results/c15/pdf', { PdfEngine, probe } = await import('../server/app/pdf/engine/engine.ts')
const jobs = readFileSync(`${OUT}/jobs.jsonl`, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((j) => new RegExp(arg('only', '')).test(j.id))
const e = new PdfEngine({ parallel: Number(arg('parallel', 3)), queue: 1e6, args: ['--no-sandbox'] }), t0 = Date.now(), ms = {}
if (arg('text')) probe.text = (t, j) => writeFileSync(`${OUT}/${j.id}.txt`, t)
await Promise.all(jobs.map(async (j) => { try { const t = performance.now(), b = await e.render(j); ms[j.id] = performance.now() - t; writeFileSync(`${OUT}/${j.id}.chromium.pdf`, b) } catch (x) { console.log('✗', j.id, x.message) } }))
const v = Object.values(ms).sort((a, b) => a - b); console.log(`${jobs.length} في ${((Date.now() - t0) / 1000).toFixed(1)}ث · p50 ${v[v.length >> 1]?.toFixed(0)}ms`, e.stats); await e.stop(); process.exit(0)
