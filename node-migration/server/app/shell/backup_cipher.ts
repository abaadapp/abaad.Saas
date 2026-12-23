/** C10 — BackupCipher: تعميةُ النسخ على القرص بمفتاحٍ مستقلٍّ عن APP_KEY، موقَّعةً (encrypt-then-MAC) ومجزّأةً ميجابايتًا ميجابايتًا */
import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  hkdfSync,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto'
import { appKey } from '../t4/env.js'
import { env } from './config.js'

export const MAGIC = Buffer.from('ABAAD-BKP-1\n')
const [KEYID, SALT, IV, MAC, CHUNK] = [8, 32, 16, 32, 1048576]
const HEAD = MAGIC.length + KEYID + SALT
export class BackupDecryptionFailed extends Error {}

const configured = () => env('BACKUP_ENCRYPTION_KEY') ?? ''
const previous = () =>
  (env('BACKUP_ENCRYPTION_PREVIOUS_KEYS') ?? '')
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean)
export const cipherEnabled = (): boolean => configured() !== ''
export const isEncrypted = (b: Buffer): boolean => b.subarray(0, MAGIC.length).equals(MAGIC)

/** ‏32 بايتًا بترميز base64، وليس مفتاحَ التطبيق نفسَه */
function parse(raw: string): Buffer | null {
  const body = raw.replace(/^base64:/, '').replace(/\s+/g, '')
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(body)) return null
  const key = Buffer.from(body, 'base64')
  return key.length === 32 && !key.equals(appKey) ? key : null
}
const keyId = (key: Buffer) =>
  createHmac('sha256', key).update('abaad-backup-keyid-v1').digest('hex').slice(0, KEYID)
const derive = (key: Buffer, salt: Buffer) =>
  ['enc', 'mac'].map((use) =>
    Buffer.from(hkdfSync('sha256', key, salt, `abaad-backup-v1-${use}`, 32))
  )
const sign = (mac: Buffer, body: Buffer) => createHmac('sha256', mac).update(body).digest()

export function encryptBackup(given: Buffer): Buffer {
  const key = parse(configured())
  if (!key) throw new BackupDecryptionFailed('مفتاح تشفير النسخ غير صالح.')
  const plain = given.length ? given : Buffer.from([0])
  const salt = randomBytes(SALT)
  const [enc, mac] = derive(key, salt)
  const out: Buffer[] = [MAGIC, Buffer.from(keyId(key)), salt]
  for (let at = 0; at < plain.length; at += CHUNK) {
    const iv = randomBytes(IV)
    const cipher = createCipheriv('aes-256-cbc', enc, iv)
    const text = Buffer.concat([cipher.update(plain.subarray(at, at + CHUNK)), cipher.final()])
    const size = Buffer.alloc(4)
    size.writeUInt32BE(text.length)
    out.push(iv, size, text)
  }
  const body = Buffer.concat(out)
  return Buffer.concat([body, sign(mac, body)])
}
export function decryptBackup(blob: Buffer): Buffer {
  const fail = (why: string): never => {
    throw new BackupDecryptionFailed(why)
  }
  if (!isEncrypted(blob) || blob.length < HEAD + MAC) fail('النسخة المشفَّرة ليست بالصيغة المعروفة.')
  const id = blob.toString('latin1', MAGIC.length, MAGIC.length + KEYID)
  const keys = [configured(), ...previous()].map(parse)
  const key = keys.find((k): k is Buffer => k !== null && keyId(k) === id)
  if (!key) return fail('لا مفتاحَ بين المفاتيح المضبوطة يطابق مفتاحَ هذه النسخة.')
  const [enc, mac] = derive(key, blob.subarray(MAGIC.length + KEYID, HEAD))
  const body = blob.subarray(0, -MAC)
  if (!timingSafeEqual(sign(mac, body), blob.subarray(-MAC)))
    fail('توقيع النسخة لا يطابق محتواها.')
  const parts: Buffer[] = []
  for (let at = HEAD; at < body.length; ) {
    if (at + IV + 4 > body.length) fail('النسخة المشفَّرة مقطوعة.')
    const size = body.readUInt32BE(at + IV)
    const text = body.subarray(at + IV + 4, at + IV + 4 + size)
    if (text.length !== size) fail('النسخة المشفَّرة مقطوعة.')
    const cipher = createDecipheriv('aes-256-cbc', enc, body.subarray(at, at + IV))
    parts.push(cipher.update(text), cipher.final())
    at += IV + 4 + size
  }
  const plain = Buffer.concat(parts)
  return plain.length === 1 && plain[0] === 0 ? Buffer.alloc(0) : plain
}
