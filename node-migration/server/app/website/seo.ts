/** C9 — app/Support/Seo.php وSiteAudit.php: وسمُ Google Analytics وفحصُ صفحة المتجر كما يراها محرّكُ البحث */
import { mbStrlen, trim, upper } from '../core/validation/php.js'
import type { Ctx } from '../settings/http.js'
import { cacheForget, cacheGet, cachePut, group, iso, nowText, row } from './base.js'
import { K } from './constants.js'
import { canonical } from './domains.js'
import { decodeEntities, stripTags } from './html.js'
import { call, type Reply } from './outbound.js'
import { businessRow, published, serving } from './storefront.js'
import { strLimit } from '../console/support/str.js'

const { TITLE_MIN, TITLE_MAX, DESC_MIN, DESC_MAX, CACHE_MINUTES } = K.Seo
type T = Ctx['t']
export function measurementId(input: string | null | undefined): string | null { const v = upper(trim(input ?? '')); return /^G-[A-Z0-9]{4,}$/.test(v) ? v : null }
export const snippet = (id: string) => `<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', '${id}');
</script>`
const idOf = async (bid: number) => measurementId((await group(bid, 'seo')).ga_measurement_id)
export async function tagFor(bid: number): Promise<string | null> { const id = await idOf(bid); return id === null ? null : snippet(id) }
/** عنوانُ المتجر حين نستضيفه نحن وهو يُخدم */
export async function hostedUrl(bid: number): Promise<string | null> {
  const b = await businessRow(bid)
  if (b === null || !(await serving(b))) return null
  const built = await row('select 1 from websites w join website_versions v on v.id = w.published_version_id where w.business_id = $1 limit 1', [bid])
  return built || (await published(b)) ? canonical(bid, b.site_slug) : null
}
export async function forBusiness(bid: number) {
  const site = await group(bid, 'website'), enabled = site.site_on === '1', hosted = await hostedUrl(bid), domain = enabled ? trim(site.site_domain) : '', id = await idOf(bid)
  return {
    enabled: enabled || hosted !== null, hosted: hosted !== null, site_url: hosted ?? (domain === '' ? null : auditUrl(domain)), measurement_id: id,
    snippet: id === null || hosted !== null ? null : snippet(id), analytics_url: 'https://analytics.google.com/',
  }
}
const slot = (bid: number) => `seo-audit:${bid}`
export const forget = (bid: number) => cacheForget(slot(bid))
type Item = { key: string; label: string; state: string; detail: string | null; fix: string | null }
export type Audit = { state: string; error: string | null; checked_at: string | null; site: any; checks: Item[] }
const outcome = (s: string, more: Partial<Audit> = {}): Audit => ({ state: s, error: null, checked_at: null, site: null, checks: [], ...more })
export async function check(t: T, bid: number, refresh = false): Promise<Audit> {
  const conf = await forBusiness(bid)
  if (!conf.enabled) return outcome('off')
  if (conf.site_url === null) return outcome('nodomain')
  if (refresh) await forget(bid)
  const cached = await cacheGet(slot(bid))
  if (cached !== null && typeof cached === 'object') return cached
  const got = await fetchPage(t, conf.site_url)
  if (!got.ok) return outcome('unreachable', { error: got.error })
  const page = read(got.html), tagged = conf.measurement_id !== null && got.html.includes(conf.measurement_id)
  const out = outcome('ok', {
    checked_at: iso(nowText()), site: { url: got.url, status: got.status, https: got.https, title: page.title, description: page.description, tagged },
    checks: await checks(t, conf, got.https, page, tagged),
  })
  await cachePut(slot(bid), out, CACHE_MINUTES * 60)
  return out
}
type Page = ReturnType<typeof read>
async function checks(t: T, conf: Awaited<ReturnType<typeof forBusiness>>, https: boolean, page: Page, tagged: boolean): Promise<Item[]> {
  const { hosted, measurement_id: id } = conf, title = page.title ?? '', description = page.description ?? '', n = mbStrlen(title), d = mbStrlen(description), min = { min: DESC_MIN, max: DESC_MAX }
  const item = (key: string, label: string, state: string, detail: string | null, fix: string | null): Item => ({ key, label: t(label), state, detail, fix: state === 'pass' || state === 'off' ? null : fix })
  const out = [
    item('analytics', 'وسم Google Analytics في الصفحة', id === null ? 'off' : tagged ? 'pass' : 'fail',
      id === null ? t('لم يُحفظ معرّف قياس بعد.') : tagged ? t(hosted ? 'الوسم :id يُركّب في صفحتك تلقائيًّا — ورأيتُه فيها.' : 'الوسم :id موجودٌ في صفحتك الرئيسية.', { id }) : t('لم أجد الوسم :id في صفحتك.', { id }),
      t(hosted ? 'الوسم يخرج في صفحتك من تلقائه — اضغط «افحص الآن» ليُقرأ من جديد.' : 'انسخ الوسم أعلاه والصقه داخل <head> في كل صفحة، ثم افحص مرّةً أخرى.')),
    item('noindex', 'السماح بالفهرسة', page.noindex ? 'fail' : 'pass', t(page.noindex ? 'صفحتك تحمل «noindex» — أنت تطلب من Google ألّا تعرضها.' : 'لا شيء يمنع Google من فهرسة الصفحة.'),
      t(hosted ? 'افتح «الموقع الإلكتروني ‹ الظهور في البحث» وارفع «اسمح لمحرّكات البحث» ثمّ احفظ — يسري بلا نشر.' : 'احذف وسم robots الذي يحمل noindex من الصفحة — غالبًا بقي من يوم التجربة.')),
    item('https', 'الاتصال المُعمّى (HTTPS)', https ? 'pass' : 'fail', t(https ? 'الموقع يفتح على https.' : 'الموقع يفتح على http بلا تعمية.'), t('اطلب من مزوّد الاستضافة شهادة SSL — المتصفّحات تُعلّم الموقع «غير آمن».')),
    item('title', 'عنوان الصفحة', title === '' ? 'fail' : n > TITLE_MAX || n < TITLE_MIN ? 'warn' : 'pass',
      title === '' ? t('لا عنوان في الصفحة.') : t(n < TITLE_MIN ? ':title (:n حرفًا) — قصيرٌ، ولا يُبحث عنه.' : ':title (:n حرفًا)', { title, n }),
      title === '' ? t(hosted ? 'اكتبه في «الموقع الإلكتروني ‹ الظهور في البحث» — هو السطر الأزرق في نتيجة البحث.' : 'أضف <title> يحمل اسم محلّك ومدينته — هو السطر الأزرق في نتيجة البحث.')
      : n > TITLE_MAX ? t(hosted ? 'اختصره من «الموقع الإلكتروني ‹ الظهور في البحث» إلى نحو :max حرفًا — Google تقطع ما زاد.' : 'اختصره إلى نحو :max حرفًا — Google تقطع ما زاد.', { max: TITLE_MAX })
      : t(hosted ? 'وسّعه من «الموقع الإلكتروني ‹ الظهور في البحث»: اسمُ المحلّ وحده لا يُبحث عنه — أضِف ما تبيع ومدينتك، :min حرفًا فأكثر.' : 'وسّعه: اسمُ المحلّ وحده لا يُبحث عنه — أضِف ما تبيع ومدينتك، :min حرفًا فأكثر.', { min: TITLE_MIN })),
    item('description', 'وصف الصفحة', description === '' || d > DESC_MAX || d < DESC_MIN ? 'warn' : 'pass',
      description === '' ? t('لا وصف في الصفحة.') : t(d < DESC_MIN ? ':n حرفًا — قصيرٌ، وGoogle تستبدله غالبًا بجملةٍ تختارها هي.' : ':n حرفًا', { n: d }),
      description === '' ? t(hosted ? 'اكتبه في «الموقع الإلكتروني ‹ الظهور في البحث» في :min–:max حرفًا — هو السطر الرمادي تحت العنوان.' : 'أضف <meta name="description"> في :min–:max حرفًا — هو السطر الرمادي تحت العنوان.', min)
      : d > DESC_MAX ? t(hosted ? 'اختصره من «الموقع الإلكتروني ‹ الظهور في البحث» إلى نحو :max حرفًا.' : 'اختصره إلى نحو :max حرفًا.', { max: DESC_MAX })
      : t(hosted ? 'وسّعه من «الموقع الإلكتروني ‹ الظهور في البحث» إلى :min–:max حرفًا تقول ما تبيع ولمن — الوصفُ الحاليّ حشوٌ كتبه النظام لا أنت.' : 'وسّعه إلى :min–:max حرفًا تقول ما تبيع ولمن.', min)),
    item('viewport', 'العرض على الهاتف', page.viewport ? 'pass' : 'fail', t(page.viewport ? 'الصفحة تُعلن مقاسها للهاتف.' : 'لا وسم viewport — الصفحة تُعرض مصغّرةً على الهاتف.'),
      t('أضف <meta name="viewport" content="width=device-width, initial-scale=1"> — وأكثرُ زبائنك يفتحون من هاتف.')),
  ]
  if (hosted) return out
  out.push(item('robots', 'ملفّ robots.txt', (await serves(conf.site_url!, 'robots.txt')) ? 'pass' : 'warn', null, t('ملفٌّ يقول لمحرّكات البحث ما تقرأ وما تترك — وغيابه ليس عطبًا، لكنّ وجوده أوضح.')))
  out.push(item('sitemap', 'خريطة الموقع sitemap.xml', (await serves(conf.site_url!, 'sitemap.xml')) ? 'pass' : 'warn', null, t('تُسرّع اكتشاف صفحاتك — اطلبها من من بنى موقعك.')))
  return out
}

