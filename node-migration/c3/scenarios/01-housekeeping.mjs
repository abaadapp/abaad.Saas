// اشتراكاتٌ منتهية، روابطُ دفعٍ منتهية، وكنسُ الكاش والمهامّ الفاشلة
const biz = (h, id, ends, status = 'نشط') => h.q('update businesses set ends_at=$2, status=$3 where id=$1', [id, ends, status])

const ref = async (h) => ({ reference: 'L' + (await h.q('select count(*) n from customer_payment_links'))[0].n })
const link = async (h, o) => h.ins('customer_payment_links', { business_id: 1, ...(await ref(h)), customer_id: (await h.customer(o.business_id ?? 1)).id, amount: '5.000', status: 'pending', meta: {}, ...o })
const failed = (h, uuid, at) => h.ins('failed_jobs', { uuid, connection: 'database', queue: 'default', payload: '{}', exception: 'x', failed_at: at })
const SUBS = 'subscriptions:expire'
export default [
  { name: SUBS + '/nothing', now: '2026-01-15 00:10:00', writes: false, setup: (h) => h.q(`update businesses set ends_at='2027-01-01'`), run: [[SUBS]] },
  { name: SUBS + '/typical-rerun', now: '2026-12-23 00:10:00', setup: async (h) => { await h.q(`update businesses set ends_at='2027-01-01'`); await biz(h, 1, '2026-12-20'); await biz(h, 2, '2026-12-22') }, run: [[SUBS], [SUBS]], expect: (d) => (d.activity_logs?.inserted.length === 2 ? null : 'expected two flips') },
  { name: SUBS + '/dry', now: '2026-12-23 00:10:00', writes: false, run: [[SUBS, '--dry']] },
  { name: SUBS + '/last-day-is-inside', now: '2026-01-31 23:59:59', writes: false, setup: async (h) => { await h.q(`update businesses set ends_at='2027-01-01'`); await biz(h, 1, '2026-01-31') }, run: [[SUBS]] },
  { name: SUBS + '/first-second-after', now: '2026-02-01 00:00:00', setup: async (h) => { await h.q(`update businesses set ends_at='2027-01-01'`); await biz(h, 1, '2026-01-31'); await biz(h, 2, '2026-02-01') }, run: [[SUBS]], expect: (d) => (d.businesses.updated.length === 1 ? null : 'one flip') },
  { name: SUBS + '/leap-day', now: '2028-03-01 00:10:00', setup: async (h) => { await h.q(`update businesses set ends_at='2030-01-01'`); await biz(h, 1, '2028-02-29') }, run: [[SUBS]] },
  { name: SUBS + '/utc-is-still-yesterday', now: '2026-05-02 01:30:00', setup: async (h) => { await h.q(`update businesses set ends_at='2027-01-01'`); await biz(h, 2, '2026-05-01') }, run: [[SUBS]] },
  { name: SUBS + '/null-and-other-statuses', now: '2026-05-02 01:30:00', writes: false, setup: async (h) => { await h.q(`update businesses set ends_at=null`); await biz(h, 2, '2025-05-01', 'معطل'); await biz(h, 3, '2025-05-01', 'منتهي'); await biz(h, 4, '2025-05-01', 'بانتظار السداد') }, run: [[SUBS]] },
  { name: SUBS + '/long-name-is-cut', now: '2026-12-23 00:10:00', setup: async (h) => { await h.q(`update businesses set name=repeat('مَ', 120) where id=3`) }, run: [[SUBS]] },
  { name: SUBS + '/chunks-over-200', now: '2026-12-23 00:10:00', setup: async (h) => { for (let i = 0; i < 205; i++) await h.ins('businesses', { name: 'متجر ' + i, status: i === 202 ? 'معطل' : 'نشط', ends_at: i % 3 ? '2026-12-01' : '2026-12-23' }) }, run: [[SUBS]] },
  { name: SUBS + '/two-at-once', now: '2026-12-23 00:10:00', unordered: true, run: [{ parallel: [[SUBS, '--dry'], [SUBS, '--dry']] }, [SUBS]] },

  { name: 'payment-links:expire/nothing', now: '2026-03-01 10:00:00', writes: false, run: [['payment-links:expire']] },
  { name: 'payment-links:expire/boundaries', now: '2026-03-01 10:00:00', run: [['payment-links:expire'], ['payment-links:expire']], expect: (d) => (d.customer_payment_links.updated.length === 2 ? null : 'two expire'),
    setup: async (h) => { await link(h, { expires_at: '2026-03-01 09:59:59' }); await link(h, { expires_at: '2026-03-01 10:00:00' }); await link(h, { expires_at: null }); await link(h, { business_id: 2, expires_at: '2025-03-01 00:00:00' }); for (const s of ['paid', 'cancelled', 'failed', 'expired']) await link(h, { status: s, expires_at: '2025-03-01 00:00:00' }) } },
  { name: 'payment-links:expire/two-at-once', now: '2026-03-01 10:00:00', setup: async (h) => { for (let i = 0; i < 40; i++) await link(h, { expires_at: '2026-02-01 00:00:00' }) }, run: [{ parallel: [['payment-links:expire'], ['payment-links:expire']] }], maskOut: () => '' },

  ...['cache:prune-expired', 'cache:prune-expired --dry-run'].map((c) => ({ name: c.replace(' ', ''), now: '2026-03-01 10:00:00', writes: false, run: [c.split(' '), c.split(' ')],
    expect: (d, o) => (/ 1504$/m.test(o[0].out) ? null : 'must count 1504: ' + o[0].out),
    setup: async (h) => { await h.q(`delete from cache`); const t = Date.parse('2026-03-01T06:00:00Z') / 1000; await h.q(`insert into cache select 'k'||g, 'v', $1::int - 5 from generate_series(1,1503) g`, [t]); await h.q(`insert into cache values ('edge','v',$1),('alive','v',$1::int+1)`, [t]) } })),
  { name: 'cache:prune-expired/exactly-one-chunk', now: '2026-03-01 10:00:00', writes: false, setup: async (h) => { await h.q('delete from cache'); await h.q(`insert into cache select 'k'||g, 'v', 100 from generate_series(1,1000) g`) }, run: [['cache:prune-expired']] },
  { name: 'cache:prune-expired/other-store', now: '2026-03-01 10:00:00', writes: false, env: { CACHE_STORE: 'array' }, run: [['cache:prune-expired']] },

  { name: 'queue:prune-failed/720h', now: '2026-03-31 03:30:00', run: [['queue:prune-failed', '--hours=720'], ['queue:prune-failed', '--hours=720']], expect: (d) => (d.failed_jobs.deleted.length === 1 ? null : 'one'),
    setup: async (h) => { await failed(h, 'a', '2026-03-01 03:29:59'); await failed(h, 'b', '2026-03-01 03:30:00'); await failed(h, 'c', '2026-03-30 00:00:00') } },
  { name: 'queue:prune-failed/default-24h', now: '2026-03-01 03:30:00', setup: async (h) => { await failed(h, 'a', '2026-02-28 03:29:59'); await failed(h, 'b', '2026-02-28 03:30:01') }, run: [['queue:prune-failed']] },
  { name: 'queue:prune-failed/nothing', now: '2026-03-01 03:30:00', writes: false, run: [['queue:prune-failed', '--hours=720']] },
]
