/** C15 — ‎Crypt::decryptString‎ (AES-256-CBC ببصمة HMAC) لحقول ‎encrypted‎: قراءةٌ وحدها، ولا يُكتب بها شيء */
import { createDecipheriv, createHmac, timingSafeEqual } from 'node:crypto'
import { appKey } from '../../t4/env.js'
import { PhpError } from './core.js'
const no = (m: string): never => {
  throw new PhpError('Illuminate\\Contracts\\Encryption\\DecryptException', m)
}
export function decryptString(v: string): string {
  let p: any
  try {
    p = JSON.parse(Buffer.from(v, 'base64').toString())
  } catch {}
  if (typeof p?.iv !== 'string' || typeof p.value !== 'string' || typeof p.mac !== 'string') return no('The payload is invalid.')
  const mac = createHmac('sha256', appKey).update(p.iv + p.value).digest()
  const got = Buffer.from(p.mac, 'hex')
  if (got.length !== mac.length || !timingSafeEqual(mac, got)) return no('The MAC is invalid.')
  const d = createDecipheriv('aes-256-cbc', appKey, Buffer.from(p.iv, 'base64'))
  return Buffer.concat([d.update(p.value, 'base64'), d.final()]).toString('utf8')
}
