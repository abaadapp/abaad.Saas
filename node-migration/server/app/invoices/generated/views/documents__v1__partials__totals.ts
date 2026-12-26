// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Paper } from '../classes/Paper.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any
  env.w('\n')
  v.rows = F.array_values(
    F.array_filter(v.totals ?? R.l(), ($r: any): any => F.filled(R.at($r, 'value') ?? null))
  )
  v.w = R.t(v.wide ?? false) ? R.l(6, 66, 28) : R.l(58, 18, 24)
  v.nowrap = R.t(v.wide ?? false) ? ' style="white-space:nowrap"' : ''
  env.w('\n')
  if (F.count(v.rows) > 0) {
    env.w('    <table class="totals">\n        ')
    v.__currentLoopData = v.rows
    env.addLoop(v.__currentLoopData)
    L1: for (const [, v1] of R.each(v.__currentLoopData)) {
      v.row = v1
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('            ')
      ;((_t1 = Paper.pair(R.at(v.row, 'label'))),
        (v.first = R.at(_t1, 0)),
        (v.second = R.at(_t1, 1)),
        _t1)
      env.w('            <tr class="')
      env.w(F.e(R.t(R.at(v.row, 'grand') ?? false) ? 'grand' : ''))
      env.w('">\n                <td style="width:')
      env.w(F.e(R.at(v.w, 0)))
      env.w('%"></td>\n                <td style="width:')
      env.w(F.e(R.at(v.w, 1)))
      env.w('%" class="lblcell">\n                    <span class="lbl">')
      env.w(F.e(v.first))
      env.w('</span>')
      env.w(
        R.s(
          R.t(v.wide ?? false) && v.second !== ''
            ? ' <span class="lbl2">' + F.e(v.second) + '</span>'
            : ''
        )
      )
      if (F.filled(R.at(v.row, 'hint') ?? null)) {
        env.w('&nbsp;<span class="lbl2 ltr"')
        env.w(R.s(v.nowrap))
        env.w('>')
        env.w(
          F.e(
            R.t(v.wide ?? false)
              ? F.str_replace(' ', ' ', R.s(R.at(v.row, 'hint')))
              : R.at(v.row, 'hint')
          )
        )
        env.w('</span>')
        env.w(
          R.s(
            F.filled(R.at(v.row, 'hint_date') ?? null)
              ? ' <span class="lbl2" dir="ltr" style="white-space:nowrap">' +
                  F.e(R.at(v.row, 'hint_date')) +
                  '</span>'
              : ''
          )
        )
      }
      env.w('                    ')
      if (v.second !== '' && !R.t(v.wide ?? false)) {
        env.w('                        <br><span class="lbl2">')
        env.w(F.e(v.second))
        env.w('</span>\n                    ')
      }
      env.w('                </td>\n                \n                <td style="width:')
      env.w(F.e(R.at(v.w, 2)))
      env.w('%" class="amt"><span dir="ltr">')
      env.w(F.e(R.at(v.row, 'value')))
      env.w('</span></td>\n            </tr>\n        ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('    </table>\n')
  }
}
