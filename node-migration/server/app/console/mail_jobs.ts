/**
 * C13 — البريدان المصطفّان: ‎NewOrderMail‎ (طلبٌ جديد) و‎WebsiteLeadMail‎ (طلبُ تواصلٍ من الموقع). القالبُ مولَّدٌ من Laravel، والتسليمُ من باب mail.ts: لا ناقلَ حقيقيًّا هنا.
 */
import type { Ctx } from './ctx.js'
import { generated } from './generated.js'
import type { Parsed } from './laravel_queue.js'
import { send } from './mail.js'
import { PhpObject } from './php_serialize.js'
import type { Handler } from './queue_worker.js'

type Draw = (k: { classOf: (c: string) => any; R: any; F: any; s: (v: any) => string }) => Promise<{ subject: any; html: any } | null>
const mailable = (job: Parsed) => job.command.get('mailable') as PhpObject
const list = (v: any): { address: string; name: string | null }[] => Object.values(v ?? {}) as any
/** يُرسم بلغة الرسالة إن حُدّدت، وإلّا بلغة التطبيق؛ ولكلّ مستلمٍ نداءٌ واحد */
async function deliver(x: Ctx, job: Parsed, draw: Draw, more: Parameters<typeof send>[4] = {}): Promise<void> {
  const m = mailable(job), locale = (m.get('locale') as string | null) ?? null
  const y: Ctx = locale === null ? x : Object.assign(Object.create(x), { locale })
  const runtime = '../t11/gen/runtime/index.js', { F } = await import(runtime)
  const drawn = await generated('whatsapp', y, async (k) => { const d = await draw({ ...k, F, s: (v) => k.R.s(v) }); return d && { subject: k.R.s(d.subject), html: k.R.s(d.html) } })
  if (drawn) for (const to of list(m.get('to'))) await send(x, to.address, drawn.subject, drawn.html, more)
}

export const MAIL_HANDLERS: Record<string, Handler> = {
  'App\\Mail\\NewOrderMail': {
    handle: (x, job) => deliver(x, job, async ({ classOf, R, F }) => {
      const order = await classOf('App\\Models\\Order').query().findOrFail((mailable(job).get('order') as PhpObject).get('id'))
      const currency = await classOf('App\\Support\\Money').of(R.int(R.prop(order, 'business_id')))
      return { subject: F.__('طلب جديد :number — Abad POS', R.m(['number', R.prop(order, 'number')])), html: await R.call(F.view('emails.new-order', R.m(['order', order], ['currency', currency])), 'render', []) }
    }),
  },
  'App\\Mail\\WebsiteLeadMail': {
    handle(x, job) {
      const inquiry = mailable(job).get('inquiry') as Record<string, any>
      return deliver(x, job, async ({ R, F }) => ({
        subject: F.__('طلب تواصل جديد من موقع أبعاد — :business', R.m(['business', inquiry.business_name])), html: await R.call(F.view('emails.website-lead', R.m(['inquiry', R.fromJs(inquiry)])), 'render', []),
      }), { replyTo: [{ address: inquiry.email, name: inquiry.name }] })
    },
    async failed(x, job, e) { x.report(new Error('website contact: notification failed'), { lead: mailable(job).get('leadId'), error: e.name }) },
  },
}
