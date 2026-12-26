/** C12 — لقطةُ PlatformPaper::sample النموذجيّة */
import { K } from '../constants.js'
import { now, type P, type Row } from './ctx.js'
import { designSnapshot } from './design.js'
export async function sampleSnapshot(x: P, override: Row): Promise<{ snapshot: Row; about: Row }> {
  const design: Row = await designSnapshot(x, override), language: string = design.design.language, D = 'yyyy-MM-dd'
  return x.inLanguage(language, () => {
    const line = (name: string, quantity: number, unit: number, type = 'addon') => ({ type, name, quantity, unit, total: quantity * unit }), plan = x.__('الباقة الأساسيّة'), extra = x.__('إضافة تجريبيّة')
    const quote = {
      mode: 'paid', cycle: 'monthly', policy: 'standard', plan: { id: 0, name: plan, code: 'sample' }, lines: [line(plan, 1, 25, 'plan'), line(extra, 2, 5)], usage: [], subtotal: 35, discount: { type: null, value: null, amount: 0 }, tax: { rate: 0, amount: 0, applicable: false }, total: 35, renewal: 35, plan_renewal: 25,
      renewal_breakdown: { cycle: 'monthly', plan: 25, addons: [{ name: extra, quantity: 2, amount: 10 }], addons_total: 10, total: 35, one_time: 0, first_cycle_discount: 0, tax_on_renewal: false }, currency: 'OMR', limits: [], features: [],
    }
    const issued = now().toFormat(D), until = now().plus({ days: 30 }).toFormat(D)
    return {
      snapshot: { revision: 1, language, issued_at: issued, valid_until: until, customer: { company: x.__('شركة نموذجيّة'), owner: x.__('اسم المسؤول'), phone: '9000 0000', email: 'sample@example.com' }, custom: false, notes: x.__('ملاحظةٌ نموذجيّة تظهر هنا.'), quote, paper: { version: K.PlatformPaper.VERSION, design } },
      about: { kind: 'preliminary', number: 'QT-P-0000', language, issued_at: issued, due_at: until, status: 'unpaid', paid: 0, remaining: 35 },
    }
  })
}
