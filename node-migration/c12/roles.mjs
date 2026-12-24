// C12 — مصفوفةُ مسار × فاعل: كلُّ مسارٍ مسجَّلٍ يُطلب من كلّ دورٍ على Laravel ثمّ Node، وتُقارَن الحالةُ والوجهة وأنّ المرفوض لم يكتب صفًّا. الناتجُ roles.md مُودَع.
//   node c12/roles.mjs [--check]
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { routes } from './routes.mjs'
import { id, world, POC } from './world.mjs'
import { side } from './runner.mjs'
import { L, N } from './world.mjs'
const ACTORS = ['guest', 'super', 'psales', 'admin_a', 'manager_a', 'accountant_a', 'cashier_a', 'manualempty_a']
const mine = new Set([...readFileSync(resolve(POC, 'server/start/routes_c12.ts'), 'utf8').matchAll(/'(super-admin\.[^']+)':/g)].map((m) => m[1]))
const rows = [], bad = []
await world(ACTORS.slice(1), async () => {
  // معرّفاتٌ موجودة: فلا يُخفي 404 غيابَ الحارس
  const real = { business: id.shop_legacy, invoice: id.inv_renewal, addon: id.addon_website, plan: id.plan_pro, order: id.order_requested, attachment: id.attachment, docId: id.srd_issued }
  const of = (r) => { const u = r.uri; return u.includes('/users/') ? (u.endsWith('/restore') ? id.user_removed_a : id.user_cashier_b) : u.includes('/sectors/') ? id.sector2 : u.includes('/demo/') ? 2 : u.includes('/signup-requests/') ? id.sr_issued : u.includes('/businesses/') ? id.shop_legacy : u.includes('/documents/templates/') ? id.tpl_plain : u.includes('/documents/') ? id.pd_sent : u.includes('/service-terms/') ? id.terms_general : u.includes('/agreements/') ? id.doc_unified : u.includes('/invoices/') ? id.inv_renewal : u.includes('/plans/') ? id.plan_pro : u.includes('/addon-orders/') ? id.order_requested : u.includes('/business-addons/') ? id.ent_website : u.includes('/subscriptions/addons/') ? id.addon_website : id.sub_pending }
  for (const r of routes.filter((r) => mine.has(r.name))) {
    const path = r.uri.replace(/\{(\w+)\??\}/g, (_m, k) => real[k] ?? of(r)), cells = []
    for (const who of ACTORS) {
      const as = who === 'guest' ? null : who, def = { name: `${r.method} ${path} ${who}`, as, steps: [{ method: r.method, path, as, sheet: r.name.endsWith('xlsx') && as !== null, ...(r.method === 'GET' ? {} : { body: {} }), csrf: as === null ? false : undefined }] }
      const seen = []
      for (const base of [L, N]) { const s = await side(base, def), a = s.replies[0]; seen.push({ status: a.status, to: a.location?.replace(/\/\d+(?=\/|$)/g, '/«»') ?? null, wrote: Object.keys(s.rows).filter((t) => !(r.name === 'super-admin.invoices.pay' && t === 'platform_attachments')).sort().join(',') }) }
      const [l, n] = seen
      if (JSON.stringify(l) !== JSON.stringify(n)) bad.push(`${def.name}: L=${JSON.stringify(l)} N=${JSON.stringify(n)}`)
      if (who !== 'super' && l.status < 300) bad.push(`${def.name}: دورٌ غيرُ مدير المنصّة بلغ ${l.status}`)
      if (who !== 'super' && l.wrote) bad.push(`${def.name}: كُتب ${l.wrote}`)
      cells.push(l.status + (l.to && who !== 'super' ? ' → ' + l.to : ''))
    }
    rows.push(`| ${r.method} | \`${r.uri.replace('/super-admin', '')}\` | ${cells.join(' | ')} |`)
  }
})
const text = `# C12 — مسار × فاعل (مولَّد: \`node c12/roles.mjs\`، لا يُحرَّر بيد)\n\n${rows.length} مسارًا × ${ACTORS.length} فاعلين، بمعرّفاتٍ موجودة وجسمٍ فارغ. الحالةُ حالةُ Laravel، وNode يطابقها.\n\n| | المسار | ${ACTORS.join(' | ')} |\n|---|---|${ACTORS.map(() => '---|').join('')}\n${rows.join('\n')}\n`
const file = resolve(import.meta.dirname, 'roles.md')
for (const b of bad.slice(0, 40)) console.log('   ✗ ' + b)
if (process.argv.includes('--check')) { if (!existsSync(file) || readFileSync(file, 'utf8') !== text) { bad.push('roles.md قديم'); console.log('   ✗ roles.md لا يطابق المولَّد الآن: ' + text.split('\n').filter((x) => !(existsSync(file) ? readFileSync(file, 'utf8') : '').includes(x)).join(' ⏎ ')) } } else writeFileSync(file, text)
console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c12] الأدوار — ${rows.length} مسارًا × ${ACTORS.length}، ${bad.length} فروق`)
process.exit(bad.length ? 1 : 0)
