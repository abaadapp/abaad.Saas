/**
 * C4 — ‎StoreImageUpload::storeShrunk‎: صورةٌ تُصغَّر إلى ضلعٍ أقصى وتُكتب بلا بياناتها (موقع التصوير والجهاز)، وما لا يُفكّ يُحفظ كما رُفع.
 * GD في PHP وlibvips هنا لا يُخرجان البايتات نفسها؛ المطابَقُ: النوع والأبعاد والاتّجاه وغياب EXIF وقربُ الألوان (c4/images.mjs).
 * الحزمةُ ‎sharp‎ ثنائيّةٌ جاهزة وتنتظر موافقة المنسّق (PROGRESS-C4 §8)؛ بغيابها يُردّ الرفع 501 كما كان.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { UploadedFile } from '../core/validation/index.js'
import { NotPorted } from '../t3/sale.js'
import { randomToken } from './activity.js'
import { publicPath } from './public_disk.js'

const MAX_PIXELS = 50_000_000
const QUALITY = 88
const EXTENSIONS: Record<string, string> = { jpeg: 'jpg', png: 'png', webp: 'webp' }

type Sharp = (input: Uint8Array, options?: object) => any
const PACKAGE = 'sharp'
async function decoder(): Promise<Sharp> {
  try {
    const module = await import(PACKAGE)
    return module.default
  } catch {
    throw new NotPorted('StoreImageUpload::storeShrunk (الحزمة sharp غير مثبَّتة)')
  }
}
/** البايتات بعد التصغير ونوعُها، أو null حين لا تُفكّ. والمبتورةُ يُفكّ ما وصل منها كما في GD */
export async function shrink(
  bytes: Uint8Array,
  side: number
): Promise<{ bytes: Uint8Array; extension: string } | null> {
  const sharp = await decoder()
  try {
    const image = sharp(bytes, { limitInputPixels: MAX_PIXELS, failOn: 'none' })
    const { format } = await image.metadata()
    if (!EXTENSIONS[format]) return null
    const fitted = image
      .rotate()
      .resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true })
    const options = format === 'png' ? { compressionLevel: 7 } : { quality: QUALITY }
    return {
      bytes: await fitted.toFormat(format, options).toBuffer(),
      extension: EXTENSIONS[format],
    }
  } catch {
    return null
  }
}
/** يعيد المسار كما يُكتب في القاعدة: ‎avatars/<40 حرفًا>.jpg */
export async function storeShrunk(
  file: UploadedFile,
  folder: string,
  side: number
): Promise<string> {
  const original = file.bytes()
  const done = await shrink(original, side)
  const extension = done?.extension ?? file.guessExtension()
  const path = `${folder}/${randomToken(40)}${extension ? `.${extension}` : ''}`
  await mkdir(dirname(publicPath(path)), { recursive: true })
  await writeFile(publicPath(path), done?.bytes ?? original)
  return path
}
