/**
 * C4 — بريدُ الاستعادة من داخل الحساب: Admin\RecoveryEmailController. الناقلُ وعدّادُ المحاولات وتطبيعُ العنوان من C10 (shell/).
 * وRecoveryOtp هنا نسخةٌ صغيرة: دوالُّ shell/recovery.ts غيرُ مصدَّرة، وإصدارُ الرمز فيها يبتلع فشلَ البريد وهذا البابُ يقوله (PROGRESS-C4 §7).
 */
import { randomInt } from 'node:crypto'
import * as rules from '../core/validation/generated/admin_recovery_email_controller.js'
import { ValidationException, type LaravelRequest } from '../core/validation/index.js'
import { trim } from '../core/validation/php.js'
import { trans } from '../core/validation/translator.js'
import { esc } from '../console/mail.js'
import { seconds } from '../shell/config.js'
import { S } from '../shell/constants.js'
import { mailConfigured, recoveryOtpMail, sendMail } from '../shell/mail.js'
import { normalizeEmail } from '../shell/mask.js'
import * as Limit from '../shell/rate_limiter.js'
import { db } from '../t4/env.js'
import { onAccountDomain } from './account.js'
import { logActivity, NOW, randomToken } from './activity.js'
import { Abort, back, type Ctx, type Reply } from './http.js'
import { checkPassword, hashPassword } from './password.js'
import { all, first, transaction } from './rows.js'

const { OTP_SENT, USED, VERIFY } = S.RECOVERY
const after = (n: string) => `${NOW} + ${n} * interval '1 second'`
const refuse = (c: Ctx, field: string, text: string, replace?: Record<string, unknown>): never => {
  throw ValidationException.withMessages({ [field]: c.t(text, replace) }, c.locale)
}
async function throttle(c: Ctx, key: string, max: number, field: string): Promise<void> {
  if (await Limit.tooMany(key, max))
    refuse(c, field, 'محاولات كثيرة. حاول بعد :seconds ثانية.', {
      seconds: await Limit.availableIn(key),
    })
  await Limit.hit(key, 900)
}

export async function start(c: Ctx, request: LaravelRequest): Promise<Reply> {
  if (!mailConfigured()) throw new Abort(404, c.t('البريد غير مفعَّل على هذا النظام.'))
  const data = await request.validateSet(rules.start())
  await throttle(c, `recovery-email:start:${c.user.id}`, 5, 'recovery_email')
  if (!(await checkPassword(data.current_password, c.user.password ?? '')))
    refuse(c, 'current_password', 'كلمة المرور الحالية غير صحيحة.')
  const email = normalizeEmail(data.recovery_email)!
  if (onAccountDomain(email))
    refuse(
      c,
      'recovery_email',
      'هذا عنوان دخولٍ داخليّ لا صندوق بريد — اكتب بريدًا تصله الرسائل فعلًا.'
    )

  const token = randomToken(48)
  const code = String(randomInt(100000, 1000000))
  const lasts = seconds('PASSWORD_RECOVERY_OTP_TTL', 600)
  c.wrote = true
  await db.query(
    `update password_recovery_challenges set used_at = ${NOW}, state = $2, updated_at = ${NOW} where user_id = $1 and used_at is null`,
    [c.user.id, USED]
  )
  const [challenge] = await all(
    `insert into password_recovery_challenges (token, user_id, business_id, state, expires_at, ip_address, created_at, updated_at)
     values ($1, $2, $3, $4, ${after('$5')}, $6, ${NOW}, ${NOW}) returning id`,
    [
      token,
      c.user.id,
      c.user.business_id,
      OTP_SENT,
      seconds('PASSWORD_RECOVERY_CHALLENGE_TTL', 1800),
      c.http.request.ip(),
    ]
  )
  await db.query(
    `insert into password_recovery_otps (challenge_id, purpose, target_email, otp_hash, attempts, max_attempts, expires_at, created_at, updated_at)
     values ($1, $2, $3, $4, 0, $5, ${after('$6')}, ${NOW}, ${NOW})`,
    [
      challenge.id,
      VERIFY,
      email,
      await hashPassword(code),
      seconds('PASSWORD_RECOVERY_OTP_MAX_ATTEMPTS', 5),
      lasts,
    ]
  )
  try {
    await sendMail(email, recoveryOtpMail(c.locale, code, Math.ceil(lasts / 60), false))
  } catch (e) {
    c.http.logger.error({ err: e }, 'recovery mail failed')
    const why = c.t('تعذّر إرسال الرمز الآن. حاول بعد قليل.')
    return { back: true, errors: { recovery_email: why }, input: false }
  }
  await logActivity(db, c, 'settings', 'طلب توثيق بريد استعادة جديد', { icon: 'mail' })
  return back(
    { msg: c.t('أرسلنا رمز التحقق إلى البريد الجديد'), type: 'success' },
    { recovery_challenge: token }
  )
}

