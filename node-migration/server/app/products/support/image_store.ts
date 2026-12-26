/**
 * C14 — ما حول الصورة على القرص، بالملفّات والأقفال التي يستعملها Laravel نفسه (نظامان على قرصٍ واحد):
 * ImageGate/ImageMemory (متى تُؤجَّل)، ImageFingerprints (فهرسُ البصمات والادّعاء)، ImageState (قائمةُ ما ينتظر)، ImageVariants (النسخُ المصغَّرة).
 */
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  chmodSync, closeSync, copyFileSync, existsSync, fsyncSync, linkSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmSync, statfsSync, statSync, writeFileSync,
} from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { crc32 } from 'node:zlib'
import { cachePrefix, env } from '../../console/ctx.js'
import { acquireLock, releaseLock } from '../../console/laravel_queue.js'
import { deleteFile, diskPath, storage } from '../../console/support/files.js'
import { UploadedFile } from '../../core/validation/files.js'
import { iso8601 } from '../../reports/php.js'
import { randomToken } from '../../settings/activity.js'
import type { Queryable } from '../../settings/business.js'
import type { Ctx } from '../../settings/http.js'
import { db } from '../../t4/env.js'
import { all, exists, first, ids, refuse, type Row } from './db.js'
import * as Gd from './gd.js'
import { blank, MID, sideOf, THUMB, variantPath } from './images.js'
import { clock } from './season_cycle.js'

const MB = 1048576, MAX_PIXELS = 50_000_000
const num = (key: string, fallback: number) => Number(env(key, String(fallback)))
const on = (key: string, fallback: boolean) => !['false', '(false)', '0', '', null].includes(env(key, String(fallback)))
const unix = () => Math.floor(Date.now() / 1000)
export const report = (what: string, e?: unknown, more: Row = {}) =>
  console.error(JSON.stringify({ level: 'warning', message: what, ...more, ...(e === undefined ? {} : { error: String((e as Error)?.stack ?? e) }) }))
const sizeOf = (file: string) => { try { return statSync(file).size } catch { return -1 } }

// ───────── القراءة ─────────
const TYPES: [string, Gd.Info['type']][] = [['\xff\xd8\xff', 'jpeg'], ['\x89PNG\r\n\x1a\n', 'png'], ['GIF', 'gif']]
/** getimagesize */
export function infoOf(bytes: Buffer): Gd.Info | null {
  const size = new UploadedFile({ name: 'x', bytes }).dimensions(), head = bytes.toString('latin1', 0, 12)
  if (!size) return null
  return { w: size[0], h: size[1], type: TYPES.find(([sig]) => head.startsWith(sig))?.[1] ?? (head.startsWith('RIFF') && head.endsWith('WEBP') ? 'webp' : 'other') }
}
const decodable = (type: Gd.Info['type']) => type === 'jpeg' || type === 'png' || type === 'webp'
const fileInfo = (path: string) => { try { return infoOf(readFileSync(diskPath('public', path))) } catch { return null } }

