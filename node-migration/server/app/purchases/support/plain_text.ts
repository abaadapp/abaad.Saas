/** النصُّ عند libmagic: أوّلُ 64K بلا أصفار آخره، محارفُه من ASCII وامتداداته، أو من EBCDIC، أو UTF-16 بعلامته */
const PLAIN = /^[\x07-\x0d\x1b\x20-\x7e\x80-\xff]+$/
const EBCDIC = /^[\x05\x0b-\x0d\x15\x16\x25\x27\x2f\x40-\xe0\xe2-\xff]+$/
/** محرفُ UTF-32 يُقرأ عددًا بإشارة، والسالبُ ليس محرفًا */
const control = (c: number) => c < 0 || (c < 128 && !PLAIN.test(String.fromCharCode(c)))
export function isText(bytes: Buffer): boolean {
  let n = Math.min(bytes.length, 65536)
  while (bytes[n - 1] === 0) n--
  if (n % 2 && bytes.length % 2 === 0) n++ // ملفٌّ زوجيُّ الطول قد يكون UTF-16
  if (n < 2) return false
  const s = bytes.toString('latin1', 0, n)
  if (PLAIN.test(s) || EBCDIC.test(s)) return true
  const bom = s.slice(0, 2)
  if (/^(\xff\xfe\0\0|\0\0\xfe\xff)/.test(s)) return Array.from({ length: n >> 2 }, (_, i) => i * 4).every((i) => !control(s[0] === '\0' ? bytes.readInt32BE(i) : bytes.readInt32LE(i)))
  if (bom !== '\xff\xfe' && bom !== '\xfe\xff') return false
  const pairs = Buffer.from(bytes.subarray(2, n - (n % 2)))
  const units = (bom === '\xff\xfe' ? pairs : pairs.swap16()).toString('utf16le')
  // نصفُ زوجٍ لا يتبعه نصفُه الآخر، وU+FFFE، ليسا محرفين
  return !/[\x00-\x06\x0e-\x1a\x1c-\x1f\x7f\ufffe]|[\ud800-\udbff](?=[^\udc00-\udfff])|(?:^|[^\ud800-\udbff])[\udc00-\udfff]/.test(units)
}
