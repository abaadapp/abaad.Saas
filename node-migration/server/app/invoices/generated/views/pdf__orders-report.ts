// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Demo } from '../classes/Demo.js'
import { AllSalesList } from '../classes/AllSalesList.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  env.startSection('title', F.__('تقرير الطلبات'))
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
    '    \n    <table class="cards">\n        <tr>\n            <td>\n                \n                    <div class="lbl">'
  )
  env.w(F.e(F.__('عدد الطلبات')))
  env.w('</div>\n                    <div class="val">')
  env.w(F.e(v.ordersCount))
  env.w(
    '</div>\n                </td>\n            <td>\n                \n                    <div class="lbl">'
  )
  env.w(F.e(R.t(v.links) ? F.__('إجمالي المبيعات') : F.__('إجمالي القيمة')))
  env.w('</div>\n                    <div class="val">')
  env.w(F.e(await Demo.moneyBase(v.total)))
  env.w('</div>\n                </td>\n            ')
  if (R.t(v.links)) {
    env.w('                <td>\n                    <div class="lbl">')
    env.w(F.e(F.__('مجموع التحصيلات عبر روابط الدفع (ليس من المبيعات)')))
    env.w('</div>\n                    <div class="val">')
    env.w(F.e(await Demo.moneyBase(R.at(v.links, 'amount'))))
    env.w(' (')
    env.w(F.e(R.at(v.links, 'count')))
    env.w(')</div>\n                </td>\n            ')
  }
  env.w('        </tr>\n    </table>\n\n    <h2>')
  env.w(F.e(R.t(v.links) ? F.__('الطلبات وتحصيلات روابط الدفع') : F.__('الطلبات')))
  env.w(' (')
  env.w(F.e(F.count(v.rows)))
  env.w(')</h2>\n    <table class="grid">\n        <tr>\n            <th>')
  env.w(F.e(R.t(v.links) ? F.__('رقم الطلب أو السند') : F.__('رقم الطلب')))
  env.w('</th>\n            <th>')
  env.w(F.e(F.__('العميل')))
  env.w('</th>\n            ')
  if (R.t(v.links)) {
    env.w('                <th>')
    env.w(F.e(F.__('المصدر')))
    env.w('</th>\n            ')
  }
  env.w('            <th>')
  env.w(F.e(F.__('الموظف')))
  env.w('</th>\n            <th>')
  env.w(F.e(F.__('الفرع')))
  env.w('</th>\n            <th>')
  env.w(F.e(F.__('المنتجات')))
  env.w('</th>\n            <th>')
  env.w(F.e(F.__('الإجمالي')))
  env.w('</th>\n            ')
  if (R.t(v.links)) {
    env.w('                <th>')
    env.w(F.e(F.__('المحصّل عبر رابط دفع')))
    env.w('</th>\n            ')
  }
  env.w('            <th>')
  env.w(F.e(F.__('الدفع')))
  env.w('</th>\n            <th>')
  env.w(F.e(F.__('الحالة')))
  env.w('</th>\n            <th>')
  env.w(F.e(F.__('التاريخ')))
  env.w('</th>\n            <th>')
  env.w(F.e(F.__('التسليم / الاستلام')))
  env.w('</th>\n        </tr>\n        ')
  v.__currentLoopData = v.rows
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.o = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('            ')
    if ((R.at(v.o, 'kind') ?? 'order') === 'link') {
      env.w('                <tr>\n                    <td>')
      env.w(F.e(R.at(v.o, 'id')))
      env.w('<br>Paymob · ')
      env.w(F.e(R.at(v.o, 'reference')))
      env.w('</td>\n                    <td>')
      env.w(F.e(R.at(v.o, 'customer')))
      env.w('</td>\n                    <td>')
      env.w(F.e(F.__('رابط دفع')))
      env.w(' — ')
      env.w(F.e(R.at(R.at(v.o, 'invoice'), 'number') ?? F.__(R.at(v.o, 'type'))))
      env.w('</td>\n                    \n                    <td>')
      env.w(F.e(R.at(v.o, 'creator') ?? '—'))
      env.w('</td>\n                    <td>')
      env.w(F.e(AllSalesList.branchCell(v.o)))
      env.w('</td>\n                    <td>')
      env.w(F.e(R.at(R.at(v.o, 'products'), 'label') ?? F.__('لا توجد منتجات مرتبطة')))
      env.w('</td>\n                    <td>—</td>\n                    <td>')
      env.w(F.e(await Demo.moneyBase(R.at(v.o, 'amount'))))
      env.w('</td>\n                    <td>Paymob</td>\n                    <td>')
      env.w(
        F.e(R.t(R.at(v.o, 'review')) ? F.__('مدفوع — يحتاج مراجعة') : F.__(R.at(v.o, 'status')))
      )
      env.w('</td>\n                    <td>')
      env.w(F.e(R.at(v.o, 'date')))
      env.w('</td>\n                    <td>')
      env.w(F.e(AllSalesList.handoverCell(v.o)))
      env.w('</td>\n                </tr>\n            ')
    } else {
      env.w('                <tr>\n                    <td>')
      env.w(F.e(R.at(v.o, 'id')))
      env.w('</td>\n                    <td>')
      env.w(F.e(R.at(v.o, 'customer')))
      env.w('</td>\n                    ')
      if (R.t(v.links)) {
        env.w('                        <td>')
        env.w(F.e(F.__(R.at(v.o, 'channel_label'))))
        env.w('</td>\n                    ')
      }
      env.w('                    \n                    <td>')
      env.w(F.e(R.at(v.o, 'employee')))
      if (!!R.t(R.at(v.o, 'confirmation'))) {
        env.w('<br>')
        env.w(F.e(R.at(R.at(v.o, 'confirmation'), 'label')))
      }
      env.w('</td>\n                    <td>')
      env.w(F.e(R.at(v.o, 'branch')))
      env.w('</td>\n                    <td>')
      env.w(F.e(R.at(R.at(v.o, 'products'), 'label') ?? R.at(v.o, 'items_count')))
      if (!!R.t(R.at(R.at(v.o, 'products'), 'addons_label'))) {
        env.w('<br>')
        env.w(F.e(R.at(R.at(v.o, 'products'), 'addons_label')))
      }
      env.w('</td>\n                    <td>')
      env.w(F.e(await Demo.moneyBase(R.at(v.o, 'total'))))
      env.w('</td>\n                    ')
      if (R.t(v.links)) {
        env.w('                        <td>—</td>\n                    ')
      }
      env.w('                    <td>')
      env.w(F.e(F.__(R.at(v.o, 'payment'))))
      env.w('</td>\n                    <td>')
      env.w(F.e(F.__(R.at(v.o, 'status'))))
      env.w('</td>\n                    <td>')
      env.w(F.e(R.at(v.o, 'date')))
      env.w('</td>\n                    <td>')
      env.w(F.e(R.at(R.at(v.o, 'handover'), 'label') ?? '—'))
      if (!!R.t(R.at(v.o, 'late'))) {
        env.w('<br>')
        env.w(F.e(F.__('متأخّر')))
      }
      env.w('</td>\n                </tr>\n            ')
    }
    env.w('        ')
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