// ───────── متى تُؤجَّل ─────────
function available(): number | null {
  try {
    const m = /^MemAvailable:\s+(\d+)\s+kB/m.exec(readFileSync(env('IMAGES_MEMINFO', '/proc/meminfo')!, 'utf8'))
    return m ? Number(m[1]) * 1024 : null
  } catch {
    return null
  }
}
/** ImageMemory::shortFor */
function shortFor(pixels: number): boolean {
  const have = available()
  return have !== null && have - (Math.trunc(pixels * 4.5) + 48 * MB) < Math.max(0, num('IMAGES_RESERVE_MB', 200)) * MB
}
/** ImageMemory::note — سطرٌ في السجلّ لصورةٍ لم تُفكّ، ومثلُه في عشر دقائق يُعدّ ولا يُكتب */
async function note(where: string, reason: string, w: number, h: number, path: string): Promise<void> {
  try {
    const key = `${cachePrefix()}images:note:${where}:${reason}`, quiet = `${key}:quiet`, every = Math.max(0, num('IMAGES_NOTE_EVERY', 600)), at = unix()
    const add = async (k: string, v: string, ttl: number) => { await db.query('delete from cache where key = $1 and expiration <= $2', [k, at]); return ((await db.query('insert into cache (key, value, expiration) values ($1, $2, $3) on conflict do nothing', [k, v, at + ttl])).rowCount ?? 0) > 0 }
    if (every > 0 && !(await add(key, 'b:1;', every))) {
      await add(quiet, 'i:0;', 86400)
      await db.query("update cache set value = 'i:' || (substring(value from 'i:([0-9]+);')::int + 1) || ';' where key = $1", [quiet])
      return
    }
    const held = (await db.query('delete from cache where key = $1 returning value', [quiet])).rows[0]?.value
    report('images.' + reason, undefined, { where, path, width: w, height: h, suppressed: Number(/^i:(\d+);$/.exec(held ?? '')?.[1] ?? 0) || undefined })
  } catch { /* سطرُ السجلّ لا يُسقط عملًا */ }
}
/** ImageGate::blocked — سببُ تأجيل العمل الثقيل وقيمتُه وحدُّه، أو null */
export type Hold = { reason: string; value: number | null; limit: number }
export async function gate(): Promise<Hold | null> {
  const halt = await first(db, 'select value from cache where key = $1 and expiration > $2', [`${cachePrefix()}images:halt`, unix()])
  if (halt && /^s:[1-9]\d*:/.test(halt.value)) return { reason: 'halted', value: null, limit: 0 }
  if (!on('IMAGES_BATCH_GATE', true)) return null
  const memory = available(), min = Math.max(0, num('IMAGES_GATE_AVAILABLE_MB', 350))
  if (memory === null || memory < min * MB) return { reason: 'low_memory', value: memory === null ? null : Math.round(memory / MB), limit: min }
  let load: string | undefined
  try {
    load = /^\s*(\d+(?:\.\d+)?)\s/.exec(readFileSync(env('IMAGES_LOADAVG', '/proc/loadavg')!, 'utf8'))?.[1]
  } catch { /* لا يُقرأ: مشغول */ }
  const max = num('IMAGES_GATE_MAX_LOAD', 0.8)
  if (load === undefined || Number(load) > max) return { reason: 'busy_cpu', value: load === undefined ? null : Number(load), limit: max }
  const disk = statfsSync(resolve(storage(), 'public')), room = Math.max(0, num('IMAGES_GATE_MIN_DISK_MB', 1024))
  if (disk.bavail * disk.bsize < room * MB) return { reason: 'low_disk', value: Math.round((disk.bavail * disk.bsize) / MB), limit: room }
  if (env('QUEUE_CONNECTION', 'database') === 'database') {
    const n = Number((await first(db, 'select count(*) as n from jobs where reserved_at is null and available_at <= $1', [unix()]))!.n), most = Math.max(0, num('IMAGES_GATE_MAX_QUEUE', 20))
    if (n > most) return { reason: 'queue_busy', value: n, limit: most }
  }
  return null
}
const blocked = async (): Promise<string | null> => (await gate())?.reason ?? null
/** ‎Cache::lock($key, $seconds)->block($wait, …)‎ — undefined إن لم يُؤخذ */
async function locked<T>(key: string, seconds: number, wait: number, work: () => Promise<T>): Promise<T | undefined> {
  const until = Date.now() + wait * 1000
  let owner: string | null
  while ((owner = await acquireLock(db, key, seconds)) === null) {
    if (Date.now() >= until) return undefined
    await new Promise((done) => setTimeout(done, 250))
  }
  try {
    return await work()
  } finally {
    await releaseLock(db, key, owner)
  }
}
/** ImageVariants::exclusive — صورةٌ واحدة تُفكّ في الوقت الواحد على الخادم كلّه */
export async function exclusive<T>(work: () => Promise<T>, busy: () => T): Promise<T> {
  const done = await locked('images:decode', 60, 15, async () => ({ value: await work() }))
  if (done) return done.value
  report('images.decode_busy', undefined, { waited_s: 15 })
  return busy()
}

