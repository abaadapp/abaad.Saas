// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Paper } from '../classes/Paper.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any
  env.w('\n')
  v.panels = F.array_values(
    F.array_filter(
      v.panels ?? R.l(),
      ($p: any): any =>
        F.filled(R.at($p, 'text') ?? null) || F.count(F.array_filter(R.at($p, 'rows') ?? R.l())) > 0
    )
  )
  v.hasCode =
    (v.eInvoice ?? '') !== '' || (v.paperUrl ?? '') !== '' || (v.googleReview ?? '') !== ''
  env.w('\n')
  if (R.t(v.hasCode)) {
    env.w('    ')
    env.startPush('closezone')
    env.w('        ')
    env.w(
      R.s(
        await env.render(
          'documents.v1.partials.qr',
          R.m(
            ['compact', true],
            ['align', R.t(Paper.rtl()) ? 'right' : 'left'],
            ['size', v.qrSize ?? 0.6]
          ),
          { ...v }
        )
      )
    )
    env.w('    ')
    env.stopPush()
  }
  env.w('\n')
  if (F.count(v.panels) > 0) {
    env.w('    <table class="stack" style="margin-top:')
    env.w(F.e(F.round(12, 2)))
    env.w('pt">\n        ')
    v.__currentLoopData = v.panels
    env.addLoop(v.__currentLoopData)
    L1: for (const [, v1] of R.each(v.__currentLoopData)) {
      v.panel = v1
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('            ')
      ;((_t1 = Paper.pair(R.at(v.panel, 'cap'))),
        (v.first = R.at(_t1, 0)),
        (v.second = R.at(_t1, 1)),
        _t1)
      env.w('            <tr><td class="cap lbl">')
      env.w(F.e(v.first))
      env.w('</td></tr>\n            ')
      if (v.second !== '') {
        env.w('                <tr><td class="cap lbl2" dir="')
        env.w(F.e(Paper.dirOf(v.second, 'ltr')))
        env.w('">')
        env.w(F.e(v.second))
        env.w('</td></tr>\n            ')
      }
      env.w('            <tr><td>\n                ')
      if (F.filled(R.at(v.panel, 'text') ?? null)) {
        env.w('                    <div class="bidi" dir="')
        env.w(F.e(Paper.dirOf(R.at(v.panel, 'text'))))
        env.w('">')
        env.w(F.e(R.at(v.panel, 'text')))
        env.w('</div>\n                ')
      }
      env.w('                ')
      if (F.count(F.array_filter(R.at(v.panel, 'rows') ?? R.l())) > 0) {
        env.w(
          '                    <table style="width:100%; border-collapse:collapse">\n                        '
        )
        v.__currentLoopData = F.array_filter(R.at(v.panel, 'rows'))
        env.addLoop(v.__currentLoopData)
        L2: for (const [, v2] of R.each(v.__currentLoopData)) {
          v.row = v2
          env.incrementLoopIndices()
          v.loop = env.getLastLoop()
          env.w(
            '                            <tr>\n                                <td class="lbl2" style="width:30%; border:none; padding:1.5pt 0">'
          )
          env.w(F.e(R.at(v.row, 'label')))
          env.w(
            '</td>\n                                <td style="border:none; padding:1.5pt 0">\n                                    '
          )
          if (R.t(R.at(v.row, 'ltr') ?? false)) {
            env.w('                                        <span class="ltr b">')
            env.w(F.e(R.at(v.row, 'value')))
            env.w('</span>\n                                    ')
          } else {
            env.w('                                        ')
            env.w(F.e(R.at(v.row, 'value')))
            env.w('\n                                    ')
          }
          env.w(
            '                                </td>\n                            </tr>\n                        '
          )
        }
        env.popLoop()
        v.loop = env.getLastLoop()
        env.w('                    </table>\n                ')
      }
      env.w('            </td></tr>\n        ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('    </table>\n')
  }
}
