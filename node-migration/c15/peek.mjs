// C15 — أداةُ فحص: يفتح مهمّةً من jobs.jsonl ويقيّم تعبيرًا بعد التخطيط.  node c15/peek.mjs <id> '<js>'
import './ts.mjs'
import { readFileSync } from 'node:fs'
const { PdfEngine, probe } = await import('../server/app/pdf/engine/engine.ts')
const j = readFileSync(import.meta.dirname + '/../results/c15/pdf/jobs.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).find((x) => x.id === process.argv[2])
probe.expr = process.argv[3] ?? readFileSync(0, 'utf8'); probe.text = (t) => console.log(typeof t === 'string' ? t : JSON.stringify(t, null, 1))
const e = new PdfEngine({ args: process.env.ABAAD_PDF_NO_SANDBOX === '1' ? ['--no-sandbox'] : [] }); await e.render(j); await e.stop(); process.exit(0)
