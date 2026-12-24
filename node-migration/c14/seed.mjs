// C14 — بيانات القسم الاصطناعيّة: أصنافٌ بكلّ حال (موزَّع، لم يُوزَّع، بلا رصيد، خدمة، محذوف، جار)، ومقاساتٌ ووصفاتٌ وإضافاتٌ وبوتيك
export const id = {}
/** الفاعلون المزادون: [المفتاح، الدور، أعمدة] في المتجر 1 ما لم يُذكر */
const PEOPLE = [
  ['p_noadjust', 'cashier', { permissions: ['products', 'dashboard'], permissions_known: '2027-01' }],
  ['p_adjust', 'cashier', { permissions: ['products', 'stock.adjust', 'boutique.products'], permissions_known: '2027-01' }],
  ['p_none', 'cashier', { permissions: ['pos', 'orders'], permissions_known: '2027-01' }],
  ['p_boutique', 'cashier', { permissions: ['products', 'boutique.view', 'boutique.manage', 'boutique.terms', 'boutique.dues'], permissions_known: '2027-01' }],
  ['p_owner2', 'admin', { permissions_known: '2027-01' }],
]
const created = '2026-02-03 04:05:06', at = { created_at: created, updated_at: created }

export async function seed(q) {
  const put = async (table, row) => {
    const keys = Object.keys(row)
    const values = keys.map((k) => (row[k] !== null && typeof row[k] === 'object' && !(row[k] instanceof Date) ? JSON.stringify(row[k]) : row[k]))
    return Number((await q(`insert into ${table} (${keys.join(',')}) values (${keys.map((_, i) => `$${i + 1}`).join(',')}) returning id`, values))[0].id)
  }
  const [me] = await q("select * from users where email = 'admin_a@poc.test'")
  for (const [key, role, extra] of PEOPLE) id[key] = await put('users', { business_id: 1, name: `موظف ${key}`, email: `${key}@poc.test`, role, status: 'نشط', password: me.password, ...at, ...extra })
  for (const r of await q("select id, email from users where email like '%@poc.test'")) id[r.email.replace('@poc.test', '')] ??= Number(r.id)
  const branches = await q('select id from branches where business_id = 1 order by id')
  id.b1 = Number(branches[0].id); id.b2 = Number(branches[1].id)

  const cat = async (key, name, en, order, biz = 1) => { id[key] = await put('categories', { business_id: biz, name, name_en: en, icon: 'flower', color: 'primary', sort_order: order, ...at }) }
  await cat('c1', 'ورود جورية', 'Roses', 2)
  await cat('c2', 'هدايا', null, 1)
  await cat('c3', 'فارغ', 'Empty', null)
  await cat('c4', 'أكاليل', null, null)
  await cat('cother', 'قسم الجار', 'Other', 1, 2)

  const boutique = async (key, name, o = {}) => { id[key] = await put('boutiques', { business_id: 1, name, ...at, ...o }) }
  await boutique('bq1', 'بوتيك أ', { name_en: 'Boutique A', commission_rate: '12.50', shop_bears_loss: true })
  await boutique('bq2', 'بوتيك ب', { commission_rate: '20.00' })
  await boutique('bqoff', 'بوتيك موقوف', { active: false })

  const product = async (key, name, o = {}, split = {}) => {
    const row = { business_id: 1, sku: `C14-${key}`, barcode: `C14B-${key}`, name, name_en: null, price: '5.000', cost: '2.125', quantity: 0, alert_qty: 10, tax: null, discount: 0, category_id: id.c1, ...at, ...o }
    id[key] = await put('products', row)
    for (const [b, n] of Object.entries(split)) await put('branch_stocks', { business_id: row.business_id, branch_id: Number(b), product_id: id[key], quantity: n, ...at })
  }
  await product('rose', 'وردة حمراء', { quantity: 12, name_en: 'Red rose', description: 'وصف', tax: '5.00', discount: '10.00' }, { [id.b1]: 7, [id.b2]: 5 })
  await product('loose', 'صنف لم يُوزَّع', { quantity: 9, sku: null, barcode: null })
  await product('empty', 'صنف بلا رصيد', { active: false, cost: '0' })
  await product('service', 'خدمة تغليف', { tracks_stock: false, quantity: 3, category_id: null })
  await product('bouquet', 'باقة مركّبة', { quantity: 4, name_en: 'Bouquet', price: '12.345' })
  await product('ribbon', 'شريط', { quantity: 100, price: '0.355', cost: '0.055' })
  await product('dead', 'صنف محذوف', { deleted_at: '2026-12-01 01:02:03', category_id: id.c2 })
  await product('other', 'صنف الجار', { business_id: 2, category_id: null, sku: 'C14-rose', quantity: 3 })
  await product('five', 'صنف الخامس', { business_id: 5, category_id: null, quantity: 5 })
  await product('five2', 'باقة الخامس', { business_id: 5, category_id: null, website_sold_out: true })
  await product('piece', 'قطعة بوتيك', { boutique_id: id.bq1, quantity: 6, price: '9.999', cost: '0' }, { [id.b1]: 6 })
  await product('piece2', 'قطعة بلا سعر', { boutique_id: id.bq2, quantity: 6, price: '0', cost: '1.000' })
  await product('piecev', 'قطعة لها مقاسات', { boutique_id: id.bq2, quantity: 2 })

  const variant = async (key, p, name, o = {}) => { id[key] = await put('product_variants', { business_id: 1, product_id: id[p], name, price: '6.500', active: true, sort_order: 1, ...at, ...o }) }
  await variant('v1', 'bouquet', 'صغير', { sku: 'C14-V1', barcode: 'C14-VB1' })
  await variant('v2', 'bouquet', 'كبير', { name_en: 'Large', sort_order: 2, active: false })
  await variant('vdead', 'bouquet', 'محذوف', { sku: 'C14-VDEAD', sort_order: 9, deleted_at: created })
  await variant('vother', 'rose', 'مقاس آخر')
  await variant('vpiece', 'piecev', 'م')

  const recipe = async (key, o) => { id[key] = await put('recipe_items', { business_id: 1, product_id: id.bouquet, quantity: '3.000', wastage_percent: '5.00', sort_order: 1, ...at, ...o }) }
  await recipe('r1', { component_product_id: id.rose })
  await recipe('r2', { component_product_id: id.ribbon, variant_id: id.v1, sort_order: 2, quantity: '1.500' })

  const addon = async (key, name, o = {}) => { id[key] = await put('addons', { business_id: 1, name, price: '1.250', ...at, ...o }) }
  await addon('aall', 'بطاقة')
  await addon('asel', 'بالون', { scope: 'selected', inventory_product_id: id.ribbon, inventory_quantity: '2.000' })
  await addon('aown', 'خاصّة بالباقة', { product_id: id.bouquet, name_en: 'Own' })
  await addon('aother', 'إضافة الجار', { business_id: 2 })
  await addon('arose', 'خاصّة بالوردة', { product_id: id.rose, web_enabled: true, pos_enabled: false })

  const link = (p, a, sort = 0) => q('insert into product_addons (business_id, product_id, addon_id, sort_order, created_at, updated_at) values (1, $1, $2, $3, $4, $4)', [id[p], id[a], sort, created])
  await link('rose', 'asel')
  await link('bouquet', 'asel', 1)
  await link('bouquet', 'aall', 2)
  await link('bouquet', 'aown', 3)
}
