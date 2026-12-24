/**
 * C9 — ‎StoreImageUpload::store‎ (صورُ الموقع والمتجر): الملفُّ نفسُه لا يُحفظ مرّتين (ImageFingerprints)، وJPG وPNG وWebP تُدار وتُصغَّر إلى 2560 وتُكتب بلا بياناتها، ولكلّ صورةٍ نسخُها المصغَّرة (ImageVariants::make).
 * GD في PHP وlibvips هنا لا يُخرجان البايتات نفسها: المطابَقُ الأبعادُ والنوعُ والاتّجاهُ وأسماءُ النسخ وقاعدةُ «تُحفظ ما وفّرت عُشرًا». الحزمةُ sharp كما عند C4 (بانتظار موافقة المنسّق)؛ بغيابها 501.
 * فهرسُ البصمات ملفٌّ واحدٌ للنظامين؛ وبصمةُ البكسلات هنا باسمٍ آخر (‎raw-sha256:‎) لأنّ بصمةَ PHP من ترميز GD — فالنسخةُ المعادُ ترميزُها لا تُعرف عبر النظامين، والملفُّ نفسُه يُعرف.
 */
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, linkSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statfsSync, statSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { UploadedFile } from '../core/validation/index.js'
import { ValidationException } from '../core/validation/index.js'
import { acquireLock, releaseLock } from '../console/laravel_queue.js'
import { db } from '../t4/env.js'
import { NotPorted } from '../t3/sale.js'
import { randomToken } from '../settings/activity.js'
import type { Handler } from '../settings/http.js'
import { cacheGet, config, count, iso, nowText } from './base.js'
import { conf } from './front/conf.js'
import { imageSize } from './image_size.js'
import { siteOrFail, uploadMax } from './site_pages.js'

const MAX_PIXELS = 50_000_000
const SIDE = 2560
const QUALITY = 88
const COPIES = { display: { side: SIDE, quality: 82 }, mid: { side: 1280, quality: 82 }, thumb: { side: 640, quality: 75 } } as const
type Kind = 'jpg' | 'png' | 'webp' | 'gif' | 'avif'
type Print = { sha: string; orig: string | null; px: string | null; w: number; h: number; bytes: number }
type Entry = { sha?: string; orig?: string; px?: string; w?: number; h?: number; stored?: string; at: number }
export type Saved = { url: string; w: number; h: number; found?: 'exact' | 'pixels' }

