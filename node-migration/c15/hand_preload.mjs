// C15 — يُحمَّل قبل خادم البناء (node --import): يُدخل الطفراتِ في ملفّات الباب، ويفتح بابَ تحكّمٍ محلّيًّا: ‎/on?i=‎ يشغّل طفرةً ويعيد ما مُرّ به منذ آخر سؤال، و‎/list‎
import { registerHooks } from 'node:module'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { instrument, S } from './hand_ast.mjs'
const ROOT = process.env.C15_HAND_ROOT, WHAT = new RegExp(process.env.C15_HAND_FILES)
registerHooks({ load(url, ctx, next) { if (!WHAT.test(url)) return next(url, ctx); const f = fileURLToPath(url); return { format: 'module', shortCircuit: true, source: instrument(f, readFileSync(f, 'utf8'), ROOT) } } })
createServer((q, r) => { const u = new URL(q.url, 'http://x'); if (u.pathname === '/list') return r.end(JSON.stringify(S.list)); const h = [...S.hits]; S.hits.clear(); S.on = Number(u.searchParams.get('i') ?? 0); r.end(JSON.stringify(h)) }).listen(Number(process.env.C15_HAND_PORT), '127.0.0.1').unref()
