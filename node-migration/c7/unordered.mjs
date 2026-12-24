// C7 — قوائمُ يقرؤها Laravel بلا ORDER BY: ترتيبُها موضعُ الصفّ في ملفّ الجدول ويتبدّل بعد كلّ كتابة، فتُقارَن مجموعةً (LARAVEL-DIFFERENCES ج٧-٧ وC2-2)
const by = (key) => (a, b) => (JSON.stringify(key(a)) < JSON.stringify(key(b)) ? -1 : 1)
export function unordered(r) {
  const p = r?.page?.props
  if (!p) return
  for (const k of ['sources', 'kinds']) if (Array.isArray(p[k])) p[k].sort(by((x) => x))
  for (const l of p.current?.lines ?? []) for (const k of ['items', 'advances']) if (Array.isArray(l[k])) l[k].sort(by((x) => x))
  // ساعةُ التحديد «الآن» في الطلب نفسه: يختلف النظامان دقيقةً، وأجوبةُ الطفرات مسجَّلةٌ من قبل
  if (r.page.component === 'Admin/Finance/PaymentLinks')
    for (const s of p.settlements ?? []) for (const a of s.attributed ?? []) if (Math.abs(Date.parse(String(a.at).replace(' ', 'T') + ':00+04:00') - Date.now()) < 864e5) a.at = '«now»'
  if (r.page.component === 'Admin/Finance/Summary' && Array.isArray(p.accounts)) p.accounts.sort((a, b) => a.id - b.id)
}
