// C4 — صفحاتُ القراءة: كلُّ فاعلٍ × لغتان × HTML/XHR × معرّفات (متجره، جاره، غائب، محذوف) × استعلامات. كلُّ الخصائص بعمق عدا auto/known-gaps.json.
//   node c4/pages.mjs [--only نمط] [--full: اللغتان × الصيغتان معًا بدل عربيّة/HTML وإنجليزيّة/XHR]
// لا يُختبر ما لا يطابق قيد المسار (‎/admin/employees/abc‎): لا يبلغ Node أصلًا، يخدمه Laravel خلف nginx.
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { compareResponses, gaps } from '../auto/lib.mjs'
import { actor, fetchPage, id, L, N, q, world } from './world.mjs'
import { OUT } from './lib.mjs'
const at = process.argv.indexOf('--only'), only = at > 0 ? new RegExp(process.argv[at + 1]) : /./, FULL = process.argv.includes('--full')
const ACTORS = ['super', 'psales', 'admin_a', 'manager_a', 'accountant_a', 'cashier_a', 'manual_a', 'manualempty_a', 'admin_b', 'admin_c', 'admin_e', 'c4_hr', 'c4_hrpay', 'c4_hrold', 'c4_settings', 'c4_mgr', 'c4_mgrview', 'c4_inbox', 'c4_admin2', 'c4_boutique', 'c4_nobiz', 'support:admin_a', 'support:admin_c']
const PAGES = () => {
  const people = ['admin_a', 'manager_a', 'manual_a', 'c4_hr', 'c4_hrold', 'c4_mgr', 'c4_admin2', 'c4_sales', 'c4_off', 'removed_a', 'admin_b', 'super']
  return ['/admin/branches', '/admin/branches?b=2&a=1&c[]=x&c[]=y%20z', '/admin/branches?a.b=1&a b=2&10=x&9=y', '/admin/employees', '/admin/employees/create', ...people.flatMap((p) => [`/admin/employees/${id[p]}`, `/admin/employees/${id[p]}/edit`]), '/admin/employees/999999', '/admin/employees/99999999999999999999',
    '/admin/activity', '/admin/activity?q=100%25', '/admin/activity?q=%20خصم_خاص%20', '/admin/activity?q=بمبلغ', '/admin/activity?q=موظف&page=2', '/admin/activity?action=updated', '/admin/activity?action=&q=', '/admin/activity?page=99', '/admin/activity?page=-1&q=0', '/profile', ...(EXTRA ?? [])].filter((p) => only.test(p))
}
const EXTRA = ['/admin/devices', '/admin/settings/templates/sale', '/admin/settings', ...['branches', 'employees', 'devices', 'activity', 'trash', 'policies', 'backup', 'chart'].map((x) => `/admin/settings?section=${x}`)]
// فروعُ الموظّف في Laravel بلا ORDER BY (ترتيبُ الخطّة): تُقارَن مجموعةً
const canon = (r, who) => (who === 'super' && r.page?.props && (r.page.props.csrf = null), r.page?.props?.employee?.branches?.sort((a, b) => a - b), r)
let n = 0; const bad = [], gp = gaps()
await world([...ACTORS, 'node:super'], async () => {
  const pages = PAGES(), orig = await q('select id, locale from users')
  for (const locale of ['ar', 'en']) {
    await q('update users set locale = $1', [locale])
    const one = async (who) => {
      const jar = who === 'guest' ? null : await actor(who)
      const node = who === 'super' ? await actor('node:super') : jar // وميضُ المنع يُستهلك في الطلب التالي: جلسةٌ لكلّ نظام
      for (const path of pages) for (const xhr of [false, true]) {
        if (!FULL && xhr !== (locale === 'en')) continue
        const pair = async () => compareResponses(canon(await fetchPage(L, jar, path, { xhr }), who), canon(await fetchPage(N, node, path, { xhr }), who), gp).diffs
        n++
        let diffs = await pair()
        // «منذ 5 ثوانٍ» بين طلبين عبرا الثانية: يُعاد الزوجُ حين لا يختلف إلّا هذا
        for (let k = 0; k < 3 && diffs.length && diffs.every((d) => /\.(ago|time)$/.test(d.path)); k++) diffs = await pair()
        // وجهازٌ بطيءٌ لا يجيب الاثنان في ثانيةٍ واحدة: ثانيةٌ إلى ثلاثٍ بعدُ في Node (وهو المسؤولُ ثانيًا) مرورُ الوقت نفسِه، وما سواها فرق
        const seconds = (v) => Number(/^"?(?:منذ (\d+) (?:ثانية|ثوان)|(\d+) seconds? ago)/.exec(v ?? '')?.slice(1).find(Boolean) ?? NaN)
        diffs = diffs.filter((d) => { const gap = seconds(d.node) - seconds(d.laravel); return !(/\.(ago|time)$/.test(d.path) && gap >= 1 && gap <= 3) })
        if (diffs.length) bad.push({ who, locale, path, xhr, diffs: diffs.slice(0, 5) })
      }
    }
    const all = ['guest', ...ACTORS]
    for (let i = 0; i < all.length; i += 5) await Promise.all(all.slice(i, i + 5).map(one))
  }
  for (const u of orig) await q('update users set locale = $2 where id = $1', [u.id, u.locale])
})
const kinds = {}
for (const b of bad) for (const d of b.diffs) (kinds[`${b.path.replace(/\d+/g, '#')} ${d.path.replace(/\[\d+\]/g, '[]')}`] ??= []).push({ who: b.who, locale: b.locale, xhr: b.xhr, path: b.path, ...d })
for (const [k, v] of Object.entries(kinds).slice(0, 40)) console.log(`  ✗ ${v.length}× ${k}`, JSON.stringify(v[0]).slice(0, 600))
writeFileSync(resolve(OUT, 'pages.json'), JSON.stringify(bad, null, 1))
console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c4] الصفحات — ${n} مقارنة، ${bad.length} مختلفة`)
process.exit(bad.length ? 1 : 0)
