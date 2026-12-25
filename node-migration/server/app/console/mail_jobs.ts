/** C3 — البريدان المصطفّان (SendQueuedMailable): طلبٌ جديد من الصندوق، واستفسارٌ من موقع أبعاد. لغةُ الرسالة ما حُمِّلت، وإلّا لغةُ العامل */
import type { Ctx } from './ctx.js'
import { newOrder, websiteLead } from './mail_templates.js'
import { send } from './mail.js'
import type { PhpObject } from './php_serialize.js'
import { type Handler, ModelNotFound } from './queue_worker.js'
import { currencyFor, format } from './support/money.js'

const open = (x: Ctx, job: { command: PhpObject }) => {
  const mail: PhpObject = job.command.get('mailable'), to = Object.values(mail.get('to') ?? {}) as { address: string }[], locale = mail.get('locale')
  if (to.length !== 1) throw new Error(`a queued mail to ${to.length} addresses is not ported`) // لا موضعَ في Laravel يصطفّ بغير واحد
  return { mail, to: to[0].address, y: locale ? x.inLocale(locale) : x }
}
export const HANDLERS: Record<string, Handler> = {
  'App\\Mail\\NewOrderMail': {
    async handle(x, job) {
      const { mail, to, y } = open(x, job), order = await x.one('select * from orders where id = $1 limit 1', [mail.get('order').get('id')])
      if (!order) throw new ModelNotFound('App\\Models\\Order')
      const c = await currencyFor(x, Number(order.business_id))
      await send(x, to, y.__('طلب جديد :number — Abad POS', { number: order.number }), newOrder(y, order, (v) => format(y, v, c)))
    },
  },
  'App\\Mail\\WebsiteLeadMail': {
    async handle(x, job) {
      const { mail, to, y } = open(x, job), i = mail.get('inquiry') as Record<string, string | null>
      for (const k of ['email', 'name', 'business_name', 'phone', 'activity', 'locale', 'received_at', 'source', 'message', 'lead_url']) if (i[k] === undefined) throw new Error(`Undefined array key "${k}"`)
      await send(x, to, y.__('طلب تواصل جديد من موقع أبعاد — :business', { business: i.business_name }), websiteLead(y, i), { replyTo: { address: String(i.email), name: String(i.name) } })
    },
    // رقمُ الطلب ونوعُ الخطأ، لا ما كتبه الزائر
    async failed(x, job, e) { x.report('website contact: notification failed', { lead: open(x, job).mail.get('leadId'), error: ((e as any).phpClass ?? e.name).split('\\').at(-1) }) },
  },
}