// ───────── الملفّات ─────────
/** flock(2) كما يأخذه PHP، عبر flock(1) (نظيرُ ما في console/support/files.ts وليس مصدَّرًا منه). undefined = لم يُؤخذ. وقفلُ ما فات يُنتظر بلا حدّ */
async function flocked<T>(file: string, work: () => Promise<T>, patient = false): Promise<T | undefined> {
  mkdirSync(dirname(file), { recursive: true })
  const p = spawn('flock', ['-x', ...(patient ? [] : ['-w', String(Math.max(0, num('IMAGES_FINGERPRINT_LOCK_MS', 2000)) / 1000)]), file, 'sh', '-c', 'echo ok; cat >/dev/null'], { stdio: ['pipe', 'pipe', 'ignore'] })
  const exit = new Promise<void>((done) => { p.on('close', () => done()); p.on('error', () => done()) })
  if (!(await Promise.race([new Promise<boolean>((ok) => p.stdout.once('data', () => ok(true))), exit.then(() => false)]))) return undefined
  try {
    return await work()
  } finally {
    p.stdin.end()
    await exit
  }
}
export function putPublic(path: string, bytes: Buffer): boolean {
  try {
    const full = diskPath('public', path)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, bytes)
    chmodSync(full, 0o644)
    return true
  } catch (e) {
    report('images.write', e)
    return false
  }
}
/** يكتب بجوار الملفّ ثمّ يبدّله دفعةً واحدة */
function replace(full: string, text: string): boolean {
  const tmp = resolve(dirname(full), `.${basename(full)}.${randomToken(12)}`)
  try {
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(tmp, text)
    renameSync(tmp, full)
    return true
  } finally {
    rmSync(tmp, { force: true })
  }
}
const isMap = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v)
/** json_encode: قائمةُ PHP الفارغة ‎[]‎ */
const encode = (rows: Row) => (Object.keys(rows).length ? JSON.stringify(rows) : '[]')
const parse = (raw: string | null): unknown => { try { return raw === null ? null : JSON.parse(raw) } catch { return undefined } }
const readOr = (full: string): string | null => (existsSync(full) ? readFileSync(full, 'utf8') : null)
const md5 = (s: string) => createHash('md5').update(s).digest('hex').slice(0, 12)