/** المحاولةُ تُعدّ قبل المقارنة؛ والخاطئةُ الأخيرة تحرق الرمز */
async function correct(otp: Record<string, any>, code: string): Promise<boolean> {
  if (!otp.usable) return false
  const [{ attempts }] = await all(
    `update password_recovery_otps set attempts = attempts + 1, updated_at = ${NOW} where id = $1 returning attempts`,
    [otp.id]
  )
  const right = await checkPassword(trim(code), otp.otp_hash)
  if (right || attempts >= otp.max_attempts)
    await db.query(
      `update password_recovery_otps set used_at = ${NOW}, updated_at = ${NOW}${right ? `, verified_at = ${NOW}` : ''} where id = $1`,
      [otp.id]
    )
  return right
}
export async function confirm(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const { code } = await request.validateSet(rules.confirm())
  const challenge = await first(
    `select id from password_recovery_challenges where user_id = $1 and used_at is null and expires_at > ${NOW} order by id desc limit 1`,
    [c.user.id]
  )
  if (!challenge) return refuse(c, 'code', 'انتهت مهلة المحاولة. ابدأ من جديد.')
  await throttle(c, `recovery-email:confirm:${c.user.id}`, 10, 'code')
  const otp = await first(
    `select *, (expires_at > ${NOW} and attempts < max_attempts) as usable
       from password_recovery_otps where challenge_id = $1 and purpose = $2 and used_at is null order by id desc limit 1`,
    [challenge.id, VERIFY]
  )
  c.wrote ||= otp?.usable === true
  if (!otp || !(await correct(otp, code)))
    return refuse(c, 'code', 'الرمز غير صحيح أو منتهي الصلاحية.')

  const previous = c.user.recovery_email ?? null
  const email: string = otp.target_email
  await transaction(async (tx) => {
    await tx.query(
      `update users set recovery_email = $2, recovery_email_verified_at = ${NOW}, updated_at = ${NOW} where id = $1`,
      [c.user.id, email]
    )
    await tx.query(
      `update password_recovery_challenges set state = $2, verified_email_at = ${NOW}, used_at = ${NOW}, updated_at = ${NOW} where id = $1`,
      [challenge.id, USED]
    )
  })
  const had = trim(previous ?? '') !== ''
  if (had && previous !== email && !onAccountDomain(previous!))
    try {
      await sendMail(previous!, changedMail(c.locale))
    } catch (e) {
      c.http.logger.error({ err: e }, 'recovery mail failed') // أُنجزت وخُتمت: فشلُ التنبيه لا يردّها
    }
  await logActivity(
    db,
    c,
    'settings',
    had ? 'غيّر بريد الاستعادة ووثّقه' : 'وثّق بريد الاستعادة',
    { icon: 'shield-check' }
  )
  return back({ msg: c.t('تم توثيق بريد الاستعادة'), type: 'success' })
}

/** تنبيهُ العنوان القديم (emails/recovery-email-changed). لا يُذكر فيه الجديد: قد يكون الصندوقُ القديم هو المخترَق */
function changedMail(locale: string) {
  const t = (s: string) => esc(trans(locale, s))
  const html = `<!DOCTYPE html>
<html lang="${locale}" dir="${locale === 'en' ? 'ltr' : 'rtl'}">
<head><meta charset="utf-8"></head>
<body style="font-family: Tahoma, Arial, sans-serif; background:#f3f4f6; margin:0; padding:24px; color:#1f2937;">
    <div style="max-width:560px; margin:0 auto; background:#fff; border-radius:16px; overflow:hidden; border:1px solid #eee;">
        <div style="background:#111; color:#fff; padding:20px 24px;">
            <h1 style="margin:0; font-size:18px;">${t('تنبيه أمني')}</h1>
            <p style="margin:6px 0 0; font-size:13px; opacity:.8;">${t('أبعاد')}</p>
        </div>
        <div style="padding:24px;">
            <p style="font-size:15px; margin:0 0 16px;">${t('مرحبًا،')}</p>
            <p style="font-size:14px; line-height:1.8; margin:0 0 16px;">
                ${t('تم تغيير بريد الاستعادة لحسابك في أبعاد.')}
            </p>
            
            <p style="font-size:14px; line-height:1.8; margin:0; color:#b91c1c;">
                ${t('إذا لم تقم بهذا الإجراء، تواصل مع إدارة أبعاد فورًا.')}
            </p>
        </div>
        <div style="background:#fafafa; padding:16px 24px; border-top:1px solid #eee;">
            <p style="margin:0; font-size:12px; color:#9ca3af;">${t('فريق أبعاد')}</p>
        </div>
    </div>
</body>
</html>
`
  return { subject: trans(locale, 'تنبيه أمني - أبعاد'), html }
}