const PACKAGE = 'sharp'
async function decoder(): Promise<(b: Uint8Array, o?: object) => any> {
  try { return (await import(PACKAGE)).default } catch { throw new NotPorted('StoreImageUpload::store (الحزمة sharp غير مثبَّتة)') }
}
/** الاتّجاهُ من EXIF لـJPEG وحدها كما في PHP */
const upright = (image: any, type: Kind) => (type === 'jpg' ? image.rotate() : image)
const disk = (path: string) => resolve(conf.storage('public'), path)
const url = (path: string) => `/storage/${path}`
/** ‎getimagesize‎: النوعُ من أوّل الملفّ */
export function kindOf(b: Buffer): Kind | null {
  const s = b.toString('latin1', 0, 16)
  if (s.startsWith('\xff\xd8\xff')) return 'jpg'
  if (s.startsWith('\x89PNG\r\n\x1a\n')) return 'png'
  if (/^GIF8[79]a/.test(s)) return 'gif'
  if (s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP') return 'webp'
  return s.slice(4, 8) === 'ftyp' && brands(b).some((x) => x === 'avif' || x === 'avis') ? 'avif' : null
}
const HEIF = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1']
function brands(b: Buffer): string[] {
  const head = b.subarray(0, 64), size = Math.min(head.length, Math.max(16, head.readUInt32BE(0))), out = [head.toString('latin1', 8, 12).toLowerCase()]
  for (let at = 16; at + 4 <= size; at += 4) out.push(head.toString('latin1', at, at + 4).toLowerCase())
  return out
}
const isHeif = (b: Buffer) => b.length >= 16 && b.toString('latin1', 4, 8) === 'ftyp' && !brands(b).some((x) => x === 'avif' || x === 'avis') && brands(b).some((x) => HEIF.includes(x))
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex')

// ───── البصمات: storage/app/private/image-fingerprints/{المتجر}/index.json ─────
const indexOf = (bid: number) => resolve(conf.storage('local'), `image-fingerprints/${bid}/index.json`)
function rowsOf(bid: number): Record<string, Entry> {
  try { const v = JSON.parse(readFileSync(indexOf(bid), 'utf8')); return v && typeof v === 'object' ? { ...v } : {} } catch { return {} }
}
/** كتابةٌ بملفٍّ مؤقّتٍ ثمّ تسمية: قارئٌ معه يرى فهرسًا كاملًا. ولا flock في Node، فكتابتان في اللحظة نفسها قد تُضيع إحداهما بصمتَها (لا صورتَها) */
function writeRows(bid: number, rows: Record<string, Entry>): void {
  const file = indexOf(bid), tmp = `${dirname(file)}/.index.${randomBytes(6).toString('hex')}`
  mkdirSync(dirname(file), { recursive: true }); writeFileSync(tmp, JSON.stringify(rows)); renameSync(tmp, file)
}
const usable = (path: string) => { try { const b = readFileSync(disk(path)); return b.length > 0 && kindOf(b) !== null && imageSize(b) !== null } catch { return false } }
function same(r: Entry, p: Pick<Print, 'px'> & Partial<Print>): Saved['found'] | null {
  if (p.sha && r.sha === p.sha) return 'exact'
  if (p.orig && [r.orig, r.sha].includes(p.orig) && (r.w ?? 0) === p.w && (r.h ?? 0) === p.h) return 'exact'
  return p.px && r.px === p.px ? 'pixels' : null
}
export function find(bid: number, p: Pick<Print, 'px'> & Partial<Print>): { path: string; kind: 'exact' | 'pixels' } | null {
  const rows = rowsOf(bid), gone: string[] = []
  let hit: { path: string; kind: 'exact' | 'pixels' } | null = null
  for (const [path, r] of Object.entries(rows)) {
    const kind = r && same(r, p)
    if (!kind || !path.startsWith(`website/${bid}/`)) continue
    if (!usable(path)) { gone.push(path); continue }
    hit = { path, kind }
    if (kind === 'exact') break
  }
  if (gone.length) writeRows(bid, Object.fromEntries(Object.entries(rows).filter(([k]) => !gone.includes(k))))
  if (hit || !p.sha) return hit
  // صورٌ سبقت الفهرس: بايتًا ببايت
  let names: string[] = []
  try { names = readdirSync(disk(`website/${bid}`), { withFileTypes: true }).filter((f) => f.isFile() && !f.name.startsWith('.') && !/\.w\d+\.webp$/.test(f.name)).map((f) => f.name).sort() } catch {}
  for (const n of names) {
    const path = `website/${bid}/${n}`
    if (statSync(disk(path)).size === p.bytes && sha(readFileSync(disk(path))) === p.sha && usable(path)) return { path, kind: 'exact' }
  }
  return null
}
function remember(bid: number, path: string, p: Print): void {
  const rows = rowsOf(bid)
  delete rows[path]
  rows[path] = { sha: p.sha, ...(p.orig !== null && p.orig !== p.sha ? { orig: p.orig } : {}), ...(p.px ? { px: p.px } : {}), ...(p.w ? { w: p.w } : {}), ...(p.h ? { h: p.h } : {}), stored: 'converted', at: Math.floor(Date.now() / 1000) }
  writeRows(bid, Object.fromEntries(Object.entries(rows).slice(-20000)))
}

// ───── البوّابة: خادمٌ مشغولٌ لا يصغّر، والصورةُ تنتظر دورها ─────
const setting = (key: string, dflt: number) => { const n = Number(config(key, String(dflt))); return Number.isFinite(n) ? n : 0 }
const text = (file: string) => { try { return readFileSync(file, 'utf8') } catch { return '' } }
/** ‎ImageGate::blocked‎: السببُ أو null */
export async function blocked(): Promise<string | null> {
  if (typeof (await cacheGet('images:halt')) === 'string') return 'halted'
  if (/^(false|0|)$/i.test(config('IMAGES_BATCH_GATE', 'true') ?? '')) return null
  const mem = /^MemAvailable:\s+(\d+) kB/m.exec(text(config('IMAGES_MEMINFO', '/proc/meminfo')!)), load = /^\s*(\d+(?:\.\d+)?)\s/.exec(text(config('IMAGES_LOADAVG', '/proc/loadavg')!))
  if (!mem || Number(mem[1]) < Math.max(0, setting('IMAGES_GATE_AVAILABLE_MB', 350)) * 1024) return 'low_memory'
  if (!load || Number(load[1]) > setting('IMAGES_GATE_MAX_LOAD', 0.8)) return 'busy_cpu'
  mkdirSync(conf.storage('public'), { recursive: true })
  const d = statfsSync(conf.storage('public'))
  if (d.bavail * d.bsize < Math.max(0, setting('IMAGES_GATE_MIN_DISK_MB', 1024)) * 1048576) return 'low_disk'
  if (config('QUEUE_CONNECTION', 'database') === 'database' && (await count('select count(*) from jobs where reserved_at is null and available_at <= $1', [Math.floor(Date.now() / 1000)])) > Math.max(0, setting('IMAGES_GATE_MAX_QUEUE', 20))) return 'queue_busy'
  return null
}
/** ‎ImageState::update‎: ملفّاتُ ‎images:optimize‎ في Laravel، وخلف قفله نفسِه (Cache::lock في القاعدة) */
async function state(name: 'state' | 'backlog', change: (rows: Record<string, any>) => boolean): Promise<void> {
  const dir = resolve(conf.storage('local'), 'image-variants'), file = resolve(dir, `${name}.json`)
  let owner: string | null = null
  for (let i = 0; i < 50 && (owner = await acquireLock(db, 'images:state', 10)) === null; i++) await new Promise((r) => setTimeout(r, 100))
  if (owner === null) return // مشغول: كما يفعل Laravel، تُعالَج في جولةٍ لاحقة
  try {
    let rows: any = {}
    try { rows = JSON.parse(readFileSync(file, 'utf8')) } catch {}
    if (!rows || typeof rows !== 'object' || Array.isArray(rows)) rows = {}
    if (change(rows)) put(file, rows)
  } finally { await releaseLock(db, 'images:state', owner) }
}
function put(file: string, v: unknown): void {
  const tmp = `${dirname(file)}/.${file.split('/').pop()}.${randomToken(12)}`
  mkdirSync(dirname(file), { recursive: true }); writeFileSync(tmp, JSON.stringify(v)); renameSync(tmp, file)
}
const wait = (path: string, reason: string) => state('backlog', (rows) => {
  if (!rows[path] && Object.keys(rows).length >= Math.max(1, setting('IMAGES_BACKLOG_MAX', 10000))) return false
  const horizon = resolve(conf.storage('local'), 'image-variants/horizon.json')
  if (!existsSync(horizon)) put(horizon, { since: Math.floor(statSync(disk(path)).mtimeMs / 1000) })
  rows[path] = { since: rows[path]?.since ?? iso(nowText()), reason, attempts: Number(rows[path]?.attempts ?? 0) }
  return true
})

// ───── النسخ المصغَّرة ─────
/** ‎ImageVariants::sound‎: ملفُّ WebP كاملٌ بطوله المكتوب فيه */
const sound = (file: string) => { try { const b = readFileSync(file); return b.length >= 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' && b.readUInt32LE(4) + 8 === b.length } catch { return false } }
export async function variants(path: string): Promise<void> {
  if ((config('PRODUCT_IMAGES_WEBP', 'true') ?? '').toLowerCase() === 'false') return
  const source = readFileSync(disk(path)), z = imageSize(source), type = kindOf(source)
  if (!z || !type || !['jpg', 'png', 'webp'].includes(type) || z.w * z.h > Math.min(MAX_PIXELS, setting('IMAGES_MAX_MEGAPIXELS', 24) * 1e6)) return
  const long = Math.max(z.w, z.h), target = (k: keyof typeof COPIES) => `${path}.w${COPIES[k].side}.webp`
  const need = { display: type !== 'webp' || long > SIDE, mid: Math.min(long, SIDE) >= 1536, thumb: long > 640 }
  const sharp = await decoder()
  const skips: string[] = []
  let whole: Promise<any> | null = null, mid: any = null
  let above = source.length
  for (const k of ['display', 'mid', 'thumb'] as const) {
    const file = disk(target(k))
    if (!need[k] || sound(file)) { if (sound(file)) above = statSync(file).size; continue }
    // المصغَّرةُ الصغرى من الوسطى إن صُنعت الآن، كما في PHP: فأبعادُها مقرَّبةٌ مرّتين
    const from: { data: Buffer; info: { width: number; height: number; channels: 3 | 4 } } = (k === 'thumb' && mid) || (await (whole ??= upright(sharp(source, { limitInputPixels: MAX_PIXELS, failOn: 'none' }), type).ensureAlpha().raw().toBuffer({ resolveWithObject: true })))
    const scale = Math.min(1, COPIES[k].side / Math.max(from.info.width, from.info.height)), to = (n: number) => Math.max(1, Math.round(n * scale))
    const fitted = await sharp(from.data, { raw: from.info } as any).resize({ width: to(from.info.width), height: to(from.info.height), fit: 'fill' }).raw().toBuffer({ resolveWithObject: true })
    if (k === 'mid') mid = fitted
    const bytes: Buffer = await sharp(fitted.data, { raw: fitted.info } as any).webp({ quality: COPIES[k].quality }).toBuffer()
    if (bytes.length >= above * 0.9) { skips.push(k); continue } // لا تُحفظ نسخةٌ لم توفّر عُشر ما فوقها
    above = bytes.length
    const tmp = disk(`${dirname(path)}/.${randomToken(12)}.${target(k).split('/').pop()}`)
    writeFileSync(tmp, bytes)
    try { linkSync(tmp, file) } catch { if (!sound(file)) renameSync(tmp, file) } finally { rmSync(tmp, { force: true }) }
  }
  if (skips.length) await state('state', (rows) => ((rows[path] = { status: 'made', skips, at: iso(nowText()) }), true))
}

// ───── الرفع ─────
export async function store(t: (s: string, r?: Record<string, unknown>) => string, locale: string, bid: number, file: UploadedFile, original: unknown = null): Promise<Saved> {
  const refuse = (m: string): never => { throw ValidationException.withMessages({ image: m }, locale) }
  const bytes = file.bytes(), z0 = imageSize(bytes)
  const print: Print = { sha: sha(bytes), orig: typeof original === 'string' && /^[0-9a-f]{64}$/.test(original) ? original : null, px: null, w: z0?.w ?? 0, h: z0?.h ?? 0, bytes: bytes.length }
  const existing = (hit: { path: string; kind: 'exact' | 'pixels' }): Saved => { const z = imageSize(readFileSync(disk(hit.path))); return { url: url(hit.path), w: z?.w ?? 0, h: z?.h ?? 0, found: hit.kind } }
  const hit = find(bid, print)
  if (hit) return existing(hit)
  if (isHeif(bytes)) refuse(t('صور HEIC لا تُقبل على هذا الخادم بعد — اختر الصورة بصيغة JPG أو PNG (في الآيفون: الإعدادات ← الكاميرا ← التنسيقات ← الأكثر توافقًا).'))
  const type = kindOf(bytes)
  if (!type || !z0 || z0.w < 1 || z0.h < 1) return refuse(t('هذا الملفّ ليس صورةً نقبلها — ارفع صورة JPG أو PNG أو WebP.'))
  if (z0.w * z0.h > MAX_PIXELS) refuse(t('الصورة كبيرة الأبعاد جدًّا — صغّرها إلى أقلّ من :mp ميغابكسل ثمّ ارفعها.', { mp: MAX_PIXELS / 1_000_000 }))
  let out: Uint8Array = bytes, { w, h } = z0
  const busy = await blocked()
  if (type === 'jpg' || type === 'png' || type === 'webp') {
    const sharp = await decoder()
    const kept = await (async () => {
      const image = upright(sharp(bytes, { limitInputPixels: MAX_PIXELS, failOn: 'none' }), type)
      if (w * h <= setting('IMAGES_FINGERPRINT_MAX_MEGAPIXELS', 4) * 1e6 && busy === null) {
        const raw = await image.clone().ensureAlpha().raw().toBuffer({ resolveWithObject: true })
        print.px = `raw-sha256:${raw.info.width}x${raw.info.height}:${sha(raw.data)}`
      }
      return image.resize({ width: SIDE, height: SIDE, fit: 'inside', withoutEnlargement: true }).toFormat(type === 'jpg' ? 'jpeg' : type, type === 'png' ? { compressionLevel: 7 } : { quality: QUALITY }).toBuffer({ resolveWithObject: true })
    })().catch(() => null) // ما لا يُفكّ يُحفظ كما رُفع
    if (kept) {
      const twin = print.px ? find(bid, { px: print.px }) : null
      if (twin) return existing(twin)
      ;({ width: w, height: h } = kept.info); out = kept.data
    }
  }
  const path = `website/${bid}/${randomToken(40)}.${type}`
  mkdirSync(dirname(disk(path)), { recursive: true }); writeFileSync(disk(path), out)
  if (existsSync(disk(path))) remember(bid, path, print)
  // النسخُ تحسينٌ لا يُسقط رفعًا نجح
  try { if (busy !== null) await wait(path, busy); else await variants(path) } catch (e) { if (e instanceof NotPorted) throw e; await wait(path, 'exception') }
  return { url: url(path), w, h }
}

// ───── البابان ─────
/** ‎MediaController::upload‎ (محرّر الموقع المبنيّ) */
export const media: Handler = async (c, request) => {
  await siteOrFail(c)
  await request.validate({ image: ['required', 'image', 'max:4096'] }, { 'image.image': c.t('الملفّ صورة — PNG أو JPG أو WEBP'), 'image.max': c.t('أقصى حجمٍ للصورة ٤ ميغابايت') })
  return { back: true, flash: { uploaded: (await store(c.t, c.locale, c.bid, request.file('image')!)).url } }
}
/** ‎MarketingController::uploadStoreImage‎ (محرّر المتجر: يرفع بـfetch ويقرأ الردّ) */
export const storeImage: Handler = async (c, request) => {
  const max = Math.floor(uploadMax() / 1024), mb = String(Number((max / 1024).toFixed(1))), over = c.t('تعذّر رفع الصورة — أقصى حجمٍ :mb ميغابايت.', { mb })
  await request.validate({ image: ['required', 'file', `max:${max}`] }, { 'image.required': c.t('اختر صورة لترفعها.'), 'image.uploaded': over, 'image.file': over, 'image.max': c.t('أقصى حجمٍ للصورة :mb ميغابايت.', { mb }) })
  const saved = await store(c.t, c.locale, c.bid, request.file('image')!, request.input('original'))
  if (request.expectsJson()) return { json: { url: saved.url, meta: { w: saved.w, h: saved.h }, found: saved.found ?? null } }
  return { back: true, flash: { uploaded: saved.url, uploaded_meta: { w: saved.w, h: saved.h } } }
}
