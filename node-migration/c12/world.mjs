// C12 — عالمُ الاختبار: القاعدةُ كما هي تُلتقط (مخطّط c12_base)، ثمّ تُزاد بيانات القسم (seed.php) وتُلتقط أساسًا للسيناريوهات، وتعود كما كانت عند الانتهاء.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { q, db, jarOf, fetchPage, L, N, POC } from '../auto/lib.mjs'
import * as state from '../auto/state.mjs'
export { q, db, jarOf, fetchPage, L, N, POC, state }
export const OUT = resolve(POC, 'c12/results'); mkdirSync(OUT, { recursive: true })
// النسخةُ الأصليّة: وحدةُ auto/state.mjs نفسها على مخطّطٍ آخر (نمط C4)
const copy = resolve(OUT, 'original.mjs')
writeFileSync(copy, readFileSync(resolve(POC, 'auto/state.mjs'), 'utf8').replaceAll("'fnd_base'", "'c12_base'").replace("'./lib.mjs'", "'../../auto/lib.mjs'").replace(/process\.argv\[1\] === import\.meta\.filename/, 'false') + '\nexport const adopt = async () => { baseHashes = await tableHashes(BASE) }\n')
const original = await import(copy)
export const id = {}
export function php(script, args = []) {
  const p = spawnSync('php', [resolve(POC, 'c12', script), ...args], { encoding: 'utf8', maxBuffer: 1 << 28 })
  if (p.status !== 0 || (script === 'seed.php' && !p.stdout.includes('@@'))) throw new Error(`${script}: ${p.stderr}${p.stdout}`.slice(0, 3000))
  return p.stdout
}
const jars = new Map()
export async function actor(key) {
  if (!jars.has(key)) { const jar = await jarOf(key); jar.sid = (await q('select s.id from sessions s join users u on u.id = s.user_id where u.email = $1 order by s.last_activity desc limit 1', [`${key}@poc.test`]))[0]?.id; jars.set(key, jar) }
  return jars.get(key)
}
export const patch = (sid, data) => q(`update sessions set payload = encode(convert_to((convert_from(decode(payload, 'base64'), 'UTF8')::jsonb || $2::jsonb)::text, 'UTF8'), 'base64') where id = $1`, [sid, JSON.stringify(data)])
export const payload = async (sid) => { const r = (await q('select payload from sessions where id = $1', [sid]))[0]; return r ? JSON.parse(Buffer.from(r.payload, 'base64').toString('utf8')) : null }
export async function world(actors, work) {
  if ((await q("select 1 from information_schema.schemata where schema_name = 'c12_base'")).length) { await original.adopt(); await original.restoreBaseline(); console.log('# استُعيدت القاعدة من تشغيلٍ لم يكتمل') }
  await original.createBaseline()
  try {
    Object.assign(id, JSON.parse(php('seed.php').split('@@').at(-1)))
    for (const a of actors) await actor(a)
    await state.createBaseline()
    if (!process.argv.includes('--config')) await new Promise((r) => setTimeout(r, 60000 - (Date.now() % 60000))) // صفٌّ بُذر في دقيقة البدء نفسِها يُقرأ «الدقيقة» على جهةٍ دون أخرى
    return await work()
  } finally { await original.restoreBaseline(); await original.dropBaseline(); await state.dropBaseline(); await db.end() }
}
export { existsSync }
