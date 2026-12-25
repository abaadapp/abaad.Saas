// C15 الطبقة B — يجمع مهمّات الرسم (HTML من Node، مطابقٌ لـLaravel) من حالاتٍ مختارة: كلُّ عائلةٍ وقالب، قصيرًا وطويلًا، بلغتين
import './ts.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const POC = import.meta.dirname + '/..', OUT = `${POC}/results/c15/pdf`; mkdirSync(OUT, { recursive: true })
const { cases } = await import('./cases.mjs'), { db } = await import('../server/app/t4/env.ts'), { draw } = await import('./draw.mjs')
const all = (await cases(db)).filter((c) => c.op === 'act' && !c.sql?.some((q) => /share_expires|token_expires/.test(q)) || (['invoice', 'sale', 'thermal', 'quotation'].includes(c.op) && /\[(كبير|صغير|A5|58|58 كبير بكلّ شيء|بلا شعار|لا شيء|كلُّها|نصوص)\]/.test(c.name)))
const seen = new Map(), jobs = [], per = {}; let huge = 0
for (const c of all) {
  const g = await draw(c); if (!g.jobs) continue
  for (const j of g.jobs) {
    if (j.html.length > 1e6) { huge++; continue } // mPDF نفسُه يرفض ما جاوز pcre.backtrack_limit (مليون حرف) فلا مرجعَ يُقارن به؛ وخروجُه من محرّكنا في مهلته يفحصه engine.mjs
    const h = createHash('md5').update(JSON.stringify(j)).digest('hex'); if (seen.has(h)) continue
    const fam = (c.m ? `${c.m}${c.m === 'pdf' ? '-' + c.c.split('\\').pop().replace('Controller', '') : ''}${c.args?.[1] && typeof c.args[1] === 'string' ? '-' + c.args[1] : ''}` : c.op + '-' + c.name.replace(/^.*\[|\].*$/g, '').replace(/ /g, '_')) + '-' + c.locale
    const n = (per[fam] = (per[fam] ?? 0) + 1); if (n > (c.m ? 5 : 1)) continue
    seen.set(h, 1); jobs.push({ id: `${fam}-${n}`.replace(/[^\w\u0600-\u06ff-]/g, '_'), name: c.name, ...j })
  }
}
writeFileSync(`${OUT}/jobs.jsonl`, jobs.map((j) => JSON.stringify(j)).join('\n') + '\n')
console.log(`${jobs.length} مهمّة: ${jobs.filter((j) => j.kind === 'strip').length} شريطًا و${jobs.filter((j) => j.kind === 'sheet').length} ورقة · ${huge} أكبرُ ممّا يرسمه mPDF`); await db.end(); process.exit(0)
