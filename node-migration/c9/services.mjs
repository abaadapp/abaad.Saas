// C9 — خدماتُ القسم دالّةً دالّة أمام PHP: متّجهاتٌ مولَّدة (بذرةٌ ثابتة) باللغتين، والرفضُ برسالته.   node c9/services.mjs [اسم] [--replay] [--mutants]
// ‎--mutants‎: نسخةٌ مرقَّمةُ الشروط من الملفّات (server/app/c9_mut، تُحذف) تُقلب شرطًا شرطًا، وتُعاد المتّجهاتُ التي بلغته: يجب أن يخالف أحدُها جوابَ PHP
import { createRequire, registerHooks } from 'node:module'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mulberry32 } from '../auto/fn-lib.mjs'
import { instrument } from './instrument.mjs'
import { id, OUT, POC, q, world } from './world.mjs'
const MUTANTS = process.argv.includes('--mutants'), COPY = resolve(POC, 'server/app/c9_mut'), LIST = []
/** ما تختبره المتّجهاتُ لا السيناريوهات */
const VECTORED = ['store_parts.ts', 'schedule.ts', 'html.ts', 'storefront.ts', 'store_lists.ts', 'domains.ts', 'seo.ts', 'store_seo.ts', 'google_places.ts']
globalThis.__c9hits = new Set(); globalThis.__c9id = -1
globalThis.__c9 = (i, x) => { globalThis.__c9hits.add(i); return i === globalThis.__c9id ? !x : x }
if (MUTANTS) {
  rmSync(COPY, { recursive: true, force: true }); cpSync(resolve(POC, 'server/app/website'), COPY, { recursive: true, filter: (f) => !/website\/front/.test(f) })
  for (const f of VECTORED) writeFileSync(resolve(COPY, f), instrument(f, readFileSync(resolve(COPY, f), 'utf8'), LIST))
  process.on('exit', () => rmSync(COPY, { recursive: true, force: true }))
}
const SRC = MUTANTS ? COPY : resolve(POC, 'server/app/website'), REPLAY = process.argv.includes('--replay'), want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? ''
await import(pathToFileURL(createRequire(resolve(POC, 'server/package.json')).resolve('@poppinss/ts-exec')).href)
// خدماتُ إطار Adonis (تُحمَّل مع settings/http) لا تلزم الدوالّ: بديلٌ خاوٍ خارج الخادم
const fake = { app: `export default { makePath: (...p) => ['${resolve(POC, 'server')}', ...p].join('/') }`, router: 'export default {}' }
registerHooks({ resolve: (spec, ctx, next) => { const m = /^@adonisjs\/core\/services\/(app|router)$/.exec(spec); return m ? { url: 'data:text/javascript,' + encodeURIComponent(fake[m[1]]), shortCircuit: true } : next(spec, ctx) } })
export const M = (f) => import(pathToFileURL(resolve(SRC, f + '.js')).href)
const { trans } = await import(pathToFileURL(resolve(POC, 'server/app/core/validation/translator.js')).href)
const [json, sched, lists, parts, base, seo, dom, html, shopf, sseo] = await Promise.all(['json', 'schedule', 'store_lists', 'store_parts', 'base', 'seo', 'domains', 'html', 'storefront', 'store_seo'].map(M)); await M('merchant_data')
const { K } = await M('constants')
const rng = mulberry32(90210), int = (n) => Math.floor(rng() * n), pick = (a) => a[int(a.length)], chance = (p) => rng() < p, some = (n, f) => Array.from({ length: int(n + 1) }, (_, i) => f(i))
const AR = ['ورد', 'باقة العيد', ' مسافة ', 'نصٌّ طويل '.repeat(12), '', 'a&b "x" <i>', '٣ ورود', 'line\r\nline2', 'Gifts', 'x'.repeat(31), 'ع'.repeat(61), '0', ' '], word = () => pick(AR)
/** قيمةٌ من غير نوعها بين حينٍ وحين */
const odd = (v, p = 0.04) => (chance(p) ? pick([null, 5, 1.5, true, false, [], {}, 'zzz', ['a'], { x: 1 }, '', -1, '7']) : v)
const maybe = (o, k, v, p = 0.85) => { if (chance(p)) o[k] = v; return o }
const obj = (fields, p) => { const o = {}; for (const [k, f] of Object.entries(fields)) maybe(o, k, odd(f()), p); return o }
const raw = (v) => pick([JSON.stringify(v), JSON.stringify(v), JSON.stringify(v), JSON.stringify(v), JSON.stringify(v), chance(0.1) ? pick(['', null, 'not json', '[]', '{}', '"x"', '5', 'null']) : JSON.stringify(v)])
const shop = (bid, l) => ({ bid, locale: l, t: (s, r) => trans(l, s, r) })

