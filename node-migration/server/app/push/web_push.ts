/** Web Push كما تكتبه المعايير: تعميةُ المحتوى (RFC 8291 وaes128gcm) وتوقيعُ المُرسِل (VAPID، ‏RFC 8292). دوالُّ بلا قاعدةٍ ولا شبكة. */
import { createCipheriv, createECDH, createHmac, createPrivateKey, randomBytes, sign } from 'node:crypto'

export type Keys = { publicKey: string; privateKey: string }
const b64 = (b: Buffer) => b.toString('base64url')
const raw = (s: string) => Buffer.from(s, 'base64url')
const hmac = (key: Buffer, ...data: (Buffer | string)[]) => {
  const h = createHmac('sha256', key)
  for (const d of data) h.update(d)
  return h.digest()
}

export function makeKeys(): Keys {
  const e = createECDH('prime256v1')
  e.generateKeys()
  // المفتاحُ الخاصّ يُملأ إلى 32 بايتًا: يعود أقصرَ حين يبدأ بصفر
  return { publicKey: b64(e.getPublicKey()), privateKey: b64(Buffer.concat([Buffer.alloc(32), e.getPrivateKey()]).subarray(-32)) }
}

/** `fixed` لمثال المعيار وحدَه: الملحُ والمفتاحُ عشوائيّان لكلّ رسالة */
export function encrypt(text: string, p256dh: string, auth: string, fixed?: { salt: string; privateKey: string }): Buffer {
  const theirs = raw(p256dh), e = createECDH('prime256v1')
  if (fixed) e.setPrivateKey(raw(fixed.privateKey))
  else e.generateKeys()
  const ours = e.getPublicKey(), salt = fixed ? raw(fixed.salt) : randomBytes(16)
  const ikm = hmac(hmac(raw(auth), e.computeSecret(theirs)), 'WebPush: info\0', theirs, ours, '\x01')
  const prk = hmac(salt, ikm)
  const key = hmac(prk, 'Content-Encoding: aes128gcm\0\x01').subarray(0, 16)
  const nonce = hmac(prk, 'Content-Encoding: nonce\0\x01').subarray(0, 12)
  const c = createCipheriv('aes-128-gcm', key, nonce)
  const size = Buffer.alloc(4)
  size.writeUInt32BE(4096)
  return Buffer.concat([salt, size, Buffer.from([ours.length]), ours, c.update(text, 'utf8'), c.update(Buffer.from([2])), c.final(), c.getAuthTag()])
}

export function authorization(endpoint: string, keys: Keys, subject: string, now = Date.now()): string {
  const pub = raw(keys.publicKey), part = (o: object) => b64(Buffer.from(JSON.stringify(o)))
  const head = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })
  const key = createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', d: keys.privateKey, x: b64(pub.subarray(1, 33)), y: b64(pub.subarray(33)) } })
  return `vapid t=${head}.${b64(sign('sha256', Buffer.from(head), { key, dsaEncoding: 'ieee-p1363' }))}, k=${keys.publicKey}`
}

/** خدماتُ الدفع المعروفة وحدَها: العنوانُ يأتي من المتصفّح، والخادمُ لا يُرسَل إلى حيث يشاء كاتبُه */
const SERVICES = ['fcm.googleapis.com', '.push.apple.com', '.push.services.mozilla.com', '.notify.windows.com']
export function knownService(endpoint: string): boolean {
  try {
    const u = new URL(endpoint)
    return u.protocol === 'https:' && u.port === '' && !u.username && !u.password && SERVICES.some((s) => (s[0] === '.' ? u.hostname.endsWith(s) : u.hostname === s))
  } catch {
    return false
  }
}
/** مفتاحُ المتصفّح نقطةٌ على المنحنى، وسرُّه 16 بايتًا */
export function goodKeys(p256dh: string, auth: string): boolean {
  try {
    if (raw(p256dh).length !== 65 || raw(auth).length !== 16) return false
    encrypt('', p256dh, auth)
    return true
  } catch {
    return false
  }
}
