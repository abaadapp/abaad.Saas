// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Paper } from '../classes/Paper.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any
  env.w('\n')
  v.shown = F.array_values(
    F.array_filter(
      v.parties ?? R.l(),
      ($p: any): any => F.count(F.array_filter(R.at($p, 'lines') ?? R.l())) > 0
    )
  )
  env.w('\n')
  v.__currentLoopData = v.shown
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.party = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('    ')
    ;((_t1 = Paper.pair(R.at(v.party, 'cap'))),
      (v.first = R.at(_t1, 0)),
      (v.second = R.at(_t1, 1)),
      _t1)
    env.w('    <table class="fields">\n        <tr><td class="lbl" dir="')
    env.w(F.e(Paper.dirOf(v.first, 'ltr')))
    env.w('">')
    env.w(F.e(v.first))
    env.w('</td></tr>\n        ')
    if (v.second !== '') {
      env.w('            <tr><td class="lbl2" dir="')
      env.w(F.e(Paper.dirOf(v.second, 'ltr')))
      env.w('">')
      env.w(F.e(v.second))
      env.w('</td></tr>\n        ')
    }
    env.w('        ')
    v.__currentLoopData = F.array_values(F.array_filter(R.at(v.party, 'lines')))
    env.addLoop(v.__currentLoopData)
    L2: for (const [k2, v2] of R.each(v.__currentLoopData)) {
      v.n = k2
      v.line = v2
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('            \n            <tr><td class="')
      env.w(F.e(v.n === 0 ? 'val b' : 'val lbl2'))
      env.w(F.e(R.t(R.prop(v.loop, 'last')) ? ' f-end' : ''))
      env.w('"\n                    dir="')
      env.w(F.e(Paper.dirOf(v.line, 'ltr')))
      env.w('">')
      env.w(F.e(v.line))
      env.w('</td></tr>\n        ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('    </table>\n')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
}
