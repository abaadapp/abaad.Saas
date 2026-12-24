// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime.js'

export default async function (env: any, v: any): Promise<void> {
  env.w('<li class="row" data-key="')
  env.w(F.e(R.at(v.row, 'key')))
  env.w(
    '" data-testid="portal-row">\n    <div class="who">\n        <strong class="num" data-testid="portal-number">'
  )
  env.w(F.e(R.at(v.row, 'number')))
  env.w('</strong>\n        <span class="muted sm">')
  env.w(F.e(v.t(R.at(v.row, 'what'))))
  if (R.t(R.at(v.row, 'cover'))) {
    env.w(' · ')
    env.w(F.e(v.t('cover')))
    env.w(' <span class="num">')
    env.w(F.e(R.at(R.at(v.row, 'cover'), 'number')))
    env.w('</span>')
  }
  env.w('</span>\n    </div>\n    <div class="when sm muted"><span class="num">')
  env.w(F.e(R.at(v.row, 'date')))
  env.w('</span>')
  if (R.t(R.at(v.row, 'time'))) {
    env.w(' <span class="num">')
    env.w(F.e(R.at(v.row, 'time')))
    env.w('</span>')
  }
  env.w('</div>\n    <div class="sum">\n        <strong>')
  env.w(F.e(R.at(v.row, 'amount')))
  env.w('</strong>\n        ')
  if (R.t(R.at(v.row, 'credited'))) {
    env.w('<span class="muted sm">')
    env.w(F.e(v.t('credited')))
    env.w(' −')
    env.w(F.e(R.at(v.row, 'credited')))
    env.w('</span>')
  }
  env.w('    </div>\n    <span class="state ')
  env.w(F.e(R.at(v.row, 'state')))
  env.w('" data-testid="portal-state">')
  env.w(F.e(v.t('state.' + R.s(R.at(v.row, 'state')))))
  env.w('</span>\n    <div class="acts">\n        <a class="btn sm" href="')
  env.w(F.e(F.route('my.paper', R.l(R.at(v.row, 'kind'), R.at(v.row, 'id')), false)))
  env.w('" data-testid="portal-view">')
  env.w(F.e(v.t('view')))
  env.w('</a>\n        <a class="btn sm text" href="')
  env.w(
    F.e(
      F.route(
        'my.paper.pdf',
        R.m([R.NEXT, R.at(v.row, 'kind')], [R.NEXT, R.at(v.row, 'id')], ['download', 1]),
        false
      )
    )
  )
  env.w('" data-testid="portal-pdf">PDF</a>\n        ')
  if (R.t(R.at(v.row, 'cover'))) {
    env.w('            <a class="btn sm text" href="')
    env.w(F.e(F.route('my.paper', R.l('invoice', R.at(R.at(v.row, 'cover'), 'id')), false)))
    env.w('" data-testid="portal-cover"><span class="num">')
    env.w(F.e(R.at(R.at(v.row, 'cover'), 'number')))
    env.w('</span></a>\n        ')
  }
  env.w('    </div>\n</li>\n')
}
