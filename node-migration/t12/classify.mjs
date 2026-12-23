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
// حالة كلّ مسارٍ منقول (تُحدَّث يدويًّا بعد كلّ تسليم، وتُثبَت بـt12/run.mjs): complete = تكافؤ كامل بلا أيّ 501 قابل للوصول؛ ported-501 = منقول مع 501 موثّق لحالة قابلة للوصول
const PORTED = {
  'GET super-admin/flower-shops': ['complete', 'تحويلات 302 (G/P-flower-id)'],
  'GET super-admin/flower-shops/create': ['complete', ''],
  'GET super-admin/flower-shops/{id}': ['complete', 'معامل id رقميّ وإلّا 404'],
  'GET super-admin/flower-shops/{id}/edit': ['complete', ''],
  'GET super-admin/sectors/{id}': ['complete', 'تكافؤ كامل: مرشّحات وفرز وترقيم ومصفوفات واللغتان (مجموعة D)'],
  'GET super-admin/sectors': ['complete', 'تكافؤ كامل: الاستعلام بمصفوفاته، الصيانة 503، ضيف بلا استعلام'],
  'GET super-admin/crm': ['complete', 'تكافؤ كامل: الاستعلام بمصفوفاته، الصيانة 503، ضيف بلا استعلام'],
  'GET super-admin/crm/tasks': ['complete', 'تكافؤ كامل: الاستعلام بمصفوفاته، الصيانة 503، ضيف بلا استعلام'],
  'GET super-admin/crm/pipeline': ['complete', 'تكافؤ كامل: الاستعلام بمصفوفاته، الصيانة 503، ضيف بلا استعلام'],
  'GET super-admin/crm/reports': ['complete', 'تكافؤ كامل: الاستعلام بمصفوفاته، الصيانة 503، ضيف بلا استعلام'],
}
const status = (r) => PORTED[`${r.method.split('|')[0]} ${r.uri}`] ?? ['not-started', '']
const out = ['# T12 — جدول مسارات `super-admin/*` (من Laravel المرجعيّ في الفتحة)', '', `المصدر: \`php artisan route:list --json --except-vendor\` على \`laravel-ref\` (c611dfbf7). العدد: **${rows.length}** صفّ طريقة.`, '',
  'الحالة: `complete` (تكافؤ كامل بلا 501 قابل للوصول) · `ported-501` (منقول مع 501 موثّق) · `deferred-*` (مؤجَّل لمرحلة/سبب) · `not-started`. القرار الحاكم: 501 قابل للوصول ⇒ ليس مكتملًا.', '', '| # | الطريقة | المسار | الاسم | الإجراء | الوسيط | التصنيف | الحالة | ملاحظة |', '|--:|---|---|---|---|---|---|---|---|']
const counts = {}
rows.forEach((r, i) => {
  const [c] = classify(r); const [st, note] = status(r); const k = st === 'not-started' ? (c.startsWith('deferred') ? c : 'not-started/' + c) : st; counts[k] = (counts[k] || 0) + 1
  const mw = r.middleware.filter((x) => /role|tenant/.test(x)).join(' ')
  out.push(`| ${i + 1} | ${r.method.replace('GET|HEAD', 'GET')} | \`${r.uri}\` | ${r.name ?? ''} | ${act(r.action)} | ${mw} | ${c} | ${st === 'not-started' ? (c.startsWith('deferred') ? c : 'not-started') : st} | ${note} |`)
})
out.splice(4, 0, '', '## الملخّص', '', ...Object.entries(counts).map(([k, v]) => `- ${k}: ${v}`))
writeFileSync(new URL('../reports/T12-platform-routes.md', import.meta.url), out.join('\n') + '\n')
console.log(counts)
