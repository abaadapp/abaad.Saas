// C10 — اللقطةُ الأصليّة ← بذورُ القسم بأدوات Laravel ← لقطةُ العمل، ثمّ تعود القاعدةُ كما كانت مهما حدث
import { execFileSync } from 'node:child_process'
import { createInterface } from 'node:readline'
import { db, POC, q } from '../auto/lib.mjs'
import * as state from '../auto/state.mjs'
import { sink } from './sink.mjs'
const SCHEMA = 'c10_orig'
const tables = async () => (await q("select table_name t from information_schema.tables where table_schema='public' and table_type='BASE TABLE'")).map((r) => r.t)
async function keep() { await q(`create schema ${SCHEMA}`); await q((await tables()).map((t) => `create table ${SCHEMA}."${t}" as table public."${t}"`).join(';')); await q(`create table ${SCHEMA}._seq as select sequencename n, last_value v, start_value s from pg_sequences where schemaname='public'`) }
/** يعيد القاعدة كما كانت. آخرُ طلبٍ قد يكتب بعد ردّه (terminate) فيتقاطع مع الحذف: تُعاد الاستعادةُ كلُّها، ولا يُعفى منها */
async function giveBack(tries = 5) {
  try { await restore() } catch (e) { if (e.code !== '40P01' || tries <= 1) throw e; await new Promise((r) => setTimeout(r, 500)); return giveBack(tries - 1) }
}
async function restore() {
  const c = await db.connect()
  try {
    await c.query('begin'); await c.query('set local session_replication_role = replica')
    const ts = await tables()
    for (const t of ts) await c.query(`delete from public."${t}"`)
    for (const t of ts) await c.query(`insert into public."${t}" overriding system value select * from ${SCHEMA}."${t}"`)
    for (const s of (await c.query(`select n, v, s from ${SCHEMA}._seq`)).rows) await c.query(`select setval('public."${s.n}"', $1, $2)`, [s.v ?? s.s, s.v !== null])
    await c.query(`drop schema ${SCHEMA} cascade`); await c.query('commit')
  } catch (e) { await c.query('rollback'); throw e } finally { c.release() }
}
// ‎INERTIA_DEVTOOLS_ENABLED=false‎ كما في servers.sh: فهرسُ DevTools يكبر مع كلّ بذرٍ حتى يستنفد ذاكرة PHP فيسقط البذر
export let ids = {}
export async function world(work, seeds = ['seed.php']) {
  if ((await q("select 1 from information_schema.schemata where schema_name = $1", [SCHEMA])).length) { await giveBack(); console.log('# استُعيدت القاعدة من تشغيلٍ لم يكتمل') }
  await keep(); const server = await sink(Number(process.env.MAIL_PORT ?? Number(process.env.ABAAD_NODE_PORT) - 734))
  try {
    for (const s of seeds) { const out = execFileSync('php', [`${POC}/c10/${s}`], { encoding: 'utf8', maxBuffer: 1e8, env: { ...process.env, INERTIA_DEVTOOLS_ENABLED: 'false' } }); const last = out.trim().split('\n').at(-1) ?? ''; if (last.startsWith('{')) ids = { ...ids, ...JSON.parse(last) } }
    await state.createBaseline(); return await work(ids)
  } finally { await giveBack(); await state.dropBaseline(); server.close(); await db.end() }
}
/** ‎--shard=2/4‎: حصّةٌ من القائمة لخانةٍ من الخانات، ومجموعُ الحصص هو القائمةُ كلُّها */
const [PART, PARTS] = (process.argv.find((a) => a.startsWith('--shard='))?.slice(8) ?? '1/1').split('/').map(Number)
/** يشغّل القائمة ويطبع سطرًا لكلّ حالة، ويخرج بـ1 عند أيّ فرق */
export async function main(title, list, run) {
  // ‎--serve‎ (mutate.mjs): البذرُ مرّةً، ثمّ نمطٌ في كلّ سطرٍ من المدخل وحكمُه في سطر — واللقطةُ تُستعاد قبل كلّ جهةٍ كالعادة
  if (process.argv.includes('--serve')) {
    console.log('@@ready')
    for await (const line of createInterface({ input: process.stdin })) { const bad = await pass(title, list, run, line); console.log(`@@${bad ? 'bad' : 'ok'}`) }
    return 0
  }
  return pass(title, list, run, process.argv.find((a) => a.startsWith('--only='))?.slice(7))
}
async function pass(title, list, run, only) {
  const verbose = process.argv.includes('--verbose'); let bad = 0, ran = 0
  for (const def of list.filter((d) => !only || new RegExp(only).test(d.name)).filter((_, i) => i % PARTS === PART - 1)) {
    // دقيقةٌ أو يومٌ انقلب بين الجهتين (كلُّ الفرق عمرٌ نسبيٌّ واحدٌ بدرجةٍ تالية): يُعاد السيناريو كلُّه، ولا يُقبل فرق
    const aged = (d) => { const [a, b] = [d.laravel, d.node].map((v) => String(v)); return a.replace(/منذ [^":(]*?(دقيقة|دقيقتين|دقائق|ساعة|ساعتين|ساعات|يوم|يومين|أيام)/, '«»') === b.replace(/منذ [^":(]*?(دقيقة|دقيقتين|دقائق|ساعة|ساعتين|ساعات|يوم|يومين|أيام)/, '«»') && a.includes('منذ') }
    let r; try { r = await run(def); for (let k = 0; k < 2 && r.diffs.length && r.diffs.every(aged); k++) { console.log(`# ${def.name}: انقلب الوقتُ بين الجهتين — إعادةٌ كاملة`); r = await run(def) } } catch (e) { r = { diffs: [{ path: 'runner', laravel: String(e.stack).slice(0, 600), node: '' }], status: [] } }
    ran++; if (r.diffs.length) bad++
    console.log(`${r.diffs.length ? 'FAIL' : 'PASS'}  [${title}] ${def.name} → ${r.status.join(',')}`)
    for (const d of r.diffs.slice(0, verbose ? 40 : 4)) console.log(`   ✗ ${d.step !== undefined ? `#${d.step} ` : ''}${d.path}\n      L ${d.laravel}\n      N ${d.node}`)
  }
  console.log(`${title}: ${ran - bad}/${ran}`); return bad || !ran
}
