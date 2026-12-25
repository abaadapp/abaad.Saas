// بند ٨: متاجر لها إضافة مشتراة / اتفاق اشتراك موقَّع / سياسة addons_v1 — صفحات GET الثابتة تحت /admin يجب أن تتطابق في النظامين (لا 501).
//   node auto/addon-shops.mjs        يبذر ٣ متاجر اصطناعيّة (معرّفات ٩١–٩٣) ويقارن ثمّ ينظّف ما بذره.
import { L, N, q, USERS, jarOf, dropJar, fetchPage, gaps, compareResponses } from './lib.mjs'
import { variants } from './params.mjs'
import { shape, loadRoutes } from '../manifest/lib.mjs'
import { readNodeRoutes } from '../manifest/ingest.mjs'

const SHOPS = [
  { id: 91, key: 'addon_shop', what: 'extra-branch add-on' },
  { id: 92, key: 'agree_shop', what: 'subscription agreement' },
  { id: 93, key: 'policy_shop', what: 'addons_v1 policy' },
]
const src = USERS['admin_a@poc.test']
async function clean() {
  for (const s of SHOPS) {
    await q('delete from sessions where user_id in (select id from users where business_id = $1)', [s.id])
    await q('delete from users where business_id = $1', [s.id])
    for (const t of ['business_addons', 'subscription_agreements', 'branches']) await q(`delete from ${t} where business_id = $1`, [s.id])
    await q('delete from businesses where id = $1', [s.id])
  }
}
await clean()
for (const s of SHOPS) {
  await q(`insert into businesses (id, name, owner_name, plan_id, status, starts_at, ends_at, city, pricing_policy, created_at, updated_at)
           values ($1, $2, 'مالك تجريبي', 1, 'نشط', current_date - 365, current_date + 365, 'مسقط', $3, now(), now())`, [s.id, 'متجر ' + s.what, s.id === 93 ? 'addons_v1' : 'legacy'])
  await q(`insert into branches (business_id, name, phone, address, created_at, updated_at) values ($1, 'فرع', '90001', 'عنوان', now(), now())`, [s.id])
  if (s.id === 91) await q(`insert into business_addons (business_id, subscription_addon_id, source, starts_at, quantity, created_at, updated_at) values ($1, 6, 'purchase', current_date - 30, 1, now(), now())`, [s.id])
  // اتفاقيّة موقَّعة فعليّة: مرجعها الباقة 1، ميزاتٌ تخالف الباقة (تفتح ما تغلقه وتغلق ما تفتحه)، حدودٌ مخصّصة وغير محدودة، سعرٌ متّفق عليه ورسم تأسيس وخصم، وشروط ونسخة — فيُقرأ كلّ ما تقرؤه loadShop.agreement وPlanFeatures
  if (s.id === 92)
    await q(
      `insert into subscription_agreements (business_id, reference_plan_id, features, limits, strict_integrations, cycle, plan_price, discount_type, discount_value, setup_fee, agreed_total, renewal_price, reason, internal_notes, version, terms, created_at, updated_at)
       values ($1, 1, $2::json, $3::json, true, 'monthly', 20.000, 'fixed', 2.000, 5.000, 23.000, 18.000, 'اتفاقيّة موقَّعة (تجريبيّة)', 'ملاحظة داخليّة', 2, $4::json, now(), now())`,
      [s.id, JSON.stringify({ loyalty: true, marketing_tools: true, whatsapp: false, enterprise_transfers: false, reports_advanced: false }), JSON.stringify({ employees: { mode: 'custom', value: 2 }, branches: { mode: 'unlimited' } }), JSON.stringify({ payment: 'monthly' })]
    )

  const u = (await q(`insert into users (business_id, name, email, role, status, password, locale, created_at, updated_at)
    select $1, $2, $3, 'admin', 'نشط', password, 'ar', now(), now() from users where email = 'admin_a@poc.test' returning id`, [s.id, 'مستخدم ' + s.key, s.key + '@poc.test']))[0]
  USERS[s.key + '@poc.test'] = { ...src, id: u.id, business_id: s.id }
}
const man = loadRoutes().routes.filter((r) => r.method === 'GET' && !r.ref_patch && !r.domain && r.uri.replace(/^\//, '').startsWith('admin'))
const nodeShapes = new Set(readNodeRoutes().filter((r) => r.methods.includes('GET')).map((r) => shape(r.pattern)))
const routes = man.filter((r) => nodeShapes.has(shape(r.uri)))
const gp = gaps(); const bad = []; let n501 = 0, checks = 0
try {
  for (const s of SHOPS) {
    dropJar(s.key); const jar = await jarOf(s.key)
    const actor = { name: s.key, key: s.key, business_id: s.id, role: 'admin' }
    for (const r of routes) for (const v of r.uri.includes('{') ? (await variants(r, actor)).list.slice(0, 2).map((x) => x.uri) : ['/' + r.uri.replace(/^\//, '')]) {
      const uri = v
      if (uri.startsWith('/admin/dashboard')) continue // C2 (إحصاءات): 501 مسمّى
      const l = await fetchPage(L, jar, uri); const n = await fetchPage(N, jar, uri); checks++
      if (n.status === 501) n501++
      const c = compareResponses(l, n, gp, {})
      if (c.diffs.length || n.status === 501) bad.push({ shop: s.what, uri, L: l.status, N: n.status, diffs: c.diffs.slice(0, 2) })
    }
  }
} finally { await clean() }
console.log(`addon-shops: ${routes.length} route patterns × ${SHOPS.length} shops = ${checks} checks, 501 on Node: ${n501}, differences: ${bad.length}`)
for (const b of bad.slice(0, 25)) console.log(' ✗', JSON.stringify(b).slice(0, 400))
process.exit(bad.length ? 1 : 0)
