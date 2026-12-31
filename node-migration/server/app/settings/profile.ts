/** C4 — الملفّ الشخصيّ واللغة: ProfileController وAdmin\LanguageController */
import type { HttpContext } from '@adonisjs/core/http'
import { handle, PlatformEmailDomain, ValidationException, type LaravelRequest } from '../core/validation/index.js'
import * as languageRules from '../core/validation/generated/admin_language_controller.js'
import * as rules from '../core/validation/generated/profile_controller.js'
import { trim } from '../core/validation/php.js'
import { localeFor } from '../controllers/t4_controller.js'
import { db, laravelBase } from '../t4/env.js'
import { resolveLaravelAuth } from '../t4/session.js'
import { csrfOk, seenFlash, touchAndAge } from '../t4/session_write.js'
import { endOtherSessions } from '../shell/user_sessions.js'
import { sealHeaders } from './headers.js'
import { logActivity, NOW } from './activity.js'
import { avatarUrl, back, redirect, sendError, type Ctx, type Reply } from './http.js'
import { storeShrunk } from './images.js'
import { hashPassword } from './password.js'
import { changesOwn, REFUSAL } from './password_policy.js'
import * as P from './permissions.js'
import { saveRow, transaction } from './rows.js'
import { amendSession } from './session.js'

const usesCrm = (u: P.User) => u.role === 'super_admin' || u.role === 'platform_sales'

export const edit = async ({ user, locale }: Ctx): Promise<Reply> => ({
  page: 'Profile/Edit',
  props: {
    profile: {
      name: user.name,
      email: user.email,
      phone: user.phone,
      avatar: avatarUrl(user.avatar),
      roleLabel: P.roleLabel(locale, user.role),
    },
    shell: usesCrm(user) ? 'platform' : user.role === 'cashier' ? 'pos' : 'admin',
    limited: user.role === 'cashier',
    changes_password: changesOwn(user),
  },
})

export async function update(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const { user } = c
  if (Object.hasOwn(c.session, 'impersonator_id')) {
    await logActivity(
      db,
      c,
      'support',
      `طلب عبر الدعم: ${c.http.request.method()} profile.update → مرفوض (الملف الشخصي لصاحبه)`
    )
    return back({
      msg: c.t('لا يُعدَّل الملف الشخصي (الاسم والبريد وكلمة المرور) أثناء الدخول باسم غيرك.'),
      type: 'warning',
    })
  }
  let data: Record<string, any>
  // الكاشير لا يبدّل إلّا هاتفه وصورته
  if (user.role === 'cashier') data = await request.validateSet(rules.update())
  else {
    if (trim(String(request.input('password') ?? '')) !== '' && !changesOwn(user))
      throw ValidationException.withMessages({ password: c.t(REFUSAL) }, c.locale)
    const set = rules.update2({ context: 'merchant', userId: user.id })
    // بريدُ حساب المنصّة على نطاقها حين يُبدَّل
    if (usesCrm(user) && request.input('email') !== user.email)
      set.rules = {
        ...(set.rules as Record<string, any>),
        email: [
          'required',
          'email',
          `unique:users,email,"${user.id}",id`,
          new PlatformEmailDomain(),
        ],
      }
    data = await request.validateSet(set)
  }
  const next: Record<string, any> = { phone: data.phone ?? user.phone }
  for (const k of ['name', 'email']) if (k in data) next[k] = data[k]
  if (data.password) next.password = await hashPassword(data.password)
  const avatar = request.file('avatar')
  if (avatar) next.avatar = await storeShrunk(avatar, 'avatars', 512)
  await transaction(async (tx) => {
    await saveRow(tx, 'users', user, next)
    if (next.password)
      await tx.query(
        `update pos_till_tickets set revoked_at = ${NOW}, revoked_reason = 'password', updated_at = ${NOW} where revoked_at is null and (user_id = $1 or cashier_id = $1)`,
        [user.id]
      )
    if (next.password) await endOtherSessions(tx, user as any, c.sid, c.http.request.header('cookie'))
    // السجلُّ بالاسم الجديد: الحسابُ الذي يُحفظ هو حسابُ الداخل نفسه
    c.user = { ...user, ...next }
    await logActivity(tx, c, 'updated', 'حدّث ملفه الشخصي', { subjectId: user.id })
  })
  return back({ msg: c.t('تم تحديث الملف الشخصي بنجاح'), type: 'success' })
}

export async function language(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const { locale } = await request.validateSet(languageRules.update())
  await transaction(async (tx) => {
    await saveRow(tx, 'users', c.user, { locale })
    await logActivity(tx, c, 'updated', 'غيّر لغة النظام إلى: ' + locale)
  })
  await amendSession(c.sid, { put: { locale } })
  return back({
    msg: locale === 'ar' ? 'تم تغيير اللغة إلى العربية' : 'Language changed to English',
    type: 'success',
  })
}
/** لغةُ صفحات الدخول: في الجلسة وحدها، بلا حساب (الوسيط web وحده) */
export async function guestLanguage(ctx: HttpContext): Promise<unknown> {
  const { user, session, sid } = await resolveLaravelAuth(ctx.request.header('cookie'))
  const trusted = sid !== null && csrfOk(ctx, session)
  sealHeaders(ctx, () => trusted)
  if (!sid || !trusted) return sendError(ctx, 'ar', 419, 'CSRF token mismatch.')
  await touchAndAge(sid, seenFlash(session) ?? {})
  return handle(
    ctx,
    {
      locale: await localeFor(user, session),
      db,
      base: laravelBase,
      session: { sid, data: session },
    },
    async (request) => {
      const { locale } = await request.validateSet(languageRules.guest())
      await amendSession(sid, { put: { locale } })
      return redirect(ctx, request.previous())
    }
  )
}
