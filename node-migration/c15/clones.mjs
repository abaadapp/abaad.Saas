// C15 — نسخةٌ من قاعدة الفتحة لكلّ عمليّة اختبارٍ متوازية: لا تتعارك على قفلٍ ولا ينتظر بعضُها بعضًا. الأصلُ للأولى، والنسخُ تُمحى بعد الانتهاء.
// ومجلّدُ التخزين كذلك: اسمُ الملفّ المؤرشف ثابتٌ في الاختبار، فكانت شظيّةٌ تمحو ملفَّ أختها.
import { createRequire } from 'node:module'
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
const pg = createRequire(import.meta.dirname + '/../server/package.json')('pg'), SRC = process.env.ABAAD_POC_DB
if (!SRC || SRC === 'abaad') throw new Error('clones: ABAAD_POC_DB')
const admin = async (f, database = 'postgres') => { const c = new pg.Client({ host: '127.0.0.1', port: Number(process.env.PGPORT ?? 54329), user: 'abaad_poc', password: readFileSync(import.meta.dirname + '/../secrets/pg-password.txt', 'utf8').trim(), database }); await c.connect(); try { return await f(c) } finally { await c.end() } }
export async function clones(n, tag = 'p') { // وسمٌ غير p: كلُّها نسخ، والأصلُ لا يُمسّ
  const names = Array.from({ length: n }, (_, i) => (i || tag !== 'p' ? `${SRC}_${tag}${i}` : SRC)), disk = mkdtempSync(`${tmpdir()}/c15-disk-`), at = (i) => `${disk}/${i}`
  for (let i = 0; i < n; i++) cpSync(process.env.ABAAD_STORAGE_DIR ?? `${import.meta.dirname}/../laravel-ref/storage`, at(i), { recursive: true })
  const drop = () => (rmSync(disk, { recursive: true, force: true }), wipe()), wipe = () => admin(async (c) => { for (const d of names.filter((d) => d !== SRC)) await c.query(`drop database if exists "${d}" with (force)`) })
  // خادمٌ متّصلٌ بالأصل يمنع النسخ: يُفصل فيعيد الاتّصال وحده
  // صفٌّ عُدّل يبقى في الفهرس بموضعه الأوّل وفي الجدول بموضعه الجديد: استعلامٌ بلا ترتيبٍ (تقريرُ الأصناف) يخرج بترتيبين بحسب ما يختاره المخطّط لحظتَها، فيختلف Laravel عن نفسه.
  // الكتابةُ من جديد تجعل الموضعين واحدًا، والمقارنةُ على حالها (C13)
  await wipe(); await admin((c) => c.query('vacuum (full, analyze)'), SRC); await admin(async (c) => { for (const d of names.filter((d) => d !== SRC)) { await c.query('select pg_terminate_backend(pid) from pg_stat_activity where datname = $1', [SRC]); await c.query(`create database "${d}" template "${SRC}"`) } })
  return { env: (i) => ({ ...process.env, ABAAD_POC_DB: names[i], DB_DATABASE: names[i], PGDATABASE: names[i], ABAAD_STORAGE_DIR: at(i), LARAVEL_STORAGE_PATH: at(i) }), drop }
}
