// C5 — قفلُ الصندوق: يهدم الجلسةَ ويُنشئ أخرى للزائر، وفي الدعم يعود إلى المنصّة
export default (id) => {
  const post = { path: '/pos/lock', body: {} }
  // صفُّ الجلسة الجديدة بلا رمزها، وما بقي من صفوف الفاعل، وكلُّ كعكةٍ كُتبت
  const probe = `select user_id, (convert_from(decode(payload, 'base64'), 'UTF8')::jsonb - '_token')::text as payload, user_agent from sessions where user_id is null or payload not like '%' order by last_activity desc limit 1`
  const x = { probe, cookies: /./ }
  const add = (name, as, steps, y = {}) => ({ name: 'lock/' + name, as, steps: [steps].flat(), ...x, ...y })
  return [
    add('cashier', 'cashier_a@till1', post), add('named', 'c5_fin@till1', post, { session: { pos_cashier_id: id.c5_other } }), add('owner', 'admin_a', post), add('json', 'cashier_a@till1', { ...post, json: true }), add('english', 'c5_set@till1', post),
    add('ticket', 'cashier_a@till1', [{ path: '/pos/till-ticket', json: true, body: {} }, post]), add('remembered', 'cashier_a@till1', post, { before: `update users set remember_token = 'abc' where id = ${id.cashier_a}` }),
    add('support', 'support:admin_a', post), add('support-stale', 'support:admin_a', post, { before: `update users set remember_token = 'changed' where email = 'super@poc.test'`, node: 409 }), add('noplan', 'cashier_h', post), add('nopos', 'c5_nopos', post), add('other-branch', 'cashier_a@till2', post), // ‎419‎: Laravel يجدّد كعكةَ الجلسة مع الرفض وNode لا يفعل (PROGRESS §4)
    add('guest', null, post, { cookies: undefined, probe: null }), add('nocsrf', 'cashier_a@till1', { ...post, csrf: false }, { cookies: undefined }),
  ]
}
