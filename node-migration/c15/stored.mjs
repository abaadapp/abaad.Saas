// C15 — المستنداتُ التاريخيّة لا تُمسّ: بصمةُ كلّ ملفٍّ محفوظٍ وصفِّه قبل فتح مساراته كلِّها من Node وبعده، والمسلَّمُ هو المحفوظُ بايتًا ببايت.   node c15/stored.mjs
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { N, POC, q, db, jarOf } from '../auto/lib.mjs'
const DIR = `${POC}/laravel-ref/storage/app/private`, sha = (b) => createHash('sha256').update(b).digest('hex'), files = () => { const o = {}; const go = (d) => { for (const f of readdirSync(d)) { const p = `${d}/${f}`; if (statSync(p).isDirectory()) go(p); else if (/\.(pdf|png)$/.test(f)) o[p.slice(DIR.length + 1)] = sha(readFileSync(p)) + ':' + statSync(p).mtimeMs } }; if (existsSync(DIR)) go(DIR); return o }
const T = ['platform_documents', 'signup_request_documents'], rows = async () => Object.fromEntries(await Promise.all(T.map(async (t) => [t, JSON.stringify(await q(`select id, pdf_path, ${t === 'platform_documents' ? 'pdf_hash, content_hash, signature_path, status' : 'pdf_sha256, pdf_status, revision, snapshot::text'} from ${t} order by id`))])))
let bad = 0; const ok = (n, c) => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}`) }, jar = await jarOf('super'), get = async (u) => { const r = await fetch(N + u, { headers: { Cookie: jar.ck() }, redirect: 'manual' }); return [r.status, Buffer.from(await r.arrayBuffer())] }
const f0 = files(), r0 = await rows(); let same = 0, all = 0
for (const d of await q('select id, pdf_path from platform_documents where pdf_path is not null order by id')) { all++; const [s, b] = await get(`/super-admin/documents/${d.id}/pdf`); if (s === 200 && b.equals(readFileSync(`${DIR}/${d.pdf_path}`))) same++; else console.log('  ', d.id, s, b.length) }
for (const d of await q('select id, signup_request_id r, pdf_path from signup_request_documents where pdf_path is not null order by id')) for (const x of ['', '?download=1']) { all++; const [s, b] = await get(`/super-admin/signup-requests/${d.r}/documents/${d.id}/pdf${x}`); if (s === 200 && b.equals(readFileSync(`${DIR}/${d.pdf_path}`))) same++; else console.log('  ', 'signup', d.id, s, b.length) }
ok(`المسلَّمُ هو المحفوظ بايتًا ببايت: ${same}/${all}`, all > 0 && same === all)
for (const b of await q('select distinct business_id b from invoices where signup_document_id is not null')) await get(`/super-admin/businesses/${b.b}/subscription-file`)
for (const i of await q('select number from invoices order by id desc limit 6')) await get(`/super-admin/invoices/${i.number}/pdf`)
const f1 = files(), touched = Object.keys(f0).filter((k) => f1[k] !== f0[k]); ok(`${Object.keys(f0).length} ملفًّا محفوظًا لم يتبدّل منها شيءٌ ولا زمنُ تعديله`, touched.length === 0); if (touched.length) console.log(touched.slice(0, 5)); const added = Object.keys(f1).filter((k) => !(k in f0)); console.log(`· أُضيف ${added.length} (ملفُّ الاشتراك المضموم يُحفظ جديدًا باسمه كما في Laravel)`)
const r1 = await rows(); for (const t of T) ok(`صفوفُ ${t} كما كانت`, r1[t] === r0[t])
console.log(`C15-STORED ${bad ? 'FAIL' : 'PASS'}`); await db.end(); process.exit(bad ? 1 : 0)
