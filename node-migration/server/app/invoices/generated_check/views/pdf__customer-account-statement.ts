// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Demo } from '../classes/Demo.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any
  env.startSection('title', F.__('كشف حساب'))
  env.w('\n')
  env.startSection('meta')
  env.w('    <div>')
  env.w(F.e(F.__('العميل:')))
  env.w(' ')
  env.w(F.e(R.t((_t1 = R.prop(v.customer, 'legal_name'))) ? _t1 : R.prop(v.customer, 'name')))
  env.w('</div>\n    <div>')
  env.w(F.e(F.__('المدة:')))
  env.w(' <span dir="ltr">')
  env.w(F.e(v.from))
  env.w(' — ')
  env.w(F.e(v.to))
  env.w('</span></div>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('body')
  env.w('    <table class="grid">\n        <thead>\n            <tr>\n                <th>')
  env.w(F.e(F.__('التاريخ')))
  env.w('</th>\n                <th>')
  env.w(F.e(F.__('البيان')))
  env.w('</th>\n                <th>')
  env.w(F.e(F.__('المرجع')))
  env.w('</th>\n                <th class="num">')
  env.w(F.e(F.__('مدين')))
  env.w('</th>\n                <th class="num">')
  env.w(F.e(F.__('دائن')))
  env.w('</th>\n                <th class="num">')
  env.w(F.e(F.__('الرصيد')))
  env.w(
    '</th>\n            </tr>\n        </thead>\n        <tbody>\n            \n            <tr>\n                <td colspan="5"><strong>'
  )
  env.w(F.e(F.__('رصيد ما قبل المدة')))
  env.w('</strong></td>\n                <td class="num"><strong>')
  env.w(F.e(await Demo.amountBase(R.at(v.statement, 'opening'))))
  env.w('</strong></td>\n            </tr>\n            ')
  v.__empty_1 = true
  v.__currentLoopData = R.at(v.statement, 'rows')
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.row = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    v.__empty_1 = false
    env.w('                <tr>\n                    <td dir="ltr">')
    env.w(F.e(R.at(v.row, 'at') ?? '—'))
    env.w('</td>\n                    <td>')
    env.w(F.e(R.at(v.row, 'kind')))
    env.w('</td>\n                    <td dir="ltr">')
    env.w(F.e(R.at(v.row, 'ref')))
    env.w('</td>\n                    <td class="num">')
    env.w(
      F.e(R.cmp(R.at(v.row, 'debit'), 0) > 0 ? await Demo.amountBase(R.at(v.row, 'debit')) : '—')
    )
    env.w('</td>\n                    <td class="num">')
    env.w(
      F.e(R.cmp(R.at(v.row, 'credit'), 0) > 0 ? await Demo.amountBase(R.at(v.row, 'credit')) : '—')
    )
    env.w('</td>\n                    <td class="num">')
    env.w(F.e(await Demo.amountBase(R.at(v.row, 'balance'))))
    env.w('</td>\n                </tr>\n            ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  if (R.t(v.__empty_1)) {
    env.w('                <tr><td colspan="6" class="empty">')
    env.w(F.e(F.__('لا حركة في هذه المدة')))
    env.w('</td></tr>\n            ')
  }
  env.w('        </tbody>\n        <tfoot>\n            <tr>\n                <td colspan="5">')
  env.w(F.e(F.__('الرصيد المستحق')))
  env.w('</td>\n                <td class="num">')
  env.w(F.e(await Demo.amountBase(R.at(v.statement, 'closing'))))
  env.w('</td>\n            </tr>\n        </tfoot>\n    </table>\n')
  env.stopSection()
  env.w('\n')
  env.w(R.s(await env.render('pdf.layout', null, { ...v })))
}
