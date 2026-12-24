// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Demo } from '../classes/Demo.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any, _t2: any
  v.business = R.m(['name', 'Abad POS'])
  env.w('\n')
  v.pbar = ($pct: any): any => F.max(1, F.min(100, R.int(F.round($pct))))
  v.maxRev = F.max(1, F.max(R.t((_t1 = R.at(v.revenueSeries, 'data'))) ? _t1 : R.l(1)))
  v.maxGrow = F.max(1, F.max(R.t((_t2 = R.at(v.growthSeries, 'data'))) ? _t2 : R.l(1)))
  env.w('\n')
  env.startSection('title', F.__('تقرير أداء المنصة'))
  env.w('\n')
  env.startSection('meta')
  env.w('    <div>')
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
      env.w('                    <td><div class="lbl">')
      env.w(F.e(F.__(R.at(v.s, 'label'))))
      env.w('</div><div class="val">')
      env.w(F.e(R.at(v.s, 'value')))
      env.w('</div></td>\n                ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('            </tr>\n        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('    </table>\n\n    \n    <h2>')
  env.w(F.e(F.__('الإيرادات الشهرية')))
  env.w(' — ')
  env.w(F.e(F.__('هذه السنة')))
  env.w('</h2>\n    <table class="grid">\n        ')
  v.__currentLoopData = R.at(v.revenueSeries, 'labels')
  env.addLoop(v.__currentLoopData)
  L3: for (const [k3, v3] of R.each(v.__currentLoopData)) {
    v.i = k3
    v.label = v3
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('            ')
    if ((R.at(R.at(v.revenueSeries, 'data'), v.i) ?? null) == null) {
      continue L3
    }
    env.w('            ')
    v.val = R.at(R.at(v.revenueSeries, 'data'), v.i)
    env.w('            <tr>\n                <td style="width:16%;">')
    env.w(F.e(F.__(v.label)))
    env.w(
      '</td>\n                <td style="width:60%;"><div class="barwrap"><div class="bar" style="width: '
    )
    env.w(F.e(v.pbar(R.div(R.num(v.val), R.num(v.maxRev)) * 100)))
    env.w(
      '%;"></div></div></td>\n                <td style="width:24%; text-align:left; font-weight:bold;">'
    )
    env.w(F.e(await Demo.moneyBase(v.val)))
    env.w('</td>\n            </tr>\n        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('    </table>\n\n    <h2>')
  env.w(F.e(F.__('نمو الشركات (تسجيلات جديدة)')))
  env.w('</h2>\n    <table class="grid">\n        ')
  v.__currentLoopData = R.at(v.growthSeries, 'labels')
  env.addLoop(v.__currentLoopData)
  L4: for (const [k4, v4] of R.each(v.__currentLoopData)) {
    v.i = k4
    v.label = v4
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('            ')
    if ((R.at(R.at(v.growthSeries, 'data'), v.i) ?? null) == null) {
      continue L4
    }
    env.w('            ')
    v.val = R.at(R.at(v.growthSeries, 'data'), v.i)
    env.w('            <tr>\n                <td style="width:16%;">')
    env.w(F.e(F.__(v.label)))
    env.w(
      '</td>\n                <td style="width:60%;"><div class="barwrap"><div class="bar bar-2" style="width: '
    )
    env.w(F.e(v.pbar(R.div(R.num(v.val), R.num(v.maxGrow)) * 100)))
    env.w(
      '%;"></div></div></td>\n                <td style="width:24%; text-align:left; font-weight:bold;">'
    )
    env.w(F.e(F.__(':n شركة', R.m(['n', v.val]))))
    env.w('</td>\n            </tr>\n        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('    </table>\n\n    <h2>')
  env.w(F.e(F.__('توزيع الشركات على الباقات')))
  env.w('</h2>\n    <table class="grid">\n        <tr><th>')
  env.w(F.e(F.__('الباقة')))
  env.w('</th><th>')
  env.w(F.e(F.__('عدد الشركات')))
  env.w('</th></tr>\n        ')
  v.__currentLoopData = R.at(v.planDistribution, 'labels')
  env.addLoop(v.__currentLoopData)
  L5: for (const [k5, v5] of R.each(v.__currentLoopData)) {
    v.i = k5
    v.label = v5
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('            <tr><td>')
    env.w(F.e(v.label))
    env.w('</td><td>')
    env.w(F.e(R.at(R.at(v.planDistribution, 'series'), v.i) ?? 0))
    env.w('</td></tr>\n        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('    </table>\n\n    <h2>')
  env.w(F.e(F.__('أعلى الشركات مبيعًا')))
  env.w('</h2>\n    <table class="grid">\n        <tr><th>')
  env.w(F.e(F.__('الشركة')))
  env.w('</th><th>')
  env.w(F.e(F.__('المدينة')))
  env.w('</th><th>')
  env.w(F.e(F.__('الباقة')))
  env.w('</th><th>')
  env.w(F.e(F.__('المبيعات')))
  env.w('</th></tr>\n        ')
  v.__currentLoopData = v.topBusinesses
  env.addLoop(v.__currentLoopData)
  L6: for (const [, v6] of R.each(v.__currentLoopData)) {
    v.b = v6
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('            <tr><td>')
    env.w(F.e(R.at(v.b, 'name')))
    env.w('</td><td>')
    env.w(F.e(R.at(v.b, 'city')))
    env.w('</td><td>')
    env.w(F.e(R.at(v.b, 'plan')))
    env.w('</td><td>')
    env.w(F.e(await Demo.moneyBase(R.at(v.b, 'sales'))))
    env.w('</td></tr>\n        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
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
