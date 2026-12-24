// C15 — ملفُّ الاشتراك المضموم: من Laravel (FPDI داخل mPDF) ومن Node (pdf-lib) على الخادمين، ومعهما الفاتورةُ وحدها؛ يُحفظان ويقارنهما join.py صفحةً صفحة.   node c15/join.mjs <مجلّد>
import { mkdirSync, writeFileSync } from 'node:fs'
import { L, N, q, db, jarOf } from '../auto/lib.mjs'
const D = process.argv[2]; mkdirSync(D, { recursive: true }); const jar = await jarOf('super'), list = []
for (const { b } of await q('select distinct business_id b from invoices where signup_document_id is not null order by 1')) for (const x of ['', '?addenda=0']) for (const kind of ['subscription-file', 'final-invoice']) {
  if (kind === 'final-invoice' && x) continue
  const id = `${b}-${kind}${x ? '-بلا-ملاحق' : ''}`, r = {}
  for (const [k, base] of [['L', L], ['N', N]]) {
    // الملفُّ يُحفظ في المرّة الأولى ويُسلَّم محفوظًا بعدها: يُمحى المحفوظُ المصطنع ليضمّ كلُّ نظامٍ بنفسه
    if (kind === 'subscription-file') await q("delete from platform_attachments where business_id = $1 and kind = 'subscription_file'", [b])
    const f = await fetch(`${base}/super-admin/businesses/${b}/${kind}${x}`, { headers: { Cookie: jar.ck() }, redirect: 'manual' }); r[k] = f.status; if (f.status === 200) writeFileSync(`${D}/${id}.${k}.pdf`, Buffer.from(await f.arrayBuffer()))
  }
  list.push({ id, ...r })
}
writeFileSync(`${D}/list.json`, JSON.stringify(list)); console.log(JSON.stringify(list)); await db.end(); process.exit(0)
