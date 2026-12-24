// (ب) عاملُ Laravel المرجعيّ نفسُه يعالج صفًّا أدرجه Node إلى الحال النهائيّ نفسِه الذي يصل إليه بصفّ Laravel
const WORK = { artisan: ['queue:work', 'database', '--once', '--queue=whatsapp,default', '--tries=3'] }
const Q = { QUEUE_CONNECTION: 'database' }
const archive = (h, o = {}) => h.ins('business_archives', { id: 700, business_id: 1, period_start: '2026-02-01', period_end: '2026-02-28', status: 'بانتظار', ...o })
const order = (h) => h.ins('orders', { id: 700, business_id: 1, number: 'Q-1', status: 'مكتمل', payment_status: 'مدفوع', total: '10.000' })
// ما يختلف بين تشغيلين لـLaravel نفسه: زمنُ مسار الاستثناء ورقمُ سطره في السجلّ
const mask = [{ table: 'failed_jobs', column: 'exception', regex: ' in [\\s\\S]*', replace: '' },
  { table: 'jobs', column: 'payload', regex: '"command":"eyJ[^"]*"', replace: '"command":"«encrypted»"' }, { table: 'cache_locks', column: 'owner', regex: '.*', replace: '«owner»' }]
const def = (name, setup, run, extra = {}) => ({ name: 'queue/' + name, now: '2026-03-01 10:00:00', env: Q, setup, run, mask, maskOut: (s) => s.replace(/\d[\d.,]*(ms|s)\b/g, '«t»').replace(/ \.+ /g, ' … '), ...extra })
const LEAD = { name: 'سعيد', business_name: 'متجر', phone: '96890000000', email: 's@poc.test', activity: 'ورد', message: 'مرحبا\nسطر', locale: 'العربية', received_at: '2026-03-01 09:00', source: 'الموقع', lead_url: 'http://127.0.0.1/x' }
// ملفُّ zip فيه أوقاتُ الحائط: بصمتُه وحجمُه يتبدّلان بين تشغيلين لـLaravel نفسه
const ARCHIVE = ['file_size', 'checksum'].map((column) => ({ table: 'business_archives', column, regex: '.+', replace: '«zip»' }))
const WORKER = (now, ...more) => ({ work: [...WORK.artisan.filter((a) => !more.some((m) => m.split('=')[0] === a.split('=')[0])), ...more], now })
const dead = (kind, id, attempts) => async (h) => { await h.q(`update jobs set attempts=$1, reserved_at=$2`, [attempts, Date.parse('2026-03-01T05:58:30Z') / 1000]) }
const purge = (h, o = {}) => h.ins('business_purges', { id: 700, business_id: 4, business_name: 'م', status: 'running', stage: 'archiving', ...o })
export default [
  def('push-only', archive, [{ push: [{ kind: 'archive', id: 700 }, { kind: 'purge', id: 5, o: { delay: 60 } }] }], { expect: (d) => (d.jobs.inserted.length === 2 && d.cache_locks.inserted.length === 2 ? null : 'two rows and two locks') }),
  def('missing-archive-is-done', async () => {}, [{ push: [{ kind: 'archive', id: 999 }] }, WORK], { writes: false }),
  def('purge-of-a-missing-run', async () => {}, [{ push: [{ kind: 'purge', id: 999 }] }, WORK], { writes: false }),
  def('delayed-is-not-taken', async () => {}, [{ push: [{ kind: 'purge', id: 999, o: { delay: 60 } }] }, WORK], { expect: (d) => (d.jobs?.inserted.length === 1 ? null : 'stays') }),
  def('order-mail', order, [{ push: [{ kind: 'order-mail', id: 700, to: 'a@poc.test' }] }, WORK], { writes: false, expect: (d, o) => (/DONE/.test(o[1].out) ? null : 'mail must be DONE: ' + o[1].out) }),
  def('order-mail-relations-locale', order, [{ push: [{ kind: 'order-mail', id: 700, to: ['a@poc.test', 'b@poc.test'], o: { locale: 'ar', relations: ['business', 'items'] } }] }, WORK], { writes: false, expect: (d, o) => (/DONE/.test(o[1].out) ? null : 'mail must be DONE') }),
def('lead-mail-encrypted', async () => {}, [{ push: [{ kind: 'lead-mail', id: 3, to: 'x@poc.test', inquiry: LEAD }] }, WORK], { writes: false, expect: (d, o) => (/DONE/.test(o[1].out) ? null : 'mail must be DONE: ' + o[1].out) }),
  def('lead-mail-that-throws-is-released-with-backoff', async () => {}, [{ push: [{ kind: 'lead-mail', id: 3, to: 'x@poc.test', inquiry: { name: 'سعيد', email: 's@poc.test', business_name: 'متجر' } }] }, WORK], { expect: (d) => (d.jobs?.inserted[0]?.attempts === 1 && d.jobs.inserted[0].available_at - d.jobs.inserted[0].created_at === 60 ? null : 'released once with 60 s') }),
  def('archive-is-built', archive, [{ push: [{ kind: 'archive', id: 700 }] }, WORK], { mask: [...mask, ...ARCHIVE], expect: (d, o) => (/DONE/.test(o[1].out) && d.business_archives.updated[0].after.status === 'جاهز' ? null : JSON.stringify(d.business_archives) + o[1].out) }),
  def('order-gone-fails', order, [{ push: [{ kind: 'order-mail', id: 700, to: 'a@poc.test' }] }, async (h) => h.q('delete from orders'), WORK], { expect: (d) => (d.failed_jobs?.inserted.length === 1 ? null : 'one failed job') }),

  // عاملُ Node وعاملُ Laravel على الصفّ نفسه (4): الأخذ والتراجع والفشل
  def('node-worker/done-releases-the-lock', async () => {}, [{ push: [{ kind: 'archive', id: 999 }] }, WORKER()], { writes: false, maskOut: () => '' }),
  ...['جاهز', 'منتهي'].map((status) => def('node-worker/archive-already-' + (status === 'جاهز' ? 'ready' : 'expired'), async (h) => { await archive(h, { id: 701, business_id: 2 }); await archive(h, { status }) }, [{ push: [{ kind: 'archive', id: 700 }] }, WORKER()], { writes: false, maskOut: () => '' })),
  def('node-worker/backoff-then-failure', async () => {}, [{ push: [{ kind: 'lead-mail', id: 3, to: 'x@poc.test', inquiry: { name: 'x', email: 's@poc.test', business_name: 'y' } }] }, WORKER('2026-03-01 10:00:00'), WORKER('2026-03-01 10:00:59'), WORKER('2026-03-01 10:01:00')],
    { nodeEnv: { C3_THROW: 'App\\Mail\\WebsiteLeadMail' }, maskOut: () => '', expect: (d) => (d.jobs.inserted[0].attempts === 2 && d.jobs.inserted[0].available_at - d.jobs.inserted[0].created_at === 300 ? null : 'second release waits 300 s') }),
  // مهمّةٌ لا تحمل محاولاتِها ولا تراجعَها: خيارا العامل يحكمان (0 = بلا حدّ)
  ...[['--tries=0'], ['--tries=0', '--backoff=7'], ['--tries=1', '--backoff=7']].map((o) => def('node-worker/options' + o.join(''), async () => {}, [{ push: [{ kind: 'lead-mail', id: 3, to: 'x@poc.test', inquiry: { name: 'x', email: 's@poc.test', business_name: 'y' } }] }, async (h) => h.q(`update jobs set payload = (payload::jsonb || '{"maxTries":null,"backoff":null}')::text`), WORKER('2026-03-01 10:00:00', ...o)],
    { nodeEnv: { C3_THROW: 'App\\Mail\\WebsiteLeadMail' }, maskOut: () => '', mask: [...mask, { table: 'failed_jobs', column: 'exception', regex: '^[\\s\\S]*$', replace: '«view error / boom»' }, { table: 'failed_jobs', column: 'payload', regex: '^[\\s\\S]*$', replace: '«payload»' }, { table: 'jobs', column: 'payload', regex: '"command": ?"[^"]*"', replace: '"command":"«encrypted»"' }] })),
  def('node-worker/third-failure-is-recorded', async () => {}, [{ push: [{ kind: 'lead-mail', id: 3, to: 'x@poc.test', inquiry: { name: 'x', email: 's@poc.test', business_name: 'y' } }] }, WORKER('2026-03-01 10:00:00'), WORKER('2026-03-01 10:01:00'), WORKER('2026-03-01 10:06:00')],
    { nodeEnv: { C3_THROW: 'App\\Mail\\WebsiteLeadMail' }, maskOut: () => '', mask: [...mask, { table: 'failed_jobs', column: 'exception', regex: '^[\\s\\S]*$', replace: '«view error / boom»' }, { table: 'failed_jobs', column: 'payload', regex: '"command":"eyJ[^"]*"', replace: '«encrypted»' }], expect: (d) => (d.failed_jobs?.inserted.length === 1 && !d.jobs ? null : 'recorded and gone') }),
  ...[['archive', archive, 'business_archives', 'فشل'], ['purge', purge, 'business_purges', 'failed']].flatMap(([kind, seed, table, status]) => ['en', 'ar'].map((locale) =>
    def(`node-worker/${kind}-worker-died-${locale}`, seed, [{ push: [{ kind, id: 700 }] }, dead(kind, 700, 2), WORKER()], { locale, maskOut: () => '', expect: (d) => (d[table].updated[0].after.status === status && d.failed_jobs.inserted.length === 1 && !d.cache_locks ? null : 'failed() must run: ' + JSON.stringify(d).slice(0, 300)) }))),
  def('node-worker/archive-ready-meanwhile', (h) => archive(h, { status: 'جاهز' }), [{ push: [{ kind: 'archive', id: 700 }] }, dead('archive', 700, 2), WORKER()], { maskOut: () => '' }),
  def('node-worker/purge-done-meanwhile', (h) => purge(h, { status: 'done' }), [{ push: [{ kind: 'purge', id: 700 }] }, dead('purge', 700, 1), WORKER()], { maskOut: () => '' }),
  def('node-worker/reserved-by-a-live-worker', archive, [{ push: [{ kind: 'archive', id: 700 }] }, async (h) => h.q('update jobs set attempts=1, reserved_at=$1', [Date.parse('2026-03-01T05:58:31Z') / 1000]), WORKER()], { maskOut: () => '', expect: (d) => (d.jobs.inserted[0].attempts === 1 ? null : 'untouched') }),
  def('node-worker/purge-of-a-missing-run', (h) => purge(h), [{ push: [{ kind: 'purge', id: 999 }] }, WORKER()], { writes: false, maskOut: () => '' }),
  def('node-worker/oldest-first', async () => {}, [{ push: [{ kind: 'archive', id: 997 }, { kind: 'archive', id: 998 }] }, WORKER()], { maskOut: () => '', expect: (d) => (d.cache_locks.inserted.length === 1 && d.cache_locks.inserted[0].key.endsWith('998') ? null : '998 waits') }),
  def('node-worker/queue-order', async () => {}, [{ push: [{ kind: 'archive', id: 998 }, { kind: 'archive', id: 999, o: { queue: 'whatsapp' } }] }, WORKER()], { maskOut: () => '', expect: (d) => (d.jobs.inserted[0].queue === 'default' ? null : 'whatsapp first') }),
]