// ───────── البصمات ─────────
export type Print = { sha: string | null; orig: string | null; px: string | null; w: number; h: number; bytes: number }
export type Hit = { path: string; kind: 'exact' | 'pixels' }
export type Folder = 'products' | 'website'
const ROOT = 'image-fingerprints'
export function printOf(bytes: Buffer, original: unknown): Print {
  const info = infoOf(bytes)
  return {
    sha: createHash('sha256').update(bytes).digest('hex'), orig: typeof original === 'string' && /^[0-9a-f]{64}\n?$/.test(original) ? original : null,
    px: null, w: info?.w ?? 0, h: info?.h ?? 0, bytes: bytes.length,
  }
}
/** ImageFingerprints::pixels */
export async function pixels(im: Gd.Gd): Promise<string | null> {
  const n = im.w * im.h
  return n < 1 || n > num('IMAGES_FINGERPRINT_MAX_MEGAPIXELS', 4) * 1e6 || (await blocked()) !== null ? null : Gd.fingerprint(im)
}
const indexFile = (bid: number) => diskPath('private', `${ROOT}/${bid}/index.json`)
function index(bid: number): Row {
  const rows = parse(readOr(indexFile(bid)))
  return isMap(rows) ? Object.fromEntries(Object.entries(rows).filter(([, r]) => typeof r === 'object' && r !== null)) : {}
}
async function change(bid: number, work: (rows: Row) => Row): Promise<boolean> {
  const full = indexFile(bid)
  try {
    const done = await flocked(resolve(dirname(full), '.lock'), async () => {
      const raw = readOr(full) || null
      let rows = parse(raw)
      if (raw !== null && (typeof rows !== 'object' || rows === null)) {
        copyFileSync(full, `${full}.corrupt-${md5(raw)}`)
        report('images.fingerprint_corrupt', undefined, { business: bid })
        rows = null
      }
      return replace(full, encode(work(isMap(rows) ? rows : {})))
    })
    if (done === undefined) report('images.fingerprint_busy', undefined, { business: bid })
    return done === true
  } catch (e) {
    report('images.fingerprint', e)
    return false
  }
}
function same(row: Row, print: Partial<Print>): Hit['kind'] | null {
  if (print.sha && row.sha === print.sha) return 'exact'
  if (print.orig && [row.orig, row.sha].includes(print.orig) && Number(row.w ?? 0) === print.w && Number(row.h ?? 0) === print.h) return 'exact'
  return print.px && row.px === print.px ? 'pixels' : null
}
/** ملفٌّ قائم يُقرأ صورةً، ويشير إليه صنفٌ حيّ في المتجر */
async function usable(bid: number, folder: Folder, path: string): Promise<boolean> {
  if (!fileInfo(path)) return false
  return folder === 'website' || exists(db, `select 1 where exists (select 1 from products where business_id = $1 and deleted_at is null and image = $2)
    or exists (select 1 from product_images i join products p on p.id = i.product_id where i.business_id = $1 and p.deleted_at is null and i.path = $2)`, [bid, path])
}
async function candidates(bid: number, folder: Folder): Promise<string[]> {
  if (folder === 'website') {
    const dir = diskPath('public', `website/${bid}`)
    return existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((f) => f.isFile() && !/\.w\d+\.webp$/.test(f.name) && !f.name.startsWith('.')).map((f) => `website/${bid}/${f.name}`).sort() : []
  }
  const rows = [...(await all(db, "select image as path from products where business_id = $1 and image is not null and image not like 'http%'", [bid])), ...(await all(db, 'select path from product_images where business_id = $1', [bid]))]
  return [...new Set(rows.map((r) => r.path as string).filter((p) => p.startsWith('products/')))]
}
export async function find(bid: number, folder: Folder, print: Partial<Print>): Promise<Hit | null> {
  try {
    const gone: string[] = [], prefix = folder === 'website' ? `website/${bid}/` : 'products/'
    let hit: Hit | null = null
    for (const [path, row] of Object.entries(index(bid))) {
      const kind = same(row, print)
      if (kind === null || !path.startsWith(prefix)) continue
      if (!(await usable(bid, folder, path))) { gone.push(path); continue }
      hit = { path, kind }
      if (kind === 'exact') break
    }
    if (gone.length) await change(bid, (rows) => Object.fromEntries(Object.entries(rows).filter(([p]) => !gone.includes(p))))
    if (hit || !print.sha) return hit
    for (const path of await candidates(bid, folder)) {
      const full = diskPath('public', path)
      if (sizeOf(full) !== print.bytes || createHash('sha256').update(readFileSync(full)).digest('hex') !== print.sha) continue
      if (await usable(bid, folder, path)) return { path, kind: 'exact' }
    }
    return null
  } catch (e) {
    report('images.fingerprint', e)
    return null
  }
}
export async function remember(bid: number, path: string, print: Print, stored: 'converted' | 'as_uploaded' = 'converted'): Promise<void> {
  if (print.sha === null && print.px === null) return
  const row = Object.fromEntries(Object.entries({
    sha: print.sha, orig: print.orig !== print.sha ? print.orig : null, px: print.px, w: print.w || null, h: print.h || null, stored, at: unix(),
  }).filter(([, v]) => v !== null))
  await change(bid, ({ [path]: _, ...rows }) => Object.fromEntries([...Object.entries(rows), [path, row]].slice(-20000)))
}
/** ادّعاءُ ملفٍّ قائم: لا يحذفه أحدٌ ما دام رفعٌ جارٍ سيستعمله (عشر دقائق) */
const claimFile = (path: string) => diskPath('private', `${ROOT}/claims/${createHash('sha1').update(path).digest('hex')}`)
const striped = <T>(path: string, work: () => Promise<T>) => flocked(diskPath('private', `${ROOT}/claims/.lock-${crc32(path) % 64}`), work)
export const claim = async (path: string): Promise<boolean> =>
  (await striped(path, async () => {
    if (sizeOf(diskPath('public', path)) < 1) return false
    writeFileSync(claimFile(path), String(unix()))
    return true
  })) === true
export async function settle(paths: string[]): Promise<void> {
  for (const path of new Set(paths)) await striped(path, async () => rmSync(claimFile(path), { force: true }))
}

