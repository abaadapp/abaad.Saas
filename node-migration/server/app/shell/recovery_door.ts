/**
 * C10 — ‎App\Support\RecoveryDoor‎: بابُ الاستعادة واحدٌ لكلّ من طرقه، أوُجد الحسابُ أم لم يوجد. الصفوفُ في جدول `cache` بصيغة Laravel نفسها،
 * فبابٌ فُتح في نظامٍ يُكمَل في الآخر.
 */
import { createHash } from 'node:crypto'
import { randomToken } from '../settings/activity.js'
import { seconds } from './config.js'
import { cacheAdd, cacheForget, cacheGet, cacheInt, cachePut } from './rate_limiter.js'

const sha = (s: string) => createHash('sha256').update(s).digest('hex')
/** ‎RecoveryOtp::fingerprint‎ — ما يُحفظ من رمز المحاولة في جدولها وفي الذاكرة: بصمتُه لا هو */
export const fingerprint = sha
const key = (token: string) => `recovery:door:${sha(token)}`
const now = () => Math.floor(Date.now() / 1000)
export const cooldown = () => seconds('PASSWORD_RECOVERY_RESEND_COOLDOWN', 60)
export const doorId = sha

/** بابٌ جديدٌ لهذا الاسم يُغلق ما قبله */
export async function openDoor(identifier: string): Promise<string> {
  const token = randomToken(48)
  const ttl = seconds('PASSWORD_RECOVERY_CHALLENGE_TTL', 1800)
  const mine = `recovery:last:${sha(identifier)}`
  const previous = /^s:\d+:"([A-Za-z0-9]+)";$/.exec((await cacheGet(mine)) ?? '')?.[1]
  if (previous) await closeDoor(previous)
  await cachePut(mine, `s:64:"${fingerprint(token)}";`, ttl)
  await cachePut(key(token), 'b:1;', ttl)
  await takeTurn(token)
  return token
}
export const isOpen = async (token: string): Promise<boolean> => (await cacheGet(key(token))) !== null
/** ببصمة رمزه */
export const closeDoor = (print: string): Promise<void> => cacheForget(`recovery:door:${print}`)
/** دورُ إرسالٍ واحد كلَّ مهلة: ما بقي من الثواني، أو 0 إن أُخذ الآن */
export async function takeTurn(token: string): Promise<number> {
  const wait = cooldown()
  const turn = `${key(token)}:turn`
  if (wait <= 0 || (await cacheAdd(turn, `i:${now() + wait};`, wait))) return 0
  return Math.max(1, ((await cacheInt(turn)) ?? 0) - now())
}
