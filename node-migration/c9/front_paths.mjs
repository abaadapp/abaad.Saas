// C9 — ما يُطلب من صفحات الزبون: [المضيف، المسار]
const R = 'ribbon.abaadapp.om'
export const PATHS = (id) => {
  const ribbon = ['/', '/shop', '/about', '/contact', '/cart', '/checkout', '/terms', '/privacy', '/refund', '/shipping', '/nope', '/shop?q=' + encodeURIComponent('باقة'), '/shop?sort=price_asc', '/shop?sort=price_desc', '/shop?sort=new', '/shop?cat=' + id.s_c0, '/shop?cat=999', '/shop?cat[]=1', '/shop?collection=roses', '/shop?collection=zzz', '/collections/roses', '/pages/x', '/done/1', '/done/1?t=x', '/paying/x', '/receipt/1', ...[0, 1, 2, 3, 4, 5, 6].flatMap((k) => [`/product/${id['s_p' + k]}`]), '/product/999999', '/product/abc', '/sitemap.xml', '/sitemap-1.xml', '/sitemap-9.xml']
  const both = ribbon.flatMap((p) => [p, p + (p.includes('?') ? '&' : '?') + 'lang=en', p + (p.includes('?') ? '&' : '?') + 'lang=ar'])
  return [...both.map((path) => ({ host: R, path })), ...ribbon.map((path) => ({ path: '/s/ribbon' + (path === '/' ? '' : path) })),
    ...['shop-a', 'nope', 'shop-z', 'shop-b'].flatMap((s) => ['/', '/shop', '/about', '/' + encodeURIComponent('من-نحن'), '/contact', '/terms', '/sitemap.xml', '/a/b'].flatMap((p) => [{ host: `${s}.abaadapp.om`, path: p }, { path: `/s/${s}${p === '/' ? '' : p}` }])),
    ...['shop-a.example.test', 'unknown.example.test', 'ribbonom.com', 'ribbon.om'].flatMap((host) => ['/', '/shop', '/sitemap.xml', '/cart'].map((path) => ({ host, path }))),
    ...['shop-a.example.test', 'ribbon.abaadapp.om', 'shop-a.abaadapp.om', 'nope.om'].map((h) => ({ path: '/site/' + h })), { path: '/sitemap.xml' }, { path: '/storefront/cart-bridge/5', host: '127.0.0.1:8000' }, { path: '/storefront/cart-bridge/1' }, { path: '/storefront/cart-bridge/999' },
    { host: R, path: '/', as: 'admin_e' }, { host: R, path: `/product/${id.s_p0}`, as: 'admin_e' }, { host: R, path: '/shop', headers: { Accept: 'application/json' } }, { host: R, path: '/nope', headers: { Accept: 'application/json' } }]
}
