/** C12 — Crypt::encryptString / decryptString ‏(AES-256-CBC + HMAC-SHA256 بمفتاح التطبيق) */
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { appKey } from '../../t4/env.js'
const mac = (iv: string, value: string) => createHmac('sha256', appKey).update(iv + value).digest('hex')
export function encryptString(plain: string): string {
  const iv = randomBytes(16), c = createCipheriv('aes-256-cbc', appKey, iv)
  const value = Buffer.concat([c.update(plain, 'utf8'), c.final()]).toString('base64'), i = iv.toString('base64')
  return Buffer.from(JSON.stringify({ iv: i, value, mac: mac(i, value), tag: '' })).toString('base64')
}
export function decryptString(payload: string): string {
  const p = JSON.parse(Buffer.from(payload, 'base64').toString('utf8'))
  const want = Buffer.from(mac(p.iv, p.value)), got = Buffer.from(String(p.mac))
  if (want.length !== got.length || !timingSafeEqual(want, got)) throw new Error('The MAC is invalid.')
  const d = createDecipheriv('aes-256-cbc', appKey, Buffer.from(p.iv, 'base64'))
  return Buffer.concat([d.update(Buffer.from(p.value, 'base64')), d.final()]).toString('utf8')
}
