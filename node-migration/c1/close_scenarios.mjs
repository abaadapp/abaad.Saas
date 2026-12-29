// إقفالُ اليوم والشهر حول منتصف ليل مسقط: «اليوم» و«أمس» و«آخرُ الشهر الماضي» بتوقيت مسقط لحظةَ التشغيل. تُشغَّل بالساعة الحقيقيّة وبـ01:30 (التاريخُ في UTC يومٌ قبله) وبـ01:30 من أوّل الشهر:
//   node auto/scenario.mjs --file $PWD/c1/close_scenarios.mjs        bash c1/night.sh [--first-of-month] node auto/scenario.mjs --file $PWD/c1/close_scenarios.mjs
const day = (back) => new Date(Date.now() + 4 * 3600e3 - back * 864e5).toISOString().slice(0, 10)
export const T = day(0), Y = day(1), M = new Date(Date.parse(T.slice(0, 8) + '01T00:00:00Z') - 864e5).toISOString().slice(0, 10)
const closed = (date, key = 'books_closed_through') => [`delete from settings where business_id = 1 and key = '${key}'`, ...(date ? [`insert into settings (business_id, key, value) values (1, '${key}', '${date}')`] : [])]
const rose = `select product_id from branch_stocks s join products p on p.id = s.product_id where p.business_id = 1 and s.quantity >= 5 and p.deleted_at is null and p.tracks_stock is not false order by (p.sku = 'T3-ROSE') desc, p.id limit 1`
const sale = (qty = 1) => ({ method: 'POST', path: '/pos/checkout', referer: '/pos', xhr: false, headers: { Accept: 'application/json' }, body: { items: [{ id: '{{rose}}', name: 'x', qty }], payment_method: 'نقدي' } })
const expense = (spent_at, amount = '7.250') => ({ method: 'POST', path: '/admin/expenses', referer: '/admin/expenses', body: { type: 'إيجار', amount, method: 'نقدي', spent_at } })
const entry = (entry_date, amount = '1') => ({ method: 'POST', path: '/admin/finance/journal', referer: '/admin/finance', body: { entry_date, description: 'قيدُ إقفال', lines: [{ account_id: '{{rent}}', debit: amount }, { account_id: '{{cash}}', credit: amount }] } })
const close = (date, key = 'books_closed_through') => ({ method: 'POST', path: '/admin/settings', referer: '/admin/settings', body: { [key]: date } })
const V = { rose, rent: `select id from accounts where business_id = 1 and system_key = 'rent'`, cash: `select id from accounts where business_id = 1 and system_key = 'cash'` }
const S = (name, setup, ...steps) => { const used = JSON.stringify(steps); return { name: 'close/' + name, actor: 'admin_a', vars: Object.fromEntries(Object.entries(V).filter(([k]) => used.includes(`{{${k}}}`))), setup, steps } }
export default [
  S('بيع اليوم وأمسِ مقفل', closed(Y), sale(2)),
  S('بيع اليوم واليومُ مقفل', closed(T), sale(2)),
  S('بيع اليوم والشهرُ الماضي مقفل', closed(M), sale(2)),
  S('بيع اليوم وإقرارُ الضريبة إلى أمس', closed(Y, 'vat_filed_through'), sale(1)),
  S('مصروف اليوم وأمسِ مقفل', closed(Y), expense(T)),
  S('مصروف أمسِ وأمسِ مقفل', closed(Y), expense(Y)),
  S('مصروف آخرِ الشهر الماضي وهو مقفل', closed(M), expense(M)),
  S('مصروف آخرِ الشهر الماضي بلا إقفال', closed(null), expense(M)),
  S('قيد اليوم وأمسِ مقفل', closed(Y), entry(T)),
  S('قيد أمسِ وأمسِ مقفل', closed(Y), entry(Y)),
  S('قيد آخرِ الشهر الماضي وهو مقفل', closed(M), entry(M)),
  S('قيد آخرِ الشهر الماضي بلا إقفال', closed(null), entry(M)),
  S('قيد غدًا', closed(Y), entry(day(-1))),
  S('الإقفال إلى أمس يُقبل', closed(null), close(Y)),
  S('الإقفال إلى اليوم يُرفض', closed(null), close(T)),
  S('إقرارُ الضريبة إلى أمس يُقبل', closed(null, 'vat_filed_through'), close(Y, 'vat_filed_through')),
  S('أقفل أمسِ ثمّ سجّل فيه وفي اليوم', closed(null), close(Y), expense(Y), expense(T), sale(1)),
  S('متزامن بيعٌ ومصروفان وقيدٌ وأمسِ مقفل', closed(Y), { parallel: [sale(1), sale(2), expense(T, '3.125'), expense(T, '4.500'), entry(T, '2')], anyFlash: true }),
  S('متزامن إقفالُ أمسِ مع بيعَي اليوم ومصروفه', closed(null), { parallel: [close(Y), sale(1), sale(2), expense(T, '3.125')], anyFlash: true }),
  // الوميضُ لآخر من يردّ في الجلسة الواحدة، فلا يُخلط مقبولٌ بمرفوض: ثلاثةٌ مرفوضةٌ معًا لا تترك أثرًا، ثمّ ثلاثةٌ مقبولة
  S('متزامن ثلاثةُ مصروفاتٍ في يومٍ مقفل ثمّ ثلاثةٌ في اليوم', closed(Y), { parallel: ['1.000', '2.000', '3.000'].map((x) => expense(Y, x)) }, { parallel: ['1.000', '2.000', '3.000'].map((x) => expense(T, x)) }),
]
