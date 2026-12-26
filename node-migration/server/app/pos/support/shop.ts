/** C5 — إعداداتُ المتجر التي يحسب بها الصندوق: الضريبة، الولاء، وسائلُ الدفع، الطلبُ المخصّص. تُقرأ على اتّصال المنادي فترى ما في معاملته */
import { featureAllowed, isAddons, type Shop } from '../../settings/business.js'
import { C as SC } from '../../settings/constants.js'
import { all, scalar } from './conn.js'
import { filled } from '../../reports/php.js'
import { rulesFrom, type Rules } from '../../t3/loyalty.js'
import type { Ctx } from '../http.js'
import { C } from '../constants.js'

export type Settings = Record<string, string | null>
export const settingsOf = async (bid: number): Promise<Settings> =>
  Object.fromEntries((await all('select value, key from settings where business_id = $1', [bid])).map((r) => [r.key, r.value]))
const platform = (key: string) => scalar('select value from settings where business_id is null and key = $1 limit 1', [key])
const float = (v: unknown): number => { const m = /^\s*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?/.exec(String(v ?? '')); return m ? Number(m[0]) : 0 }

export type Vat = { enabled: boolean; rate: number; inclusive: boolean }
export async function vatOf(bid: number, s: Settings): Promise<Vat> {
  const set = s.vat_enabled ?? null
  const enabled = set !== null ? set === '1' : Boolean(await scalar(`select created_at is not null and created_at < timestamp '${C.VAT_OFF_FROM}' from businesses where id = $1`, [bid]))
  return {
    enabled,
    rate: enabled ? Math.max(0, float(s.vat_rate ?? (await platform('vat_rate')) ?? 5)) : 0,
    inclusive: (s.tax_mode ?? (await platform('tax_mode'))) === 'inclusive',
  }
}
/** Product::taxRate */
export const taxRate = (v: Vat, tax: unknown): number => (!v.enabled ? 0 : tax === null || tax === undefined ? v.rate : Math.max(0, Math.min(100, float(tax))))

export const loyaltyRules = (s: Settings, shop: Shop): Rules => rulesFrom(s, C.LOYALTY, featureAllowed(shop, 'loyalty'))
/** Loyalty::tillSettings */
export const tillSettings = (r: Rules) => ({
  loyaltyEnabled: r.on, redeemEnabled: r.redeem, redeemMaxPct: r.max_pct, redeemMaxAmount: r.max_amount, earnRate: r.earn_rate, redeemMin: r.min_points,
  redeemMode: r.mode, redeemPoints: r.points, redeemValue: r.value, redeemPercent: r.percent, redeemMinInvoice: r.min_invoice,
})

export function paymentMethods(s: Settings): string[] {
  const on = Object.entries(C.PAY.KEYS).filter(([, key]) => (s[key] ?? '1') !== '0').map(([label]) => label)
  return on.length ? on : [C.PAY.CASH]
}
export const creditAllowed = (s: Settings) => (s[C.PAY.CREDIT_KEY] ?? '1') !== '0'
/** CustomArrangement::enabled */
export function customOrdersOn(s: Settings, shop: Shop): boolean {
  if ((s[C.CUSTOM.ENABLED_KEY] ?? '1') === '0') return false
  const key = SC.CATALOG.GIFT_ORDERS
  return !isAddons(shop) || shop.included.includes(key) || shop.addons.some((a) => a.capability === key)
}
export const ln = (c: Pick<Ctx, 'locale'>, ar: unknown, en: unknown): string => (c.locale === 'en' && filled(en as string) ? String(en) : String(ar ?? ''))
