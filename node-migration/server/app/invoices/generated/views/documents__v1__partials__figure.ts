// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Paper } from '../classes/Paper.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any
  env.w('\n')
  v.money = F.trim(R.s(v.value ?? ''))
  F.preg_match('/[\\d][\\d.,]*/u', v.money, (m: any) => (v.hit = m))
  v.number = R.at(v.hit, 0) ?? v.money
  v.currency = F.trim(await F.str_replace(v.number, '', v.money))
  ;((_t1 = Paper.pair(v.label ?? 'الإجمالي')),
    (v.first = R.at(_t1, 0)),
    (v.second = R.at(_t1, 1)),
    _t1)
  v.stamp = F.trim(R.s(v.status ?? ''))
  env.w('\n')
  if (v.money !== '') {
    env.w('    <table class="fields fieldsend figwrap">\n        <tr><td class="lbl">')
    env.w(F.e(v.first))
    env.w('</td></tr>\n        ')
    if (v.second !== '') {
      env.w('            <tr><td class="lbl2" dir="')
      env.w(F.e(Paper.dirOf(v.second, 'ltr')))
      env.w('">')
      env.w(F.e(v.second))
      env.w('</td></tr>\n        ')
    }
    env.w('        \n        <tr>\n            <td class="fig">')
    env.w(F.e(v.number))
    if (v.currency !== '') {
      env.w(' <span class="fig-cur">')
      env.w(F.e(v.currency))
      env.w('</span>')
    }
    env.w('</td>\n        </tr>\n        \n        ')
    if (v.stamp !== '') {
      env.w('            <tr><td class="stamp">')
      env.w(F.e(v.stamp))
      env.w('</td></tr>\n        ')
    }
    env.w('    </table>\n')
  }
}
