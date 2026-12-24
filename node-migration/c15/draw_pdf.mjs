// C15 الطبقة B — يرسم jobs.jsonl بالمحرّك:  node c15/draw_pdf.mjs [--only re] [--parallel n]
import './ts.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1] }
const OUT = import.meta.dirname + '/../results/c15/pdf', { PdfEngine, probe } = await import('../server/app/pdf/engine/engine.ts')
const jobs = readFileSync(`${OUT}/jobs.jsonl`, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((j) => new RegExp(arg('only', '')).test(j.id))
const e = new PdfEngine({ parallel: Number(arg('parallel', 3)), queue: 1e6, args: process.env.ABAAD_PDF_NO_SANDBOX === '1' ? ['--no-sandbox'] : [], ...(arg('bin') ? { bin: arg('bin') } : {}) }), t0 = Date.now(), ms = {}
// نصٌّ ركب على جاره: خليّةٌ محتواها أعرضُ منها بعد توزيع الأعمدة — لا يراه عددُ الصفحات ولا نصُّ الملفّ
let over = 0
probe.expr = `document.body.innerText+'\\u0001'+[...document.querySelectorAll('thead,tfoot')].map(x=>x.innerText).join(' ')+'\\u0002'+[...document.querySelectorAll('td,th')].filter(c=>c.scrollWidth>c.clientWidth+2&&c.innerText.trim()&&!c.querySelector('table')).map(c=>c.innerText.trim().slice(0,40)+' '+c.scrollWidth+'>'+c.clientWidth).slice(0,3).join(' ¦ ')`
probe.text = (t, j) => { const [text, o] = t.split('\u0002'); if (arg('text')) writeFileSync(`${OUT}/${j.id}.txt`, text); if (o) { over++; if (over <= 12) console.log('ركوب', j.id, o.slice(0, 200)) } }
await Promise.all(jobs.map(async (j) => { try { const t = performance.now(), b = await e.render(j); ms[j.id] = performance.now() - t; writeFileSync(`${OUT}/${j.id}.chromium.pdf`, b) } catch (x) { console.log('✗', j.id, x.message) } }))
const v = Object.values(ms).sort((a, b) => a - b); console.log(`${jobs.length} في ${((Date.now() - t0) / 1000).toFixed(1)}ث · p50 ${v[v.length >> 1]?.toFixed(0)}ms · أوراقٌ فيها نصٌّ يركب على جاره: ${over}`, e.stats); await e.stop(); process.exit(0)
