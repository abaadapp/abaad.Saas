// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  env.w(
    '\n    \n    <table class="items" data-after-documents>\n        <thead>\n            <tr>\n                <th>'
  )
  env.w(R.s(v.h('المستند اللاحق')))
  env.w('</th>\n                <th style="width:16%">')
  env.w(R.s(v.h('التاريخ')))
  env.w('</th>\n                <th>')
  env.w(R.s(v.h('السبب')))
  env.w('</th>\n                <th style="width:18%" class="amt">')
  env.w(R.s(v.h('المبلغ')))
  env.w('</th>\n            </tr>\n        </thead>\n        <tbody>\n            ')
  v.__currentLoopData = R.at(v.after, 'notes')
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.n = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('                <tr>\n                    <td class="bidi"><span dir="ltr">')
    env.w(F.e(R.at(v.n, 'number')))
    env.w('</span> — ')
    env.w(F.e(R.at(v.n, 'kind')))
    env.w('</td>\n                    <td>')
    env.w(F.e(R.at(v.n, 'date')))
    env.w('</td>\n                    <td class="bidi">')
    env.w(F.e(R.at(v.n, 'reason')))
    env.w('</td>\n                    <td class="amt"><span dir="ltr">− ')
    env.w(F.e(v.amount(R.at(v.n, 'amount'))))
    env.w('</span></td>\n                </tr>\n            ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('        </tbody>\n    </table>\n')
}
