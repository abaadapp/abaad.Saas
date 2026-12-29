// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Paper } from '../classes/Paper.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  v.issuerCap = 'البائع'
  v.cols = R.add(R.add(3, R.t(v.showDiscount) ? 1 : 0), R.t(v.showTax) ? 1 : 0)
  env.w('\n\n')
  env.startSection('type', R.t(v.final) ? 'فاتورة' : 'فاتورة مبدئية')
  env.startSection('number', R.at(v.doc, 'number'))
  env.w('\n')
  env.startSection('parties')
  env.w('    ')
  env.w(
    R.s(
      await env.render(
        'documents.v1.partials.parties',
        R.m(['parties', R.l(R.m(['cap', 'العميل'], ['lines', v.partyLines]))]),
        { ...v }
      )
    )
  )
  env.stopSection()
  env.w('\n')
  env.startSection('figure')
  env.w('    ')
  env.w(
    R.s(
      await env.render(
        'documents.v1.partials.figure',
        R.m(['label', v.figureLabel], ['value', v.figureValue], ['status', v.statusLabel]),
        { ...v }
      )
    )
  )
  env.stopSection()
  env.w('\n')
  env.startSection('body')
  env.w('    ')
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
  env.w('    <table class="items">\n        <thead>\n            <tr>\n                <th>')
  env.w(R.s(v.h('البيان')))
  env.w('</th>\n                <th style="width:13%" class="num">')
  env.w(R.s(v.h('الكمية')))
  env.w('</th>\n                <th style="width:16%" class="amt">')
  env.w(R.s(v.h('سعر الوحدة')))
  env.w('</th>\n                ')
  if (R.t(v.showDiscount)) {
    env.w('<th style="width:13%" class="amt">')
    env.w(R.s(v.h('الخصم')))
    env.w('</th>')
  }
  env.w('                ')
  if (R.t(v.showTax)) {
    env.w('<th style="width:13%" class="amt">')
    env.w(R.s(v.h('الضريبة')))
    env.w('</th>')
  }
  env.w('                <th style="width:19%" class="amt">')
  env.w(R.s(v.h('المبلغ')))
  env.w('</th>\n            </tr>\n        </thead>\n        <tbody>\n            ')
  v.__empty_1 = true
  v.__currentLoopData = v.rows
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.row = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    v.__empty_1 = false
    env.w('                <tr>\n                    <td class="bidi item"><div class="bidi" dir="')
    env.w(F.e(Paper.dirOf(R.at(v.row, 'name'))))
    env.w('">')
    env.w(F.e(R.at(v.row, 'name')))
    env.w('</div></td>\n                    <td class="num">')
    env.w(F.e(R.at(v.row, 'quantity')))
    env.w('</td>\n                    <td class="amt"><span dir="ltr">')
    env.w(F.e(v.amount(R.at(v.row, 'unit'))))
    env.w('</span></td>\n                    ')
    if (R.t(v.showDiscount)) {
      env.w('<td class="amt"><span dir="ltr">')
      env.w(F.e(v.amount(R.at(v.row, 'discount'))))
      env.w('</span></td>')
    }
    env.w('                    ')
    if (R.t(v.showTax)) {
      env.w('<td class="amt"><span dir="ltr">')
      env.w(F.e(v.amount(R.at(v.row, 'tax'))))
      env.w('</span></td>')
    }
    env.w('                    <td class="amt"><span dir="ltr">')
    env.w(F.e(v.amount(R.at(v.row, 'total'))))
    env.w('</span></td>\n                </tr>\n            ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  if (R.t(v.__empty_1)) {
    env.w('                <tr><td class="empty" colspan="')
    env.w(F.e(v.cols))
    env.w('">')
    env.w(F.e(F.__('لا بنود في هذا المستند')))
    env.w('</td></tr>\n            ')
  }
  env.w('        </tbody>\n    </table>\n\n    ')
  env.w(R.s(await env.render('documents.v1.partials.totals', R.m(['totals', v.totals]), { ...v })))
  // عنوانُ اللوحة لا يبقى أسفلَ صفحةٍ ونصُّه في التي بعدها. هنا وحدَه: ورقةُ التجّار المشتركةُ لا تُمسّ
  env.w(
    '<style>table.stack tr:has(> td.cap) { break-after: avoid; } table.stack td { orphans: 3; widows: 3; }</style>'
  )
  env.w('\n    ')
  env.w(
    R.s(
      await env.render(
        'documents.v1.partials.close',
        R.m(['panels', v.panels], ['paperUrl', v.paperUrl ?? '']),
        { ...v }
      )
    )
  )
  env.w('\n    \n    ')
  if (F.trim(R.s(v.footerNote ?? '')) !== '') {
    env.w(
      '        <div class="foot" style="margin-top: 0; padding-top: 0.5mm; line-height: 1.1; font-size: 7.5pt">'
    )
    env.w(F.e(v.footerNote))
    env.w('</div>\n    ')
  }
  env.stopSection()
  env.w('\n')
  env.w(R.s(await env.render('documents.v1.layout', null, { ...v })))
}
