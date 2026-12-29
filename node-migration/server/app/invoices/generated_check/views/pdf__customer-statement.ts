// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Demo } from '../classes/Demo.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any, _t2: any
  env.startSection('title', F.__('كشف حساب عميل'))
  env.w('\n')
  env.startSection('meta')
  env.w('    <div>')
  env.w(F.e(F.__('تاريخ الإصدار:')))
  env.w(' ')
  env.w(F.e(v.generatedAt))
  env.w('</div>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('body')
  env.w('    <table class="grid">\n        <tr>\n            <td style="width:50%;"><strong>')
  env.w(F.e(F.__('العميل:')))
  env.w('</strong> ')
  env.w(F.e(R.prop(v.customer, 'name')))
  env.w('</td>\n            <td style="width:50%;"><strong>')
  env.w(F.e(F.__('الهاتف:')))
  env.w('</strong> ')
  env.w(F.e(R.t((_t1 = R.prop(v.customer, 'phone'))) ? _t1 : '—'))
  env.w('</td>\n        </tr>\n        <tr>\n            <td><strong>')
  env.w(F.e(F.__('البريد:')))
  env.w('</strong> ')
  env.w(F.e(R.t((_t2 = R.prop(v.customer, 'email'))) ? _t2 : '—'))
  env.w('</td>\n            <td><strong>')
  env.w(F.e(F.__('نقاط الولاء:')))
  env.w('</strong> ')
  env.w(F.e(R.prop(v.customer, 'points')))
  env.w('</td>\n        </tr>\n    </table>\n\n    <h2>')
  env.w(F.e(F.__('سجل المشتريات')))
  env.w('</h2>\n    <table class="grid">\n        <tr><th>')
  env.w(F.e(F.__('الرقم')))
  env.w('</th><th>')
  env.w(F.e(F.__('التاريخ')))
  env.w('</th><th>')
  env.w(F.e(F.__('المصدر')))
  env.w('</th><th>')
  env.w(F.e(F.__('حالة الدفع')))
  env.w('</th><th>')
  env.w(F.e(F.__('القيمة')))
  env.w('</th></tr>\n        ')
  v.__empty_1 = true
  v.__currentLoopData = v.rows
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.r = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    v.__empty_1 = false
    env.w('            <tr>\n                <td>')
    env.w(F.e(R.at(v.r, 'number') ?? '—'))
    if (R.t(R.at(v.r, 'cover')) && R.at(v.r, 'kind') === 'order') {
      env.w(' <span style="color:#6b7280;">(')
      env.w(F.e(R.at(R.at(v.r, 'cover'), 'number')))
      env.w(')</span>')
    }
    env.w('</td>\n                <td dir="ltr">')
    env.w(F.e(R.at(v.r, 'date')))
    env.w('</td>\n                <td>')
    env.w(F.e(F.__(R.at(v.r, 'type'))))
    env.w('</td>\n                <td><span class="pill">')
    env.w(F.e(F.__(R.at(v.r, 'pay_state'))))
    env.w('</span></td>\n                <td style="text-align:left; font-weight:bold;">')
    if (R.t(R.at(v.r, 'cancelled'))) {
      env.w('<span style="text-decoration:line-through; color:#9ca3af;">')
      env.w(F.e(await Demo.moneyBase(R.at(v.r, 'amount'))))
      env.w('</span>')
    } else {
      env.w(F.e(await Demo.moneyBase(R.at(v.r, 'amount'))))
      if (R.cmp(R.at(v.r, 'credited') ?? 0, 0) > 0) {
        env.w('<div style="font-weight:normal; color:#b45309;">')
        env.w(F.e(F.__('إشعار دائن')))
        env.w(' −')
        env.w(F.e(await Demo.moneyBase(R.at(v.r, 'credited'))))
        env.w('</div>')
      }
      env.w(' ')
    }
    env.w('</td>\n            </tr>\n        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  if (R.t(v.__empty_1)) {
    env.w('            <tr><td colspan="5" class="empty">')
    env.w(F.e(F.__('لا مشتريات لهذا العميل بعد.')))
    env.w('</td></tr>\n        ')
  }
  env.w('    </table>\n\n    <h2>')
  env.w(F.e(F.__('الملخّص')))
  env.w(
    '</h2>\n    <table class="grid">\n        <tr style="border-top:2px solid #7c3aed;"><td style="font-weight:bold;">'
  )
  env.w(F.e(F.__('إجمالي المشتريات')))
  env.w('</td><td style="text-align:left; font-weight:bold; color:#7c3aed; font-size:14px;">')
  env.w(F.e(await Demo.moneyBase(v.totalSpent)))
  env.w('</td></tr>\n        <tr><td style="color:#6b7280;">')
  env.w(F.e(F.__('المسدَّد منها')))
  env.w('</td><td style="text-align:left; font-weight:bold;">')
  env.w(F.e(await Demo.moneyBase(v.collected)))
  env.w('</td></tr>\n        <tr><td style="color:#6b7280;">')
  env.w(F.e(F.__('المتبقّي عليها')))
  env.w('</td><td style="text-align:left; font-weight:bold;">')
  env.w(F.e(await Demo.moneyBase(v.outstanding)))
  env.w('</td></tr>\n    </table>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('foot')
  env.w('    <div class="c">')
  env.w(F.e(F.__('كشف حساب آلي عبر نظام Abad POS')))
  env.w(' — ')
  env.w(F.e(v.generatedAt))
  env.w(' — ')
  env.w(F.e(F.__('القيم بعملة')))
  env.w(' <span dir="ltr">')
  env.w(F.e(R.at(await Demo.baseCurrency(), 'code')))
  env.w('</span></div>\n')
  env.stopSection()
  env.w('\n')
  env.w(R.s(await env.render('pdf.layout', null, { ...v })))
}
