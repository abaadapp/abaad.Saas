// C5 — ورقُ الصندوق: الإيصالُ PDF ونصُّه HTML، وورقةُ التجهيز لطابعته. الـPDF يُقارَن حالُه وترويساتُه وعددُ صفحاته وعرضُه (runner.mjs)؛ ونصُّ الورقة بايتًا ببايت في paper/html وفي طبقة C15
export default (id) => {
  const T1 = 'cashier_a@till1', out = [], add = (name, as, steps, x = {}) => out.push({ name: 'paper/' + name, as, steps: [steps].flat(), ...x })
  const get = (path, x) => ({ method: 'GET', path, from: '/pos/receipts', ...x }), one = 'C5-000001'
  const pdf = (n, q = '', x) => get(`/pos/receipt/${n}/pdf${q}`, { xhr: false, ...x }), html = (n, q = '', x) => get(`/pos/receipt/${n}/paper${q}`, { json: true, ...x }), job = (k, q = '', x) => get(`/pos/print-jobs/${id['j_' + k] ?? k}/pdf${q}`, { xhr: false, ...x })
  // رمزُ الرابط العامّ عشوائيٌّ ويُرسم QR في الورقة: يُسبق برمزٍ معلوم حيث يُقارَن نصُّها، ويُترك يُولَد في pdf/*
  const link = `insert into document_links (business_id, token, linkable_type, linkable_id) select 1, 'c5fixedtokenc5fixed' || id, 'App\\Models\\Order', id from orders where business_id = 1`
  // خلف nginx مضيفُ الطلب واحدٌ على النظامين: روابطُ الورقة ورمزُها منه في Laravel (‎route()‎ لا APP_URL)، فتتطابق بلا توحيد
  add('html-public-host', T1, [html(id.rich, '', { headers: { Host: 'till.localhost' } }), html(one, '', { headers: { Host: 'till.localhost' } })])
  add('pdf', T1, pdf(id.rich)); add('pdf-english', 'c5_set@till1', pdf(id.rich)); add('pdf-owner', 'admin_a', pdf(one)); add('pdf-refused', T1, [pdf('NOPE'), pdf(one, '?expected_business_id=2'), pdf(one, '?expected_business_id=x'), pdf(one, '?expected_business_id=1x', { json: true }), pdf(one, '?expected_business_id=0')]); add('pdf-other-shop', 'cashier_b@tillb', pdf(one)); add('pdf-other-branch', 'c5_b2@till2', pdf(one)); add('pdf-support', 'support:admin_a', pdf(one, '?expected_business_id=1')); add('pdf-noplan', 'admin_g', pdf(one)); add('pdf-nopos', 'c5_nopos', pdf(one))
  add('html', T1, [html(id.rich), html(one, '?expected_business_id=1')]); add('html-english', 'c5_set@till1', html(id.rich)); add('html-refused', 'c5_set@till1', [html('NOPE'), html('NOPE', '', { json: false }), html(one, '?expected_business_id=2'), html(one, '?expected_business_id=9', { json: false, xhr: false })]); add('html-other-shop', 'admin_b', html(one)); add('html-held', T1, html('HOLD-000001'))
  add('html-cancelled', T1, html(id.rich), { before: `update orders set status = 'ملغي' where number = '${id.rich}'` }); add('html-edited', 'c5_fin@till1', [async () => ({ path: `/pos/orders/${id.rich}/payment`, method: 'PUT', body: { payment_method: 'نقدي', reason: 'تصحيح' } }), html(id.rich)])
  for (const k of ['claimed', 'mine', 'other', 'wait', 'late', 'done', 'asked']) if (id['j_' + k]) add('job-' + k, T1, job(k))
  add('job-refused', T1, [job(999999), job('claimed', '?expected_business_id=2')]); add('job-other-till', 'cashier_a@till1b', job('claimed')); add('job-nodevice', 'cashier_a', job('claimed')); add('job-off', T1, job('claimed'), { before: 'update businesses set customer_invoice_preparation_enabled = false where id = 1' })
  for (const d of out) if (d.name.startsWith('paper/html')) d.before = [link, d.before ?? []].flat()
  return out
}
