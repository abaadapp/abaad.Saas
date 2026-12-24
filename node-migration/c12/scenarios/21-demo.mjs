// C12 — العرضُ التجريبيّ: متجرٌ يُبنى ببياناته كلِّها ويُعاد بناؤه ويُحذف. الأرقامُ من mt_srand برقم المتجر، فتُقارَن القاعدةُ كلُّها صفًّا صفًّا
export default function (id) {
  const S = [], add = (name, steps, more = {}) => S.push({ name: 'demo/' + name, as: 'super', steps: [steps].flat(), hourly: true, ...more }), W = { writes: true }, J = { headers: { Accept: 'application/json' } }, en = "update users set locale = 'en' where role = 'super_admin'"
  const go = (method, path = '', body, more) => ({ method, path: '/super-admin/demo' + path, from: '/super-admin/demo', ...(body ? { body } : {}), ...more }), DEMO = 'update businesses set is_demo = true where id = 2'
  add('الصفحة', go('GET')); add('الصفحةُ وفيها متاجر', go('GET'), { before: ['update businesses set is_demo = true where id in (1, 2)'] }); add('الصفحةُ بالإنجليزيّة', go('GET'), { before: [en, DEMO] })
  for (const size of ['صغير', 'متوسط', 'كبير']) for (const profile of ['ورود', 'مواد كيميائية']) if (size === 'صغير' || process.env.C12_DEMO_ALL) add(`بناء ${size} ${profile}`, go('POST', '', { name: 'متجرٌ للعرض', size, profile }), W)
  add('بناءٌ بلا نوعٍ وبالإنجليزيّة', go('POST', '', { name: 'Demo', size: 'صغير' }), { before: en, ...W }); add('بناءٌ مرفوض', [go('POST', '', {}), go('POST', '', { name: 'x'.repeat(121), size: 'ضخم', profile: 'x' }), go('POST', '', { name: '', size: ['صغير'] }, J)])
  add('يُعاد بناؤه', go('POST', '/2/reseed', { size: 'صغير' }), { before: DEMO, ...W }); add('إعادةٌ مرفوضة', [go('POST', '/1/reseed', { size: 'صغير' }), go('POST', '/99999/reseed', { size: 'صغير' }), go('POST', '/2/reseed', { size: 'x' }), go('POST', '/2/reseed', {}, J)])
  add('يُحذف', go('DELETE', '/2'), { before: DEMO, ...W }); add('حذفُ متجرٍ حقيقيّ يُرفض', [go('DELETE', '/1'), go('DELETE', '/99999')]); add('حذفُ متجرٍ حقيقيّ بالإنجليزيّة', go('DELETE', '/1'), { before: en })
  add('عليه رسائلُ خرجت إلى Meta', [go('DELETE', '/2'), go('POST', '/2/reseed', { size: 'صغير' })], { before: [DEMO, "insert into whatsapp_messages (business_id, source_mode, event_type, dedupe_key, provider_message_id, created_at, updated_at) values (2, 'platform_shared', 'x', 'c12-demo', 'wamid.x', now(), now())"] })
  for (const who of ['psales', 'admin_a']) add(`guard/${who}`, [go('GET'), go('POST', '', { name: 'x', size: 'صغير' }), go('POST', '/2/reseed', { size: 'صغير' }), go('DELETE', '/2')], { as: who, before: DEMO })
  return S
}
