// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Demo } from '../classes/Demo.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any
  v.bar = ($pct: any): any => F.max(1, F.min(100, R.int(F.round($pct))))
  v.maxSales = F.max(
    1,
    F.max(
      R.t((_t1 = F.array_filter(R.at(v.salesSeries, 'data'), ($v: any): any => $v != null)))
        ? _t1
        : R.l(1)
    )
  )
  env.w('\n')
  env.startSection('title', F.__('تقرير المبيعات'))
  env.w('\n')
  env.startSection('meta')
  env.w('    <div>')
  env.w(F.e(v.branch))
  env.w('</div>\n    \n    <div>')
  env.w(F.e(F.__('القناة:')))
  env.w(' ')
  env.w(F.e(v.channel))
  env.w('</div>\n    \n    ')
  if (!!R.t(v.scope)) {
    env.w('        <div>')
    env.w(F.e(F.__('نطاق التقرير:')))
    env.w(' ')
    env.w(F.e(v.scope))
    env.w('</div>\n    ')
  }
  env.w('    \n    <div>')
  env.w(F.e(F.__('الفترة:')))
  env.w(' ')
  env.w(F.e(v.rangeLabel ?? '—'))
  env.w('</div>\n    <div>')
  env.w(F.e(F.__('تاريخ الإصدار:')))
  env.w(' ')
  env.w(F.e(v.generatedAt))
  env.w('</div>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('body')
  env.w('    <h2>')
  env.w(F.e(F.__('الملخّص العام')))
  env.w('</h2>\n    <table class="cards">\n        ')
  v.__currentLoopData = F.array_chunk(v.stats, 4)
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.chunk = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('            <tr>\n                ')
    v.__currentLoopData = v.chunk
    env.addLoop(v.__currentLoopData)
    L2: for (const [, v2] of R.each(v.__currentLoopData)) {
      v.s = v2
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                    \n                    <td><div class="lbl">')
      env.w(F.e(R.at(v.s, 'label')))
      env.w('</div><div class="val">')
      env.w(
        F.e(R.t(R.at(v.s, 'money')) ? await Demo.moneyBase(R.at(v.s, 'value')) : R.at(v.s, 'value'))
      )
      env.w('</div></td>\n                ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('            </tr>\n        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('    </table>\n\n    <h2>')
  env.w(F.e(F.__('حركة المبيعات')))
  env.w(' — ')
  env.w(F.e(v.rangeLabel ?? ''))
  env.w('</h2>\n    <table class="grid">\n        ')
  v.__currentLoopData = R.at(v.salesSeries, 'full') ?? R.at(v.salesSeries, 'labels')
  env.addLoop(v.__currentLoopData)
  L3: for (const [k3, v3] of R.each(v.__currentLoopData)) {
    v.i = k3
    v.label = v3
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('            \n            ')
    if ((R.at(R.at(v.salesSeries, 'data'), v.i) ?? null) == null) {
      continue L3
    }
    env.w('            ')
    v.val = R.at(R.at(v.salesSeries, 'data'), v.i) ?? 0
    env.w('            <tr>\n                <td style="width:20%;">')
    env.w(F.e(F.__(v.label)))
    env.w(
      '</td>\n                <td style="width:48%;"><div class="barwrap"><div class="bar" style="width: '
    )
    env.w(F.e(v.bar(R.div(R.num(v.val), R.num(v.maxSales)) * 100)))
    env.w(
      '%;"></div></div></td>\n                \n                <td style="width:12%; text-align:center;" class="muted">'
    )
    env.w(F.e(R.at(R.at(v.salesSeries, 'counts'), v.i) ?? 0))
    env.w('</td>\n                <td style="width:20%; text-align:left; font-weight:bold;">')
    env.w(F.e(await Demo.moneyBase(v.val)))
    env.w('</td>\n            </tr>\n        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('    </table>\n\n    <h2>')
  env.w(F.e(F.__('توزيع وسائل الدفع')))
  env.w('</h2>\n    <table class="grid">\n        \n        ')
  if (v.payments == null) {
    env.w('            <tr><td class="empty">')
    env.w(F.e(F.__('لا يُنسب إلى بوتيك: الدفع يُسجَّل على الطلب كاملًا.')))
    env.w('</td></tr>\n        ')
  } else {
    env.w('        <tr><th>')
    env.w(F.e(F.__('الوسيلة')))
    env.w('</th><th>')
    env.w(F.e(F.__('عدد العمليات')))
    env.w('</th><th>')
    env.w(F.e(F.__('الإجمالي')))
    env.w('</th><th style="width:30%;">')
    env.w(F.e(F.__('النسبة')))
    env.w('</th></tr>\n        ')
    v.__currentLoopData = v.payments
    env.addLoop(v.__currentLoopData)
    L4: for (const [, v4] of R.each(v.__currentLoopData)) {
      v.p = v4
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('            <tr>\n                <td>')
      env.w(F.e(F.__(R.at(v.p, 'name'))))
      env.w('</td>\n                <td>')
      env.w(F.e(R.at(v.p, 'count')))
      env.w('</td>\n                <td>')
      env.w(F.e(await Demo.moneyBase(R.at(v.p, 'total'))))
      env.w('</td>\n                <td><div class="barwrap"><div class="bar bar-2" style="width: ')
      env.w(F.e(v.bar(R.at(v.p, 'percent'))))
      env.w('%;"></div></div>\n                    <span class="muted">')
      env.w(F.e(R.at(v.p, 'percent')))
      env.w('%</span></td>\n            </tr>\n        ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('        ')
  }
  env.w('    </table>\n\n    \n    <h2>')
  env.w(F.e(F.__('الأكثر مبيعًا')))
  env.w('</h2>\n    <table class="grid">\n        <tr><th>')
  env.w(F.e(F.__('المنتج')))
  env.w('</th><th>')
  env.w(F.e(F.__('القسم')))
  env.w('</th><th>')
  env.w(F.e(F.__('المُباع')))
  env.w('</th><th>')
  env.w(F.e(F.__('الإيراد')))
  env.w('</th><th>')
  env.w(F.e(F.__('النسبة')))
  env.w('</th></tr>\n        ')
  v.__empty_1 = true
  v.__currentLoopData = v.topProducts
  env.addLoop(v.__currentLoopData)
  L5: for (const [, v5] of R.each(v.__currentLoopData)) {
    v.p = v5
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    v.__empty_1 = false
    env.w('            <tr><td>')
    env.w(F.e(R.at(v.p, 'name')))
    env.w('</td><td>')
    env.w(F.e(R.at(v.p, 'cat')))
    env.w('</td><td>')
    env.w(F.e(F.__(':n وحدة', R.m(['n', R.at(v.p, 'sold')]))))
    env.w('</td><td>')
    env.w(F.e(await Demo.moneyBase(R.at(v.p, 'revenue'))))
    env.w('</td><td>')
    env.w(F.e(R.at(v.p, 'pct')))
    env.w('</td></tr>\n        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  if (R.t(v.__empty_1)) {
    env.w('            <tr><td colspan="5" class="empty">')
    env.w(F.e(F.__('لا توجد بيانات مبيعات بعد')))
    env.w('</td></tr>\n        ')
  }
  env.w('    </table>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('foot')
  env.w('    <div class="c">')
  env.w(F.e(F.__('تم إنشاء هذا التقرير آليًا عبر نظام Abad POS')))
  env.w(' — ')
  env.w(F.e(v.generatedAt))
  env.w('</div>\n')
  env.stopSection()
  env.w('\n')
  env.w(R.s(await env.render('pdf.layout', null, { ...v })))
}
