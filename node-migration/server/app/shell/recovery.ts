/** C10 — استعادةُ الحساب: AccountRecoveryController (رمزٌ إلى بريد الاستعادة) وPasswordResetController (رابطٌ بالبريد)، ومعهما RecoveryOtp وRecoveryEmail */
import { createHmac, randomInt } from 'node:crypto'
import * as recoveryRules from '../core/validation/generated/auth_account_recovery_controller.js'
import * as resetRules from '../core/validation/generated/auth_password_reset_controller.js'
import { lower, trim } from '../core/validation/php.js'
import { onAccountDomain } from '../settings/account.js'
import { NOW, randomToken } from '../settings/activity.js'
import { checkPassword, hashPassword } from '../settings/password.js'
import { first, scalar, transaction } from '../settings/rows.js'
import { appKey, db, K } from '../t4/env.js'
import { blockReason, isHard } from '../t4/tenancy.js'
import { refuseField, route, counted, year } from './auth.js'
import { seconds } from './config.js'
import { S } from './constants.js'
import { recoveryOtpMail, passwordResetMail, sendMail } from './mail.js'
import { normalizeEmail } from './mask.js'
import * as Limit from './rate_limiter.js'
import { closeDoor, cooldown, doorId, fingerprint, isOpen, openDoor, takeTurn } from './recovery_door.js'
import { revokeTickets } from './till.js'
import { recoveryOpen } from '../settings/password_policy.js'
import { endSessions } from './user_sessions.js'
import { abort, loadUser, userRow, type Handler, type Reply, type Web } from './web.js'

type Row = Record<string, any>
const { OTP_SENT, AUTHORIZED, USED, RESET, VERIFY, GENERIC } = S.RECOVERY
const NOW_US = `(now() at time zone '${K.APP_TZ}')`
const EXPIRED = 'انتهت مهلة المحاولة. ابدأ من جديد.'
const otpTtl = () => seconds('PASSWORD_RECOVERY_OTP_TTL', 600)

const abortWithoutMail = (w: Web) => {
  if (!recoveryOpen())
    abort(404, w.t('استعادة كلمة المرور غير مفعَّلة على هذا النظام — تواصل مع مدير النظام.'))
}
const again = (w: Web): Reply => ({ to: route('password.request'), with: { status: w.t(EXPIRED) } })
async function limit(w: Web, key: string, max: number, per: number, field = 'email') {
  await counted(w, key, max, per, field)
}
/** والاستعادةُ تعدّ ثمّ تحكم على ما بلغه العدّ: السؤالُ قبله تمرّ منه طلباتٌ وصلت معًا */
async function strictLimit(w: Web, key: string, max: number, per: number, field = 'email') {
  if ((await Limit.hit(key, per)) <= max) return
  const wait = await Limit.availableIn(key)
  refuseField(w, field, w.t('محاولات كثيرة. حاول بعد :seconds ثانية.', { seconds: wait }))
}

// ───── RecoveryEmail ─────
const verifiedEmail = (u: Row): string | null =>
  trim(u.recovery_email ?? '') === '' ||
  u.recovery_email_verified_at === null ||
  onAccountDomain(u.recovery_email)
    ? null
    : u.recovery_email
const hardBlocked = async (row: Row): Promise<boolean> => {
  const reason = await blockReason((await loadUser(row)).user)
  return reason !== null && isHard(reason)
}
/** إلى أين يُرسَل الرمز ولأيّ غرض: الموثَّقُ لإعادة التعيين، وغيرُ الموثَّق يُوثَّق أوّلًا، ولا شيءَ لحسابٍ موقوف */
async function targetFor(row: Row | null): Promise<[target: string | null, purpose: string]> {
  if (!row || (await hardBlocked(row))) return [null, RESET]
  const verified = verifiedEmail(row)
  if (verified) return [verified, RESET]
  const pending = normalizeEmail(row.recovery_email)
  return pending !== null && !onAccountDomain(pending) ? [pending, VERIFY] : [null, RESET]
}

