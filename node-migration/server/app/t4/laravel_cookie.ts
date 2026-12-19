/**
 * قراءة كعكات Laravel المعمّاة (EncryptCookies + Encrypter، AES-256-CBC).
 * الصيغة: base64(JSON{iv,value,mac,tag}) ؛ mac = HMAC-SHA256(iv . value) بمفتاح التطبيق؛
 * والنصّ بعد الفكّ = HMAC-SHA1(اسم الكعكة . 'v2') + '|' + القيمة (CookieValuePrefix).
 * أيّ خلل ⇒ null. لا استثناء يتسرّب، ولا قيمة تُقبل بلا تحقّق.
 */
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

export function decryptLaravelCookie(name: string, raw: string | undefined, key: Buffer): string | null {
  if (!raw) return null
  try {
    const payload = JSON.parse(Buffer.from(decodeURIComponent(raw), 'base64').toString('utf8'))
    if (typeof payload?.iv !== 'string' || typeof payload?.value !== 'string' || typeof payload?.mac !== 'string') return null
    const iv = Buffer.from(payload.iv, 'base64')
    if (iv.length !== 16) return null
    const mac = createHmac('sha256', key).update(payload.iv + payload.value).digest('hex')
    if (!safeEqual(mac, payload.mac)) return null
    const decipher = createDecipheriv('aes-256-cbc', key, iv)
    const plain = Buffer.concat([decipher.update(Buffer.from(payload.value, 'base64')), decipher.final()]).toString('utf8')
    const prefix = createHmac('sha1', key).update(name + 'v2').digest('hex') + '|'
    if (!plain.startsWith(prefix)) return null
    return plain.slice(prefix.length)
  } catch {
    return null
  }
}

/** الكتابة بالصيغة نفسها (Encrypter::encrypt بلا تسلسل + CookieValuePrefix) — القيمة جاهزة لترويسة Set-Cookie */
export function encryptLaravelCookie(name: string, value: string, key: Buffer): string {
  const iv = randomBytes(16)
  const plain = createHmac('sha1', key).update(name + 'v2').digest('hex') + '|' + value
  const cipher = createCipheriv('aes-256-cbc', key, iv)
  const val = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]).toString('base64')
  const ivb = iv.toString('base64')
  const mac = createHmac('sha256', key).update(ivb + val).digest('hex')
  return encodeURIComponent(Buffer.from(JSON.stringify({ iv: ivb, value: val, mac, tag: '' })).toString('base64'))
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  for (const part of (header ?? '').split(';')) {
    const i = part.indexOf('=')
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim()
  }
  return out
}
