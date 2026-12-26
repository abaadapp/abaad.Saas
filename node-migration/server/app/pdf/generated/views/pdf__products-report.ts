// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Demo } from '../classes/Demo.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  env.startSection('title', F.__('تقرير المنتجات'))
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
  env.w(
    '    <table class="cards">\n        <tr>\n            <td>\n                \n                    <div class="lbl">'
  )
  env.w(F.e(F.__('عدد المنتجات')))
  env.w('</div>\n                    <div class="val">')
  env.w(F.e(F.count(v.products)))
  env.w(
    '</div>\n                </td>\n            <td>\n                \n                    <div class="lbl">'
  )
  env.w(F.e(F.__('قيمة المخزون')))
  env.w('</div>\n                    <div class="val">')
  env.w(
    F.e(
      await Demo.moneyBase(
        F.array_sum(
          F.array_map(
            ($p: any): any => R.num(R.at($p, 'cost')) * R.int(R.at($p, 'qty')),
            v.products
          )
        )
      )
    )
  )
  env.w('</div>\n                </td>\n        </tr>\n    </table>\n\n    <h2>')
  env.w(F.e(F.__('المنتجات')))
  env.w(' (')
  env.w(F.e(F.count(v.products)))
  env.w(')</h2>\n    <table class="grid">\n        <tr>\n            <th>')
  env.w(F.e(F.__('الاسم')))
  env.w('</th>\n            <th>')
  env.w(F.e(F.__('القسم')))
  env.w('</th>\n            <th>SKU</th>\n            <th>')
  env.w(F.e(F.__('السعر')))
  env.w('</th>\n            <th>')
  env.w(F.e(F.__('الكمية')))
  env.w('</th>\n            <th>')
  env.w(F.e(F.__('حالة المخزون')))
  env.w('</th>\n            <th>')
  env.w(F.e(F.__('الحالة')))
  env.w('</th>\n        </tr>\n        ')
  v.__currentLoopData = v.products
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.p = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('            <tr>\n                <td>')
    env.w(F.e(R.at(v.p, 'name')))
    env.w('</td>\n                <td>')
    env.w(F.e(R.at(v.p, 'cat')))
    env.w('</td>\n                <td>')
    env.w(F.e(R.at(v.p, 'sku')))
    env.w('</td>\n                <td>')
    env.w(F.e(await Demo.moneyBase(R.at(v.p, 'price'))))
    env.w('</td>\n                <td>')
    env.w(F.e(R.at(v.p, 'qty')))
    env.w('</td>\n                <td>')
    env.w(F.e(F.__(R.at(v.p, 'stock_status'))))
    env.w('</td>\n                <td>')
    env.w(F.e(R.t(R.at(v.p, 'active')) ? F.__('مفعّل') : F.__('معطّل')))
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
