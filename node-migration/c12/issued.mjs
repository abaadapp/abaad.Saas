// كلمةُ الموظّف المولَّدة في الجلسة (App\Support\IssuedPassword): تُقرأ هنا بمفتاح التطبيق مباشرةً لا بشيفرة أيّ من النظامين
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto'
import { POC } from '../auto/lib.mjs'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const line = /^APP_KEY=["']?base64:([^"'\r\n]+)/m.exec(readFileSync(resolve(POC, 'laravel-ref/.env'), 'utf8')), KEY = Buffer.from(line[1], 'base64')
const mac = (iv, value) => createHmac('sha256', KEY).update(iv + value).digest('hex')
export function seal(plain) {
  const i = randomBytes(16), c = createCipheriv('aes-256-cbc', KEY, i), iv = i.toString('base64'), value = Buffer.concat([c.update(plain, 'utf8'), c.final()]).toString('base64')
  return Buffer.from(JSON.stringify({ iv, value, mac: mac(iv, value), tag: '' })).toString('base64')
}
export function open(sealed) {
  try {
    const p = JSON.parse(Buffer.from(sealed, 'base64')); if (mac(p.iv, p.value) !== p.mac) return null
    const d = createDecipheriv('aes-256-cbc', KEY, Buffer.from(p.iv, 'base64')); return Buffer.concat([d.update(p.value, 'base64'), d.final()]).toString()
  } catch { return null }
}
const BORN = /^[a-zA-Z2-9]{10}$/
/** لمقارنة الجلستين: الكلمةُ عشوائيّةٌ فيُقارَن شكلُها — ومعمّاةٌ في نظامٍ ومقروءةٌ في الآخر فرقٌ يُرى */
export const issuedShape = (v) => (BORN.test(v) ? '«كلمةٌ مقروءة»' : BORN.test(open(v) ?? '') ? '«كلمةٌ معمّاة»' : v)
