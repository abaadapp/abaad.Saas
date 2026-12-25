/** C13 — شروطُ ‎when‎ في routes/console.php بأسمائها كما في schedule.ts: تُسأل ساعةَ الموعد، قبل المطالبة به */
import { State } from '../products/support/image_store.js'
import { type Ctx, env } from './ctx.js'
import { generated } from './generated.js'

const on = (k: string, fallback: boolean) => !['false', '(false)', '0', '', 'null', null].includes(env(k, String(fallback)))
const ask = (cls: string, method: string) => (x: Ctx) => generated('whatsapp', x, async ({ classOf, R }) => R.t(await classOf(cls)[method]()))
export const WHEN: Record<string, (x: Ctx) => Promise<boolean>> = {
  'WhatsAppCampaigns::waiting': ask('App\\Support\\WhatsAppCampaigns', 'waiting'),
  'WhatsAppCampaigns::templatesWaiting': ask('App\\Support\\WhatsAppCampaigns', 'templatesWaiting'),
  'WhatsAppSender::waiting': ask('App\\Support\\WhatsAppSender', 'waiting'),
  'WhatsAppSender::watching': ask('App\\Support\\WhatsAppSender', 'watching'),
  'InstagramPlatform::mode !== off': (x) => generated('whatsapp', x, async ({ classOf, R }) => { const C = classOf('App\\Support\\InstagramPlatform'); return R.s(await C.mode()) !== R.s(C.OFF) }),
  'GoogleBusiness::configured': async () => ['GOOGLE_BUSINESS_CLIENT_ID', 'GOOGLE_BUSINESS_CLIENT_SECRET', 'GOOGLE_BUSINESS_REDIRECT'].every((k) => (env(k) ?? '').trim() !== ''),
  'config pos.daily_printing_audit': async () => on('POS_PRINTING_AUDIT_ENABLED', false),
  'config images.backfill': async () => on('IMAGES_BACKFILL', false),
  'config images.backlog and ImageState has work': async () => on('IMAGES_BACKLOG', true) && (Object.keys(State.waiting()).length > 0 || State.missed() !== null),
}