// ───────── ما ينتظر ─────────
const STATE = 'image-variants/state.json', BACKLOG = 'image-variants/backlog.json', MISSED = 'image-variants/missed.json', HORIZON = 'image-variants/horizon.json'
const mtime = (path: string) => { try { return Math.min(unix(), Math.floor(statSync(diskPath('public', path)).mtimeMs / 1000)) } catch { return null } }
/** ما ينجو من ملفٍّ تالف: كلُّ مدخلٍ مكتمل وحدَه */
function salvage(raw: string): Row {
  const out: Row = {}
  for (const [, k, v] of raw.matchAll(/"((?:[^"\\]|\\.)+)"\s*:\s*(\{[^{}]*\})/g)) {
    const key = parse(`"${k}"`), row = parse(v)
    if (typeof key === 'string' && isMap(row)) out[key] = row
  }
  return out
}
const since = () => { const row = parse(readOr(diskPath('private', HORIZON))); return isMap(row) && Number.isInteger(row.since) ? (row.since as number) : null }
/** علَمُ ما لم يُكتب في القائمة: يُعرف منه أنّ صورًا فاتت */
async function miss(path: string | null, reason: string, from: number | null = null): Promise<void> {
  try {
    const at = from ?? (path === null ? null : mtime(path)) ?? unix(), full = diskPath('private', MISSED)
    await flocked(diskPath('private', 'image-variants/.missed.lock'), async () => {
      const raw = readOr(full), row = parse(raw)
      const was = raw === null ? null : isMap(row) && Number.isInteger(row.since) && Number.isInteger(row.count) ? row : { since: since() ?? unix(), count: -1, reasons: { marker_corrupt: 1 } }
      const reasons = { ...(was?.reasons as Row) }
      reasons[reason] = Number(reasons[reason] ?? 0) + 1
      replace(full, JSON.stringify({ since: Math.min(at, was?.since ?? at), count: Math.max(0, was?.count ?? 0) + 1, reasons, at: iso8601(clock()) }))
    }, true)
    report('images.upload_missed', undefined, { path, reason })
  } catch (e) {
    report('images.missed', e)
  }
}
/** ImageState::update — تحت قفلٍ واحد، ولا يُكتب فوق ملفٍّ تالف قبل حفظ نسخته */
async function update(file: string, work: (rows: Row) => Row | null): Promise<boolean> {
  try {
    const done = await locked('images:state', 10, 5, async () => {
      const full = diskPath('private', file), raw = readOr(full), rows = parse(raw)
      const good = raw === null || (Array.isArray(rows) && !rows.length) || (isMap(rows) && Object.values(rows).every((r) => typeof r === 'object' && r !== null))
      if (good) {
        const next = work(isMap(rows) ? rows : {})
        return next === null || replace(full, encode(next))
      }
      if (!existsSync(`${full}.corrupt-${md5(raw!)}`)) writeFileSync(`${full}.corrupt-${md5(raw!)}`, raw!)
      const saved = salvage(raw!)
      report('images.state_corrupt', undefined, { file, salvaged: Object.keys(saved).length })
      if (file === BACKLOG) {
        const times = Object.values(saved).map((r) => Date.parse(r.since) / 1000).filter((t) => t > 0)
        await miss(null, 'backlog_corrupt', since() ?? (times.length ? Math.min(...times) : Math.floor(statSync(full).mtimeMs / 1000)))
      }
      return replace(full, encode(work(saved) ?? saved))
    })
    if (done === undefined) report('images.state_busy', undefined, { file })
    return done === true
  } catch (e) {
    report('images.state', e)
    return false
  }
}
async function wait(path: string, reason: string): Promise<boolean> {
  let full = false
  const kept = await update(BACKLOG, (rows) => {
    if (!(path in rows) && Object.keys(rows).length >= Math.max(1, num('IMAGES_BACKLOG_MAX', 10000))) { full = true; return null }
    if (!existsSync(diskPath('private', HORIZON))) replace(diskPath('private', HORIZON), JSON.stringify({ since: mtime(path) ?? unix() }))
    rows[path] = { since: rows[path]?.since ?? iso8601(clock()), reason, attempts: Number(rows[path]?.attempts ?? 0) }
    return rows
  })
  if (kept && !full) return true
  await miss(path, full ? 'backlog_full' : 'backlog_unwritten')
  return false
}

