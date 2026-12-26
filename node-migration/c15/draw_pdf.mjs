// C15 الطبقة B — يرسم jobs.jsonl بالمحرّك:  node c15/draw_pdf.mjs [--only re] [--parallel n]
import './ts.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1] }
const OUT = arg('dir', import.meta.dirname + '/../results/c15/pdf'), { PdfEngine, probe } = await import('../server/app/pdf/engine/engine.ts'), { plan } = await import('../server/app/pdf/engine/split.ts')
const jobs = readFileSync(`${OUT}/jobs.jsonl`, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((j) => new RegExp(arg('only', '')).test(j.id))
const OPT = { parallel: Number(arg('parallel', 3)), queue: 1e6, args: process.env.ABAAD_PDF_NO_SANDBOX === '1' ? ['--no-sandbox'] : [], ...(arg('bin') ? { bin: arg('bin') } : {}) }, e = new PdfEngine(OPT), t0 = Date.now(), ms = {}
// نصٌّ ركب على جاره: خليّةٌ محتواها أعرضُ منها بعد توزيع الأعمدة — لا يراه عددُ الصفحات ولا نصُّ الملفّ
let over = 0
// --tagged: الأوراقُ نفسُها بوسوم البنية (وهي مطفأةٌ في الإنتاج) لتقول rule.py في أيّ صفحةٍ يقع كلُّ صفّ. والدورُ يُسمّى صراحةً: Chromium يخمّن أنّ بعض الجداول تنسيقٌ فلا يسمها
//   --cut: ضابطٌ عكسيّ — صفوفٌ يُسمح بقطعها، وrule.py يجب أن يراها
const TAG = process.argv.includes('--tagged'), CUT = process.argv.includes('--cut'); if (TAG) { probe.tagged = true; for (const j of jobs) j.html = (CUT ? j.html.replace(/<\/td>/g, '<br>١<br>٢<br>٣<br>٤<br>٥</td>') : j.html).replace(/<table\b/g, '<table role="table"') + (CUT ? '<style>tr{break-inside:auto!important;page-break-inside:auto!important}</style>' : '') }
probe.expr = `document.body.innerText+'\\u0001'+[...document.querySelectorAll('thead,tfoot')].map(x=>x.innerText).join(' ')+'\\u0002'+[...document.querySelectorAll('td,th')].filter(c=>c.scrollWidth>c.clientWidth+2&&c.innerText.trim()&&!c.querySelector('table')).map(c=>c.innerText.trim().slice(0,40)+' '+c.scrollWidth+'>'+c.clientWidth).slice(0,3).join(' ¦ ')`
probe.text = TAG ? null : (t, j) => { const [text, o] = t.split('\u0002'); if (arg('text')) writeFileSync(`${OUT}/${j.id}.txt`, text); if (o) { over++; if (over <= 12) console.log('ركوب', j.id, o.slice(0, 200)) } }
// تقريرٌ فوق 500 صفّ يُرسم دفعاتٍ ثمّ يُجمع: نصُّه المرجعيُّ ووسومُه من رسمه كاملًا، والملفُّ المُقارَن هو ما يخرجه المحرّكُ دفعات
const long = jobs.filter((j) => j.kind === 'sheet' && plan(j.html, 500)), whole = new PdfEngine({ ...OPT, part: 1e9, timeoutMs: 60000 }), isLong = new Set(long)
const draw = async (g, j, keep = true) => { try { const t = performance.now(), b = await g.render(j); if (!keep) return; ms[j.id] = performance.now() - t; writeFileSync(`${OUT}/${j.id}.${CUT ? 'cut' : TAG ? 'tagged' : 'chromium'}.pdf`, b) } catch (x) { console.log('✗', j.id, x.message) } }
await Promise.all(jobs.map((j) => (isLong.has(j) ? draw(whole, j, TAG) : draw(e, j))))
if (!TAG) { probe.text = null; probe.expr = undefined; await Promise.all(long.map((j) => draw(e, j))) }
await whole.stop(); if (long.length) console.log(`# ${long.length} ورقةً رُسمت دفعات`)
const v = Object.values(ms).sort((a, b) => a - b); console.log(`${jobs.length} في ${((Date.now() - t0) / 1000).toFixed(1)}ث · p50 ${v[v.length >> 1]?.toFixed(0)}ms · أوراقٌ فيها نصٌّ يركب على جاره: ${over}`, e.stats); await e.stop(); process.exit(0)
