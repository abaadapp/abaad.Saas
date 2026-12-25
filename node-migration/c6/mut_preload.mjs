// C6 — تشغيلُ الطفرات وحده (NODE_OPTIONS=--import): منفذُ تحكّمٍ على 127.0.0.1 يبدّل رقمَ الطفرة ويسرد ما بُلغ من شروط. لا أثرَ له في شيفرة الخادم.
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const HAND = 100000, hits = new Set()
let id = -1
globalThis.__c6mut = (i, x) => { hits.add(i); return i === id ? !x : x }
globalThis.__c6val = (i, x) => { hits.add(i); return i === id ? (x ? null : true) : x }
if (/bin\/server/.test(process.argv[1] ?? '') && process.env.C6_MUT_PORT) {
  const core = () => import(pathToFileURL(resolve(import.meta.dirname, '../server/app/runtime/core.ts')).href)
  process.on('SIGTERM', () => setTimeout(() => process.exit(0), 300))
  createServer(async (req, res) => {
    const c = await core(), seen = [...c.hits, ...hits]
    id = Number(req.url.slice(1)); c.setMut(id < HAND ? id : -1); c.hits.clear(); hits.clear()
    res.end(JSON.stringify(seen))
  }).on('error', (e) => { console.error('منفذُ التحكّم', e.message); process.exit(1) }).listen(Number(process.env.C6_MUT_PORT), '127.0.0.1').unref()
}