/** ImageState كما تسأله الجولات (console/commands/images_optimize.ts) */
const rowsOf = (file: string): Row => {
  const raw = readOr(diskPath('private', file)), rows = parse(raw)
  if (raw === null || (Array.isArray(rows) && !rows.length)) return {}
  return isMap(rows) && Object.values(rows).every((r) => typeof r === 'object' && r !== null) ? rows : salvage(raw)
}
export type Missed = { since: number; count: number }
const missedNow = (): Missed | null => {
  const full = diskPath('private', MISSED), raw = readOr(full), row = parse(raw)
  if (raw === null) return null
  if (isMap(row) && Number.isInteger(row.since) && Number.isInteger(row.count)) return { since: row.since, count: row.count }
  return { since: since() ?? Math.floor(statSync(full).mtimeMs / 1000), count: -1 }
}
export const State = {
  all: () => rowsOf(STATE),
  waiting: () => rowsOf(BACKLOG),
  put: (path: string, entry: Row | null) => update(STATE, (rows) => {
    if (entry === null) { if (!(path in rows)) return null; delete rows[path]; return rows }
    rows[path] = { ...entry, at: iso8601(clock()) }
    return rows
  }),
  release: (path: string) => update(BACKLOG, (rows) => { if (!(path in rows)) return null; delete rows[path]; return rows }),
  async retried(path: string, reason: string): Promise<number | null> {
    let attempts = 0
    const kept = await update(BACKLOG, (rows) => { if (!(path in rows)) return null; attempts = Number(rows[path].attempts ?? 0) + 1; rows[path] = { attempts, reason, ...Object.fromEntries(Object.entries(rows[path]).filter(([k]) => k !== 'attempts' && k !== 'reason')) }; return rows })
    return kept ? attempts : null
  },
  wait,
  missed: missedNow,
  /** يُمحى العلَمُ إن لم يفت شيءٌ آخر أثناء الاستدراك */
  recovered: async (count: number): Promise<boolean> => {
    try {
      return (await flocked(diskPath('private', 'image-variants/.missed.lock'), async () => { const was = missedNow(); if (was !== null && was.count !== count) return false; rmSync(diskPath('private', MISSED), { force: true }); return true }, true)) === true
    } catch (e) { report('images.recovered', e); return false }
  },
}

