// طلبُ الأرشيف الشهريّ والأسبوعيّ: صفٌّ ومهمّةٌ لكلّ متجر، ثمّ حذفُ المنتهي وكنسُ مساحات العمل
import { existsSync, mkdirSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const M = 'archive:monthly', W = 'archive:weekly'
const LOC = resolve(process.env.C3_STORAGE ?? '.', 'app/private'); const TAG = 'c3a'
const FILES = resolve(LOC, TAG), WS = resolve(LOC, 'archive-workspace')
const clean = () => { rmSync(FILES, { recursive: true, force: true }); if (existsSync(WS)) for (const f of readdirSync(WS)) rmSync(resolve(WS, f), { recursive: true, force: true }) }
const mask = [{ table: 'cache_locks', column: 'owner', regex: '.*', replace: '«owner»' }]
const row = (h, o = {}) => h.ins('business_archives', { business_id: 1, archive_type: 'monthly', period_start: '2026-02-01', period_end: '2026-02-28', status: 'جاهز', ...o })
const t = (cmd, name, setup, extra = {}) => ({ name: `${cmd}/${name}`, now: '2026-03-01 03:00:00', env: { QUEUE_CONNECTION: 'database' }, mask, run: [[cmd], [cmd]], setup: async (h) => { clean(); await setup(h) }, probe: () => { const r = [existsSync(FILES) ? readdirSync(FILES).sort() : [], existsSync(WS) ? readdirSync(WS).sort() : []]; return r }, ...extra })
const asked = (n) => (d) => ((d.jobs?.inserted.length ?? 0) === n ? null : `expected ${n} jobs, got ${d.jobs?.inserted.length ?? 0}`)
export default [
  t(M, 'typical', async () => {}, { expect: asked(5) }), t(M, 'arabic', async () => {}, { locale: 'ar', expect: asked(5) }),
  t(W, 'typical-monday', async () => {}, { now: '2026-03-02 04:00:00', expect: asked(5) }),
  t(W, 'iso-week-of-another-year', async () => {}, { now: '2027-01-04 04:00:00' }), t(W, 'week-53', async () => {}, { now: '2021-01-04 04:00:00' }), t(W, 'on-a-sunday', async () => {}, { now: '2026-03-01 23:59:59' }),
  t(M, 'january-goes-to-december', async () => {}, { now: '2027-01-01 03:00:00' }), t(M, 'leap-february', async () => {}, { now: '2028-03-31 03:00:00' }),
  t(M, 'one-shop', async () => {}, { run: [[M, '--business=2']], expect: asked(1) }), t(M, 'unknown-shop', async () => {}, { run: [[M, '--business=999']], writes: false }),
  t(M, 'bad-months', async () => {}, { run: ['2026-13', '2026-00', '26-01', 'x', '2026-1-1', '2026-03', '2026-04'].map((m) => [M, '--month=' + m]), writes: false, expect: (d, o) => (o.every((r) => r.code === 1) ? null : 'all fail') }),
  t(M, 'named-months', async () => {}, { run: ['2026-02', '2026-1', ' 2025-12 '].map((m) => [M, '--business=1', '--month=' + m]), expect: asked(3) }),
  t(M, 'the-month-that-ended-this-instant', async () => {}, { now: '2026-03-01 00:00:00', run: [[M, '--business=1', '--month=2026-02']], expect: asked(1) }),
  t(M, 'december-by-its-own-name', async () => {}, { run: [[M, '--business=1', '--month=2025-12']], expect: asked(1) }),
  t(W, 'the-last-day-of-the-year', async () => {}, { run: [[W, '--business=1', '--week=2025-12-31']], expect: asked(1) }),
  t(M, 'expired-file-that-cannot-be-deleted', async (h) => { await row(h, { period_start: '2025-01-01', period_end: '2025-01-31', storage_disk: 'local', expires_at: '2026-01-01', storage_path: '../../../c3-outside.zip', file_size: 5, checksum: 'c' }) }, { run: [[M, '--business=1']], expect: (d) => (d.business_archives.updated.length ? 'must stay ready' : null) }),
  t(W, 'named-weeks', async () => {}, { run: ['2026-02-22', '2026-02-16', '2026-02-30', '2026-02-00', '2026-00-10', '2026-13-01', '2026-02-32', '2026-2-1'].map((m) => [W, '--business=1', '--week=' + m]) }),
  t(M, 'switched-off', async (h) => { await h.setting(null, 'archive_enabled', '0') }, { writes: false }), t(W, 'monthly-switch-stops-weekly', async (h) => { await h.setting(null, 'archive_enabled', 'no') }, { writes: false }),
  t(W, 'weekly-off', async (h) => { await h.setting(null, 'archive_weekly_enabled', 'false') }, { writes: false }), t(M, 'weekly-off-leaves-monthly', async (h) => { await h.setting(null, 'archive_weekly_enabled', '0'); await h.setting(null, 'archive_enabled', '') }, { expect: asked(5) }),
  t(M, 'existing-states', async (h) => { const s = ['بانتظار', 'قيد الإنشاء', 'جاهز', 'فشل', 'منتهي']; for (let i = 0; i < 5; i++) await row(h, { business_id: i + 1, status: s[i], failure_reason: s[i] === 'فشل' ? 'سبب' : null, started_at: '2026-03-01 01:00:00', generated_by: 2 }) }, { expect: asked(1) }),
  t(M, 'failed-again-while-its-job-waits', async (h) => { const a = await row(h, { status: 'فشل' }); await h.q(`insert into cache_locks values ($1, 'other', $2)`, ['abad-pos-cache-laravel_unique_job:App\\Jobs\\BuildBusinessArchive:archive:' + a.id, Date.parse('2026-03-01T00:00:00Z') / 1000]) }, { run: [[M, '--business=1']], expect: asked(0) }),
  t(M, 'its-lock-expired', async (h) => { const a = await row(h, { status: 'فشل' }); await h.q(`insert into cache_locks values ($1, 'other', $2)`, ['abad-pos-cache-laravel_unique_job:App\\Jobs\\BuildBusinessArchive:archive:' + a.id, Date.parse('2026-02-28T23:00:00Z') / 1000]) }, { run: [[M, '--business=1']], expect: asked(1) }),
  t(M, 'expired-files', async (h) => {
    mkdirSync(FILES, { recursive: true }); for (const f of ['a.zip', 'b.zip', 'c.zip']) writeFileSync(resolve(FILES, f), 'x')
    const old = (o) => row(h, { period_start: '2025-0' + o.m + '-01', period_end: '2025-0' + o.m + '-28', storage_disk: 'local', file_size: 5, checksum: 'c', ...o.r })
    await old({ m: 1, r: { expires_at: '2026-03-01 03:00:00', storage_path: TAG + '/a.zip' } }); await old({ m: 2, r: { expires_at: '2026-03-01 03:00:01', storage_path: TAG + '/b.zip' } }); await old({ m: 3, r: { expires_at: null, storage_path: TAG + '/c.zip' } }); await old({ m: 4, r: { expires_at: '2026-01-01', storage_path: null } })
    await old({ m: 5, r: { expires_at: '2026-01-01', storage_path: TAG + '/missing.zip' } }); await old({ m: 6, r: { expires_at: '2026-01-01', storage_path: 'x', storage_disk: 'no-such-disk' } }); await old({ m: 7, r: { expires_at: '2026-01-01', status: 'فشل' } }); await old({ m: 8, r: { archive_type: 'weekly', period_start: '2025-12-29', expires_at: '2026-01-01', storage_path: TAG + '/w.zip' } })
  }, { run: [[M, '--business=1']], expect: (d) => (d.business_archives.updated.length === 4 ? null : 'four expire, got ' + d.business_archives.updated.length) }),
  { ...t(M, 'abandoned-workspaces', async () => { mkdirSync(WS, { recursive: true }); const put = (n, at, dir) => { const p = resolve(WS, n); if (dir) { mkdirSync(p); writeFileSync(resolve(p, 'f'), 'x') } else writeFileSync(p, 'x'); const s = Date.parse(at) / 1000; utimesSync(p, s, s) }; put(TAG + '-old', '2026-02-27T22:59:59Z', true); put(TAG + '-edge', '2026-02-27T23:00:00Z', true); put(TAG + '-new', '2026-02-27T23:00:01Z', true); put(TAG + '-file', '2026-01-01T00:00:00Z', false); put('.' + TAG, '2026-01-01T00:00:00Z', false) }), run: [[M, '--business=1']] },
  // تشغيلان معًا على وجهٍ محدَّد: الآخرُ أدرج الصفَّ ولم يلتزم — إدراجُنا ينتظر ثمّ يُردّ بالفهرس الفريد، فيُحسب بحسب حال صفِّه
  ...['بانتظار', 'جاهز'].map((status) => t(M, 'other-session-asked-first-' + (status === 'جاهز' ? 'ready' : 'waiting'), async () => {}, { run: [{ held: [`insert into business_archives (id, business_id, archive_type, period_start, period_end, status, created_at, updated_at) values (900, 1, 'monthly', '2026-02-01', '2026-02-28', '${status}', '2026-01-01', '2026-01-01')`], run: [M, '--business=1'] }], expect: (d, o) => (d.jobs || d.business_archives.inserted.length !== 1 ? 'no job of ours' : null) })),
  t(M, 'two-at-once', async () => {}, { run: [{ parallel: [[M], [M]] }], maskOut: () => '', expect: asked(5),
    // المعرّفاتُ تقفز حسب من سبق إلى الفهرس الفريد؛ الثابتُ: صفٌّ ومهمّةٌ واحدة لكلّ متجر
    race: (d) => [d.business_archives.inserted.map((r) => r.business_id + r.status).sort(), d.jobs.inserted.length, d.cache_locks.inserted.length, d.activity_logs.inserted.map((r) => r.business_id).sort()] }),
]
