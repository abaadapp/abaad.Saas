// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any, _t2: any, _t3: any
  env.startSection('title', F.__('قائمة الموردين'))
  env.w('\n')
  env.startSection('meta')
  env.w('    <div>')
  env.w(F.e(F.__('تاريخ الإصدار:')))
  env.w(' ')
  env.w(F.e(v.generatedAt))
  env.w('</div>\n    <div>')
  env.w(F.e(F.__('العدد: :n مورّد', R.m(['n', await R.call(v.suppliers, 'count', [])]))))
  env.w('</div>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('body')
  env.w(
    '    <table class="grid">\n        <thead>\n            <tr>\n                <th style="width:4%;">#</th>\n                <th>'
  )
  env.w(F.e(F.__('الاسم')))
  env.w('</th>\n                <th>')
  env.w(F.e(F.__('الهاتف')))
  env.w('</th>\n                <th>')
  env.w(F.e(F.__('البريد')))
  env.w('</th>\n                <th>')
  env.w(F.e(F.__('مسؤول التواصل')))
  env.w('</th>\n                <th style="text-align:left;">')
  env.w(F.e(F.__('أوامر الشراء')))
  env.w('</th>\n            </tr>\n        </thead>\n        <tbody>\n            ')
  v.__empty_1 = true
  v.__currentLoopData = v.suppliers
  env.addLoop(v.__currentLoopData)
  L1: for (const [k1, v1] of R.each(v.__currentLoopData)) {
    v.i = k1
    v.s = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    v.__empty_1 = false
    env.w('                <tr>\n                    <td>')
    env.w(F.e(R.add(v.i, 1)))
    env.w('</td>\n                    <td>')
    env.w(F.e(R.prop(v.s, 'name')))
    env.w('</td>\n                    <td>')
    env.w(F.e(R.t((_t1 = R.prop(v.s, 'phone'))) ? _t1 : '—'))
    env.w('</td>\n                    <td>')
    env.w(F.e(R.t((_t2 = R.prop(v.s, 'email'))) ? _t2 : '—'))
    env.w('</td>\n                    <td>')
    env.w(F.e(R.t((_t3 = R.prop(v.s, 'contact_person'))) ? _t3 : '—'))
    env.w('</td>\n                    <td style="text-align:left;">')
    env.w(F.e(R.prop(v.s, 'purchase_orders_count')))
    env.w('</td>\n                </tr>\n            ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  if (R.t(v.__empty_1)) {
    env.w(
      '                <tr><td colspan="6" style="text-align:center; color:#9ca3af; padding:18px;">'
    )
    env.w(F.e(F.__('لا موردين بعد')))
    env.w('</td></tr>\n            ')
  }
  env.w('        </tbody>\n    </table>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('foot')
  env.w('    <div class="c">')
  env.w(F.e(F.__('صدر من نظام أبعاد')))
  env.w(' — ')
  env.w(F.e(v.generatedAt))
  env.w('</div>\n')
  env.stopSection()
  env.w('\n')
  env.w(R.s(await env.render('pdf.layout', null, { ...v })))
}
