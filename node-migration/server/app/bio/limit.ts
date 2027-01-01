/**
 * صفحة الروابط — حدُّ الفتح لكلّ عنوان. غرضُه حمايةُ المعالج من واحدٍ يطلب بلا توقّف، لا عدُّ الزبائن: شبكاتُ الجوال تُخرج آلافَ المشتركين
 * من عنوانٍ واحد، فقصّةُ إنستغرام لمحلٍّ معروفٍ تفتح الصفحةَ مئاتِ المرّات في الدقيقة من العنوان نفسِه.
 * والعدُّ في الذاكرة لا في جدول ‎cache‎: الخادمُ عمليّةٌ واحدة، والعدُّ في القاعدة ستّةُ استعلاماتٍ وقفلُ صفٍّ يتزاحم عليه أهلُ العنوان كلُّهم.
 */
const windows = new Map<string, { until: number; hits: number }>()
let swept = 0
/** زائرُ IPv6 يملك شبكةً كاملة (/64) يتنقّل فيها كما شاء: هي عنوانُه */
export function visitor(ip: string): string {
  const v4 = /^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)
  if (v4) return v4[1]
  const [head, tail = ''] = ip.toLowerCase().split('::'), left = head === '' ? [] : head.split(':')
  const right = ip.includes('::') && tail !== '' ? tail.split(':') : []
  return [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right].slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':')
}
/** null إن سُمح، وإلّا الثواني الباقية */
export function overLimit(ip: string, max: number, minutes: number, now = Date.now(), bucket = ''): number | null {
  // ما انتهى وقتُه يُكنس كلَّ عشر ثوانٍ على الأكثر، لا مع كلّ طلب
  if (windows.size > 5000 && now - swept > 10e3) { swept = now; for (const [k, w] of windows) if (w.until <= now) windows.delete(k) }
  const key = bucket + visitor(ip), w = windows.get(key)
  if (!w || w.until <= now) { windows.set(key, { until: now + minutes * 60e3, hits: 1 }); return null }
  return ++w.hits > max ? Math.max(1, Math.ceil((w.until - now) / 1000)) : null
}
