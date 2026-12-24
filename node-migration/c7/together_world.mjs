// C7 — متجرُ سعود الاصطناعيّ (المعرّف 5 في config/storefront.php) لـscenarios/together.mjs وbaisa.mjs: موظّفان براتبٍ بالبيسة ومورّد. ما عداها يُنشأ بمسارات النظام المفحوص نفسه
const lit = (v) => (v === null ? 'null' : typeof v === 'string' ? `'${v.replace(/'/g, "''")}'` : String(v))
export const at = { created_at: '2026-11-01 10:00:00', updated_at: '2026-11-01 10:00:00' }, ids = { supplier: 950, staff: [9501, 9502] }, SAUD = 'admin_e'
export const ins = (table, more, ...rows) => rows.map((r) => { const o = { ...more, ...r }; return `insert into ${table} (${Object.keys(o).join(', ')}) values (${Object.values(o).map(lit).join(', ')})` })
export const saud = [
  ...ins('users', { business_id: 5, role: 'cashier', status: 'نشط', password: '-', ...at }, { id: 9501, name: 'سالم', email: 'c7-s1@poc.test', basic_salary: 333.333, allowances: 0.001 }, { id: 9502, name: 'مريم', email: 'c7-s2@poc.test', basic_salary: 250.105, allowances: 10.01 }),
  ...ins('suppliers', at, { id: 950, business_id: 5, name: 'ورد الخليج' }),
]