const HM = ['09:00', '09:30', '12:00', '13:15', '17:00', '21:00', '23:59', '00:00', '02:00'], hm = () => (chance(0.02) ? pick(['24:00', '9:00', '', 'x']) : pick(HM))
const DAY = ['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-31', '2027-01-01', '2027-01-04', '2027-02-28'], day = () => (chance(0.03) ? pick(['2027-02-30', '2027-13-01', 'x', '27-1-1']) : pick(DAY))
const closed = () => some(3, () => obj({ from: day, to: () => (chance(0.4) ? null : day()) }, 0.95))
const windowOf = () => obj({ week: () => Array.from({ length: pick([7, 7, 7, 3]) }, () => (chance(0.02) ? pick(['x', 5]) : some(chance(0.03) ? 6 : 2, () => obj({ from: hm, to: hm }, 0.99)))), starts: () => (chance(0.7) ? null : day()), ends: () => (chance(0.7) ? null : day()), closed }, 0.9)
const slot = () => obj({ id: () => pick(['abcd', 's12ab', 'zz99', 'BAD', '', 'morning1', 'evening2']), from: hm, to: hm, ar: () => (chance(0.02) ? 'ع'.repeat(41) : pick(['', 'صباحًا', ' مساءً '])), en: () => pick(['', 'Morning']), cutoff: () => pick([null, '', { time: '' }, { time: '08:00', day: 'same' }, { time: '20:00', day: 'before' }, { time: '20:00', day: 'before' }, { time: '08:00' }, chance(0.1) ? { time: '22:00', day: 'x' } : null]) }, 0.95)
const deliveryOf = () => obj({ delivery: () => Array.from({ length: 7 }, () => some(chance(0.02) ? 10 : 2, slot)), pickup: () => (chance(0.5) ? null : Array.from({ length: 7 }, () => some(1, slot))), closed, lead: () => pick([0, 0, 60, '90', 120.0, 30.5, 10081, 'x', 1440]) }, 0.9)
/** بلا خطأٍ مقصود: ليُختبر الحسابُ لا الرفض */
const cleanWeek = (n) => Array.from({ length: 7 }, () => (chance(0.3) ? [] : some(n, (i) => ({ id: `slot${i}`, from: ['08:00', '12:00', '18:30'][i], to: ['12:00', '18:30', '23:00'][i], ar: pick(['', 'صباحًا']), en: pick(['', 'AM']), ...(chance(0.4) ? { cutoff: pick([{ time: '07:30', day: 'same' }, { time: '20:00', day: 'before' }]) } : {}) }))))
const cleanDelivery = () => ({ delivery: cleanWeek(3), pickup: chance(0.5) ? null : cleanWeek(2), closed: chance(0.4) ? [{ from: '2026-12-25', to: '2026-12-26' }] : [], lead: pick([0, 60, 600, 2880]) })
const cleanWindow = () => ({ week: Array.from({ length: 7 }, () => (chance(0.3) ? [] : some(2, () => ({ from: pick(HM), to: pick(HM) })))), starts: chance(0.8) ? null : '2026-12-20', ends: chance(0.8) ? null : '2026-12-28', closed: chance(0.4) ? [{ from: '2026-12-24', to: '2026-12-25' }] : [] })
const when = () => ({ '@t': `2026-12-${20 + int(12)} ${String(int(24)).padStart(2, '0')}:${pick(['00', '15', '30', '59'])}:00` })
const T = (v) => Date.parse(v['@t'].replace(' ', 'T') + 'Z')

