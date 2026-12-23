/** C9 — ما يقوله المتجرُ لمحرّكات البحث: StoreSeo (الرأس) وSitemap وSearchReadiness */
import { existsSync, readFileSync } from 'node:fs'
import { resolve as path } from 'node:path'
import { mbStrlen, trim } from '../core/validation/php.js'
import { strLimit } from '../console/support/str.js'
import type { Ctx } from '../settings/http.js'
import { laravelBase, pocRoot } from '../t4/env.js'
import { falsy, group, type Row, type Settings } from './base.js'
import { K } from './constants.js'
import { canonical } from './domains.js'
import type { Identity } from './merchant_data.js'
import { identity } from './merchant_data.js'
import { texts, type Texts } from './ribbon_texts.js'
import { serves, theme, url as platformUrl, fallbackUrl, cfg } from './storefront.js'
import * as W from './site_builder.js'
import * as P from './site_preview.js'
import { heroImage } from './store_lists.js'

type T = Ctx['t']
const S = K.StoreSeo, X = K.Seo, F = K.Storefront
// ───── StoreSeo ─────
/** ‎Storefront::canonical($slug)‎ بلا رقم المتجر: صفحتُه البسيطة عند أبعاد لا نطاقُه */
const slugUrl = (s: string | null) => (s === null ? null : cfg.subdomains() ? platformUrl(s) : fallbackUrl(s))
export function simple(b: Row, site: Settings) {
  const saved = site[S.SAVED_AT] !== '', headline = falsy(trim(site.store_headline)) ? (b.name ?? '') : trim(site.store_headline), about = trim(site.store_about)
  const mine = (k: string) => (saved ? trim(site[k]) : ''), desc = mine('store_seo_desc'), title = mine('store_seo_title')
  return { title: falsy(title) ? headline : title, description: strLimit(falsy(desc) ? (about !== '' ? about : headline) : desc, 155), index: !saved || site.store_seo_index === '1', canonical: slugUrl(b.site_slug) }
}
export function simpleUnsaved(site: Settings): Settings {
  if (site[S.SAVED_AT] !== '') return {}
  return Object.fromEntries(Object.entries({ store_seo_title: trim(site.store_seo_title), store_seo_desc: trim(site.store_seo_desc), store_seo_index: site.store_seo_index === '0' ? '0' : '' }).filter(([, v]) => v !== ''))
}
export const join = (root: string, base: string, p: string) => root.replace(/\/+$/, '') + (base !== '' && p.startsWith(base) ? p.slice(base.length) : p).replace(/\/+$/, '')
const absolute = (u: string | null) => (u === null || trim(u) === '' ? null : /^https?:\/\//.test(u) ? u : `${laravelBase}/${u.replace(/^\/+/, '')}`)
export async function head(b: Row, site: Settings, page: string, t: Texts, i: Pick<Identity, 'about'>, base = '', p = '/', lang = 'ar') {
  const sfx = lang === 'en' ? '_en' : '', name = b.name ?? '', written = trim(site[`store_seo_title${sfx}`]), label = page === K.StoreNav.HOME ? '' : (t[K.StoreNav.LABELS[page] ?? ''] ?? ''), brand = written !== '' ? written : name
  const own = trim(site[`store_seo_desc${sfx}`]), root = await canonical(b.id, b.site_slug), at = root === null ? null : join(root, base, p)
  return {
    brand, title: label === '' ? brand : `${label} — ${brand}`, description: strLimit(own !== '' ? own : i.about !== '' ? i.about : name, 155), index: site.store_seo_index === '1' && !S.PRIVATE_PAGES.includes(page),
    canonical: at === null ? null : lang === 'en' ? `${at}?lang=en` : at, alternates: at === null ? null : { ar: at, en: `${at}?lang=en` }, image: absolute(heroImage({ bid: b.id, site }) ?? (falsy(b.logo) ? null : b.logo)),
  }
}

// ───── Sitemap: عنوانُ الخريطة وحدَه للوحة؛ والخرائطُ نفسُها في front/generated ─────
const root = async (b: Row, site: Settings, kind: string) => { const r = kind === F.SERVES_SIMPLE ? simple(b, site).canonical : await canonical(b.id, b.site_slug); return r === null ? null : r.replace(/\/+$/, '') }
export async function sitemapUrl(b: Row): Promise<string | null> { const r = await root(b, await group(b.id, 'website'), await serves(b)); return r === null ? null : `${r}/sitemap.xml` }

// ───── SearchReadiness ─────
type Item = { key: string; label: string; state: string; detail: string | null; fix: string | null }
const item = (t: T, key: string, label: string, state: string, detail: string | null, fix: string | null = null): Item => ({ key, label: t(label), state, detail, fix: state === 'pass' || state === 'off' ? null : fix })
function titleItem(t: T, key: string, label: string, written: string, shown: string): Item {
  const n = mbStrlen(written), more = t('اكتب ما تبيعه وأين، :min حرفًا فأكثر.', { min: X.TITLE_MIN })
  if (written === '') return item(t, key, label, 'warn', t('لم تكتب عنوانًا — يظهر «:title» وحده.', { title: shown }), more)
  if (n < X.TITLE_MIN) return item(t, key, label, 'warn', t(':n حرفًا — قصيرٌ، ولا يُبحث عنه.', { n }), more)
  return n > X.TITLE_MAX ? item(t, key, label, 'warn', t(':n حرفًا — غوغل يقطع ما بعد :max تقريبًا.', { n, max: X.TITLE_MAX }), t('اختصره إلى نحو :max حرفًا — Google تقطع ما زاد.', { max: X.TITLE_MAX })) : item(t, key, label, 'pass', t(':n حرفًا', { n }))
}
function descItem(t: T, key: string, label: string, written: string): Item {
  const n = mbStrlen(written), span = { min: X.DESC_MIN, max: X.DESC_MAX }
  if (written === '') return item(t, key, label, 'warn', t('لم تكتب وصفًا — غوغل يختار سطرًا من صفحتك بدلًا عنك.'), t('اكتب :min–:max حرفًا تقول ما تبيع ولمن.', span))
  if (n < X.DESC_MIN) return item(t, key, label, 'warn', t(':n حرفًا — قصيرٌ، وGoogle تستبدله غالبًا بجملةٍ تختارها هي.', { n }), t('وسّعه إلى :min–:max حرفًا تقول ما تبيع ولمن.', span))
  return n > X.DESC_MAX ? item(t, key, label, 'warn', t(':n حرفًا — غوغل يقطع ما بعد :max تقريبًا.', { n, max: X.DESC_MAX }), t('اختصره إلى نحو :max حرفًا.', { max: X.DESC_MAX })) : item(t, key, label, 'pass', t(':n حرفًا', { n }))
}
/** ملفُّ robots.txt على الخادم: أيمنع هذا المسار؟ */
export function robotsAllows(at: string, content: string | null): boolean {
  let applies = false, agents = false
  for (const raw of (content ?? '').split(/\r\n|\r|\n/)) {
    const line = trim(raw.replace(/#.*/, ''))
    if (line === '') continue
    const k = line.indexOf(':'), field = trim(k < 0 ? line : line.slice(0, k)).toLowerCase(), v = k < 0 ? '' : trim(line.slice(k + 1))
    if (field === 'user-agent') { applies = (agents && applies) || v === '*' || /googlebot/i.test(v); agents = true; continue }
    agents = false
    if (applies && field === 'disallow' && v !== '' && at.startsWith(v)) return false
  }
  return true
}
const ROBOTS = process.env.ABAAD_ROBOTS_TXT ?? (process.env.ABAAD_LARAVEL_ENV ? path(process.env.ABAAD_LARAVEL_ENV, '../public/robots.txt') : path(pocRoot, 'laravel-ref/public/robots.txt'))
type State = { published: boolean; maintenance?: boolean; indexable: boolean; canonical: string | null; texts: Item[]; simpleLive?: boolean }
async function report(t: T, b: Row, s: State) {
  const live = s.published && !s.maintenance, sitemap = s.published && s.indexable ? await sitemapUrl(b) : null
  const blocked = s.canonical !== null && !robotsAllows(/^[a-z]+:\/\/[^/?#]*([^?#]*)/i.exec(s.canonical)?.[1] || '/', existsSync(ROBOTS) ? readFileSync(ROBOTS, 'utf8') : null)
  return {
    published: s.published, indexable: s.indexable, canonical: s.canonical, sitemap,
    items: [
      item(t, 'published', 'الموقع منشور', live ? 'pass' : 'fail',
        t(s.maintenance ? 'موقعك في وضع الصيانة — غوغل يؤجّل قراءته حتّى يعود.' : s.published ? 'يفتحه الزائر على عنوانه الآن.' : s.simpleLive ? 'موقعك المبنيّ لم يُنشر بعد — يرى زبائنك الآن صفحة متجرك البسيطة، وما تحفظه هنا يسري على موقعك حين تنشره.' : 'موقعك غير منشور — لا يقرؤه غوغل ولا يصله زبائنك.'),
        t('انشر موقعك من «الموقع الإلكتروني ‹ عام» — ما تحفظه هنا يبقى ويُطبَّق لحظة النشر.')),
      ...s.texts,
      item(t, 'robots', 'السماح لمحرّكات البحث (robots)', blocked ? 'fail' : s.indexable ? 'pass' : 'off',
        t(blocked ? 'ملفّ robots.txt على الخادم يمنع قراءة موقعك.' : s.indexable ? 'صفحاتك تقول لمحرّكات البحث: اقرئيني واعرضيني (index, follow).' : 'اخترتَ إخفاء موقعك — صفحاتُه تحمل noindex فلا تُعرض في نتائج البحث.'), t('راجع فريق أبعاد — المنعُ في إعداد الخادم لا في متجرك.')),
      item(t, 'canonical', 'العنوان الأصليّ (canonical)', s.canonical !== null ? 'pass' : 'off', s.canonical ?? t('يُكتب حين يُنشر موقعك.')),
      item(t, 'sitemap', 'خريطة الموقع (sitemap)', sitemap !== null ? 'pass' : 'off', sitemap ?? t(s.published ? 'لا خريطة لموقعٍ أُخفي عن محرّكات البحث.' : 'تُنشأ حين يُنشر موقعك.')),
    ],
  }
}
export async function searchReadiness(t: T, b: Row, simplePage = false) {
  const site = await group(b.id, 'website'), kind = await serves(b)
  if (theme(b) !== null) {
    const i = await identity(b.id), ar = await head(b, site, 'home', texts('ar'), i), en = await head(b, site, 'home', texts('en'), i, '', '/', 'en'), published = kind === F.SERVES_THEME
    return report(t, b, { published, indexable: ar.index, canonical: published ? ar.canonical : null, texts: [
      titleItem(t, 'title', 'عنوان المتجر في البحث', trim(site.store_seo_title), ar.title), descItem(t, 'description', 'الوصف تحت العنوان', trim(site.store_seo_desc)),
      titleItem(t, 'title_en', 'English search title', trim(site.store_seo_title_en), en.title), descItem(t, 'description_en', 'English search description', trim(site.store_seo_desc_en)),
    ] })
  }
  const w = simplePage ? null : await W.siteOf(b.id)
  if (w === null) {
    const h = simple(b, site), published = kind === F.SERVES_SIMPLE, written = (k: string) => (site[S.SAVED_AT] === '' ? '' : trim(site[k]))
    return report(t, b, { published, indexable: h.index, canonical: published ? h.canonical : null, texts: [titleItem(t, 'title', 'عنوان المتجر في البحث', written('store_seo_title'), h.title), descItem(t, 'description', 'الوصف تحت العنوان', written('store_seo_desc'))] })
  }
  const v = await W.publishedVersion(w), snapshot = v ? W.upgrade(v.payload ?? {}) : null, seo: Row = snapshot === null || W.seoIsLive(w) ? W.seo(w) : snapshot.seo
  const home = snapshot === null ? null : P.pageAt(P.visible(snapshot), null), h = P.head(t, { seo, name: snapshot?.name ?? w.name ?? '' }, home), own: Row = home?.seo ?? {}
  const written = (f: string) => { const mine = trim(String(own[f] ?? '')); return falsy(mine) ? trim(String(seo[f] ?? '')) : mine }, published = kind === F.SERVES_BUILT
  return report(t, b, {
    published, maintenance: published && Boolean(w.maintenance), indexable: !h.robots.startsWith('noindex'), canonical: published ? P.canonicalFor(await canonical(b.id, b.site_slug), home) : null, simpleLive: kind === F.SERVES_SIMPLE,
    texts: [titleItem(t, 'title', 'عنوان الموقع في البحث', written('title'), h.title), descItem(t, 'description', 'الوصف تحت العنوان', written('description'))],
  })
}
