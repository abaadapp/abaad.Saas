import { command, FAILED, OK } from '../define.js'
import { type Ctx, type Row, env, num } from '../ctx.js'
import { addDays, day, diffDays, now, parse } from '../clock.js'
import { chunk } from '../support/eloquent.js'
import { send } from '../mail.js'
import { type Stage, subscriptionNotice } from '../mail_templates.js'
import { generated, has } from '../generated.js'
import { expired } from './subscriptions_expire.js'

const BEFORE = [14, 7, 1]
/** ما بقي من المهلة حين يُنذَر. وبمهلة أسبوعٍ (الافتراض) يقع «قبل أسبوع» على يوم الانتهاء نفسِه وله رسالتُه، وأوّلُ يومٍ بعده يبقى منه ستّة: فيُنذَر فيه، وإلّا لم يصله شيءٌ حتى آخر يوم */
const graceNotices = (days: number) => (days === 7 ? [6, 1] : [7, 1])
/** Tenancy::platform */
const platform = async (x: Ctx, key: string, fallback: string) => { const v = (await x.one('select value from settings where business_id is null and key = $1 limit 1', [key]))?.value ?? null; return v === null || v === '' ? fallback : String(v) }
/** Tenancy::isUnpaidSelfSignup — سجّل بنفسه ولم يدفع قطّ: لا مهلةَ له */
const unpaidSelfSignup = async (x: Ctx, b: Row) => b.registration_source === 'self_signup' && !b.is_demo && !(await x.one(`select 1 from invoices where business_id = $1 and status = 'مدفوعة' and kind = 'اشتراك' limit 1`, [b.id]))
/** Tenancy::graceDaysFor */
const graceDays = async (x: Ctx, b: Row) => (await unpaidSelfSignup(x, b)) ? 0 : Math.max(0, Math.trunc(num(await platform(x, 'grace_days', '7'))))

/** SubscriptionNotices::stageFor — أيُّ إنذارٍ يحلّ اليوم، أو null */
async function stageFor(x: Ctx, b: Row): Promise<[Stage, number] | null> {
  if (['معطل', 'معطّل'].includes(b.status)) return null
  const left = diffDays(now(), parse(b.ends_at))
  if (left > 0) return BEFORE.includes(left) ? ['before', left] : null
  if (left === 0) return ['today', 0]
  // أوّلُ لحظةٍ بعد المهلة هي نهايةُ يومها الأخير
  const days = await graceDays(x, b), at = addDays(parse(b.ends_at).endOf('day'), days)
  const locked = expired(b.ends_at) && ((await unpaidSelfSignup(x, b)) || ((await platform(x, 'auto_suspend', '1')) !== '0' && at < now()))
  if (locked) return day(addDays(at, 1)) === day(now()) ? ['locked', 0] : null
  const grace = Math.max(0, Math.trunc(at.diff(now().startOf('day'), 'days').days))
  return graceNotices(days).includes(grace) ? ['grace', grace] : null
}
/** WhatsAppPhone::normalize */
export function phone(raw: string | null): string | null {
  if (raw === null || raw.trim() === '') return null
  let d = raw.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0)).replace(/\D+/g, '')
  if (d === '') return null
  if (d.startsWith('00')) d = d.slice(2)
  if (d.length <= 9) d = (env('META_WHATSAPP_COUNTRY_CODE', '968') ?? '') + d.replace(/^0+/, '')
  return d.length >= 8 && d.length <= 15 ? d : null
}

/**
 * SubscriptionNotices — إنذارٌ بالبريد وبواتساب قبل الانتهاء وعنده وفي المهلة ويومَ التوقّف.
 * نصفُ واتساب أصنافُ C16 المولَّدة (SubscriptionWhatsApp)، وتُنادى متى كان للمنصّة رقمُ إشعاراتٍ نشط. وبلا شيفرته يرفض الأمرُ حينها أن يبدأ، فلا يخرج بريدٌ وتضيع رسالتُه.
 */
export default command({
  name: 'subscriptions:notify', description: 'إنذار أصحاب المتاجر قبل انتهاء الاشتراك وعنده وعند توقّف النظام',
  options: [{ name: 'dry', description: 'يعرض ولا يرسل' }],
  async run(x, input) {
    const dry = input.flag('dry'); let sent = 0, whatsapp = 0
    const line = await x.one(`select phone_number_id, access_token from whatsapp_connections where owner_type = 'platform' and purpose = 'notifications' and status = 'active' order by id desc limit 1`)
    const live = !dry && Boolean(line && line.phone_number_id && line.access_token), C = 'App\\Support\\SubscriptionWhatsApp'
    if (live && !has('whatsapp', 'SubscriptionWhatsApp')) { x.report(new Error('subscriptions:notify: the platform has an active WhatsApp line and SubscriptionWhatsApp::send is not ported — left to Laravel')); return FAILED }
    let meta: { line: any; statuses: any } | null = null // تُقرأ مرّةً للتشغيل كلّه، وحين يُحتاج إليها فقط
    const contact: Record<string, string | null> = {}
    for (const r of await x.q(`select key, value from settings where business_id is null and key in ('company', 'official_email', 'phone')`)) contact[r.key] = r.value
    await chunk(x, 'select * from businesses where ends_at is not null and (email is not null or phone is not null) order by id asc', [], 1000, async (b) => {
      const stage = await stageFor(x, b)
      if (!stage) return
      const [name, days] = stage, to = phone(b.phone), tail = to === null ? '—' : '…' + to.slice(-4), mailbox = b.email !== null && b.email.trim() !== ''
      x.line(`  ${b.name} — ${name} (${days})`)
      if (dry) { x.line('    واتساب: ' + (b.is_demo ? 'لا (متجر تجريبي)' : tail)); sent += mailbox ? 1 : 0; return }
      if (live) {
        meta ??= await generated('whatsapp', x, async ({ classOf }) => { const at = await classOf(C).line(); return { line: at, statuses: at ? await classOf(C).statuses(at) : null } })
        // واتساب قبل البريد، وفشلُ أحدهما لا يمنع الآخر
        try {
          const outcome = await generated('whatsapp', x, async ({ classOf }) => classOf(C).send(await classOf('App\\Models\\Business').query().find(b.id), name, meta!.line, meta!.statuses))
          if (outcome === 'sent') whatsapp++
          x.line(`    واتساب ${tail}: ${outcome}`)
        } catch (e) { x.report(e); x.warn(`  ✗ ${b.name} — تعذّر إرسال واتساب`) }
      } else x.line(`    واتساب ${tail}: ${b.is_demo ? 'demo' : to !== null ? 'no_line' : 'no_phone'}`)
      if (!mailbox) return
      const subject = { before: 'اشتراكك ينتهي خلال :n يومًا — :business', today: 'اشتراكك ينتهي اليوم — :business', grace: 'انتهى اشتراكك — يتوقّف النظام بعد :n يومًا — :business', locked: 'توقّف النظام — :business' }[name]
      try {
        await send(x, b.email, x.__(subject, { n: days, business: b.name }), subscriptionNotice(x, name, b.name, b.ends_at, days, { company: contact.company, email: contact.official_email, phone: contact.phone }))
        sent++
      } catch (e) { x.report(e); x.warn(`  ✗ ${b.name} — تعذّر الإرسال`) }
    })
    x.info(dry ? `${sent} إنذارًا ستُرسَل.` : `أُرسل ${sent} إنذارًا.`)
    x.info(`واتساب: ${whatsapp}.`)
    return OK
  },
})