// ───────── النسخُ المصغَّرة ─────────
/** ملفُّ WebP كامل: طولُه ما يقوله رأسُه */
function sound(path: string): boolean {
  try {
    const b = readFileSync(diskPath('public', path))
    return b.length >= 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' && b.readUInt32LE(4) + 8 === b.length
  } catch {
    return false
  }
}
export function needs(path: string) {
  const side = sideOf(path), info = side === null || /\.w\d+\.webp$/.test(path) ? null : fileInfo(path)
  if (!info) return null
  const long = Math.max(info.w, info.h), out = {
    ...info,
    display: (info.type !== 'webp' || long > side!) && !sound(variantPath(path, side!)),
    mid: Math.min(long, side!) >= 1536 && !sound(variantPath(path, MID)),
    thumb: long > THUMB && !sound(variantPath(path, THUMB)),
  }
  return { ...out, any: out.display || out.mid || out.thumb }
}
export type Made = { status: 'ready' | 'made' | 'skipped' | 'missing' | 'deferred' | 'failed'; reason?: string; skips?: string[]; before?: number; display?: number }
/** ImageVariants::make */
export async function make(path: string): Promise<Made> {
  if (!on('PRODUCT_IMAGES_WEBP', true)) return { status: 'skipped', reason: 'switched_off' }
  const full = diskPath('public', path)
  if (path.startsWith('http') || sizeOf(full) < 0) return { status: 'missing' }
  const need = needs(path), before = Math.max(0, sizeOf(full))
  if (!need) return { status: 'skipped', reason: 'not_an_image', before }
  if (!need.any) return { status: 'ready', before }
  if (!decodable(need.type)) return { status: 'skipped', reason: 'type', before }
  const n = need.w * need.h
  if (n > MAX_PIXELS || n > Math.max(1, num('IMAGES_MAX_MEGAPIXELS', 24)) * 1e6) { await note('variants', 'too_large', need.w, need.h, path); return { status: 'skipped', reason: 'too_large', before } }
  const written: string[] = []
  const drop = () => written.splice(0).forEach((p) => deleteFile('public', p))
  let out: Made
  try {
    out = await exclusive<Made>(async () => {
      const now = needs(path)
      if (!now?.any) return { status: 'ready' }
      if (shortFor(n)) { await note('variants', 'low_memory', now.w, now.h, path); return { status: 'deferred', reason: 'low_memory' } }
      const made = await build(path, now, written)
      if (written.length && !existsSync(full)) { drop(); return { ...made, status: 'missing', reason: 'deleted_while_made' } }
      return made
    }, () => ({ status: 'deferred', reason: 'decode_busy' }))
  } catch (e) {
    report('images.variants', e)
    out = { status: 'failed', reason: [...String((e as Error).message)].slice(0, 160).join('') }
  }
  if (out.status === 'failed') drop()
  return { before, ...out }
}
async function build(path: string, need: NonNullable<ReturnType<typeof needs>>, written: string[]): Promise<Made> {
  const bytes = readFileSync(diskPath('public', path)), read = await Gd.read(bytes, need.type)
  if (!read) return { status: 'skipped', reason: 'unreadable' }
  const image = need.type === 'jpeg' ? Gd.oriented(read, Gd.orientation(bytes)) : read, skips: string[] = []
  let above = bytes.length, mid: Gd.Gd | null = null, made = 0, display = 0
  for (const [copy, side, quality] of [['display', sideOf(path)!, 82], ['mid', MID, 82], ['thumb', THUMB, 75]] as const) {
    const target = variantPath(path, side)
    if (!need[copy]) {
      if (sound(target)) above = sizeOf(diskPath('public', target))
      continue
    }
    const small: Gd.Gd = await Gd.fitted(copy === 'thumb' ? (mid ?? image) : image, side)
    if (copy === 'mid') mid = small
    const out = await Gd.webp(small, quality)
    // لا تُكتب نسخةٌ لا توفّر عُشرَ ما فوقها
    if (out.length >= above * 0.9) { skips.push(copy); continue }
    above = out.length
    if (copy === 'display') display = out.length
    const done = await publish(target, out)
    if (done === 'failed') return { status: 'failed', reason: 'write', skips, display }
    if (done !== 'kept') written.push(target)
    made++
  }
  return { status: made ? 'made' : 'skipped', skips, display, ...(made ? {} : { reason: 'no_saving' }) }
}
/** ImageVariants::publish — يُكتب بجواره ثمّ يُربط باسمه، فلا يُقرأ نصفُ ملفّ ولا يُكتب فوق نسخةٍ سبقت */
async function publish(path: string, bytes: Buffer): Promise<'published' | 'replaced' | 'kept' | 'failed'> {
  const final = diskPath('public', path), staged = resolve(dirname(final), `.${randomToken(12)}.${basename(final)}`)
  for (const f of readdirSync(dirname(final))) if (f.startsWith('.') && f.endsWith('.' + basename(final)) && statSync(resolve(dirname(final), f)).mtimeMs / 1000 < unix() - 600) rmSync(resolve(dirname(final), f), { force: true })
  try {
    writeFileSync(staged, bytes)
    chmodSync(staged, 0o644)
    const handle = openSync(staged, 'r+')
    try { fsyncSync(handle) } finally { closeSync(handle) }
    if (sizeOf(staged) !== bytes.length) return 'failed'
    if (on('IMAGES_HARD_LINKS', true)) try { linkSync(staged, final); return 'published' } catch { /* قائمٌ أو لا روابط: يُسأل تحت القفل */ }
    return (await locked(`images:publish:${createHash('md5').update(path).digest('hex')}`, 30, 10, async () => {
      const taken = existsSync(final)
      if (taken && sound(path)) return 'kept' as const
      renameSync(staged, final)
      return taken ? ('replaced' as const) : ('published' as const)
    })) ?? 'failed'
  } catch (e) {
    report('images.publish', e)
    return 'failed'
  } finally {
    rmSync(staged, { force: true })
  }
}
/** ImageVariants::makeQuietly — لا يُسقط حفظًا: ما لا يُصنع الآن ينتظر في القائمة */
export async function makeVariants(path: string | null): Promise<void> {
  if (blank(path)) return
  try {
    const why = await blocked()
    if (why !== null) return void (await wait(path!, why))
    const r = await make(path!)
    if (r.status === 'deferred' || r.status === 'failed') await wait(path!, r.reason ?? r.status)
    else if (r.skips?.length) await update(STATE, (rows) => ({ ...rows, [path!]: { status: 'made', skips: r.skips, at: iso8601(clock()) } }))
  } catch (e) {
    report('images.variants', e)
    await wait(path!, 'exception')
  }
}

