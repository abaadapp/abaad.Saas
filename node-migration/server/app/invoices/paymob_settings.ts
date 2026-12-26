/** C6 — ربطُ Paymob: ‎Store\PaymobSettings::view/save‎ و‎IntegrationsController::paymob/savePaymob‎. المفاتيحُ السرّيّة تُكتب معمّاةً ولا تُعرض: يُقال أمحفوظةٌ هي أم لا */
import { createCipheriv, createHmac, randomBytes } from 'node:crypto'
import { save as rules } from '../core/validation/generated/support_store_paymob_settings.js'
import { appKey, laravelBase } from '../t4/env.js'
import { action, blank, done, Invalid, type Books, type Row } from './kit.js'
import { decrypt } from './paymob_webhook.js'

const IDS = ['card_integration_id', 'omannet_integration_id', 'apple_pay_integration_id'], SECRETS = ['secret_key', 'hmac_secret', 'api_key'], MODES = ['test', 'live']
/** ‎Crypt::encryptString‎ */
function encrypt(plain: string): string {
  const raw = randomBytes(16), iv = raw.toString('base64'), c = createCipheriv('aes-256-cbc', appKey, raw)
  const value = Buffer.concat([c.update(plain, 'utf8'), c.final()]).toString('base64')
  return Buffer.from(JSON.stringify({ iv, value, mac: createHmac('sha256', appKey).update(iv + value).digest('hex'), tag: '' })).toString('base64')
}
/** الصفُّ وأسرارُه مفكوكة */
async function rowOf(x: Books, bid: number): Promise<Row | null> {
  const row = await x.one("select * from payment_gateways where business_id = $1 and provider = 'paymob' limit 1", [bid])
  if (row) for (const k of SECRETS) row[k] = decrypt(row[k])
  return row
}
const ready = (g: Row | null): boolean => g !== null && Boolean(g.active) && ['public_key', 'secret_key', 'hmac_secret', 'card_integration_id'].every((k) => !blank(g[k]))

export const show = action(async ({ x, bid }) => {
  const g = await rowOf(x, bid), on = ready(g)
  const touched = g !== null && (Boolean(g.active) || ['public_key', ...SECRETS, ...IDS].some((k) => !blank(g[k])))
  // ‎Commerce::checkout‎: سلّةُ الموقع لمتجرٍ له قالبٌ خاصّ (‎Business::THEMES‎)
  const checkout = (await x.one('select storefront_theme as theme from businesses where id = $1', [bid]))!.theme === 'ribbon'
  return {
    page: 'Admin/Integrations/Paymob',
    props: {
      gateway: {
        active: Boolean(g?.active), public_key: g?.public_key ?? '', ...Object.fromEntries(IDS.map((k) => [k, g?.[k] ?? ''])), omannet: !blank(g?.omannet_integration_id),
        has_secret: !blank(g?.secret_key), has_hmac: !blank(g?.hmac_secret), has_api_key: !blank(g?.api_key), mode: MODES.includes(g?.mode) ? g!.mode : null, links_ready: on && !blank(g!.api_key) && MODES.includes(g!.mode),
        state: on ? 'ready' : touched ? 'partial' : 'off', card_ready: on, apple_pay: !blank(g?.apple_pay_integration_id), checkout, online: on && checkout, webhook: laravelBase + '/webhooks/paymob',
      },
    },
  }
})

export const save = action(async (a) => {
  const { x, bid, request, t } = a
  for (const k of IDS) request.all.set(k, String(request.input(k) ?? '').trim())
  const data = await request.validateSet(rules())
  const g = await rowOf(x, bid), active = request.boolean('active')
  const next: Row = {
    public_key: String(data.public_key ?? '').trim(), card_integration_id: data.card_integration_id ?? '', omannet_integration_id: data.omannet_integration_id || null, apple_pay_integration_id: data.apple_pay_integration_id || null,
    mode: data.mode || (g?.mode ?? null), active,
  }
  // سرٌّ تُرك فارغًا يبقى المحفوظ؛ والمطابقُ لا يُعاد تعميتُه
  for (const k of SECRETS) if (!blank(data[k]) && data[k].trim() !== g?.[k]) next[k] = data[k].trim()
  const sealed = Object.fromEntries(Object.entries(next).map(([k, v]) => [k, SECRETS.includes(k) ? encrypt(v) : v]))
  const row = g ?? { business_id: bid, provider: 'paymob' }
  if (g) await x.update('payment_gateways', g, sealed, { active: 'bool' })
  else Object.assign(row, await x.insert('payment_gateways', { ...row, ...sealed }))
  if (active && !ready({ ...row, ...next })) {
    await x.update('payment_gateways', row, { active: false }, { active: 'bool' })
    throw new Invalid('active', t('أكمل المفاتيح الأربعة قبل تشغيل الدفع بالبطاقة — بوّابةٌ ناقصة تأخذ المال ولا تُنشئ طلبًا.'))
  }
  await a.log('updated', 'حدّث ربط Paymob')
  return done(t('حُفظ ربط Paymob'))
})
