// C15 — الحالات: كلُّ مستندٍ في القاعدة × لغتين، وفوقه خياراتُ القالب
export async function cases(db) {
  const out = [], NOW = '2026-12-23 14:30:15', rows = async (q) => (await db.query(q)).rows
  const add = (c) => { for (const locale of ['ar', 'en']) out.push({ now: NOW, ...c, locale, name: `${c.op}/${c.name ?? c.id}/${locale}` }) }
  for (const [op, table, extra = ''] of [['sale', 'orders'], ['thermal', 'orders'], ['delivery', 'orders'], ['delivery_strip', 'orders'], ['invoice', 'customer_invoices'], ['purchase', 'purchase_orders'], ['grn', 'goods_receipt_notes'], ['supplier_invoice', 'supplier_invoices'], ['credit_note', 'customer_credit_notes'], ['debit_note', 'customer_debit_notes'], ['customer_receipt', 'customer_payments'], ['quotation', 'quotations']])
    for (const r of await rows(`select id, business_id from ${table} ${extra} order by id desc limit 40`)) add({ op, id: Number(r.id), bid: Number(r.business_id) })
  for (const bid of [1, 2]) for (const type of ['sale', 'customer_invoice', 'delivery', 'purchase', 'grn', 'supplier_invoice', 'credit_note', 'customer_receipt', 'quotation']) { add({ op: 'preview', type, bid, name: `${type}-${bid}` }); if (type === 'sale') add({ op: 'preview', type, bid, thermal: true, name: `thermal-${bid}` }) }
  return out
}
