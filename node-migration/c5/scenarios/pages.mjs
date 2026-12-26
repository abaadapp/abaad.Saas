// C5 — صفحاتُ القراءة كلُّها
export default (id) => ['/pos', '/pos/cashier', '/pos/me', '/pos/orders', '/pos/payments', '/pos/receipts', '/pos/receipts?x=1', '/pos/customers', '/pos/settings', '/pos/setup', '/pos/stock-feed', '/pos/print-jobs',
  ...['', 'C5', 'c5-000001', '%20%D9%A1%20', '91234567', '٩١٢٣٤٥٦٧', '9222', 'سالم', 'xx', '%25_', '968', 'ي'].map((s) => `/pos/receipts/search?q=${s}`), '/pos/receipts/search', '/pos/receipts/C5-000001', '/pos/receipts/NOPE-1',
  ...['cu_plain', 'cu_en', 'cu_warn', 'cu_block', 'cu_gone', 'cu_other', 'cu_nolang'].map((k) => `/pos/till-customers/${id[k]}`), '/pos/till-customers/99999999999999999999']
