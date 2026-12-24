// C9 — ما يُطلب من صفحات الزبون: [المضيف، المسار]
import { existsSync, readFileSync } from 'node:fs'
const R = 'ribbon.abaadapp.om'
const at = (f) => new URL(`../server/start/${f}`, import.meta.url)
/** بوّابةُ العملاء (/my على نطاق RIBBON) من C8: تُقارن حيث رُكّبت مساراتُه، وبابُنا يتركها له */
const portal = existsSync(at('routes_c8.ts')) && /routes_c8/.test(readFileSync(at('routes.ts'), 'utf8')) ? ['/my/data', '/my/points', '/my/logo'] : []
/** صفحاتُ المتجر العاملة */
export const PAGES = (id) => ['/', '/shop', '/about', '/contact', '/cart', '/checkout', '/privacy-policy', '/data-deletion', '/shop?q=' + encodeURIComponent('باقة'), '/shop?q=BOUQUET', '/shop?view=best', '/shop?cat=' + id.s_c0, '/shop?cat=' + id.s_c2, '/shop?c=roses', '/shop?collection=roses', '/shop?collection=hid', '/page/story', ...[0, 1, 2, 3, 4].map((k) => `/p/${id['s_p' + k]}`), `/p/${id.s_card}`, `/done/${id.s_order}?t=${id.s_token}`]
export const PATHS = (id) => {
  const ribbon = [...PAGES(id), '/terms', '/refund', '/shipping', '/nope', '/cart/x', '/shop?q=%20&cat=0', '/shop?cat=999', '/shop?cat[]=1', '/shop?c=zzz', '/shop?c[]=roses', '/shop?collection=zzz', '/shop?collection[]=roses', '/shop?collection=', '/shop?view=best&collection=roses', '/shop?collection=roses&cat=1&q=a', '/shop?view=x', '/page/x', '/p', '/p/abc', '/p/999999', '/p/' + id.s_p5, '/p/' + id.s_p6, '/product/1', '/done', '/done/x', `/done/${id.s_order}`, `/done/${id.s_order}?t=x`, '/done/999?t=x', '/paying', '/paying/x', '/paying/web-5-seedpending', '/paying/web-5-seedpaid', '/paying/web-5-seedfailed', '/paying/web-5-seeddone', '/receipt/1', `/receipt/${id.s_order}?t=${id.s_token}`, '/sitemap.xml', '/sitemap-1.xml', '/sitemap-9.xml']
  const both = ribbon.flatMap((p) => [p, p + (p.includes('?') ? '&' : '?') + 'lang=en', p + (p.includes('?') ? '&' : '?') + 'lang=ar'])
  return [...both.map((path) => ({ host: R, path })), ...ribbon.map((path) => ({ path: '/s/ribbon' + (path === '/' ? '' : path) })),
    ...['shop-a', 'nope', 'shop-z', 'shop-b'].flatMap((s) => ['/', '/shop', '/about', '/' + encodeURIComponent('من-نحن'), '/contact', '/terms', '/sitemap.xml', '/a/b'].flatMap((p) => [{ host: `${s}.abaadapp.om`, path: p }, { path: `/s/${s}${p === '/' ? '' : p}` }])),
    ...['shop-a.example.test', 'unknown.example.test', 'ribbonom.com', 'ribbon.om'].flatMap((host) => ['/', '/shop', '/sitemap.xml', '/cart'].map((path) => ({ host, path }))),
    ...['shop-a.example.test', 'ribbon.abaadapp.om', 'shop-a.abaadapp.om', 'nope.om'].map((h) => ({ path: '/site/' + h })), { path: '/sitemap.xml' }, { path: '/storefront/cart-bridge/5', host: '127.0.0.1:8000' }, { path: '/storefront/cart-bridge/1' }, { path: '/storefront/cart-bridge/999' },
    ...portal.map((path) => ({ host: R, path, theirs: true })), ...['/my', '/my?lang=en', '/my?lang=ar', '/my?lang=fr', '/my?x=1', '/my/paper/order/1', '/my/paper/invoice/2?lang=en'].map((path) => ({ host: R, path })), ...['/my/session', '/my/logout', '/my/x', '/my/paper'].map((path) => ({ host: R, path })), ...['/my/paper/order/0', '/my/data/x'].map((path) => ({ host: R, path, theirs: true })), ...['shop-a', 'shop-b', 'nope'].flatMap((s) => ['/my', '/my/data', '/my/logo'].map((path) => ({ host: `${s}.abaadapp.om`, path }))), { host: 'ribbon-flowers.example.org', path: '/my/data' },
    { host: R, path: '/', as: 'admin_e' }, { host: R, path: `/p/${id.s_p0}`, as: 'admin_e' }, { host: R, path: '/shop', headers: { Accept: 'application/json' } }, { host: R, path: '/nope', headers: { Accept: 'application/json' } }]
}
