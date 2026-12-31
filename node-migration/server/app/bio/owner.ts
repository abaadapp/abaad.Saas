/**
 * صفحتي — صاحبُ المتجر حين يفتح صفحتَه العامّة لا يُعدّ. الصفحةُ بلا جلسة، وقراءةُ الجلسة مع كلّ زيارةٍ استعلام: فيُعطى متصفّحُ من فتح المحرّر
 * ملفَّ ارتباطٍ موقّعًا باسم متجره، على ‎/l‎ وحدَه، يُفحص بلا قاعدة. ولا يُعطى زبونٌ شيئًا. ومتصفّحٌ لم يُفتح فيه المحرّر (وما داخل إنستغرام) يُعدّ
 */
import { createHmac } from 'node:crypto'
import { env } from '../console/ctx.js'
import { laravelBase } from '../t4/env.js'

const NAME = 'bio_owner'
const mark = (bid: number) => `${NAME}=${bid}.${createHmac('sha256', env('APP_KEY') ?? '').update(`${NAME}:${bid}`).digest('base64url')}`
export const ownerCookie = (bid: number): string => {
  const at = new URL(`${laravelBase}/l`)
  return `${mark(bid)}; Path=${at.pathname}; Max-Age=34560000; HttpOnly; SameSite=Lax${at.protocol === 'https:' ? '; Secure' : ''}`
}
export const isOwner = (cookies: unknown, bid: number): boolean => String(cookies ?? '').split(';').some((c) => c.trim() === mark(bid))
