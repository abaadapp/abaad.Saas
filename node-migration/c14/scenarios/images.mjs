// C14 — صورُ المنتج على القرص والقاعدة (بلا رفع)، والاستعادةُ والمحو
export default function ({ id, add, post, put, del, P, en }) {
  const at = (k) => `${P}/${id[k]}`
  const disk = (...names) => Object.fromEntries(names.flatMap((n) => [[`public/products/${n}`, 'ready.webp'], [`public/products/${n}.w640.webp`, 'ready.webp'], [`public/products/${n}.w1280.webp`, 'ready.webp'], [`public/products/${n}.w1600.webp`, 'ready.webp']]))
  const row = (n, product, path, sort) => `insert into product_images (id, business_id, product_id, path, sort_order, created_at, updated_at) values (${n}, 1, ${id[product]}, 'products/${path}', ${sort}, '2026-02-03', '2026-02-03')`
  const main = (k, path) => `update products set image = '${path}' where id = ${id[k]}`
  const album = [main('rose', 'products/m.webp'), row(7001, 'rose', 'a.webp', 1), row(7002, 'rose', 'b.webp', 2)]
  const files = disk('m.webp', 'a.webp', 'b.webp')
  const I = `${at('rose')}/images`

  add('image/ترتيب', 'admin_a', put(`${I}/order`, { ids: [7002, '7001'] }), { before: album, files })
  add('image/ترتيبٌ ناقص', 'admin_a', put(`${I}/order`, { ids: [7001] }), { before: [...album, en], files })
  add('image/ترتيبٌ فارغ لمنتجٍ بلا صور', 'admin_a', put(`${I}/order`, { ids: [] }))
  add('image/ترتيبٌ بخطأ', 'admin_a', put(`${I}/order`, { ids: ['x', 7001, 7001] }), { before: album })
  add('image/ترتيبٌ طويل', 'admin_a', put(`${I}/order`, { ids: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }), { before: en })
  add('image/ترتيبٌ لمنتج الجار', 'admin_a', put(`${at('other')}/images/order`, { ids: [] }))
  add('image/تصير رئيسيّة', 'admin_a', post(`${I}/7002/main`), { before: album, files })
  add('image/رئيسيّةٌ مكان رابطٍ خارجيّ', 'admin_a', post(`${I}/7001/main`), { before: [...album, main('rose', 'https://x.test/a.png')], files })
  add('image/رئيسيّةٌ بلا سابقة', 'admin_a', post(`${I}/7001/main`), { before: [row(7001, 'rose', 'a.webp', 1)], files })
  add('image/صورةُ منتجٍ آخر', 'admin_a', post(`${at('ribbon')}/images/7001/main`), { before: album, files })
  add('image/حذف', 'admin_a', del(`${I}/7001`), { before: album, files })
  add('image/حذفُ ما يشاركه صنفٌ آخر', 'admin_a', del(`${I}/7001`), { before: [...album, main('ribbon', 'products/a.webp')], files })
  add('image/حذفُ ما في بطاقة قسم', 'admin_a', del(`${I}/7001`), { before: [...album, `update categories set card_image = '/storage/products/a.webp' where id = ${id.c1}`], files })
  add('image/حذفُ ما في إعدادات الموقع', 'admin_a', del(`${I}/7001`), { before: [...album, `insert into settings (business_id, key, value) values (2, 'c14_theme', '{"hero":"/storage/products/a.webp"}')`], files })
  add('image/حذفُ ما يدّعيه رفعٌ جارٍ', 'admin_a', del(`${I}/7001`), { before: album, files: { ...files, 'private/image-fingerprints/claims/3790aab4e2d5f9cc69d060c9f773e0d7aacc9d7c': '=' + Math.floor(Date.now() / 1000) } })
  add('image/حذفُ ملفٍّ غائب', 'admin_a', del(`${I}/7001`), { before: album })
  add('image/حذف الرئيسيّة ولها وريثة', 'admin_a', del(`${at('rose')}/image`), { before: album, files })
  add('image/حذف الرئيسيّة وحدها', 'admin_a', del(`${at('rose')}/image`), { before: [main('rose', 'products/m.webp'), en], files })
  add('image/حذف رئيسيّةٍ خارجيّة', 'admin_a', del(`${at('rose')}/image`), { before: main('rose', 'https://x.test/a.png') })
  add('image/حذف رئيسيّةٍ لا توجد', 'admin_a', del(`${at('rose')}/image`))
  add('image/معرّفٌ ليس رقمًا', 'admin_a', del(`${I}/abc`), { statusOnly: true })
  add('image/بلا صلاحيّة', 'p_none', del(`${at('rose')}/image`), { before: album, files })

  // ── الاستعادة والمحو ──
  const R = `${at('dead')}/restore`, X = `${at('dead')}/purge`
  add('restore/منتج', 'admin_a', post(R))
  add('restore/رمزُه أُخذ', 'admin_a', post(R), { before: `update products set sku = 'C14-dead' where id = ${id.ribbon}` })
  add('restore/باركودُه أُخذ', 'admin_a', post(R), { before: [`update products set barcode = 'C14B-dead' where id = ${id.ribbon}`, en] })
  add('restore/رمزُ الجار لا يمنع', 'admin_a', post(R), { before: `update products set sku = 'C14-dead' where id = ${id.other}` })
  add('restore/فوق حدّ الباقة', 'admin_a', post(R), { before: 'update plans set max_products = 5' })
  add('restore/فوق حدّ الباقة بالإنجليزيّة', 'admin_a', post(R), { before: ['update plans set max_products = 5', en] })
  add('restore/قائمٌ لا يُستعاد', 'admin_a', post(`${at('rose')}/restore`))
  add('restore/صنف الجار', 'admin_a', post(`${at('other')}/restore`), { before: `update products set deleted_at = now() where id = ${id.other}` })
  add('restore/بلا صلاحيّة', 'p_none', post(R))
  add('purge/منتج', 'admin_a', del(X))
  add('purge/بلا الإعدادات', 'p_noadjust', del(X))
  add('purge/بلا الإعدادات بالإنجليزيّة', 'p_noadjust', del(X), { before: en })
  add('purge/له رصيد', 'admin_a', del(X), { before: `update products set quantity = 3 where id = ${id.dead}`, tag: 'laravel-defect-pending-fix (#471)' })
  add('purge/له رصيدٌ في فرع', 'admin_a', del(X), { before: [`insert into branch_stocks (business_id, branch_id, product_id, quantity) values (1, ${id.b1}, ${id.dead}, 2)`, en] })
  add('purge/له رفٌّ فارغ', 'admin_a', del(X), { before: `insert into branch_stocks (business_id, branch_id, product_id, quantity) values (1, ${id.b1}, ${id.dead}, 0)` })
  add('purge/له تسويات', 'admin_a', del(X), { before: `insert into stock_adjustments (business_id, product_id, number, quantity_delta, reason, adjusted_at) values (1, ${id.dead}, 'ADJ-1', 1, 'جرد', now())` })
  add('purge/بيع لبوتيك', 'admin_a', del(X), { before: [`insert into orders (id, business_id, number, total, subtotal, status) values (7100, 1, 'C14-X', 1, 1, 'مكتمل')`, `insert into order_items (order_id, product_id, name, price, quantity, total, boutique_id) values (7100, ${id.dead}, 'x', 1, 1, 1, ${id.bq1})`] })
  add('purge/بصوره', 'admin_a', del(X), { before: [main('dead', 'products/m.webp'), row(7001, 'dead', 'a.webp', 1), row(7002, 'dead', 'b.webp', 2), main('ribbon', 'products/b.webp')], files })
  add('purge/قائمٌ لا يُمحى', 'admin_a', del(`${at('rose')}/purge`))
  // ‏#471: كان خطأَ قاعدةٍ 500 فصار رفضًا بسببه (يلزم مرجعُ Laravel من main ‏v6.747)
  const inRecipe = `insert into recipe_items (business_id, product_id, component_product_id, quantity, wastage_percent, sort_order) values (1, ${id.bouquet}, ${id.dead}, 1, 0, 5)`
  add('purge/مكوّنٌ في وصفة', 'admin_a', del(X), { before: inRecipe })
  add('purge/مكوّنٌ في وصفةٍ بالإنجليزيّة', 'admin_a', del(X), { before: [inRecipe, en] })
}