// ───────── الرفع ─────────
/** صورةٌ مفكوكة معتدلة، أو null لما لا يُفكّ أو لا يتّسع له الخادم الآن. `known` يسأل: أعندنا هذه البكسلات؟ */
export async function open(bytes: Buffer, known: (px: string) => Promise<boolean>): Promise<{ image: Gd.Gd; type: Gd.Info['type'] } | null> {
  const info = infoOf(bytes)
  if (!info || info.w < 1 || info.h < 1 || !decodable(info.type) || info.w * info.h > MAX_PIXELS || shortFor(info.w * info.h)) return null
  let image = await Gd.read(bytes, info.type)
  if (!image) return null
  if (info.type === 'jpeg') image = Gd.oriented(image, Gd.orientation(bytes))
  const px = await pixels(image)
  return px !== null && (await known(px)) ? null : { image, type: info.type }
}
/** ProductImages::put — مسارُ الملفّ المحفوظ (WebP إن كان أصغر، وإلّا كما رُفع)، أو ملفٌّ سبق رفعُه */
export async function putProduct(bid: number, file: UploadedFile, print: Print): Promise<{ path: string; kind: Hit['kind'] | null }> {
  const bytes = file.bytes()
  const taken = await find(bid, 'products', print)
  if (taken && (await claim(taken.path))) return taken
  let match: Hit | null = null
  const converted = on('PRODUCT_IMAGES_WEBP', true)
    ? await exclusive(async () => {
        const opened = await open(bytes, async (px) => {
          print.px = px
          const twin = await find(bid, 'products', { px })
          if (twin && (await claim(twin.path))) match = twin
          return match !== null
        })
        return opened ? Gd.webp(await Gd.fitted(opened.image, 1600), 80).catch(() => null) : null
      }, () => null)
    : null
  if (match !== null) return match
  const small = converted !== null && converted.length > 0 && converted.length < bytes.length
  const name = small ? 'webp' : file.guessExtension(), path = `products/${randomToken(40)}${name ? `.${name}` : ''}`
  if (!putPublic(path, small ? converted! : bytes)) throw new Error('image write failed')
  await remember(bid, path, print, small ? 'converted' : 'as_uploaded')
  return { path, kind: null }
}
export const productOwners = (q: Queryable, bid: number, path: string) =>
  ids(q, 'select id from products where business_id = $1 and image = $2 union select product_id from product_images where business_id = $1 and path = $2', [bid, path])
/** StoreImageUpload::store — صورةٌ للموقع بصيغتها نفسها، معتدلةً ولا يزيد ضلعُها على 2560، ونسخُها بجوارها. يرفض ما ليس صورةً يقبلها */
export async function putWebsite(c: Ctx, file: UploadedFile): Promise<string> {
  const bytes = file.bytes(), print = printOf(bytes, null)
  const taken = await find(c.bid, 'website', print)
  if (taken) return `/storage/${taken.path}`
  const info = infoOf(bytes), no = (msg: string, more: Row = {}) => refuse(c, { image: c.t(msg, more) })
  if (!info || info.type === 'other' || info.w < 1 || info.h < 1) throw no('هذا الملفّ ليس صورةً نقبلها — ارفع صورة JPG أو PNG أو WebP.')
  if (info.w * info.h > MAX_PIXELS) throw no('الصورة كبيرة الأبعاد جدًّا — صغّرها إلى أقلّ من :mp ميغابكسل ثمّ ارفعها.', { mp: MAX_PIXELS / 1e6 })
  let twin: Hit | null = null
  const kept = await exclusive(async () => {
    const opened = await open(bytes, async (px) => {
      print.px = px
      return (twin = await find(c.bid, 'website', { px })) !== null
    })
    if (!opened) return null
    const image = await Gd.fitted(opened.image, 2560)
    return opened.type === 'jpeg' ? Gd.jpeg(image, 88) : opened.type === 'png' ? Gd.png7(image) : Gd.webp(image, 88)
  }, () => null)
  if (twin !== null) return `/storage/${(twin as Hit).path}`
  const path = `website/${c.bid}/${randomToken(40)}.${info.type === 'jpeg' ? 'jpg' : info.type}`
  if (putPublic(path, kept ?? bytes)) await remember(c.bid, path, print)
  await makeVariants(path)
  return `/storage/${path}`
}
