// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any, _t2: any
  env.startSection('title', F.__('قائمة العملاء'))
  env.w('\n')
  env.startSection('meta')
  env.w('    <div>')
  env.w(F.e(F.__('تاريخ الإصدار:')))
  env.w(' ')
  env.w(F.e(v.generatedAt))
  env.w('</div>\n    <div>')
  env.w(F.e(F.__('العدد: :n عميل', R.m(['n', await R.call(v.customers, 'count', [])]))))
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
  env.w(F.e(F.__('الفرع')))
  env.w('</th>\n                <th style="text-align:left;">')
  env.w(F.e(F.__('النقاط')))
  env.w('</th>\n            </tr>\n        </thead>\n        <tbody>\n            ')
  v.__empty_1 = true
  v.__currentLoopData = v.customers
  env.addLoop(v.__currentLoopData)
  L1: for (const [k1, v1] of R.each(v.__currentLoopData)) {
    v.i = k1
    v.c = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    v.__empty_1 = false
    env.w('                <tr>\n                    <td>')
    env.w(F.e(R.add(v.i, 1)))
    env.w('</td>\n                    <td>')
    env.w(F.e(R.prop(v.c, 'name')))
    env.w('</td>\n                    <td dir="ltr">')
    env.w(F.e(R.t((_t1 = R.prop(v.c, 'phone'))) ? _t1 : '—'))
    env.w('</td>\n                    <td dir="ltr">')
    env.w(F.e(R.t((_t2 = R.prop(v.c, 'email'))) ? _t2 : '—'))
    env.w('</td>\n                    <td>')
    env.w(F.e(R.prop(await R.prop(v.c, 'branch'), 'name') ?? '—'))
    env.w('</td>\n                    <td style="text-align:left;">')
    env.w(F.e(R.prop(v.c, 'points')))
    env.w('</td>\n                </tr>\n            ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  if (R.t(v.__empty_1)) {
    env.w('                <tr><td colspan="6" class="empty">')
    env.w(F.e(F.__('لا يوجد عملاء.')))
    env.w('</td></tr>\n            ')
  }
  env.w('        </tbody>\n    </table>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('foot')
  env.w('    <div class="c">')
  env.w(F.e(F.__('قائمة عملاء آلية عبر نظام Abad POS')))
  env.w(' — ')
  env.w(F.e(v.generatedAt))
  env.w('</div>\n')
  env.stopSection()
  env.w('\n')
  env.w(R.s(await env.render('pdf.layout', null, { ...v })))
}
