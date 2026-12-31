/**
 * صفحة الروابط («صفحتي») — صورُ الصفحة: شعارُها وغلافُها وخلفيّتُها وصورُ عناصرها. في ‎bio/{المتجر}/‎ من قرص ‎public‎، فيقرؤها زبونُ الصفحة
 * وتدخل نسخَ الملفّات كسائر صور المتجر. والخادمُ صغير: كلُّ صورةٍ ‎WebP‎ مصغّرةٌ بلا بياناتها ولا يبقى أصلُها، ولكلّ متجرٍ عددٌ وحجم،
 * والتصغيرُ صورةً صورةً في العمليّة كلِّها فلا يزاحم الرفعُ نقطةَ البيع. واسمُ الملفّ بصمةُ محتواه: ما رُفع مرّتين حُفظ مرّة.
 * لا تُحذف صورةٌ ما دامت في المسودة أو في نسخةٍ محفوظة؛ وغيرُ المذكورة تبقى سبعةَ أيّام، فقد يعود إليها «تراجع».
 */
import { createHash } from 'node:crypto'
import { closeSync, existsSync, openSync, readSync } from 'node:fs'
import { mkdir, readdir, rm, stat, utimes, writeFile } from 'node:fs/promises'
import type { UploadedFile } from '../core/validation/index.js'
import { publicPath } from '../settings/public_disk.js'
import { rows } from '../website/base.js'
import { absolute } from '../website/catalog.js'
import { imageSize } from '../website/image_size.js'
import { kindOf } from '../website/store_image.js'
import { IMAGE } from './document.js'

export class ImageRefused extends Error {}
const SIDES: Record<string, number> = { logo: 512, cover: 1280, photo: 960 }
export const MOST = 40, MOST_BYTES = 8 * 1024 * 1024
const KEEP = 7 * 86400e3, FULL = 3600e3, QUALITY = 78
/**
 * سقفُ ما يُفكّ، من رأس الملفّ قبل فكّه: ملفٌّ صغيرٌ قد يفرد مئاتِ الميغابايتات. والمتشابكُ (PNG وJPEG التقدّميّ) و16 بت تُمسك الصورةَ كلَّها
 * في الذاكرة فحدُّها أدنى. قيست: أسوأُ المقبول دون 120 م.ب فوق الخادم
 */
export const PIXELS = { plain: 25e6, png: 12e6, progressive: 12e6, deep: 4e6, side: 12_000 }
const TOO_BIG = 'أبعاد هذه الصورة كبيرة على الخادم. صغّرها إلى نحو 3000 بكسل واحفظها JPG عاديًّا ثم ارفعها.'

/** أصورةٌ لهذا المتجر؟ من اسمها وحده: لا يُرسم ولا يُحفظ ما يشير إلى مجلّد غيره */
export const mine = (bid: number, path: unknown): path is string => typeof path === 'string' && IMAGE.test(path) && path.startsWith(`bio/${bid}/`)
/** رابطُها كما تقرؤه الصفحة، أو null إن لم تكن له أو لم تعد على القرص */
export const media = (bid: number, path: unknown): string | null => (mine(bid, path) && existsSync(publicPath(path)) ? absolute(`/storage/${path}`) : null)
/** أبعادُها من أوّل بايتاتها */
export function dimensions(path: string): { w: number; h: number } | null {
  const head = Buffer.alloc(40)
  try { const f = openSync(publicPath(path), 'r'); try { readSync(f, head, 0, 40, 0) } finally { closeSync(f) } } catch { return null }
  return imageSize(head)
}

/** واحدةٌ بعد أختها: تصغيرٌ ثمّ عدٌّ ثمّ كتابة. فلا يتجاوز رفعان معًا الحدَّ، ولا يأكل الرفعُ المعالجَ مرّتين */
let line: Promise<unknown> = Promise.resolve()
const alone = <T>(work: () => Promise<T>): Promise<T> => { const made = line.then(work, work); line = made.catch(() => {}); return made }

export type Stored = { path: string; url: string; w: number; h: number; bytes: number; usage: Usage }
export type Usage = { count: number; bytes: number; most: number; mostBytes: number }
const REFUSED = 'هذا الملفّ ليس صورةً نقبلها — ارفع صورة JPG أو PNG أو WebP.'

