// C11 — سنداتُ موردي متجر سعود (5) بوضعه القديم، ثمّ بالطريقتين، ثمّ ما اعتُمد قبل تبديلها؛ وبعد كلّ مالٍ شاشةُ المصروفات التي يراها فيها
export default function saud(id, { seq, pay, mode }) {
  const INV = '/admin/purchases/invoices', E = 'admin_e', E3 = [E, 'second:admin_e', 'third:admin_e']
  const inv = (k, what, body = {}) => ({ path: `${INV}/${id[k]}/${what}`, body }), undo = (k = 'e2') => ({ path: `${INV}/${id[k]}/payments/${id.e2_entry}/reverse`, body: { reason: 'دُفع خطأً' } }), view = { path: '/admin/expenses?period=all', method: 'GET' }
  const bank = (o = {}) => pay({ from: 'bank', bank_account_id: id.bank5, ...o }), cash = (o = {}) => pay(o)
  const held = 'select id from businesses where id = 5 for update', switched = (m) => ({ path: '/admin/purchases/settings/bill-mode', body: { mode: m, confirm: true } })
  return [
    ...[['القديم', []], ['الشهريّ', mode(5, 'monthly')], ['المباشر', mode(5, 'direct')]].flatMap(([m, before]) => {
      const run = (name, steps, as = E, extra = {}) => seq(`saud/${m}: ${name}`, as, steps, { before, ...extra })
      return [
        run('اعتماد', [inv('e1', 'approve'), view]), run('اعتمادٌ وسدادٌ من البنك', [inv('e1', 'approve', { pay_now: true, pay_from: 'bank', bank_account_id: id.bank5, pay_amount: '14', request_key: 'z1' }), view]), run('اعتمادٌ وسدادٌ من الصندوق', [inv('e1', 'approve', { pay_now: true, pay_from: 'cash', pay_amount: '5.005', request_key: 'z1' }), view]),
        run('سدادٌ من البنك', [inv('e2', 'pay', bank()), view]), run('سدادٌ من الصندوق', [inv('e2', 'pay', cash()), view]), run('سدادُ الباقي كلِّه', [inv('e2', 'pay', cash({ amount: '4' })), view]), run('سدادٌ فوق الباقي', [inv('e2', 'pay', cash({ amount: '4.001' }))]), run('سدادٌ من بنك الجار', [inv('e2', 'pay', bank({ bank_account_id: id.bank1 }))]), run('سدادُ ما لم يُعتمد', [inv('e1', 'pay', cash())]),
        run('المفتاحُ نفسُه', [inv('e2', 'pay', bank()), inv('e2', 'pay', bank())]), run('المفتاحُ لبنكٍ وصندوق', [inv('e2', 'pay', bank()), inv('e2', 'pay', cash())]),
        run('عكسُ السداد', [undo(), view]), run('عكسُه مرّتين', [undo(), undo()]), run('سدادٌ بعد عكسه', [undo(), inv('e2', 'pay', bank({ amount: '6.5' })), view]), run('إلغاءٌ بعد عكسه', [undo(), inv('e2', 'cancel', { reason: 'س' }), view]), run('إلغاءُ المسدَّد', [inv('e2', 'cancel', { reason: 'س' })]),
        run('سدادٌ بلا صلاحية', [inv('e2', 'pay', cash())], 'c11_saudno'), run('عكسٌ بلا صلاحية', [undo()], 'c11_saudno'), run('اعتمادٌ بلا صلاحية', [inv('e1', 'approve')], 'c11_saudno'), run('سدادٌ بصلاحيته', [inv('e2', 'pay', cash()), view], 'c11_saudpay'), run('عكسٌ بصلاحية السداد وحدها', [undo()], 'c11_saudpay'),
        run('سندُ متجرٍ آخر', [inv('inv_free', 'pay', cash()), inv('d3', 'approve'), undo('d3')]), run('متجرٌ آخر على سنده', [inv('e2', 'pay', cash()), undo()], 'admin_a'),
        run('سدادان معًا بمفتاحٍ واحد', [{ parallel: [0, 1].map((i) => ({ as: E3[i], ...inv('e2', 'pay', cash()) })) }], E, { held }), run('سدادان معًا بمفتاحين', [{ parallel: [0, 1].map((i) => ({ as: E3[i], ...inv('e2', 'pay', cash({ amount: '3', request_key: 'w' + i })) })) }], E, { held }), run('سدادٌ وعكسٌ معًا', [{ parallel: [{ as: E3[0], ...undo() }, { as: E3[1], ...inv('e2', 'pay', bank()) }] }], E, { held }),
      ]
    }),
    ...[['monthly', 'الشهريّ'], ['direct', 'المباشر']].flatMap(([m, n]) => [
      seq(`saud/اعتُمد قبل ${n} ثمّ سُدّد وعُكس`, E, [inv('e1', 'approve'), switched(m), inv('e1', 'pay', bank({ amount: '10' })), inv('e2', 'pay', cash({ request_key: 'y2' })), undo(), view]),
      seq(`saud/سُدّد في ${n} ثمّ عاد إلى القديم`, E, [switched(m), inv('e2', 'pay', bank()), switched(null), undo(), view]),
    ]),
  ]
}