// ───── RecoveryOtp ─────
/** هذه الثلاثُ (openChallenge وissueOtp وcheckOtp) لبابَي الاستعادة: الدخول هنا، وتوثيقُ البريد من الإعدادات (C4) */
export async function openChallenge(row: Row, token: string, ip: string): Promise<Row> {
  return transaction(async (tx) => {
    await tx.query(
      `update password_recovery_challenges set used_at = ${NOW}, state = $2, updated_at = ${NOW} where user_id = $1 and used_at is null`,
      [row.id, USED]
    )
    const { rows } = await tx.query(
      `insert into password_recovery_challenges (token, user_id, business_id, state, expires_at, ip_address, created_at, updated_at)
       values ($1, $2, $3, $4, ${NOW} + $5 * interval '1 second', $6, ${NOW}, ${NOW}) returning id`,
      [fingerprint(token), row.id, row.business_id, OTP_SENT, seconds('PASSWORD_RECOVERY_CHALLENGE_TTL', 1800), ip]
    )
    return rows[0]
  })
}
/** محاولةٌ حيّة: لم تُستعمل ولم تنتهِ. و`authorized` أيجوز تعيينُ الكلمة الآن */
const resolveChallenge = (token: string): Promise<Row | null> =>
  first(
    `select *, coalesce(verified_email_at is not null and authorized_at + $2 * interval '1 second' > ${NOW_US}, false) as authorized
       from password_recovery_challenges where token = $1 and used_at is null and expires_at > ${NOW_US} limit 1`,
    [fingerprint(token), seconds('PASSWORD_RECOVERY_AUTH_TTL', 900)]
  )
const pendingOtp = (challengeId: number): Promise<Row | null> =>
  first(
    'select * from password_recovery_otps where challenge_id = $1 and used_at is null order by id desc limit 1',
    [challengeId]
  )
const useOtps = (challengeId: number, on: { query: typeof db.query } = db) =>
  on.query(
    `update password_recovery_otps set used_at = ${NOW}, updated_at = ${NOW} where challenge_id = $1 and used_at is null`,
    [challengeId]
  )
/** يُبطل ما سبقه ويكتب الجديد، ويردّ الرمزَ ليُرسَل: من فشل بريدُه يقرّر بابُه أيقوله */
export async function issueOtp(challengeId: number, purpose: string, target: string): Promise<string> {
  await useOtps(challengeId)
  const code = String(randomInt(100000, 1000000))
  await db.query(
    `insert into password_recovery_otps (challenge_id, purpose, target_email, otp_hash, attempts, max_attempts, expires_at, created_at, updated_at)
     values ($1, $2, $3, $4, 0, $5, ${NOW} + $6 * interval '1 second', ${NOW}, ${NOW})`,
    [
      challengeId,
      purpose,
      target,
      await hashPassword(code),
      seconds('PASSWORD_RECOVERY_OTP_MAX_ATTEMPTS', 5),
      otpTtl(),
    ]
  )
  return code
}
async function dispatchOtp(w: Web, challengeId: number, purpose: string, target: string) {
  const code = await issueOtp(challengeId, purpose, target)
  try {
    const minutes = Math.ceil(otpTtl() / 60)
    await sendMail(target, recoveryOtpMail(w.locale, code, minutes, purpose === RESET))
  } catch (e) {
    w.http.logger.error({ err: e }, 'recovery mail failed') // report(): لا يُقال للطالب
  }
}
/** «أبقي محاولة؟» وعدُّها جملةٌ واحدة، والقبولُ مرّةٌ واحدة؛ وبلا رمزٍ صالح تُحسب بصمةٌ لا يُنظر إليها فلا يدلّ الزمن */
export async function checkOtp(otp: Row | null, code: string): Promise<boolean> {
  const live = `id = $1 and used_at is null and expires_at > ${NOW_US}`
  const set = async (what: string, more = '') =>
    (await db.query(`update password_recovery_otps set ${what}, updated_at = ${NOW} where ${live}${more}`, [otp!.id])).rowCount === 1
  if (!otp || !(await set('attempts = attempts + 1', ' and attempts < max_attempts'))) {
    await hashPassword('')
    return false
  }
  if (await checkPassword(trim(code), otp.otp_hash)) return set(`verified_at = ${NOW}, used_at = ${NOW}`)
  await set(`used_at = ${NOW}`, ' and attempts >= max_attempts')
  return false
}

