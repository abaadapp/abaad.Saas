/** صفحة الروابط — رمزُ QR لرابطها، يُصنع هنا بمولِّد الفواتير نفسِه: لا يخرج الرابطُ إلى خدمةٍ أخرى */
import sharp from 'sharp'
import { qr } from '../pdf/native/qr.js'

/** أربعُ وحداتٍ بيضاءُ حوله كما يطلب المعيار، وإلّا لم تقرأه بعضُ الكاميرات على خلفيّةٍ داكنة */
const QUIET = 4
/** PNG بنحو 1000 بكسل: واضحٌ على الشاشة وعلى ملصقٍ في المحلّ. والمستوى Q يُقرأ وإن تلف ربعُه */
export async function qrPng(url: string): Promise<Buffer> {
  const code = qr(url, 'Q'), side = code.size + QUIET * 2, pixels = Buffer.alloc(side * side, 255)
  for (let y = 0; y < code.size; y++) for (let x = 0; x < code.size; x++) if (code.dark(x, y)) pixels[(y + QUIET) * side + x + QUIET] = 0
  const zoom = Math.ceil(1000 / side)
  return sharp(pixels, { raw: { width: side, height: side, channels: 1 } }).resize(side * zoom, side * zoom, { kernel: 'nearest' }).png({ compressionLevel: 9 }).toBuffer()
}
