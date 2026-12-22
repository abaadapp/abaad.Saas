// يولّد reports/T12-platform-routes.md من results/routes-all.json (php artisan route:list --json --except-vendor)
import { readFileSync, writeFileSync } from 'node:fs'
const all = JSON.parse(readFileSync(new URL('../results/routes-all.json', import.meta.url)))
const rows = all.filter((x) => x.uri.startsWith('super-admin'))
const act = (a) => String(a).replace('App\\Http\\Controllers\\', '')
function classify(r) {
  const u = r.uri, m = r.method.split('|')[0], a = act(r.action)
  if (/whatsapp|instagram|send-documents|google|meta|webhook/i.test(u)) return ['deferred-external', 'واتساب/إنستقرام/إرسال خارجيّ — لا اتصال خارجيّ']
  if (/pdf|xlsx|export|paper|purgeDownload|\/download|invoice-design|final-invoice|subscription-file|preview|termsBook|terms\/book/i.test(u + a)) return ['deferred-T9', 'PDF/تصدير/تنزيل ملفّ (mPDF) — المرحلة T9']
  if (/attachment|upload|logo|files\//i.test(u + a)) return ['deferred-T5C', 'مرفقات/رفع ملفّات — المرحلة T5C']
  if (m === 'GET') return ['read', 'قراءة']
  if (/businesses|subscriptions|invoice|payroll|addon|demo|plans|corrections|plan|renew|activate|payment|purge|signup-requests|agreement/i.test(u + a)) return ['write-money', 'كتابة ماليّة/على مستوى التاجر — تكافؤ صفًّا صفًّا وقيدًا قيدًا أو 501 موثّق']
  return ['write-nonfin', 'كتابة غير ماليّة (CRM/مستخدمون/قطاعات/إشعارات/لغة/إعدادات)']
}
const out = ['# T12 — جدول مسارات `super-admin/*` (من Laravel المرجعيّ في الفتحة)', '', `المصدر: \`php artisan route:list --json --except-vendor\` على \`laravel-ref\` (c611dfbf7). العدد: **${rows.length}** صفّ طريقة.`, '',
  'الحالة: `not-started` ما لم يُذكر خلافه في خانة الحالة (تُحدَّث بعد كلّ تسليم).', '', '| # | الطريقة | المسار | الاسم | الإجراء | الوسيط | التصنيف | الحالة |', '|--:|---|---|---|---|---|---|---|']
const counts = {}
rows.forEach((r, i) => {
  const [c] = classify(r); counts[c] = (counts[c] || 0) + 1
  const mw = r.middleware.filter((x) => /role|tenant/.test(x)).join(' ')
  out.push(`| ${i + 1} | ${r.method.replace('GET|HEAD', 'GET')} | \`${r.uri}\` | ${r.name ?? ''} | ${act(r.action)} | ${mw} | ${c} | not-started |`)
})
out.splice(4, 0, '', '## الملخّص', '', ...Object.entries(counts).map(([k, v]) => `- ${k}: ${v}`))
writeFileSync(new URL('../reports/T12-platform-routes.md', import.meta.url), out.join('\n') + '\n')
console.log(counts)
