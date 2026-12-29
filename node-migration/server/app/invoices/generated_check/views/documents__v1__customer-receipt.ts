// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Paper } from '../classes/Paper.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  v.show = ($k: any, $default: any = true): any => {
    $k = R.s($k)
    $default = R.t($default)
    return R.t(R.at(v.tpl, $k) ?? $default)
  }
  v.headerNote = F.trim(R.s(R.at(v.tpl, 'header') ?? ''))
  v.vatNumber = R.t(v.show('show_vat_no')) ? (v.vatNumber ?? '') : ''
  v.issuerCap = 'المستلِم'
  env.w('\n')
  env.startSection('type', 'سند قبض')
  env.startSection('number', R.at(v.doc, 'number'))
  env.w('\n')
  env.startSection('parties')
  env.w('    ')
  env.w(
    R.s(
      await env.render('documents.v1.partials.parties', R.m(['parties', R.at(v.doc, 'parties')]), {
        ...v,
      })
    )
  )
  env.stopSection()
  env.w('\n')
  v.metaCells = F.array_merge(
    R.l(R.m(['label', 'رقم السند'], ['value', R.at(v.doc, 'number')])),
    R.t(v.show('show_datetime'))
      ? (R.at(v.doc, 'meta') ?? R.l())
      : F.array_values(
          F.array_filter(
            R.at(v.doc, 'meta') ?? R.l(),
            ($c: any): any => (R.at($c, 'label') ?? '') !== 'تاريخ القبض'
          )
        )
  )
  env.w('\n')
  env.startSection('figure')
  env.w('    \n    ')
  env.w(
    R.s(
      await env.render(
        'documents.v1.partials.figure',
        R.m(
          ['label', 'المبلغ المستلم'],
          [
            'value',
            R.at(
              R.call(F.collect(R.at(v.doc, 'totals')), 'firstWhere', ['grand', true]),
              'value'
            ) ?? '',
          ],
          ['status', R.at(v.doc, 'status') ?? '']
        ),
        { ...v }
      )
    )
  )
  env.stopSection()
  env.w('\n')
  env.startSection('body')
  env.w('    \n    ')
  if (F.count(R.at(v.doc, 'items')) > 0) {
    env.w('        <table class="items">\n            <thead>\n                ')
    v.h = ($k: any): any => {
      let _t1c1: any
      $k = R.s($k)
      ;((_t1c1 = Paper.pair($k)), (v.a = R.at(_t1c1, 0)), (v.b = R.at(_t1c1, 1)), _t1c1)
      return (
        '<span class="lbl">' +
        F.e(v.a) +
        '</span>' +
        R.s(v.b !== '' ? '<br><span class="lbl2">' + F.e(v.b) + '</span>' : '')
      )
    }
    env.w('                <tr>\n                    <th>')
    env.w(R.s(v.h('سُدِّد من')))
    env.w('</th>\n                    <th style="width:30%" class="amt">')
    env.w(R.s(v.h('المبلغ')))
    env.w(
      '</th>\n                </tr>\n            </thead>\n            <tbody>\n                '
    )
    v.__currentLoopData = R.at(v.doc, 'items')
    env.addLoop(v.__currentLoopData)
    L1: for (const [k1, v1] of R.each(v.__currentLoopData)) {
      v.i = k1
      v.item = v1
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w(
        '                    \n                    <tr>\n                        <td class="bidi item" dir="'
      )
      env.w(F.e(Paper.dirOf(R.at(v.item, 'name'))))
      env.w('">\n                            ')
      env.w(F.e(R.at(v.item, 'name')))
      env.w('\n                            ')
      if (F.filled(R.at(v.item, 'note') ?? null)) {
        env.w('                                <div class="bidi lbl2">')
        env.w(F.e(R.at(v.item, 'note')))
        env.w('</div>\n                            ')
      }
      env.w(
        '                        </td>\n                        \n                        <td class="amt"><span dir="ltr">'
      )
      env.w(F.e(R.at(v.item, 'total')))
      env.w('</span></td>\n                    </tr>\n                ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('            </tbody>\n        </table>\n    ')
  }
  env.w('\n    ')
  env.w(
    R.s(
      await env.render('documents.v1.partials.totals', R.m(['totals', R.at(v.doc, 'totals')]), {
        ...v,
      })
    )
  )
  env.w('\n    ')
  env.w(
    R.s(
      await env.render(
        'documents.v1.partials.close',
        R.m([
          'panels',
          R.l(
            F.count(R.at(v.doc, 'items')) === 0
              ? R.m(
                  ['cap', 'عن هذه الورقة'],
                  ['text', F.__('لم يُخصَّص هذا المبلغُ لفاتورةٍ بعد — وهو رصيدٌ للجهة عند المتجر.')]
                )
              : R.l(),
            R.t(v.show('show_notes'))
              ? R.m(['cap', 'ملاحظات'], ['text', R.at(v.doc, 'notes')])
              : R.l()
          ),
        ]),
        { ...v }
      )
    )
  )
  env.w('\n    ')
  if (R.t(v.show('show_signature'))) {
    env.w(
      '        <table class="sign sm">\n            <tr>\n                <td class="space" colspan="3"></td>\n            </tr>\n            <tr>\n                <td class="box">'
    )
    env.w(F.e(F.__('توقيع الدافع')))
    env.w('</td>\n                <td class="gap"></td>\n                <td class="box">')
    env.w(F.e(F.__('توقيع المستلِم')))
    env.w('</td>\n            </tr>\n        </table>\n    ')
  }
  env.stopSection()
  env.w('\n')
  if (F.trim(R.s(R.at(v.tpl, 'footer') ?? '')) !== '') {
    env.w('    ')
    env.startSection('foot')
    env.w('        ')
    v.__currentLoopData = F.preg_split('/\\r\\n|\\r|\\n/', R.at(v.tpl, 'footer'))
    env.addLoop(v.__currentLoopData)
    L2: for (const [, v2] of R.each(v.__currentLoopData)) {
      v.l = v2
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('            <div>')
      env.w(F.e(v.l))
      env.w('</div>\n        ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('    ')
    env.stopSection()
  }
  env.w('\n')
  env.w(R.s(await env.render('documents.v1.layout', null, { ...v })))
}
