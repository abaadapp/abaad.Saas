// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  env.startSection('title', v.title)
  env.w('\n')
  env.startSection('meta')
  env.w('    <div>')
  env.w(F.e(v.branch))
  env.w('</div>\n    \n    <div><span class="k">')
  env.w(F.e(F.__('الفترة')))
  env.w(':</span> ')
  env.w(F.e(v.rangeLabel))
  env.w('</div>\n    \n    ')
  v.__currentLoopData = v.activeFilters ?? R.l()
  env.addLoop(v.__currentLoopData)
  L1: for (const [k1, v1] of R.each(v.__currentLoopData)) {
    v.label = k1
    v.value = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('        <div><span class="k">')
    env.w(F.e(v.label))
    env.w(':</span> ')
    env.w(F.e(F.__(R.s(v.value))))
    env.w('</div>\n    ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('    <div><span class="k">')
  env.w(F.e(F.__('تاريخ الإصدار')))
  env.w(':</span> <span dir="ltr">')
  env.w(F.e(v.generatedAt))
  env.w('</span></div>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('body')
  env.w('    ')
  if (!!R.t(v.note)) {
    env.w('        <p class="small">')
    env.w(F.e(v.note))
    env.w('</p>\n    ')
  }
  env.w('\n    ')
  if (R.t(F.count(v.cards))) {
    env.w('        <table class="cards"><tr>\n            ')
    v.__currentLoopData = v.cards
    env.addLoop(v.__currentLoopData)
    L2: for (const [, v2] of R.each(v.__currentLoopData)) {
      v.card = v2
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                <td>\n                    <div class="lbl">')
      env.w(F.e(R.at(v.card, 'label')))
      env.w('</div>\n                    <div class="val">')
      env.w(F.e(R.at(v.card, 'value')))
      env.w('</div>\n                </td>\n            ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('        </tr></table>\n    ')
  }
  env.w('\n    ')
  if (R.t(F.count(v.sections ?? R.l()))) {
    env.w('        \n        ')
    v.__currentLoopData = v.sections
    env.addLoop(v.__currentLoopData)
    L3: for (const [, v3] of R.each(v.__currentLoopData)) {
      v.section = v3
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('            <h2>')
      env.w(F.e(R.at(v.section, 'title')))
      env.w('</h2>\n            <table class="grid">\n                <thead><tr>')
      v.__currentLoopData = R.at(v.section, 'headings')
      env.addLoop(v.__currentLoopData)
      L4: for (const [, v4] of R.each(v.__currentLoopData)) {
        v.h = v4
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('<th>')
        env.w(F.e(v.h))
        env.w('</th>')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('</tr></thead>\n                <tbody>\n                    ')
      v.__empty_1 = true
      v.__currentLoopData = R.at(v.section, 'rows')
      env.addLoop(v.__currentLoopData)
      L5: for (const [, v5] of R.each(v.__currentLoopData)) {
        v.row = v5
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        v.__empty_1 = false
        env.w('                        <tr>')
        v.__currentLoopData = v.row
        env.addLoop(v.__currentLoopData)
        L6: for (const [, v6] of R.each(v.__currentLoopData)) {
          v.cell = v6
          env.incrementLoopIndices()
          v.loop = env.getLastLoop()
          env.w('<td>')
          env.w(F.e(v.cell))
          env.w('</td>')
        }
        env.popLoop()
        v.loop = env.getLastLoop()
        env.w('</tr>\n                    ')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      if (R.t(v.__empty_1)) {
        env.w('                        <tr><td class="empty" colspan="')
        env.w(F.e(F.max(1, F.count(R.at(v.section, 'headings')))))
        env.w('">\n                            ')
        env.w(F.e(F.__('لا بيانات في هذه الفترة')))
        env.w('\n                        </td></tr>\n                    ')
      }
      env.w('                </tbody>\n            </table>\n        ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('    ')
  } else {
    env.w('        <table class="grid">\n            <thead><tr>')
    v.__currentLoopData = v.headings
    env.addLoop(v.__currentLoopData)
    L7: for (const [, v7] of R.each(v.__currentLoopData)) {
      v.h = v7
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('<th>')
      env.w(F.e(v.h))
      env.w('</th>')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('</tr></thead>\n            <tbody>\n                ')
    v.__empty_1 = true
    v.__currentLoopData = v.rows
    env.addLoop(v.__currentLoopData)
    L8: for (const [, v8] of R.each(v.__currentLoopData)) {
      v.row = v8
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      v.__empty_1 = false
      env.w('                    <tr>')
      v.__currentLoopData = v.row
      env.addLoop(v.__currentLoopData)
      L9: for (const [, v9] of R.each(v.__currentLoopData)) {
        v.cell = v9
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('<td>')
        env.w(F.e(v.cell))
        env.w('</td>')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('</tr>\n                ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    if (R.t(v.__empty_1)) {
      env.w('                    <tr><td class="empty" colspan="')
      env.w(F.e(F.max(1, F.count(v.headings))))
      env.w('">\n                        ')
      env.w(F.e(F.__('لا بيانات في هذه الفترة')))
      env.w('\n                    </td></tr>\n                ')
    }
    env.w('            </tbody>\n        </table>\n    ')
  }
  env.w('\n    \n    ')
  if (R.t(v.truncated)) {
    env.w('        <p class="small" style="color:#9a3412">\n            ')
    env.w(
      F.e(
        F.__(
          'تُعرض :shown من :total صفًّا.',
          R.m(['shown', R.at(v.truncated, 'shown')], ['total', R.at(v.truncated, 'total')])
        )
      )
    )
    env.w('\n        </p>\n    ')
  }
  env.stopSection()
  env.w('\n')
  env.startSection('foot')
  env.w('    <div class="c">')
  env.w(F.e(F.__('صدر من نظام أبعاد')))
  env.w(' — <span dir="ltr">')
  env.w(F.e(v.generatedAt))
  env.w('</span></div>\n')
  env.stopSection()
  env.w('\n')
  env.w(R.s(await env.render('pdf.layout', null, { ...v })))
}