// ───── AccountRecoveryController ─────
export const start: Handler = async (w) => {
  abortWithoutMail(w)
  const data = await w.request.validateSet(recoveryRules.start())
  const identifier = lower(trim(data.email))
  await strictLimit(w, `recovery:start:${identifier}|${w.ip}`, 5, 900)
  // الجوابُ قبل البحث، والبابُ لكلّ طالب: لا الوجهةُ ولا الزمنُ يقولان أيُّ الأسماء حساب
  const token = await openDoor(identifier)
  w.later(() => begin(w, identifier, token))
  return { to: route('recovery.verify', { challenge: token }), with: { status: w.t(GENERIC) } }
}
/** بعد الردّ: أللاسم حسابٌ يُستعاد؟ فتُكتب محاولتُه ويُرسَل رمزُه */
async function begin(w: Web, identifier: string, token: string): Promise<void> {
  const row = await userRow('lower(email) = $1 and password is not null', [identifier])
  if (!row) return
  const [target, purpose] = await targetFor(row)
  if (target) {
    const challenge = await openChallenge(row, token, w.ip)
    await dispatchOtp(w, challenge.id, purpose, target)
    return w.log('login_failed', `بدأ استعادة كلمة المرور: ${row.email}`, {
      business_id: row.business_id,
      icon: 'key-round',
      color: 'warning',
    })
  }
  const why = (await hardBlocked(row)) ? 'الحساب موقوف' : 'لا بريد استعادة موثّق'
  await w.log('login_failed', `طلب استعادة تعذّر: ${row.email} — ${why}`, {
    business_id: row.business_id,
    icon: 'mail',
    color: 'warning',
  })
}
const requireOpenDoor = async (w: Web, token: string) => {
  if (!(await isOpen(token))) refuseField(w, 'code', w.t(EXPIRED))
}
export const verify: Handler = async (w) => {
  abortWithoutMail(w)
  const { challenge } = w.http.params
  if (!(await isOpen(challenge))) return again(w)
  return {
    page: 'Auth/VerifyRecoveryCode',
    props: { challenge, cooldown: cooldown(), year: await year() },
  }
}
export const check: Handler = async (w) => {
  abortWithoutMail(w)
  const data = await w.request.validateSet(recoveryRules.check())
  await requireOpenDoor(w, data.challenge)
  await strictLimit(w, `recovery:check:${doorId(data.challenge)}|${w.ip}`, 10, 900, 'code')
  const challenge = await resolveChallenge(data.challenge)
  const otp = challenge && (await pendingOtp(challenge.id))
  if (!(await checkOtp(otp, data.code)) || !challenge || !otp)
    return refuseField(w, 'code', w.t('الرمز غير صحيح أو منتهي الصلاحية.'))
  if (otp.purpose === VERIFY) {
    if (!(await userRow('id = $1', [challenge.user_id]))) throw new Error('challenge without user')
    await db.query(
      `update users set recovery_email = $2, recovery_email_verified_at = ${NOW}, updated_at = ${NOW} where id = $1`,
      [challenge.user_id, otp.target_email]
    )
    w.wrote()
    await w.log('settings', 'وثّق بريد الاستعادة عبر شاشة الاستعادة', {
      business_id: challenge.business_id,
      icon: 'shield-check',
    })
  }
  await db.query(
    `update password_recovery_challenges set state = $2, verified_email_at = ${NOW}, authorized_at = ${NOW}, updated_at = ${NOW} where id = $1`,
    [challenge.id, AUTHORIZED]
  )
  return { to: route('recovery.password', { challenge: data.challenge }) }
}
export const resend: Handler = async (w) => {
  abortWithoutMail(w)
  const { challenge: token } = await w.request.validateSet(recoveryRules.resend())
  await requireOpenDoor(w, token)
  const wait = await takeTurn(token)
  if (wait) refuseField(w, 'code', w.t('انتظر :seconds ثانية قبل طلب رمز جديد.', { seconds: wait }))
  await strictLimit(w, `recovery:resend:${doorId(token)}`, 5, 3600, 'code')
  w.later(() => sendAgain(w, token))
  const status = w.t(
    'إن كان لهذا الحساب بريد استعادة موثّق فقد أرسلنا إليه رمزًا جديدًا. الرمز السابق لم يعد صالحًا.'
  )
  return { back: true, with: { status } }
}
async function sendAgain(w: Web, token: string): Promise<void> {
  const challenge = await resolveChallenge(token)
  if (!challenge) return
  const previous = await pendingOtp(challenge.id)
  const [fallback, purpose] = await targetFor(await userRow('id = $1', [challenge.user_id]))
  const target = previous?.target_email || fallback
  if (target) await dispatchOtp(w, challenge.id, previous?.purpose || purpose, target)
}
export const password: Handler = async (w) => {
  abortWithoutMail(w)
  const challenge = await resolveChallenge(w.http.params.challenge)
  if (!challenge?.authorized) return again(w)
  return {
    page: 'Auth/ResetRecoveredPassword',
    props: { challenge: w.http.params.challenge, year: await year() },
  }
}
const changed = (w: Web): Reply => ({
  to: route('login'),
  with: { status: w.t('تم تغيير كلمة المرور. سجّل الدخول بها الآن.') },
})
const setPassword = `update users set password = $2, updated_at = ${NOW} where id = $1`
export const store: Handler = async (w) => {
  abortWithoutMail(w)
  const data = await w.request.validateSet(recoveryRules.store())
  const challenge = await resolveChallenge(data.challenge)
  if (!challenge?.authorized) return refuseField(w, 'password', w.t(EXPIRED))
  const user = await userRow('id = $1', [challenge.user_id])
  if (!user) throw new Error('challenge without user')
  const hash = await hashPassword(data.password)
  await transaction(async (tx) => {
    await tx.query(setPassword, [user.id, hash])
    await revokeTickets(user.id, 'password', tx)
    await endSessions(tx, user as any)
    await tx.query(
      `update password_recovery_challenges set state = $2, used_at = ${NOW}, updated_at = ${NOW} where id = $1`,
      [challenge.id, USED]
    )
    await useOtps(challenge.id, tx)
  })
  await closeDoor(challenge.token)
  w.wrote()
  await w.log('settings', 'أعاد تعيين كلمة المرور برمز التحقق', {
    business_id: user.business_id,
    icon: 'key-round',
  })
  return changed(w)
}

