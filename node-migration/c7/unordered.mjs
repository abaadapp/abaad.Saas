// C7 — قوائمُ يقرؤها Laravel بلا ORDER BY: ترتيبُها موضعُ الصفّ في ملفّ الجدول ويتبدّل بعد كلّ كتابة، فتُقارَن مجموعةً (LARAVEL-DIFFERENCES ج٧-٧ وC2-2)
const by = (key) => (a, b) => (JSON.stringify(key(a)) < JSON.stringify(key(b)) ? -1 : 1)
export function unordered(r) {
  const p = r?.page?.props
  if (!p) return
  for (const k of ['sources', 'kinds']) if (Array.isArray(p[k])) p[k].sort(by((x) => x))
  if (r.page.component === 'Admin/Finance/Summary' && Array.isArray(p.accounts)) p.accounts.sort((a, b) => a.id - b.id)
}
