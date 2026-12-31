/**
 * صفحة الروابط — صورُ الصفحة: شعارُها وغلافُها وخلفيّتُها وصورُ عناصرها. تُصغَّر وتُكتب بلا بياناتها كما يُصنع بشعار المتجر
 * (settings/images.ts)، في ‎bio/{المتجر}/‎ من قرص ‎public‎، فيقرؤها زبونُ الصفحة وتدخل نسخَ الملفّات كسائر صور المتجر.
 * لا تُحذف صورةٌ ما دامت في المسودة أو في نسخةٍ محفوظة؛ وغيرُ المذكورة تبقى أيّامًا، فقد يعود إليها «تراجع».
 */
import { existsSync } from 'node:fs'
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises'
import type { UploadedFile } from '../core/validation/index.js'
import { randomToken } from '../settings/activity.js'
import { shrink } from '../settings/images.js'
import { publicPath } from '../settings/public_disk.js'
import { rows } from '../website/base.js'
import { absolute } from '../website/catalog.js'
import { imageSize } from '../website/image_size.js'
import { kindOf } from '../website/store_image.js'
import { IMAGE } from './document.js'

export class ImageRefused extends Error {}
const SIDES: Record<string, number> = { logo: 640, cover: 1600, photo: 1280 }
export const MOST = 150
const KEEP = 7 * 86400e3, FULL = 3600e3

/** أصورةٌ لهذا المتجر؟ من اسمها وحده: لا يُرسم ولا يُحفظ ما يشير إلى مجلّد غيره */
export const mine = (bid: number, path: unknown): path is string => typeof path === 'string' && IMAGE.test(path) && path.startsWith(`bio/${bid}/`)
/** رابطُها كما تقرؤه الصفحة، أو null إن لم تكن له أو لم تعد على القرص */
export const media = (bid: number, path: unknown): string | null => (mine(bid, path) && existsSync(publicPath(path)) ? absolute(`/storage/${path}`) : null)

export async function upload(bid: number, file: UploadedFile, purpose: unknown): Promise<{ path: string; url: string; w: number; h: number }> {
  const bytes = file.bytes(), type = kindOf(bytes)
  if (/^\s*(<\?xml|<svg|<!DOCTYPE svg)/i.test(bytes.toString('utf8', 0, 200))) throw new ImageRefused('ملفات SVG لا تُقبل. احفظ صورتك PNG أو JPG ثم ارفعها.')
  if (type !== 'jpg' && type !== 'png' && type !== 'webp') throw new ImageRefused('هذا الملفّ ليس صورةً نقبلها — ارفع صورة JPG أو PNG أو WebP.')
  const done = await shrink(bytes, SIDES[String(purpose)] ?? SIDES.photo)
  const size = done && imageSize(Buffer.from(done.bytes))
  if (!done || !size) throw new ImageRefused('هذا الملفّ ليس صورةً نقبلها — ارفع صورة JPG أو PNG أو WebP.')
  if ((await sweep(bid)) >= MOST) throw new ImageRefused('وصلت صور صفحتك إلى حدّها. انتظر قليلًا أو احذف بعض الصور.')
  const path = `bio/${bid}/${randomToken(40)}.${done.extension}`
  await mkdir(publicPath(`bio/${bid}`), { recursive: true })
  await writeFile(publicPath(path), done.bytes)
  return { path, url: absolute(`/storage/${path}`)!, w: size.w, h: size.h }
}

/** يمحو من صور المتجر ما لا يذكره شيءٌ ومضى عليه وقت، ويعدّ ما بقي */
async function sweep(bid: number): Promise<number> {
  const names = await readdir(publicPath(`bio/${bid}`)).catch(() => [] as string[])
  if (!names.length) return 0
  const kept = await rows('select draft::text as doc from bio_pages where business_id = $1 union all select payload::text from bio_versions where business_id = $1', [bid])
  const said = kept.map((r) => String(r.doc).replaceAll('\\/', '/')).join('\n')
  const age = names.length >= MOST ? FULL : KEEP
  let left = names.length
  for (const n of names) {
    const path = `bio/${bid}/${n}`, file = publicPath(path)
    if (said.includes(path) || Date.now() - (await stat(file).then((s) => s.mtimeMs, () => Date.now())) < age) continue
    await rm(file, { force: true }).then(() => left--, () => {})
  }
  return left
}
