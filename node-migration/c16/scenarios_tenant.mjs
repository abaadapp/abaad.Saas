// C16 — حالُ المتجر وصاحبِه قبل المسار (‎CheckTenantStatus‎): اشتراكٌ انتهى، وصيانةٌ، ومتجرٌ موقوف، وجلسةُ دعمٍ تكتب أو «للعرض فقط» — على كلّ بابٍ من الصندوق والتكاملات.
// (كان الصندوقُ في Node يفتح لمتجرٍ انتهى اشتراكُه: كشفه auto-get لأنّ بذورَ c16 تُفعّل المتاجر)
const X = '/admin/whatsapp-inbox', I = '/admin/integrations', J = { Accept: 'application/json' }
export default (id) => {
  const pages = [[X], [`${X}/poll`], [`${X}/${id.ch_open}/older`], [`${X}/attachments/${id.at_png}`], [`${X}/from/${id.m_sent}`], [`${I}/whatsapp`], [`${I}/instagram/automations`]]
  const writes = [[`${X}/${id.ch_open}/reply`, { body: 'x' }], [`${X}/${id.ch_open}/follow-up`, {}], [`${X}/${id.ch_open}/order/close`, {}], [`${X}/${id.ch_open}/order/take-over`, {}], [`${X}/${id.ch_open}/order/resend-link`, {}], [`${X}/${id.ch_open}/order/resend-paid`, {}], [`${I}/whatsapp/auto-reply`, { enabled: false }]]
  const STATES = {
    'اشتراكٌ انتهى': { before: "update businesses set ends_at = '2025-01-01' where id = 1" }, 'صيانة': { before: "insert into settings (key, value) values ('maintenance_mode', '1')" }, 'لا شيء': {}, 'متجرٌ موقوف': { before: "update businesses set status = 'معطّل' where id = 1", hard: true }, 'بانتظار السداد': { before: "update businesses set status = 'بانتظار السداد' where id = 1", hard: true },
  }
  return Object.entries(STATES).flatMap(([n, st]) => ['admin_a', 'support:admin_a'].flatMap((as) => [undefined, J].flatMap((headers) => {
    const name = (p) => `tenant ${n} ${as} ${headers ? 'JSON ' : ''}${p.replaceAll(/\d+/g, 'N')}`, resumes = st.hard && as === 'admin_a' // الإنهاءُ الصلب لـLaravel وحدَه
    return [...pages.map(([path]) => ({ name: name('GET ' + path), as, before: st.before, ...(resumes ? { node: 302 } : {}), steps: [{ method: 'GET', path, headers }] })), ...writes.map(([path, body]) => ({ name: name('POST ' + path), as, before: st.before, ...(resumes ? { node: 409 } : {}), steps: [{ path, body, from: X, headers }] }))]
  })))
}
