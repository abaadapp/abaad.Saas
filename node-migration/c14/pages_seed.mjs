// C14 — ما تحتاجه شاشاتُ القراءة فوق بذور القسم: صورٌ بنسخٍ مختلفة، ومبيعاتٌ وحركات، وعملةٌ ثانية، وآخرُ استيراد. يعيد ملفّات القرص.
import { sales, seasons } from './scenarios/seasons.mjs'
export default async function enrich(q, id) {
  const run = async (list) => { for (const sql of list) await q(sql) }
  await run([
    `update products set image = 'products/full.jpg', description_pos_enabled = true, description_en = ' For the counter ' where id = ${id.rose}`,
    `update products set image = 'products/old.w1600.webp' where id = ${id.ribbon}`,
    `update products set image = 'https://x.test/a.png' where id = ${id.empty}`,
    `update products set image = 'products/plain.jpg' where id = ${id.bouquet}`,
    `update products set image = 'legacy/x.jpg' where id = ${id.service}`,
    `insert into product_images (business_id, product_id, path, sort_order) values (1, ${id.rose}, 'products/two.webp', 2), (1, ${id.rose}, 'products/one.jpg', 1), (1, ${id.loose}, 'products/one.jpg', 0)`,
    `update businesses set boutiques_enabled = true, boutique_components_enabled = true where id = 1`,
    `insert into recipe_items (business_id, product_id, component_product_id, quantity, wastage_percent, sort_order) values (1, ${id.bouquet}, ${id.piece}, 1, 0, 9)`,
    `insert into import_batches (business_id, file, added, updated, payload, created_at) values (1, 'قديم.xlsx', 1, 0, '{"updated":[]}', '2026-01-01 00:30:00'), (1, 'منتجات.xlsx', 3, 2, '{"created":[1],"updated":[{"id":1,"moved":0,"deltas":{"1":2}}]}', '2026-03-04 01:02:03'), (2, 'ب.csv', 0, 1, '{"updated":[{"id":1,"moved":0}]}', '2026-03-04 01:02:03')`,
    `insert into inventory_movements (business_id, branch_id, product_id, product_name, sku, type, quantity, employee_name, note, created_at) select 1, ${id.b1}, ${id.rose}, 'وردة حمراء', 'S', 'بيع', '-' || g, 'موظف', null, '2026-03-04 05:06:07' from generate_series(1, 8) g`,
    `insert into inventory_movements (business_id, branch_id, product_id, product_name, type, quantity) values (1, null, null, 'صنف لم يُوزَّع', 'جرد', '+1')`,
  ])
  const order = async (number, at, status, held) => Number((await q(`insert into orders (business_id, number, total, subtotal, status, is_held, ordered_at, created_at, updated_at) values (1, $1, 1, 1, $2, $3, $4, now(), now()) returning id`, [number, status, held, at]))[0].id)
  const item = (orderId, product, n) => q('insert into order_items (order_id, product_id, name, price, quantity, total) values ($1, $2, $3, 1, $4, 1)', [orderId, id[product], 'x', n])
  await item(await order('C14-1', new Date().toISOString(), 'مكتمل', false), 'rose', 3)
  await item(await order('C14-2', '2026-01-01', 'مكتمل', false), 'ribbon', 5)
  await item(await order('C14-3', new Date().toISOString(), 'مكتمل', true), 'loose', 7)
  await run([...seasons(id), ...sales(id)])
  return {
    'public/products/full.jpg': 'photo.jpg', 'public/products/full.jpg.w640.webp': 'ready.webp', 'public/products/full.jpg.w1600.webp': 'ready.webp',
    'public/products/one.jpg': 'photo.jpg', 'public/products/one.jpg.w1280.webp': 'ready.webp', 'public/products/two.webp': 'ready.webp',
    'public/products/plain.jpg': 'photo.jpg', 'public/products/old.w1600.webp': 'ready.webp',
  }
}
