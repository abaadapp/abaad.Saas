// C11-2 — فرقٌ مقصود: قيمةُ مورّدٍ تبدأ بـ«=» صيغةٌ حيّةٌ في ملفّ Laravel، ونصٌّ كما كُتب في ملفّ Node.   node c11/formula.mjs
import { unzip } from '../c2/unzip.mjs'
import { actor, id, L, N, q, world } from './world.mjs'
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
})
for (const b of bad) console.log('   ✗', b)
console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c11] الصيغةُ في ملفّ الموردين نصّ — ${VALUES.length} قيم، ${bad.length} خلل`)
process.exit(bad.length ? 1 : 0)