// ───── SiteAudit ─────
/** ‎FILTER_VALIDATE_URL‎ لعنوان http(s): مضيفٌ ASCII صالح */
export function auditUrl(domain: string): string | null {
  let u = trim(domain)
  if (u === '') return null
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`
  const m = /^https?:\/\/(?:[A-Za-z0-9\-._~!$&'()*+,;=:%]*@)?([A-Za-z0-9.\-]+|\[[0-9a-f:.]+\])(?::(\d{0,5}))?(?:[/?#][\x21-\x7e]*)?$/i.exec(u)
  const okHost = (h: string) => h[0] === '[' || (h.length <= 253 && h.replace(/\.$/, '').split('.').every((l) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(l)))
  return m && okHost(m[1]) && Number(m[2] || 1) <= 65535 ? u.replace(/\/+$/, '') : null
}
type Fetched = { ok: true; html: string; url: string; status: number; https: boolean } | { ok: false; error: string }
async function fetchPage(t: T, domain: string): Promise<Fetched> {
  const u = auditUrl(domain)
  if (u === null) return { ok: false, error: t('النطاق غير مقروء.') }
  let r: Reply
  try {
    r = await call('GET', u, { headers: { 'User-Agent': 'AbaadBot/1.0 (+https://abaadapp.om)', Accept: 'text/html,application/xhtml+xml' }, timeout: 12 })
  } catch {
    return { ok: false, error: t('تعذّر الوصول إلى الموقع. تأكّد أنّ النطاق صحيح وأنّ الموقع يعمل.') }
  }
  return r.ok ? { ok: true, html: strLimit(r.text, K.SiteAudit.MAX_BYTES, ''), url: r.url, status: r.status, https: r.url.startsWith('https://') } : { ok: false, error: t('ردّ الموقع بالرمز :code.', { code: r.status }) }
}
async function serves(domain: string, file: string): Promise<boolean> {
  const u = auditUrl(domain)
  if (u === null) return false
  try { return (await call('GET', `${u.replace(/\/+$/, '')}/${file}`, { timeout: 8 })).ok } catch { return false }
}
const attribute = (tag: string, name: string): string | null => {
  const m = new RegExp(`${name}=["']([^"']*)["']`, 'i').exec(tag)
  const v = m ? trim(decodeEntities(m[1])) : ''
  return v === '' ? null : v
}
const metaTag = (html: string, name: string) => { const m = new RegExp(`<meta[^>]+name=["']${name}["'][^>]*>`, 'i').exec(html); return m ? attribute(m[0], 'content') : null }
export function read(html: string) {
  const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html), title = m ? trim(decodeEntities(stripTags(m[1]))) : ''
  const link = /<link[^>]+rel=["']canonical["'][^>]*>/i.exec(html), root = /<html[^>]*>/i.exec(html)
  return {
    title: title === '' ? null : title, description: metaTag(html, 'description'), canonical: link ? attribute(link[0], 'href') : null, viewport: metaTag(html, 'viewport') !== null,
    noindex: (metaTag(html, 'robots') ?? '').toLowerCase().includes('noindex'), lang: root ? attribute(root[0], 'lang') : null,
  }
}