// ───── PasswordResetController ─────
const LINK_MINUTES = 60 // auth.passwords.users.expire
export const requestLink: Handler = async (w) => {
  abortWithoutMail(w)
  return { page: 'Auth/ForgotPassword', props: { year: await year() } }
}
export const sendLink: Handler = async (w) => {
  abortWithoutMail(w)
  const data = await w.request.validateSet(resetRules.send())
  const email = lower(data.email)
  await limit(w, `password-reset:${email}|${w.ip}`, 3, 900)
  // بعد أن يخرج الردّ: زمنُ البحث والإرسال — و500 حين يتعطّل البريد — يقولان إنّ الحساب موجود
  w.later(() => deliverLink(w, email))
  const status = w.t('إن كان هذا البريد مسجّلًا فسيصلك رابط إعادة التعيين خلال دقائق.')
  return { back: true, with: { status } }
}
async function deliverLink(w: Web, email: string): Promise<void> {
  const row = await userRow('lower(email) = $1', [email])
  if (!row || (await hardBlocked(row))) return
  const { shop } = await loadUser(row)
  const to = onAccountDomain(row.email) ? shop?.business.email || null : row.email
  if (!to)
    return w.log(
      'login_failed',
      `طلب استعادة كلمة مرور تعذّر تسليمه — لا بريد تواصل للمتجر: ${row.email}`,
      { business_id: row.business_id, icon: 'mail', color: 'warning' }
    )
  const url =
    route('password.reset', { token: await createToken(row.email) }) +
    `?email=${encodeURIComponent(row.email)}`
  await sendMail(to, passwordResetMail(w.locale, row.name, row.email, url, LINK_MINUTES))
}
/** DatabaseTokenRepository::create — البصمةُ وحدها في القاعدة */
async function createToken(email: string): Promise<string> {
  const token = createHmac('sha256', appKey).update(randomToken(40)).digest('hex')
  const hash = await hashPassword(token)
  await db.query('delete from password_reset_tokens where email = $1', [email])
  await db.query(
    `insert into password_reset_tokens (email, token, created_at) values ($1, $2, ${NOW})`,
    [email, hash]
  )
  return token
}
export const resetForm: Handler = async (w) => {
  abortWithoutMail(w)
  return {
    page: 'Auth/ResetPassword',
    props: {
      token: w.http.params.token,
      email: String(w.http.request.qs().email ?? ''),
      year: await year(),
    },
  }
}
export const reset: Handler = async (w) => {
  abortWithoutMail(w)
  const data = await w.request.validateSet(resetRules.store())
  const user = await userRow('email = $1', [data.email])
  const saved = user
    ? await scalar(
        `select token from password_reset_tokens where email = $1 and created_at + $2 * interval '1 minute' >= ${NOW_US}`,
        [user.email, LINK_MINUTES]
      )
    : null
  if (!user || !saved || !(await checkPassword(String(data.token), saved)))
    return refuseField(
      w,
      'email',
      w.t('رابط إعادة التعيين غير صالح أو منتهي الصلاحية. اطلب رابطًا جديدًا.')
    )
  await db.query(setPassword, [user.id, await hashPassword(data.password)])
  await revokeTickets(user.id, 'password')
  await endSessions(db, user as any)
  w.wrote()
  await w.log('settings', 'أعاد تعيين كلمة المرور عبر رابط الاستعادة', {
    business_id: user.business_id,
    icon: 'key-round',
  })
  await db.query('delete from password_reset_tokens where email = $1', [user.email])
  return changed(w)
}