const SLUGS = ['roses', 'gifts-1', 'eid', 'x', 'a-b-c', 'Bad', '-x', '']
const slug = () => (chance(0.05) ? pick(SLUGS) : pick(SLUGS.slice(0, 5)))
const polices = import(pathToFileURL(resolve(POC, 'server/app/website/front/runtime/index.js')).href).then(() => import(pathToFileURL(resolve(POC, 'server/app/website/front/generated/classes/AccountingPolicies.js')).href))
let P, CAT, BID = 5
const image = () => pick(['', '', '/storage/website/5/a.jpg', '/storage/website/5/b.webp', chance(0.15) ? pick(['/storage/website/6/a.jpg', 'https://evil.test/x.png', '/storage/website/5/../x.jpg', '/storage/website/5/.x']) : '']), fit = () => pick(['', '', 'contain', 'cover', chance(0.1) ? 'zoom' : ''])
const flag = () => pick([true, false, true, '1', 'off', 0, null])
const ids = (n = 4) => some(n, () => (chance(0.04) ? pick([P.other, 0, -1, 'x', 999999]) : pick([...P.mine, String(P.mine[0])])))
const collection = () => obj({ slug, title_ar: word, title_en: word, desc_ar: word, desc_en: word, image, fit, visible: flag, in_row: flag, products: () => ids() }, 0.95)
const target = () => pick([null, { type: 'home' }, { type: 'shop' }, { type: 'best' }, { type: 'about' }, { type: 'contact' }, { type: 'collection', value: slug() }, { type: 'page', value: slug() }, { type: 'category', value: pick([CAT, String(CAT), 0, 999999]) }, { type: 'product', value: pick([P.mine[0], String(P.mine[1]), P.hidden, P.other, 'x']) }, { type: 'url', value: pick(['https://example.com/a?b=1', '/shop?x=1', '//evil.test', 'javascript:alert(1)', 'http://nohost', 'https://exa mple.com', 'mailto:a@b.c', 'HTTPS://EXAMPLE.com', 'https://ex-.com', 'https://u:p@site.test:99/x', '/<b>', 'https://موقع.com', ' https://ok.test ', 'https://a.test/' + 'x'.repeat(300)]) }, { type: 'nope' }, 'x', { type: ['a'] }])
const page = () => { const kind = pick(Object.keys(K.StoreCustomPages.KINDS)); return obj({ slug, kind: () => kind, title_ar: word, title_en: word, intro_ar: word, intro_en: word, visible: flag, blocks: () => some(4, () => blockOf(chance(0.05) ? pick(K.StoreCustomPages.BLOCKS) : pick(K.StoreCustomPages.KINDS[kind]))) }, 0.97) }
const said = (...f) => Object.fromEntries(f.flatMap((k) => [[`${k}_ar`, word], [`${k}_en`, word]]))
const blockOf = (type) => obj({ type: () => type, image: () => (chance(0.7) ? '/storage/website/5/a.jpg' : image()), fit, ...said('text', 'title', 'body', 'label'), images: () => some(3, image), layout: () => pick(['side', 'top', 'side', chance(0.1) ? 'x' : 'top']), products: () => ids(), slug, target }, 0.97)
const legacyPage = () => obj({ slug, title_ar: word, title_en: word, image, fit, visible: flag, sections: () => some(2, () => obj({ ...said('title', 'body'), image, layout: () => pick(['top', 'side']) })), cta: () => obj({ ...said('label'), target }) }, 0.95)
const menuItem = () => (chance(0.4) ? { type: 'page', key: pick([...K.StoreNav.ALL, chance(0.05) ? 'x' : 'home']) } : obj({ type: () => pick(['link', 'link', 'label', chance(0.05) ? 'x' : 'link']), id: () => 'm' + int(40), title_ar: word, title_en: word, target, visible: flag }, 0.97))
const card = () => obj({ image, ...said('title', 'sub', 'cta'), target, visible: flag, fit }, 0.97)
const column = () => { const key = pick(['pages', 'shop', 'contact', 'text']); return obj({ key: () => key, id: () => 't' + int(3), visible: flag, ...said('title', 'body'), hide: () => some(3, () => pick(['home', 'link-m1', 'bad!'])), all: flag, categories: flag, collections: () => some(3, slug), phone: flag, email: flag }, 0.95) }
const footer = () => obj({ about: flag, social: flag, line: flag, copyright: flag, ...said('copyright'), columns: () => some(4, column) }, 0.95)
const cols = (n = 3) => some(n, collection), okCols = () => ['roses', 'eid', 'gifts-1'].map((s) => ({ slug: s, title_ar: 'مجموعة', title_en: 'C ' + s, desc_ar: '', desc_en: '', image: '', visible: chance(0.8), in_row: chance(0.8), products: P.mine.slice(0, 2) }))
const okPages = () => ['x', 'a-b-c'].map((s) => ({ slug: s, kind: 'text', title_ar: 'صفحة', title_en: '', visible: chance(0.8), blocks: [] }))
const rowTokensOf = () => some(6, () => pick(['all', 'best', 'col:roses', 'col:gone', `cat:${CAT}`, 'cat:999999', 'all', chance(0.05) ? 'bad' : 'best'])).join(',')
const siteOf = () => ({ store_collections: JSON.stringify(okCols()), store_custom_pages: JSON.stringify(okPages()), store_pages: pick(['', '', 'about', 'none', 'contact,about']), store_about: pick(['', 'نبذة']), store_about_en: pick(['', 'About']), store_hours: pick(['', '9-5']), store_menu: chance(0.6) ? JSON.stringify(some(5, menuItem)) : '', store_visual_bar: JSON.stringify({ on: true, pages: pick(['home', 'browse']), cards: some(4, card) }), store_shop_row: chance(0.5) ? rowTokensOf() : '', store_shop_nav_categories: pick(['', String(CAT), '5,5,x']), store_sections: pick(['', 'cats,!best,new', '!picks,picks,about', 'zzz', 'reviews,,cats,cats']), store_announcement_ar: word(), store_announcement_en: word(), store_announcement_align: pick(['', 'left', 'x']) })
const PRE = async (site) => ({ bid: BID, site: { ...(await base.group(BID, 'website')), ...Object.fromEntries(Object.entries(site).map(([k, v]) => [k, String(v)])) } })
const C1 = (l) => shop(BID, l)
const nav = (l) => K.RibbonTexts[l === 'en' ? 'EN' : 'AR']

