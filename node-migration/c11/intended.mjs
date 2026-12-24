// C11 — الفروقُ المقصودة عن Laravel، يُثبَت أنّها قائمةٌ في الجانبين كما وُثّقت (LARAVEL-DIFFERENCES).   node c11/intended.mjs
//   C11-2: قيمةُ مورّدٍ تبدأ بـ«=» صيغةٌ حيّةٌ في ملفّ Laravel، ونصٌّ كما كُتب في ملفّ Node
//   C11-9: مرفقٌ محتواه HTML أو SVG باسم ‎.pdf‎ يعرضه Laravel صفحةً في نطاق اللوحة، وNode يرسله ملفًّا لا يُعرض
import { unzip } from '../c2/unzip.mjs'
import { actor, fetchPage, id, L, N, q, T, world, xsrf } from './world.mjs'
const VALUES = ['=1+1', '=HYPERLINK("https://x.test","س")', '=', '==a & <b>'], bad = []
const check = (what, ok) => { if (!ok) bad.push(what) }
await world(['admin_a'], async () => {
  const jar = await actor('admin_a')
  const get = async (base) => { const r = await fetch(base + '/admin/suppliers/export/xlsx?expected_business_id=1', { headers: { Cookie: jar.ck() } }); const bytes = Buffer.from(await r.arrayBuffer()); return { status: r.status, bytes, parts: r.status === 200 ? new Map(unzip(bytes)) : new Map() } }
  const write = (values) => q('update suppliers set name = $2, contact_person = $3, notes = $4, phone = $5 where id = $1', [id.s1, ...values]), part = (r) => r.parts.get('xl/worksheets/sheet1.xml') ?? ''
  await write(['=1+1', null, null, null]); const l = await get(L)
  await write(VALUES); const n = await get(N)
  check('Laravel لم يعد يكتب صيغة: راجع C11-2', l.status === 200 && /<f>/.test(part(l)))
  check(`حالة Node ${n.status}`, n.status === 200)
  check('في ملفّ Node صيغة', part(n) !== '' && !/<f[ >]/.test(part(n)))
  const esc = (v) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  for (const v of VALUES) check(`ضاعت القيمة ${v}`, (n.parts.get('xl/sharedStrings.xml') ?? '').includes(`>${esc(v)}</t>`))
  for (const [name, bytes, live] of [['HTML', '<!DOCTYPE html><html><body><script>1</script></body></html>', 'text/html'], ['SVG', '<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>', 'image/svg+xml']]) {
    const types = []
    for (const [i, base] of [L, N].entries()) {
      const body = new FormData()
      for (const [k, v] of Object.entries({ supplier_id: id.s1, supplier_ref: `X-${name}-${i}`, issued_at: T.today, subtotal: '1' })) body.append(k, String(v))
      body.append('attachment', new Blob([bytes], { type: 'application/pdf' }), 'فاتورة.pdf')
      await fetchPage(base, jar, '/admin/purchases/invoices', { method: 'POST', xhr: true, body, headers: { 'X-XSRF-TOKEN': xsrf(jar), Referer: L + '/admin/purchases' } })
      const [bill] = await q('select id from supplier_invoices where supplier_ref = $1', [`X-${name}-${i}`])
      const r = await fetch(`${base}/admin/purchases/invoices/${bill?.id}/attachment`, { headers: { Cookie: jar.ck() } })
      types.push(`${r.status} ${r.headers.get('content-type')}`)
      check(`${name}: المحتوى تبدّل`, (await r.text()) === bytes)
    }
    check(`${name}: Laravel لم يعد يعرضه (${types[0]}): راجع C11-9`, types[0].startsWith('200 ' + live))
    check(`${name}: Node يعرضه (${types[1]})`, types[1] === '200 application/octet-stream')
  }
})
for (const b of bad) console.log('   ✗', b)
console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c11] الفروقُ المقصودة (C11-2، C11-9) — ${bad.length} خلل`)
process.exit(bad.length ? 1 : 0)