export async function upload(bid: number, file: UploadedFile, purpose: unknown): Promise<Stored> {
  const given = file.bytes(), type = kindOf(given)
  if (/^\s*(<\?xml|<svg|<!DOCTYPE svg)/i.test(given.toString('utf8', 0, 200))) throw new ImageRefused('ملفات SVG لا تُقبل. احفظ صورتك PNG أو JPG ثم ارفعها.')
  if (type !== 'jpg' && type !== 'png' && type !== 'webp') throw new ImageRefused(REFUSED)
  const side = SIDES[String(purpose)] ?? SIDES.photo
  return alone(async () => {
    const sharp = (await import('sharp')).default
    // الرأسُ وحدَه: لا تُفكّ نقطةٌ قبل أن تُعرف الأبعاد
    const about = await sharp(given, { limitInputPixels: false }).metadata().catch(() => null)
    if (!about?.width || !about.height) throw new ImageRefused(REFUSED)
    const deep = about.depth !== 'uchar', heavy = !!about.isProgressive
    const most = type === 'png' ? (heavy || deep ? PIXELS.deep : PIXELS.png) : type === 'jpg' && heavy ? PIXELS.progressive : PIXELS.plain
    if (about.width > PIXELS.side || about.height > PIXELS.side || about.width * about.height > most) throw new ImageRefused(TOO_BIG)
    const made = await sharp(given, { limitInputPixels: PIXELS.plain, failOn: 'none' }).rotate().resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true }).webp({ quality: QUALITY, alphaQuality: 90 }).toBuffer({ resolveWithObject: true }).catch(() => null)
    if (!made) throw new ImageRefused(REFUSED)
    const path = `bio/${bid}/${createHash('sha1').update(made.data).digest('hex')}.webp`, to = publicPath(path)
    let held = await sweep(bid)
    if (existsSync(to)) await utimes(to, new Date(), new Date())
    else {
      if (held.count >= MOST || held.bytes + made.data.length > MOST_BYTES) held = await sweep(bid, FULL)
      if (held.count >= MOST || held.bytes + made.data.length > MOST_BYTES) throw new ImageRefused('امتلأت مساحة صور صفحتك (40 صورة أو 8 م.ب). احذف ما لا تستعمله ثم أعد بعد ساعة.')
      await mkdir(publicPath(`bio/${bid}`), { recursive: true })
      await writeFile(to, made.data)
      held = { ...held, count: held.count + 1, bytes: held.bytes + made.data.length }
    }
    return { path, url: absolute(`/storage/${path}`)!, w: made.info.width, h: made.info.height, bytes: made.data.length, usage: held }
  })
}

/** صورٌ كانت تذكرها وثيقةٌ: تبدأ أيّامُها السبعةُ من الآن لا من يوم رُفعت، فمن أزالها اليوم يستردّها بالتراجع */
export async function touch(bid: number, documents: unknown[]): Promise<void> {
  const now = new Date()
  for (const path of new Set(documents.flatMap((d) => JSON.stringify(d ?? null).match(/bio\/\d{1,12}\/[a-f0-9]{40}\.webp/g) ?? []))) if (mine(bid, path)) await utimes(publicPath(path), now, now).catch(() => {})
}

/** ما يحويه مجلّدُ المتجر الآن */
export async function usage(bid: number): Promise<Usage> {
  const names = await readdir(publicPath(`bio/${bid}`)).catch(() => [] as string[])
  let bytes = 0
  for (const n of names) bytes += await stat(publicPath(`bio/${bid}/${n}`)).then((s) => s.size, () => 0)
  return { count: names.length, bytes, most: MOST, mostBytes: MOST_BYTES }
}

/** يمحو من صور المتجر ما لا يذكره شيءٌ ومضى عليه ‎age‎، ويعدّ ما بقي */
export async function sweep(bid: number, age = KEEP): Promise<Usage> {
  const names = await readdir(publicPath(`bio/${bid}`)).catch(() => [] as string[])
  if (names.length) {
    const kept = await rows('select draft::text as doc from bio_pages where business_id = $1 union all select payload::text from bio_versions where business_id = $1', [bid])
    const said = kept.map((r) => String(r.doc).replaceAll('\\/', '/')).join('\n')
    for (const n of names) {
      const path = `bio/${bid}/${n}`, file = publicPath(path)
      if (!said.includes(path) && Date.now() - (await stat(file).then((s) => s.mtimeMs, () => Date.now())) >= age) await rm(file, { force: true }).catch(() => {})
    }
  }
  return usage(bid)
}
