// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Paper } from '../classes/Paper.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any
  env.w('\n')
  v.rows = F.array_values(
    F.array_filter(v.fields ?? R.l(), ($f: any): any => F.filled(R.at($f, 'value') ?? null))
  )
  v.end = (v.align ?? 'start') === 'end'
  env.w('\n')
  if (F.count(v.rows) > 0) {
    env.w('    <table class="fields')
    env.w(F.e(R.t(v.end) ? ' fieldsend' : ''))
    env.w('">\n        ')
    v.__currentLoopData = v.rows
    env.addLoop(v.__currentLoopData)
    L1: for (const [, v1] of R.each(v.__currentLoopData)) {
      v.field = v1
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('            ')
      ;((_t1 = Paper.pair(R.at(v.field, 'label'))),
        (v.first = R.at(_t1, 0)),
        (v.second = R.at(_t1, 1)),
        _t1)
      env.w('            <tr><td class="lbl" dir="')
      env.w(F.e(Paper.dirOf(v.first, 'ltr')))
      env.w('">')
      env.w(F.e(v.first))
      env.w('</td></tr>\n            ')
      if (v.second !== '') {
        env.w('                \n                <tr><td class="lbl2" dir="')
        env.w(F.e(Paper.dirOf(v.second, 'ltr')))
        env.w('">')
        env.w(F.e(v.second))
        env.w('</td></tr>\n            ')
      }
      env.w('            \n            <tr><td class="val')
      env.w(F.e(R.t(R.prop(v.loop, 'last')) ? '' : ' f-end'))
      env.w('"\n                    dir="')
      env.w(F.e(Paper.dirOf(R.s(R.at(v.field, 'value')), 'ltr')))
      env.w('">')
      env.w(F.e(R.at(v.field, 'value')))
      env.w('</td></tr>\n        ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('    </table>\n')
  }
}
