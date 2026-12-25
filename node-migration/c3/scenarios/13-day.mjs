// يومٌ كاملٌ بمجدول Node (serve_schedule.ts › minute): كلُّ ما يملكه يُشغَّل في موعده وبترتيبه، وتُقارَن القاعدةُ كلُّها والبريدُ بأوامر Laravel نفسِها في المواعيد نفسِها
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '../..')
// ما يملكه Node ومواعيدُه يقولهما هو (plan وdueAt)، فلا قائمةَ ثانيةَ هنا
const ask = (from) => JSON.parse(execFileSync('node', ['--import', resolve(POC, 'server/node_modules/@poppinss/ts-exec/build/index.js'), resolve(POC, 'c3/day-plan.ts'), from], { cwd: resolve(POC, 'server'), encoding: 'utf8' }).trim().split('\n').at(-1))
const seed = async (h, today) => {
  await h.q("update businesses set ends_at = null"); await h.q('update businesses set ends_at = $1 where id = 2', [today]); await h.q("update businesses set ends_at = '2026-01-01' where id = 3")
  const c = await h.customer(1, { deleted_at: '2026-01-01 00:00:00' }); await h.ins('customer_payment_links', { business_id: 1, customer_id: (await h.customer(1)).id, reference: 'DAY-1', amount: 5, currency: 'OMR', status: 'pending', expires_at: today + ' 01:00:00', meta: {} })
  const o = await h.ins('orders', { business_id: 1, number: 'DAY-1', status: 'مكتمل', payment_method: 'نقدي', payment_status: 'مدفوع', subtotal: '10.000', total: '10.000', is_held: false, ordered_at: today + ' 00:05:00', channel: 'pos', created_at: today + ' 00:05:00' }); await h.ins('order_items', { order_id: o.id, name: 'صنف', price: 10, quantity: 1, total: 10, cost: 4 })
  await h.ins('users', { business_id: 1, name: 'موظّف', email: 'day@poc.test', password: 'x', role: 'cashier', status: 'نشط', basic_salary: '300.000', allowances: 0, hired_on: '2025-01-01' }); await h.ins('failed_jobs', { uuid: 'day', connection: 'x', queue: 'x', payload: '{}', exception: 'x', failed_at: '2026-01-01' })
  await h.q("insert into cache values ('day-old', 's:1:\"x\";', 1)"); await h.ins('dismissed_notifications', { user_id: 2, notif_key: 'day', created_at: '2026-01-01' }); return c
}
const days = [['the-first-of-a-month-on-a-monday', '2026-06-01'], ['an-ordinary-day', '2026-06-10']]
export default days.map(([name, today]) => { let p; const plan = () => (p ??= ask(today)); return { name: `day/${name}`, now: today + ' 00:00:00', env: { QUEUE_CONNECTION: 'database' }, setup: (h) => seed(h, today), get run() { const { times, entries } = plan(); return [{ day: times, entries }] }, maskOut: () => '',
  mask: [{ table: 'cache_locks', column: 'owner', regex: '.*', replace: '«owner»' }], allow: [/doc≠entry/, /غير موجود/], stock: false, // مطالباتُ المواعيد يكتبها المجدولُ لا الأمر: تُعدّ وحدَها أدناه
  leave: (t, r) => t === 'cache_locks' && (r.key.includes('framework/schedule-') || Number(r.expiration) <= Date.parse(today + 'T23:55:00+04:00') / 1000), // والمنقضي يُكنس بقرعةٍ عند الطرفين
  // archive:* تمرّ على المتاجر بلا ORDER BY: الترتيبُ ترتيبُ الصفوف على القرص، فالأرشيفاتُ تُقارَن مجموعةً هنا وحرفًا في 07-archive
  unordered: today.endsWith('-01'), probe: async (h) => [await h.q('select business_id, archive_type, period_start, status from business_archives order by 1, 2, 3'), await h.q('select business_id, description from activity_logs order by 1, 2'), await h.q('select business_id, sourceable_type, source from journal_entries order by 1, 2, 3')], expect: (d) => (d.journal_entries && d.activity_logs && d.customer_payment_links && d.failed_jobs ? null : 'the day must do real work: ' + Object.keys(d)) } })