/** [اسم، عدد، مولّدُ {a, s?}، صنف، دالّة، (معاملات، لغة، إعدادات) ⇒ ناتجُ TypeScript] */
const S = 'Store\\'
const CASES = () => [
  ['window.validated', 1500, () => ({ a: [raw(windowOf())] }), S + 'OrderWindow', 'validated', (a, l) => sched.windowValidated(C1(l), json.fromJs(a[0]))],
  ['window.fromJson', 600, () => ({ a: [raw(windowOf()) ?? ''] }), S + 'OrderWindow', 'fromJson', (a) => sched.windowFrom(a[0])],
  ['window.evaluate', 2500, () => ({ a: [cleanWindow(), when()] }), S + 'OrderWindow', 'evaluate', (a) => { const r = sched.evaluate(a[0], T(a[1])); return { ...r, next: r.next === null ? null : new Date(r.next).toISOString().slice(0, 19).replace('T', ' ') } }],
  ['window.assertMessage', 200, () => ({ a: ['store_closed_message', pick(['{next_open_date}', '{x}', '{ x }', '{}', 'نصّ {next_open_time} {أ}', ''])] }), S + 'OrderWindow', 'assertMessage', (a, l) => (sched.assertMessage(C1(l), ...a), null)],
  ['delivery.validated', 2000, () => ({ a: [raw(chance(0.5) ? cleanDelivery() : deliveryOf())] }), S + 'DeliverySchedule', 'validated', (a, l) => sched.deliveryValidated(C1(l), json.fromJs(a[0]))],
  ['delivery.fromJson', 600, () => ({ a: [raw(chance(0.5) ? cleanDelivery() : deliveryOf()) ?? ''] }), S + 'DeliverySchedule', 'fromJson', (a) => sched.deliveryFrom(a[0])],
  ['delivery.assertUsable', 500, () => ({ a: [JSON.stringify(cleanDelivery()), pick([['pickup'], ['delivery'], ['pickup', 'delivery'], []])] }), S + 'DeliverySchedule', 'assertUsable', (a, l) => (sched.assertUsable(C1(l), ...a), null)],
  ['clock.day', 200, () => ({ a: [chance(0.5) ? when() : { '@t': '2025-03-01 13:05:00' }, pick(['ar', 'en'])] }), S + 'ShopClock', 'day', (a) => sched.dayText(T(a[0]), a[1])],
  ['collections.validated', 1500, () => ({ a: [BID, raw(cols(chance(0.02) ? 22 : 3))] }), S + 'StoreCollections', 'validated', (a, l) => parts.collectionsValidated(C1(l), json.fromJs(a[1]))],
  ['collections.fromJson', 600, () => ({ a: [raw(cols()) ?? ''] }), S + 'StoreCollections', 'fromJson', (a) => parts.collectionsFrom(a[0])],
  ['target.parse', 400, () => ({ a: [target()] }), S + 'StoreTarget', 'parse', (a) => parts.targetFrom(json.fromJs(a[0]))],
  ['target.checked', 800, () => ({ a: [BID, target(), ['roses', 'eid'], ['x'], pick([K.StoreTarget.TYPES, K.StoreTarget.LINKS])] }), S + 'StoreTarget', 'checked', async (a) => { const r = await parts.checkedTarget(a[0], json.fromJs(a[1]), a[2], a[3], a[4]); return [r.target, r.why] }],
  ['pages.validated', 2500, () => ({ a: [BID, raw(some(chance(0.02) ? 13 : 2, () => (chance(0.15) ? legacyPage() : page()))), okCols()] }), S + 'StoreCustomPages', 'validated', (a, l) => parts.pagesValidated(C1(l), json.fromJs(a[1]), a[2])],
  ['pages.fromJson', 800, () => ({ a: [raw(some(2, () => (chance(0.2) ? legacyPage() : page()))) ?? ''] }), S + 'StoreCustomPages', 'fromJson', (a) => parts.pagesFrom(a[0])],
  ['bar.validated', 1200, () => ({ a: [BID, raw(obj({ on: flag, pages: () => pick(['home', 'browse', chance(0.1) ? 'x' : 'home']), cards: () => some(chance(0.02) ? 14 : 3, card) }, 0.95)), okCols(), okPages()] }), S + 'StoreVisualBar', 'validated', (a, l) => parts.barValidated(C1(l), json.fromJs(a[1]), a[2], a[3])],
  ['menu.validated', 1500, () => ({ a: [BID, raw(some(chance(0.03) ? 14 : 4, menuItem)), okCols(), okPages()] }), S + 'StoreNav', 'validatedMenu', (a, l) => parts.menuValidated(C1(l), json.fromJs(a[1]), a[2], a[3])],
  ['row.validated', 600, () => ({ a: [BID, chance(0.05) ? pick(['', null, 5]) : rowTokensOf(), okCols()] }), S + 'StoreHeader', 'validatedRow', (a, l) => parts.rowValidated(C1(l), json.fromJs(a[1]), a[2])],
  ['footer.validated', 1200, () => ({ a: [raw(footer()), okCols()] }), S + 'StoreFooter', 'validated', (a, l) => parts.footerValidated(C1(l), json.fromJs(a[0]), a[1])],
  ['footer.settings', 500, () => ({ a: [raw(footer()) ?? ''] }), S + 'StoreFooter', 'settings', (a) => parts.footerFrom(a[0])],
  ['shelf.validated', 700, () => ({ a: [BID, raw(obj({ all: () => ids(), categories: () => ({ [CAT]: ids(), ...(chance(0.2) ? { 77: ids(1) } : {}) }) }, 0.9))] }), S + 'ShelfOrder', 'validated', (a, l) => lists.shelfValidated(C1(l), json.fromJs(a[1]))],
  ['shelf.fromJson', 300, () => ({ a: [raw({ all: ids(), categories: { [CAT]: ids(), x: [1], 5: 'z' } }) ?? ''] }), S + 'ShelfOrder', 'fromJson', (a) => lists.shelfFrom(a[0])],
  ['page.ids', 200, () => ({ a: [pick(['', '1,2,2,x,-3, 7 ', '5abc,1.9,3', ',,', null]), pick([2, 8])] }), S + 'StorePage', 'ids', (a) => lists.ids(...a)],
  ['page.order', 100, () => ({ a: [pick([BID, 1])], s: siteOf() }), S + 'StorePage', 'order', async (a, l, s) => lists.order({ ...(await PRE(a[0] === BID ? s : {})), bid: a[0] })],
  ['list.validated', 300, () => ({ a: [BID, 'store_picks', pick([ids().join(','), '1,,x', '', null, ['a'], Array.from({ length: 9 }, (_, i) => i + 1).join(',')]), 8, 'اختيارات RIBBON'] }), S + 'ProductList', 'validated', (a, l) => lists.chosen(C1(l), a[1], json.fromJs(a[2]), a[3], a[4])],
  ['media.owned', 200, () => ({ a: [BID, pick([image(), 'http://127.0.0.1:8000/storage/website/5/x.png', '/storage/website/55/x.png', '/storage/website/5/a b.png'])] }), S + 'StoreMedia', 'owned', (a) => parts.owned(...a)],
  ['google.placeId', 100, () => ({ a: [pick(['ChIJc9placeAAAAAAAAAAAA1', 'x?place_id=ChIJc9placeAAAAAAAAAAAA1&z', 'PlaceID=ChIJc9placeAAAAAAAAAAAA1', 'short', '', null])] }), 'GoogleReviews', 'placeId', async (a) => (await M('google_reviews')).placeId(a[0])],
  ['domains.normalize', 300, () => ({ a: [pick(['https://Shop.Example.com/a?b', 'EXAMPLE.com:80', '.x.com.', 'localhost', 'موقع.com', 'bücher.de', 'a_b.com', '-a.com', '', null, 'ftp://z.co#x', 'a..b.com', 'x'.repeat(64) + '.com'])] }), 'Website\\Domains', 'normalize', (a) => dom.normalize(a[0])],
  ['storefront.slug', 300, () => ({ a: [pick(['Ribbon Shop', 'a_b--c', 'www', 'ab', 'x'.repeat(41), '-abc-', 'متجر rose', '', null, 'ABC', 'a.b.c', 'İstanbul'])] }), 'Storefront', 'slug', (a) => shopf.slug(a[0])],
  ['audit.url', 400, () => ({ a: [pick(['example.com', 'https://example.com/', 'http://a.b/c?d#e', 'https://exa mple.com', 'http://-x.com', 'https://x.com:99999', 'https://user@x.com', 'ftp://x', '', ' x.com ', 'https://x_y.com', 'https://1.2.3.4/', 'https://موقع.com', 'https://x.com//', 'https://x', 'https://x.com/ع'])] }), 'SiteAudit', 'url', (a) => seo.auditUrl(a[0])],
  ['audit.read', 600, () => ({ a: [`<html lang='${pick(['ar', ' en '])}'><head>${pick(['', '<title>', '<TITLE x="1">'])}${pick(['A &amp; B', '<b>x</b> &nbsp;', '&#1608;&#x631;&copy;&bogus;', '  ', 'a < b', '&#0;&#128;&#xD800;&lt;i&gt;', "x<!-- c > -->y<?php echo '>'; ?>z", '<a title=">">q</a>', '&notin;&NotEqualTilde;&hellip;'])}</title><meta name="description" content="${pick(['وصف', '&quot;a&quot;', ''])}"><meta NAME='robots' content='${pick(['noindex', 'INDEX'])}'><link rel="canonical" href="/x"></head>`] }), 'SiteAudit', 'read', (a) => seo.read(a[0])],
  ['policies.parse', 2500, () => ({ a: [pick([chance(0.5) ? `${pick(['2026', '2024', '0001', '26'])}-${pick(['01', '02', '12', '13', '1'])}-${pick(['01', '28', '29', '31', '40'])}T${pick(['00', '23', '24', '3'])}:${pick(['00', '59', '60'])}:${pick(['00', '59', '61'])}${pick(['Z', '+04:00', '-05:30', '+00:00', '', '+0400', 'z', '+99:99'])}` : `2026-0${1 + int(9)}-1${int(10)}T1${int(10)}:2${int(10)}:3${int(10)}${pick(['Z', '+04:00', '-11:45'])}`, ...(chance(0.1) ? [null, 5, true, '', 'on', '1', []] : [])])] }), 'AccountingPolicies', 'parse', async (a) => { const { AccountingPolicies } = await polices, { withCtx } = await import(pathToFileURL(resolve(POC, 'server/app/website/front/runtime/ctx.js')).href); return withCtx({ db: null, locale: 'ar', baseUrl: '' }, async () => AccountingPolicies.parse(a[0])) }],
  ['robots', 800, () => ({ a: [pick(['/', '/s/shop', '/shop', '/p/1', '/admin']), { '@file': some(9, () => pick(['User-agent: *', 'user-agent: Googlebot-Image', 'User-agent: Bing', 'Disallow:', 'Disallow: /s', 'disallow : /shop # x', 'Disallow: /', 'Allow: /', '# User-agent: *', '', 'Disallow', 'User-Agent:*'])).join(pick(['\n', '\r\n', '\r'])) }] }), 'Website\\SearchReadiness', 'robotsTxtAllows', (a) => sseo.robotsAllows(a[0], a[1]['@file'])],
  ['strip_tags', 6000, () => ({ a: [some(14, () => pick(['<', '>', '<!--', '-->', '<?', '?>', '<?php ', '<!', '"', "'", '\\', '\\"', '(', ')', '-', '!', '?', ' ', 'a', 'ب', '<b>', '</b>', '<br/>', '< ', '<a href="x>y">', '\n', '<<', '=', '\0'])).join('')] }), 'fn', 'strip_tags', (a) => html.stripTags(a[0])],
  ['seo.measurementId', 60, () => ({ a: [pick([' g-ab12 ', 'G-ABC', 'UA-1', null, 'G-ABCD E'])] }), 'Seo', 'measurementId', (a) => seo.measurementId(a[0])],
]
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? (Object.keys(v).length ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, canon(x)])) : []) : typeof v === 'string' ? v.replace(/"id":"s[0-9a-f]{6}"/g, '"id":"«new»"') : v)
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b))
const outcome = async (f) => { try { return { r: (await f()) ?? null } } catch (e) { if (e.errors) return { invalid: Object.fromEntries(Object.entries(e.errors).map(([k, v]) => [k, [v].flat()])) }; if (e.status) return { abort: e.status }; if (e.name === 'PhpError' || e instanceof TypeError) return { throws: true, why: e.message }; throw e } }
let failed = 0, total = 0
async function main() {
  const products = await q('select id from products where business_id = 5 and deleted_at is null and active and published order by id limit 6')
  P = { mine: products.map((p) => Number(p.id)), hidden: Number((await q('select id from products where business_id = 5 and not published limit 1'))[0]?.id ?? 0), other: Number((await q('select id from products where business_id <> 5 limit 1'))[0].id) }
  CAT = Number((await q('select category_id from products where id = $1', [P.mine[0]]))[0].category_id)
  const file = (k) => resolve(OUT, `vectors.${k}.jsonl`), jobs = []
  for (const [name, n, gen, c, m, ts, tidy] of CASES()) { if (!name.startsWith(want)) continue; for (let i = 0; i < n; i++) { const x = gen(); if (x) jobs.push({ name, c, m, l: chance(0.5) ? 'ar' : 'en', ts, tidy, ...x }) } }
  if (!REPLAY || !existsSync(file('out'))) {
    writeFileSync(file('in'), jobs.map((j) => JSON.stringify({ c: j.c, m: j.m, a: j.a, l: j.l, ...(j.s ? { s: { [BID]: j.s } } : {}) })).join('\n') + '\n')
    const p = spawnSync('php', [resolve(POC, 'c9/oracle.php'), file('in'), file('out')], { encoding: 'utf8', maxBuffer: 1 << 26 })
    if (p.status !== 0) throw new Error(`oracle: ${p.stderr}${p.stdout}`.slice(0, 2000))
  }
  const php = readFileSync(file('out'), 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l)), groups = {}
  const reach = new Map()
  for (const [i, j] of jobs.entries()) {
    globalThis.__c9hits.clear()
    const g = (groups[j.name] ??= { n: 0, bad: [], refused: 0 }), a = php[i], b = await outcome(() => j.ts(j.a, j.l, j.s))
    if (j.tidy && a.r) a.r = j.tidy(a.r)
    for (const h of globalThis.__c9hits) (reach.get(h) ?? reach.set(h, []).get(h)).push(i)
    g.n++; if (a.invalid || a.abort) g.refused++
    const { why, ...cmp } = b
    if (!same(a, cmp)) g.bad.push({ a: j.a, l: j.l, php: a, ts: b, s: j.s })
  }
  for (const [k, g] of Object.entries(groups)) {
    total += g.n; failed += g.bad.length
    for (const b of g.bad.slice(0, 2)) console.log('  ✗', JSON.stringify({ php: b.php, ts: b.ts, l: b.l, a: b.a, s: b.s }).slice(0, 1100))
    console.log(`${g.bad.length ? 'FAIL' : 'PASS'}  [c9] ${k} — ${g.n} (المرفوضُ منها ${g.refused})، ${g.bad.length} فرق`)
  }
  if (!MUTANTS) return
  const agrees = async (i) => { const j = jobs[i]; try { const { why, ...cmp } = await outcome(() => j.ts(j.a, j.l, j.s)); return same(php[i], cmp) } catch { return false } }, alive = []
  for (const [m, xs] of [...reach].sort((a, b) => a[0] - b[0])) {
    globalThis.__c9id = m; let dead = false
    // من أطراف القائمة كلّها: متّجهاتُ الدالّة الواحدة متجاورة
    const step = Math.max(1, Math.floor(xs.length / 400)); for (let k = 0; k < xs.length && !dead; k += step) dead = !(await agrees(xs[k]))
    for (let k = 0; k < xs.length && !dead && step > 1; k++) dead = !(await agrees(xs[k]))
    globalThis.__c9id = -1; if (!dead) alive.push(`${LIST[m]} (${xs.length})`)
  }
  const missed = LIST.filter((_, i) => !reach.has(i))
  writeFileSync(resolve(OUT, 'mutants_vectors.json'), JSON.stringify({ alive, missed }, null, 1))
  console.log(`PASS  [c9] طفراتُ المتّجهات — ${reach.size - alive.length}/${reach.size} قُتلت · ${alive.length} نجت · ${missed.length} من ${LIST.length} لم يبلغها متّجه`)
}
await world([], main)
console.log(`${failed ? 'FAIL' : 'PASS'}  [c9] الخدمات — ${total} مقارنة، ${failed} فرق`)
process.exit(failed ? 1 : 0)
