/**
 * C12 — ما يبلغه الويبُ من الحذف النهائيّ: BusinessPurge::gate (Worker وOffsite وCipher::key)، وStages، وVault (فتحُ أرشيفٍ محلّيّ أو بعيدٍ معمًّى).
 * الحذفُ نفسُه مهمّةُ Laravel ‏(PurgeBusiness) يعالجها عاملُه: هنا يُكتب صفُّها ولا يُحذف شيء.
 * القرصُ المستقلّ المحلّيّ (`purge-copy`) منقول؛ وقرصُ S3 ‏(`spaces`) 501 مسمّى قبل أن يُكتب صفّ.
 */
import { exec } from 'node:child_process'
import { createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto'
import { closeSync, copyFileSync, createReadStream, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, readSync, rmSync, statSync, writeFileSync, writeSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, resolve } from 'node:path'
import { promisify } from 'node:util'
import { env } from '../../console/ctx.js'
import { storage } from '../../console/support/files.js'
import { NotPortedData } from '../../t12/panel_props.js'
import { appKey } from '../../t4/env.js'
import { has } from './files.js'
import { now, RuntimeException, str, trim, type P, type Row } from './ctx.js'
const run = promisify(exec), no = (x: P, text: string, r?: Row) => new RuntimeException(x.__(text, r))
const flag = (v: string | null): boolean => !['', '0', 'false', '(false)', 'empty', '(empty)'].includes((v ?? '').toLowerCase())

// ───── القرصُ المستقلّ ─────
const diskName = (): string | null => trim(env('BUSINESS_PURGE_OFFSITE_DISK')) || null
const LOCAL: Record<string, () => string> = { local: () => resolve(storage(), 'private'), public: () => resolve(storage(), 'public'), 'purge-copy': () => env('BUSINESS_PURGE_LOCAL_ROOT') ?? resolve(storage(), '../purge-copies') }
/** جذرُ القرص؛ null لاسمٍ لا قرصَ له (Storage::disk يرمي InvalidArgumentException) */
function rootOf(name: string): string | null {
  if (name === 'spaces') throw new NotPortedData('Purge\\Offsite على S3 (قرص spaces)')
  return LOCAL[name]?.() ?? null
}
const prefix = (): string => (env('BUSINESS_PURGE_OFFSITE_PREFIX', 'business-purges') ?? '').replace(/^\/+|\/+$/g, '') || 'business-purges'
export const onSameServer = (): boolean => (diskName() ?? '') in LOCAL
const fault = (x: P, type: string) => no(x, 'تعذّر الوصول إلى التخزين المستقلّ (:type) — أُلغي الحذف ولم يُمسّ شيء.', { type })
function assertIndependent(x: P, name: string): void {
  if (name === 'local') throw no(x, 'قرص النسخة الاحتياطية هو قرص الأرشيف نفسه — هذه ليست نسخة مستقلة. أُلغي الحذف ولم يُمسّ شيء.')
  if (!(name in LOCAL)) return
  if (env('APP_ENV', 'production') === 'production' && !flag(env('BUSINESS_PURGE_ALLOW_LOCAL', 'false'))) throw no(x, 'قرص النسخة الاحتياطية محلّي على هذا الخادم — ليس تخزينًا مستقلًّا. أُلغي الحذف ولم يُمسّ شيء.')
  const mine = LOCAL.local().replace(/\/+$/, ''), theirs = LOCAL[name]().replace(/\/+$/, '')
  if (theirs !== '' && (mine === theirs || (mine + '/').startsWith(theirs + '/') || (theirs + '/').startsWith(mine + '/'))) throw no(x, 'قرص النسخة الاحتياطية يشترك في مجلّد الأرشيف نفسه — هذه ليست نسخة مستقلة. أُلغي الحذف ولم يُمسّ شيء.')
}
function assertOffsite(x: P): void {
  const name = diskName()
  if (name === null) throw no(x, 'لا تخزين مستقلّ مهيَّأ لنسخ الأرشيف — أُلغي الحذف ولم يُمسّ شيء.')
  assertIndependent(x, name)
  key(x)
  const root = rootOf(name)
  if (root === null) throw fault(x, 'InvalidArgumentException')
  const file = resolve(root, prefix(), 'health/probe-' + randomBytes(8).toString('hex')), body = 'abaad-purge-probe-' + now().toISO()
  try { mkdirSync(dirname(file), { recursive: true }) } catch { throw fault(x, 'UnableToCreateDirectory') }
  try { writeFileSync(file, body); if (readFileSync(file, 'utf8') !== body) throw new Error('read-back') } catch { throw fault(x, 'UnableToWriteFile') } finally { rmSync(file, { force: true }) }
}

// ───── الطابورُ وعاملُه ─────
async function working(): Promise<boolean | null> {
  const assumed = env('BUSINESS_PURGE_ASSUME_WORKER')
  if (assumed !== null) return flag(assumed)
  const out = await run('pgrep -f "[a]rtisan queue:(work|listen)" 2>/dev/null | wc -l').then((r) => r.stdout.trim(), () => '')
  return out === '' ? null : Number.parseInt(out) > 0
}
/** BusinessPurge::gate — وقد سُئل enabled() قبله */
export async function gate(x: P): Promise<void> {
  if (env('QUEUE_CONNECTION', 'database') === 'sync') throw no(x, 'الطابور مضبوط على sync — لا تعمل المهامّ في الخلفية. لم يبدأ الحذف.')
  const on = await working()
  if (on === false) throw no(x, 'لا عامل طابور يعمل على هذا الخادم — لم يبدأ الحذف. شغّله ثمّ أعد المحاولة.')
  if (on === null) throw no(x, 'تعذّر التحقّق من عامل الطابور على هذا الخادم — لم يبدأ الحذف. تحقّق بنفسك: pgrep -af "artisan queue:work"')
  assertOffsite(x)
}

// ───── Stages ─────
const STAGE: Record<string, string> = { archiving: 'أرشفة الدفاتر', uploading: 'رفع النسخة المشفَّرة', verifying: 'التحقّق من استعادة النسخة', deleting: 'حذف البيانات', files: 'حذف الملفات', done: 'مكتملة' }
export function label(x: P, r: Row): string {
  const stage = x.__(STAGE[r.stage] ?? 'في الطابور')
  return r.status === 'done' ? x.__('مكتملة') : r.status === 'failed' ? x.__('فشلت عند: :stage', { stage }) : r.status === 'pending' ? x.__('في الطابور — بانتظار عامل') : stage
}
export const touched = (r: Row): boolean => ['deleting', 'files', 'done'].includes(r.stage)

// ───── Cipher ─────
const MAGIC = Buffer.from('ABAAD-PURGE-1\n'), SALT = 32, IV = 16, MAC = 32, CHUNK = 1048576
function key(x: P): Buffer {
  const raw = env('BUSINESS_PURGE_ARCHIVE_KEY') ?? ''
  if (raw === '') throw no(x, 'لا مفتاح تشفير للأرشيف على هذا الخادم — أُلغي الحذف ولم يُمسّ شيء.')
  const body = raw.replace(/^base64:/, ''), k = /^[A-Za-z0-9+/\s]*={0,2}\s*$/.test(body) ? Buffer.from(body, 'base64') : Buffer.alloc(0)
  if (k.length !== 32) throw no(x, 'مفتاح تشفير الأرشيف غير صالح — يجب أن يكون ٣٢ بايتًا بترميز base64.')
  if (k.equals(appKey)) throw no(x, 'مفتاح تشفير الأرشيف هو APP_KEY نفسه — ولا بدّ من مفتاح مستقلّ. أُلغي الحذف ولم يُمسّ شيء.')
  return k
}
/** Cipher::decrypt — التوقيعُ أوّلًا على الملفّ كلِّه، ثمّ الفكُّ قطعةً قطعة: الأرشيفُ قد يكبر فلا يُقرأ في الذاكرة مرّةً واحدة */
export function decrypt(x: P, src: string, dst: string): void {
  const k = key(x)
  if (!existsSync(src)) throw no(x, 'الأرشيف المشفَّر غير موجود.')
  const size = statSync(src).size, head = MAGIC.length + SALT, end = size - MAC
  if (size < head + MAC) throw no(x, 'الأرشيف المشفَّر ناقص — لا يمكن فكّه.')
  const file = openSync(src, 'r')
  const take = (at: number, n: number): Buffer => { const b = Buffer.alloc(n); return b.subarray(0, n > 0 ? readSync(file, b, 0, n, at) : 0) }
  try {
    if (!take(0, MAGIC.length).equals(MAGIC)) throw no(x, 'الأرشيف المشفَّر ليس بالصيغة المعروفة — لا يمكن فكّه.')
    const salt = take(MAGIC.length, SALT), derive = (info: string) => Buffer.from(hkdfSync('sha256', k, salt, info, 32)), enc = derive('abaad-purge-v1-enc'), hmac = createHmac('sha256', derive('abaad-purge-v1-mac'))
    for (let at = 0; at < end; at += CHUNK) hmac.update(take(at, Math.min(CHUNK, end - at)))
    const want = take(end, MAC)
    if (!timingSafeEqual(hmac.digest(), want)) throw no(x, 'توقيع الأرشيف لا يطابق محتواه — الأرشيف تالف أو مُبدَّل.')
    const out = openSync(dst, 'w')
    try {
      for (let at = head; at < end; ) {
        const iv = take(at, IV), len = take(at + IV, 4)
        if (iv.length !== IV || len.length !== 4) throw no(x, 'الأرشيف المشفَّر مقطوع — لا يمكن فكّه.')
        const n = len.readUInt32BE(), block = take(at + IV + 4, Math.min(n, size))
        if (block.length !== n) throw no(x, 'الأرشيف المشفَّر مقطوع — لا يمكن فكّه.')
        const d = createDecipheriv('aes-256-cbc', enc, iv)
        let plain: Buffer
        try { plain = Buffer.concat([d.update(block), d.final()]) } catch { throw no(x, 'تعذّر فكّ تشفير الأرشيف.') }
        writeSync(out, plain)
        at += IV + 4 + n
      }
    } finally { closeSync(out) }
  } finally { closeSync(file) }
}

// ───── Vault ─────
const shaOf = async (path: string): Promise<string> => { const h = createHash('sha256'); for await (const c of createReadStream(path)) h.update(c); return h.digest('hex') }
const archive = (r: Row): string | null => (str(r.archive_path) !== '' && has('local', r.archive_path) ? resolve(storage(), 'private', str(r.archive_path).replace(/^\/+/, '')) : null)
export function available(r: Row): boolean {
  if (archive(r) !== null) return true
  const name = diskName(), path = str(r.offsite_path)
  if (path === '' || name === null) return false
  const root = rootOf(name)
  return root !== null && existsSync(resolve(root, path))
}
/** Vault::open — نسخةٌ في مجلّدٍ مؤقّتٍ تُمحى بعد التنزيل */
export async function open(x: P, r: Row): Promise<string> {
  const sha = str(r.archive_sha256), dir = mkdtempSync(resolve(tmpdir(), 'abaad-purge-dl-')), tmp = resolve(dir, basename(`purge-${r.business_id}.zip`)), here = archive(r)
  try {
    if (here !== null && sha !== '' && (await shaOf(here)) === sha) { copyFileSync(here, tmp); return tmp }
    const path = str(r.offsite_path)
    if (path === '') throw no(x, 'لا توجد نسخة من هذا الأرشيف — لا محلّية ولا بعيدة.')
    const name = diskName()
    if (name === null) throw no(x, 'لا تخزين مستقلّ مهيَّأ — لا يمكن استرجاع الأرشيف.')
    const root = rootOf(name)
    if (root === null) throw fault(x, 'InvalidArgumentException')
    try { mkdirSync(root, { recursive: true }) } catch { throw fault(x, 'UnableToCreateDirectory') } // محوّلُ Flysystem يُنشئ جذرَه عند فتحه
    const far = resolve(root, path)
    if (!far.startsWith(root + '/') || !existsSync(far)) throw name === 'purge-copy' ? fault(x, 'UnableToReadFile') : no(x, 'النسخة الاحتياطية غير موجودة في التخزين المستقلّ.') // throw في config/filesystems لقرصه وحدَه
    decrypt(x, far, tmp)
    if (sha !== '' && (await shaOf(tmp)) !== sha) throw no(x, 'النسخة المستعادة لا تطابق بصمة الأرشيف المسجَّلة.')
    return tmp
  } catch (e) { forget(tmp); throw e }
}
export const forget = (tmp: string): void => rmSync(dirname(tmp), { recursive: true, force: true })
