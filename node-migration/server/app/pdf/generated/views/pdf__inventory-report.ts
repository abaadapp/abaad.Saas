// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Demo } from '../classes/Demo.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  env.startSection('title', F.__('جرد المخزون'))
  env.w('\n')
  env.startSection('meta')
  env.w('    <div>')
  env.w(F.e(v.branch))
  env.w('</div>\n    <div>')
  env.w(F.e(F.__('تاريخ الإصدار')))
  env.w(': ')
  env.w(F.e(v.generatedAt))
  env.w('</div>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('body')
  env.w('    ')
  v.low = await R.call(R.call(F.collect(v.inventory), 'where', ['status', 'منخفض']), 'count', [])
  v.out = await R.call(
    R.call(F.collect(v.inventory), 'where', ['status', 'نفد المخزون']),
    'count',
    []
  )
  v.stockValue = await R.call(F.collect(v.inventory), 'sum', ['value'])
  env.w(
    '\n    <table class="cards">\n        <tr>\n            <td>\n                \n                    <div class="lbl">'
  )
  env.w(F.e(F.__('عدد الأصناف')))
  env.w('</div>\n                    <div class="val">')
  env.w(F.e(F.count(v.inventory)))
  env.w(
    '</div>\n                </td>\n            <td>\n                \n                    <div class="lbl">'
  )
  env.w(F.e(F.__('منخفض')))
  env.w('</div>\n                    <div class="val">')
  env.w(F.e(v.low))
  env.w(
    '</div>\n                </td>\n            <td>\n                \n                    <div class="lbl">'
  )
  env.w(F.e(F.__('نفد المخزون')))
  env.w('</div>\n                    <div class="val">')
  env.w(F.e(v.out))
  env.w(
    '</div>\n                </td>\n        </tr>\n    </table>\n\n    <table class="cards" style="margin-top:6px;">\n        <tr>\n            <td style="width:100%;">\n                \n                    <div class="lbl">'
  )
  env.w(F.e(F.__('قيمة المخزون')))
  env.w('</div>\n                    <div class="val">')
  env.w(F.e(await Demo.moneyBase(v.stockValue)))
  env.w('</div>\n                </td>\n        </tr>\n    </table>\n\n    <h2>')
  env.w(F.e(F.__('الأصناف')))
  env.w(' (')
  env.w(F.e(F.count(v.inventory)))
  env.w(')</h2>\n    <table class="grid">\n        <tr>\n            <th>')
  env.w(F.e(F.__('المنتج')))
  env.w('</th>\n            <th>SKU</th>\n            <th>')
  env.w(F.e(F.__('الكمية الحالية')))
  env.w('</th>\n            <th>')
  env.w(F.e(F.__('الحد الأدنى')))
  env.w('</th>\n            <th>')
  env.w(F.e(F.__('القيمة')))
  env.w('</th>\n            <th>')
  env.w(F.e(F.__('حالة المخزون')))
  env.w('</th>\n            <th>')
  env.w(F.e(F.__('آخر تحديث')))
  env.w('</th>\n        </tr>\n        ')
  v.__currentLoopData = v.inventory
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.i = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('            <tr class="')
    env.w(
      F.e(
        R.int(R.at(v.i, 'qty')) <= 0
          ? 'out'
          : R.int(R.at(v.i, 'qty')) <= R.int(R.at(v.i, 'min'))
            ? 'low'
            : ''
      )
    )
    env.w('">\n                <td>')
    env.w(F.e(R.at(v.i, 'name')))
    env.w('</td>\n                <td>')
    env.w(F.e(R.at(v.i, 'sku')))
    env.w('</td>\n                <td>')
    env.w(F.e(R.at(v.i, 'qty')))
    env.w('</td>\n                <td>')
    env.w(F.e(R.at(v.i, 'min')))
    env.w('</td>\n                <td>')
    env.w(F.e(await Demo.moneyBase(R.at(v.i, 'value'))))
    env.w('</td>\n                <td>')
    env.w(F.e(F.__(R.at(v.i, 'status'))))
    env.w('</td>\n                <td>')
    env.w(F.e(R.at(v.i, 'updated')))
    env.w('</td>\n            </tr>\n        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('    </table>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('foot')
  env.w('    <div class="c">')
  env.w(F.e(F.__('تم إنشاء هذا التقرير آليًا من نظام Abad POS')))
  env.w(' — ')
  env.w(F.e(v.generatedAt))
  env.w('</div>\n')
  env.stopSection()
  env.w('\n')
  env.w(R.s(await env.render('pdf.layout', null, { ...v })))
}
