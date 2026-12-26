/**
 * C16 — ما يقوله جرسُ المنصّة عن واتساب (‎Demo::buildNotifications‎، فرعُ مدير المنصّة): علّةُ أرقام المتاجر، وانتظارُها، واعتمادُها، وما رُبط من رابط.
 * ‎WhatsAppSender::bell‎ و‎WhatsAppClientLinks::recent‎ مولَّدتان من Laravel؛ وهنا النصُّ والمفتاحُ والرابطُ بترتيبها هناك. يناديه t12/panel_props.ts.
 */
import './runtime/index.js' // أوّلًا: دائرةُ conf ← config المولَّد ← index
import './generated/models.js'
import { db } from '../../t4/env.js'
import { diffForHumans } from '../../t12/human.js'
import { WhatsAppClientLinks } from './generated/classes/WhatsAppClientLinks.js'
import { WhatsAppSender } from './generated/classes/WhatsAppSender.js'
import { Carbon } from './runtime/carbon.js'
import { withCtx } from './runtime/ctx.js'
import { F, R } from './runtime/index.js'
import { Req } from './runtime/request.js'

export type BellItem = { key: string; text: string; time: string; icon: string; color: string; url: string }
const s = (x: any): string => R.s(x)
export async function platformWhatsAppNews(limit: number, locale: string, origin: string): Promise<BellItem[]> {
  const ctx = { db, locale, user: null, request: new Req(), baseUrl: origin, wrote: new Set<string>(), after: [], session: new Map() }
  return withCtx(ctx, async () => {
    const out: BellItem[] = []
    const add = (key: string, color: string, text: any, time: any, business: any) => out.push({ key, text: s(text), time: s(time), icon: 'message-circle', color, url: s(F.route('super-admin.businesses.show', business)) })
    const ago = (at: any) => (at === null ? '' : diffForHumans(at.toDateTimeString(), Carbon.now().toDateTimeString(), locale))
    const shop = async (row: any) => R.prop(await R.prop(row, 'business'), 'name') ?? '—'
    const news = await WhatsAppSender.bell(limit, null, R.l('merchant', 'abaad'))
    for (const [, b] of R.each(R.at(news, 'broken'))) {
      const problem = R.at(b, 'problem'), owner = R.at(b, 'business')
      add(`wa-sender-down-${s(R.prop(R.at(b, 'connection'), 'id'))}`, 'danger',
        F.__('رسائل واتساب «:shop» لا تخرج: :why', R.m(['shop', R.prop(owner, 'name')], ['why', R.at(WhatsAppSender.say(R.at(problem, 'code'), R.at(problem, 'params')), 'text')])),
        R.at(problem, 'since') ?? F.__('الآن'), R.prop(owner, 'id'))
    }
    for (const [, r] of R.each(R.at(news, 'waiting'))) {
      add(`wa-sender-wait-${s(R.prop(r, 'id'))}`, 'warning', F.__('رقم واتساب «:shop» مربوط ولم يصر رقم إرساله بعد: :why', R.m(['shop', await shop(r)], ['why', R.at(WhatsAppSender.waitingFor(r), 'text')])), ago(R.prop(r, 'created_at')), R.prop(r, 'business_id'))
    }
    for (const [, r] of R.each(R.at(news, 'adopted'))) {
      add(`wa-sender-on-${s(R.prop(r, 'id'))}`, 'success', F.__('رسائل «:shop» تخرج من رقمه :phone — اعتُمد تلقائيًّا', R.m(['shop', await shop(r)], ['phone', R.prop(r, 'phone') || '—'])), ago(R.prop(r, 'adopted_at')), R.prop(r, 'business_id'))
    }
    for (const [, l] of R.each(await WhatsAppClientLinks.recent(limit))) {
      add(`wa-client-link-${s(R.prop(l, 'id'))}`, 'success', F.__('ربط «:shop» رقم واتساب :phone من الرابط الذي أُرسل له', R.m(['shop', await shop(l)], ['phone', R.prop(l, 'connected_phone') || '—'])), ago(R.prop(l, 'connected_at')), R.prop(l, 'business_id'))
    }
    return out
  })
}
