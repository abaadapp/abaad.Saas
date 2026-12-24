// C16 — تشغيلُ الطفرات وحده: يُحمَّل قبل خادم Node (NODE_OPTIONS=--import) ويفتح منفذَ تحكّمٍ على 127.0.0.1 يبدّل رقم الطفرة ويسرد ما بُلغ من شروط. لا أثرَ له في شيفرة الخادم.
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { hand } from './mut_global.mjs'
const HAND = !!process.env.C16_HAND
if (/bin\/server/.test(process.argv[1] ?? '')) {
  const core = () => import(pathToFileURL(resolve(import.meta.dirname, '../server/app/t11/gen/runtime/core.ts')).href)
  process.on('SIGTERM', () => setTimeout(() => process.exit(0), 300)) // منفذُ التحكّم لا يُبقي الخادمَ حيًّا
  createServer(async (req, res) => { const m = Number(req.url.slice(1)); let hits; if (HAND) { hits = [...hand.hits]; hand.id = m; hand.hits.clear() } else { const c = await core(); hits = [...c.hits]; c.setMut(m); c.hits.clear() } res.end(JSON.stringify(hits)) }).on('error', (e) => { console.error('منفذُ التحكّم', e.message); process.exit(1) }).listen(Number(process.env.C16_MUT_PORT), '127.0.0.1').unref()
}
