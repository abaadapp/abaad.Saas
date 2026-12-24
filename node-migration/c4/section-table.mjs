// C4 — جدول القسم من المانيفست: كلّ مسارٍ في النطاق وتصنيفه وحاله في Node.  node c4/section-table.mjs ⇒ c4/SECTION-TABLE.md
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), { routes } = JSON.parse(readFileSync(resolve(POC, 'manifest/routes.json'), 'utf8'))
const re = /^\/(admin\/(settings|employees|job-titles|branch|branches|devices|activity|language|backup|archives|setup|alerts|subscription)(\/|$)|profile$|language$)/
const mine = existsSync(resolve(POC, 'server/start/routes_c4.ts')) ? readFileSync(resolve(POC, 'server/start/routes_c4.ts'), 'utf8') : ''
// ما لا يُقرأ من الأعلام: سببُ التصنيف مكتوبٌ بجانبه
const theirs = existsSync(resolve(POC, 'server/start/routes_c10.ts')) ? readFileSync(resolve(POC, 'server/start/routes_c10.ts'), 'utf8') : ''
const NOTE = [
  [/^admin\.settings\.index$/, 'قراءة', '**غير مكتمل**: ‎501‎ لمتجرٍ له رقمُ واتساب خاصّ أو رابطُ ربطٍ حديث (مصادرُ الجرس الثلاثة في shell/bell.ts: C10/C16)'],
  [/^admin\.subscription\./, 'مال/باقة', 'طلبُ إضافةٍ وتجديدها يُنشئ فاتورة اشتراك'],
  [/^admin\.settings\.accountingPolicies/, 'مال/باقة', 'يكتب صفَّ إعدادٍ وسطرَ سجلّ؛ وأثرُه على قيود ما يصدر بعده لمسار الدفتر'],
  [/^admin\.(backup|archives)\./, 'خارج الدفعة', 'نسخٌ واستعادةٌ مشفّرة لبيانات المتجر كلّها'],
  [/^admin\.employees\.(store|update|toggle)$/, 'كتابة + رواتب', 'تنادي PayrollAccruals::syncEmployee — القيدُ لمسار الدفتر (L-T5B)'],
]
const rows = routes.filter((r) => re.test(r.uri) && !r.domain).map((r) => {
  const n = NOTE.find(([p]) => p.test(r.name ?? '')) ?? []
  return { ...r, kind: n[1] ?? (r.method === 'GET' ? 'قراءة' : 'كتابة غير ماليّة'), why: n[2] ?? '', done: mine.includes(`\n  '${r.name}': [C`) }
})
const chains = {}; for (const r of rows) (chains[r.middleware.join(' → ')] ??= []).push(r)
let md = `# C4 — جدول القسم (مولَّد: node c4/section-table.mjs)\n\nالمسارات: ${rows.length} · مسجَّلة في Node: ${rows.filter((r) => r.done).length}\n`
for (const [chain, rs] of Object.entries(chains)) md += `\n## ${chain}\n\n| الطريقة | المسار | الاسم | المتحكّم | الصنف | في Node | ملاحظة |\n|---|---|---|---|---|---|---|\n` + rs.map((r) => `| ${r.method} | ${r.uri} | ${r.name} | ${r.action.split('\\').pop()} (${r.source}) | ${r.kind} | ${r.done ? 'مسجَّل' : theirs.includes(`\n  '${r.name}': [C`) ? 'عند C10' : '—'} | ${r.why} |`).join('\n') + '\n'
writeFileSync(resolve(POC, 'c4/SECTION-TABLE.md'), md); console.log(`${rows.length} routes, registered ${rows.filter((r) => r.done).length}`)
