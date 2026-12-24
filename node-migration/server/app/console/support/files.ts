/** C3 — قرصا Laravel (public وlocal) من Node، وحذفُ صورةٍ كما تحذفها ProductImages::forgetFile: تحت قفل ملفّها ولا يُحذف ما ادّعاه رفعٌ جارٍ */
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { basename, dirname, resolve, sep } from 'node:path'
import { crc32 } from 'node:zlib'
import { pocRoot } from '../../t4/env.js'
import { env } from '../ctx.js'

/** storage/app بجوار ملفّ ‎.env‎ الذي تُقرأ منه الإعدادات */
export const storage = () => env('ABAAD_LARAVEL_STORAGE') ?? (process.env.ABAAD_LARAVEL_ENV ? resolve(dirname(process.env.ABAAD_LARAVEL_ENV), 'storage/app') : resolve(pocRoot, 'laravel-ref/storage/app'))
/** مسارٌ داخل القرص — وما يخرج عنه يُرفض (Flysystem: PathTraversalDetected) */
export function diskPath(disk: 'public' | 'private', path: string): string {
  const root = resolve(storage(), disk), full = resolve(root, path)
  if (full !== root && !full.startsWith(root + sep)) throw new Error(`Path traversal detected: ${path}`)
  return full
}
export const deleteFile = (disk: 'public' | 'private', path: string) => { const f = diskPath(disk, path); if (existsSync(f)) rmSync(f) }

/** flock(2) الذي يأخذه PHP: لا واجهةَ له في Node، فيحمله flock(1) ما دام مدخلُه مفتوحًا. بلا الأداة أو بلا القفل ⇒ null ولا يُحذف شيء */
async function flocked<T>(file: string, ms: number, work: () => Promise<T>): Promise<T | null> {
  const p = spawn('flock', ['-x', '-w', String(ms / 1000), file, 'sh', '-c', 'echo ok; cat >/dev/null'], { stdio: ['pipe', 'pipe', 'ignore'] })
  const exit = new Promise<void>((done) => { p.on('close', () => done()); p.on('error', () => done()) })
  const got = await Promise.race([new Promise<boolean>((ok) => p.stdout.once('data', () => ok(true))), exit.then(() => false)])
  if (!got) return null
  try { return await work() } finally { p.stdin.end(); await exit }
}
/** ImageFingerprints::unlessClaimed */
async function unlessClaimed(path: string, remove: () => void, still: () => Promise<boolean>): Promise<void> {
  const root = diskPath('private', 'image-fingerprints/claims'); mkdirSync(root, { recursive: true })
  await flocked(resolve(root, '.lock-' + (crc32(path) % 64)), Math.max(0, Number(env('IMAGES_FINGERPRINT_LOCK_MS', '2000'))), async () => {
    const claim = resolve(root, createHash('sha1').update(path).digest('hex'))
    const at = existsSync(claim) ? Math.trunc(Number.parseInt(readFileSync(claim, 'utf8')) || 0) : 0
    if (at > 0 && Math.floor(Date.now() / 1000) - at < 600) return
    if (await still()) remove()
  })
}
/** ImageVariants::SIDES */
export const SIDES: Record<string, number> = { products: 1600, website: 2560 }
/** ProductImages::forgetFile — الأصلُ ونسخُه المصغَّرة وبقايا كتابتها. `still` = ما زال ملكَ صاحبه وحدَه */
export async function forgetImage(path: string, still: () => Promise<boolean>): Promise<void> {
  if (path.trim() === '' || path.startsWith('http')) return
  await unlessClaimed(path, () => {
    deleteFile('public', path)
    const side = SIDES[path.split('/').filter(Boolean)[0]]
    if (side === undefined) return
    const base = path.replace(/(\.w\d+\.webp)+$/, '')
    for (const copy of new Set([640, 1280, side].map((s) => `${base}.w${s}.webp`))) if (copy !== path) {
      const full = diskPath('public', copy), dir = dirname(full)
      if (existsSync(dir)) for (const f of readdirSync(dir)) if (f.startsWith('.') && f.length > basename(full).length + 1 && f.endsWith('.' + basename(full))) rmSync(resolve(dir, f), { force: true })
      deleteFile('public', copy)
    }
  }, still)
}
