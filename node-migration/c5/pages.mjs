// C5 — قراءاتُ الصندوق: كلُّ فاعلٍ (ومعه جهازُه) × لغتان × HTML/XHR، كلُّ الخصائص بعمق عدا auto/known-gaps.json، والحالةُ بعدها كما هي عند Laravel.
//   node c5/pages.mjs [--quick: ثمانيةُ فاعلين أثناء التطوير] [--only نمط] [--shard 1/3] [--full: اللغتان × الصيغتان معًا]
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gaps } from '../auto/lib.mjs'
import { actor, fetchPage, id, L, N, compare, dictDiffs, OUT, q, world } from './world.mjs'
const at = process.argv.indexOf('--only'), only = at > 0 ? new RegExp(process.argv[at + 1]) : /./, FULL = process.argv.includes('--full')
const QUICK = ['admin_a', 'cashier_a', 'c5_fin@till1', 'c5_b2@till2', 'cashier_a@tillb', 'c5_set@tilloff', 'admin_g', 'support:admin_a']
const sh = process.argv.indexOf('--shard'), [part, of] = sh > 0 ? process.argv[sh + 1].split('/').map(Number) : [1, 1]
const ACTORS = (process.argv.includes('--quick') ? QUICK : ['super', 'psales', 'admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'delivery_a', 'cashier_a', 'manual_a', 'manualempty_a', 'bound_a', 'admin_b', 'cashier_b', 'admin_c', 'admin_e', 'admin_f', 'cashier_f', 'admin_g', 'cashier_h',
  'c5_fin', 'c5_fin@till1', 'cashier_a@till1', 'cashier_a@till1b', 'cashier_a@till1c', 'cashier_a@till2', 'c5_set@tilloff', 'admin_a@tilloff2', 'admin_a@tillb', 'cashier_a@tillb', 'cashier_b@tillb', 'c5_b2@till2', 'c5_b2m@till1', 'cashier_a@bad', 'cashier_a@nopipe', 'c5_nopos', 'c5_other@till1', 'support:admin_a', 'support:cashier_a']).filter((_, i) => i % of === part - 1)
const PAGES = () => ['/pos', '/pos/cashier', '/pos/me', '/pos/orders', '/pos/payments', '/pos/receipts', '/pos/receipts?x=1', '/pos/customers', '/pos/settings', '/pos/setup', '/pos/stock-feed', '/pos/print-jobs',
  ...['', 'C5', 'c5-000001', '%20%D9%A1%20', '91234567', '٩١٢٣٤٥٦٧', '9222', 'سالم', 'xx', '%25_', '968', 'ي'].map((s) => `/pos/receipts/search?q=${s}`), '/pos/receipts/search', '/pos/receipts/C5-000001', '/pos/receipts/NOPE-1',
  ...['cu_plain', 'cu_en', 'cu_warn', 'cu_block', 'cu_gone', 'cu_other', 'cu_nolang'].map((k) => `/pos/till-customers/${id[k]}`), '/pos/till-customers/99999999999999999999'].filter((p) => only.test(p))
/** كلُّ صيغ البحث والعملاء للفاعلين الثمانية؛ ولغيرهم صيغةٌ من كلّ مسار (الفرقُ بينهم في الصلاحية والفرع لا في البحث) */
const core = (p) => !/search\?q=(?!91234567)|till-customers/.test(p) || p.endsWith(`/${id.cu_plain}`) || p.endsWith(`/${id.cu_warn}`)
const JSONISH = /stock-feed|print-jobs|receipts\/|till-customers/
const CLOCK = /\.(ago|lastSeen)$/
let n = 0; const bad = [], gp = gaps()
await world(ACTORS, async () => {
  // أوّلُ صندوقٍ في متجر الفرع الواحد يُفعَّل من GET ‎/pos‎ فيأخذه السابقُ من النظامين: يُقاس في till/first-device، وهنا لكلّ متجرٍ صندوق
  await q(`insert into pos_devices (business_id, branch_id, name, token_hash, status) select b.business_id, min(b.id), 'قائم', 'z' || b.business_id, 'نشط' from branches b where b.deleted_at is null and not exists (select 1 from pos_devices d where d.business_id = b.business_id) group by b.business_id`)
  const pages = PAGES(), orig = await q('select id, locale from users')
  for (const locale of ['ar', 'en']) {
    await q('update users set locale = $1', [locale])
    const one = async (who) => {
      const jar = who === 'guest' ? null : await actor(who)
      for (const path of QUICK.includes(who) ? pages : pages.filter(core)) for (const xhr of [false, true]) {
        if (!FULL && xhr !== (locale === 'en')) continue
        const opt = JSONISH.test(path) && xhr ? { headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' } } : { xhr }
        // عدّادُ المعدّل واحدٌ للنظامين فينقص بين الطلبين (يُقاس وحدَه في writes: throttle/*)
        const pair = async () => { const l = await fetchPage(L, jar, path, opt); return compare(l, await fetchPage(N, jar, path, opt), gp).filter((d) => d.path !== 'header.x-ratelimit-remaining') }
        n++
        let diffs = await pair()
        for (let k = 0; k < 3 && diffs.length && diffs.every((d) => CLOCK.test(d.path)); k++) diffs = await pair() // عبورُ الثانية بين الطلبين
        if (diffs.length) bad.push({ who, locale, path, xhr, diffs: diffs.slice(0, 5) })
      }
    }
    const all = ['guest', ...ACTORS]
    for (let i = 0; i < all.length; i += 8) await Promise.all(all.slice(i, i + 8).map(one))
  }
  for (const u of orig) await q('update users set locale = $2 where id = $1', [u.id, u.locale])
})
if (dictDiffs().length) bad.push({ who: '-', locale: 'en', path: 'translations', diffs: dictDiffs().slice(0, 5) })
const kinds = {}
for (const b of bad) for (const d of b.diffs) (kinds[`${b.path.replace(/\d+/g, '#')} ${d.path.replace(/\[\d+\]/g, '[]')}`] ??= []).push({ who: b.who, locale: b.locale, xhr: b.xhr, path: b.path, ...d })
for (const [k, v] of Object.entries(kinds).slice(0, 14)) console.log(`  ✗ ${v.length}× ${k}`, JSON.stringify(v[0]).slice(0, 420))
writeFileSync(resolve(OUT, 'pages.json'), JSON.stringify(bad, null, 1))
console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c5] القراءات — ${n} مقارنة، ${bad.length} مختلفة`)
process.exit(bad.length ? 1 : 0)
