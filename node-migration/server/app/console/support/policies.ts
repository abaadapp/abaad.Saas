import type { Ctx } from '../ctx.js'
import { DateTime } from '../clock.js'

/** AccountingPolicies::REGISTRY — المفاتيحُ وحالُ إتاحتها (c3/registry-check.mjs يطابقها بـPHP عند كلّ تشغيل) */
export const POLICIES: Record<string, { available: boolean; kill?: string }> = Object.fromEntries([
  'boutique_cash_rows', 'boutique_invoice_dues', 'boutique_invoice_pieces', 'boutique_agreed_price', 'boutique_line_rounding', 'invoice_stock', 'boutique_commission_before_vat',
  'invoice_corrections', 'loyalty_return_rules', 'boutique_partial_returns', 'boutique_return_netting', 'boutique_sale_accrual', 'boutique_order_scoped_notes', 'payroll_deduction_treatment',
  'employee_advances_enabled', 'payroll_auto_draft', 'payroll_proration', 'payroll_part_payment', 'expense_accrual', 'expense_prepaid', 'outflow_bank_choice', 'payroll_eosb',
  'payroll_social_protection', 'payroll_penalty_liability',
].map((k) => [k, { available: k === 'boutique_line_rounding' }]))
POLICIES.invoice_corrections.kill = 'customer_invoice_corrections'

/** نظيرُ AccountingPolicies::fake — للاختبارات وحدها (c3/node-cmd.ts) */
export function fakePolicies(keys: string[]) {
  for (const k of keys) { if (!POLICIES[k]) throw new Error('unknown policy ' + k); POLICIES[k] = { ...POLICIES[k], available: true } }
}

/** AccountingPolicies::since — يومُ التشغيل، أو null: غيرُ متاحة، أو أُوقفت من المنصّة، أو لم تُشغَّل، أو قيمةٌ لا تُقرأ */
export async function policySince(x: Ctx, businessId: number, key: string): Promise<string | null> {
  const p = POLICIES[key]
  if (!p) throw new Error(`سياسةٌ محاسبيّة لا يعرفها السجلّ: ${key}`)
  if (!p.available) return null
  try {
    const mine = (await x.q(`select value from settings where business_id = $1 and key = $2 order by id`, [businessId, 'accounting_policy.' + key])).at(-1)?.value
    const kill = (await x.q(`select value from settings where business_id is null and key = $1 order by id`, [p.kill ?? 'accounting_policy_kill.' + key])).at(-1)?.value
    return kill === '0' ? null : parsePolicy(mine)
  } catch (e) { x.report(e); return null }
}
export const policyOn = async (x: Ctx, businessId: number, key: string) => (await policySince(x, businessId, key)) !== null

export function parsePolicy(v: unknown): string | null {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(Z|[+-]\d{2}:\d{2})$/.test(v)) return null
  const want = v.replace('Z', '+00:00')
  const d = DateTime.fromISO(want, { setZone: true })
  return d.isValid && d.toFormat("yyyy-MM-dd'T'HH:mm:ssZZ") === want ? v : null
}
