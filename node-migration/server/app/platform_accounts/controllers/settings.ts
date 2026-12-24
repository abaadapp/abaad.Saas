/** C12 — SettingController · PageController::settings · ActivityController::superIndex · TillCatalogSwitchController · PayrollExpenseSwitchController */
import type { HttpContext } from '@adonisjs/core/http'
import * as PayrollRules from '../../core/validation/generated/super_admin_payroll_expense_switch_controller.js'
import * as Rules from '../../core/validation/generated/super_admin_setting_controller.js'
import * as TillRules from '../../core/validation/generated/super_admin_till_catalog_switch_controller.js'
import { floatToString } from '../../core/validation/php.js'
import { isEmail } from '../../core/validation/strings.js'
import { env } from '../../shell/config.js'
import { sendMail } from '../../shell/mail.js'
import { K } from '../constants.js'
import { back, platform } from '../http.js'
import { filled, random, str, trim, truthy, type P } from '../support/ctx.js'
import * as Files from '../support/files.js'
import { setPayrollExpenses, setTillCatalog } from '../support/switches.js'
import { pageOf } from '../support/whatsapp.js'

const LOGO: string = K.PlatformBilling.LOGO
/** ‎Setting::updateOrCreate‎ لمفتاحٍ عامّ؛ والفارغُ يُكتب null */
async function put(x: P, key: string, value: any): Promise<void> {
  const row = await x.one('select * from settings where business_id is null and key = $1 limit 1', [key]), v = value === null || value === undefined ? null : typeof value === 'boolean' ? (value ? '1' : '0') : typeof value === 'number' ? floatToString(value) : str(value)
  if (row) await x.save('settings', row, { value: v })
  else await x.create('settings', { business_id: null, key, value: v })
}

export default class SettingsController {
  index(ctx: HttpContext) { return platform(ctx, (x, r) => pageOf(x, ctx, r, 'PageController', 'settings')) }
  activity(ctx: HttpContext) { return platform(ctx, (x, r) => pageOf(x, ctx, r, 'ActivityController', 'superIndex')) }
  update(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const d = await r.validateSet(Rules.update())
      if (filled(d.default_plan) && !(await x.exists('select 1 from plans where name = $1', [trim(d.default_plan)]))) return { back: true, errors: { default_plan: x.__('لا باقة بهذا الاسم — اكتبه كما هو في شاشة الباقات.') } }
      for (const [key, value] of Object.entries(d)) await put(x, key, value)
      await x.log('settings', 'حدّث إعدادات المنصة')
      return back(x.__('تم حفظ إعدادات المنصة بنجاح'))
    })
  }
  billingLogo(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      await r.validateSet(Rules.billingLogo())
      const logo = r.file('logo')
      if (logo || r.boolean('remove')) {
        const current = trim(await x.value('select value from settings where business_id is null and key = $1 limit 1', [LOGO]))
        if (current && !current.startsWith('data:')) Files.remove('public', current)
        let path = ''
        if (logo) { const ext = logo.guessExtension(); path = `platform/${random(40)}${ext ? '.' + ext : ''}`; Files.put('public', path, Buffer.from(logo.bytes())) }
        await put(x, LOGO, path)
      }
      await x.log('settings', 'حدّث شعار فوترة المنصّة')
      return back(x.__('تم حفظ الشعار'))
    })
  }
  /** تصدُق أو تسكت: ناقلٌ لا يُخرج رسالةً يُقال باسمه، والفشلُ يُقال فشلًا */
  testEmail(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const mailer = env('MAIL_MAILER', 'log')!
      if (['log', 'array', 'null'].includes(mailer)) return back(x.__('البريد غير مفعّل على الخادم (المرسِل: :mailer) — لن تخرج أي رسالة.', { mailer }), 'danger')
      const to = r.all.has('to') ? r.input('to') : (await x.value('select email from users where id = $1', [x.user!.id]))
      try {
        if (!isEmail(to)) throw new Error('Email does not comply with addr-spec of RFC 2822.')
        await sendMail(to, { subject: x.__('اختبار البريد — Abad POS'), html: x.__('هذه رسالة اختبار من نظام Abad POS. إذا وصلتك فإن إعدادات البريد تعمل بنجاح.'), plain: true })
        return back(x.__('تم إرسال بريد تجريبي إلى :email', { email: to }))
      } catch (e: any) {
        x.note('error', 'test mail failed', { error: e?.message })
        return back(x.__('تعذّر إرسال البريد التجريبي'), 'danger')
      }
    })
  }
  posCatalog(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const d = await r.validateSet(TillRules.update()), s = await setTillCatalog(x, truthy(d.enabled))
      return back(!s.changed ? x.__('كتالوج الصندوق على الجهاز كما هو — لم يتغيّر شيء.') : s.now ? x.__('شُغّل كتالوج الصندوق على الجهاز. يسري من سؤال الصندوق التالي.')
        : x.__('أُطفئ كتالوج الصندوق على الجهاز. الصناديق تحمّل الأصناف من الخادم من سؤالها التالي.'), s.changed ? 'success' : 'info')
    })
  }
  payrollExpenses(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const d = await r.validateSet(PayrollRules.update()), s = await setPayrollExpenses(x, truthy(d.enabled))
      return back(!s.changed ? x.__('الرواتب في المصاريف الشهرية كما هي — لم يتغيّر شيء.') : s.now ? x.__('شُغّلت الرواتب في المصاريف الشهرية. يوفّق الأمرُ المجدول ما فات في تشغيله التالي.')
        : x.__('أُوقفت الرواتب في المصاريف الشهرية. لا يُكتب صفُّ راتبٍ جديد، وما كُتب يبقى كما هو، والمسيراتُ لا تتأثّر.'), s.changed ? 'success' : 'info')
    })
  }
}
