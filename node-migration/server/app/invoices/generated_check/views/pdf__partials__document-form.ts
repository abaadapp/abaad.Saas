// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any, _t2: any
  env.w('\n')
  v.blank = '______________'
  v.team = R.prop(v.doc, 'team') ?? R.l()
  v.answers = R.prop(v.doc, 'answers') ?? R.l()
  v.__currentLoopData = R.at(R.prop(v.doc, 'form'), 'sections')
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.section = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('    ')
    v.after = !!R.t(R.at(v.section, 'after'))
    env.w('    <h2>')
    env.w(F.e(F.str_pad(R.s((v.sectionNo = R.num(v.sectionNo) + 1) - 1), 2, '0', 0)))
    env.w(' — ')
    env.w(F.e(R.at(v.section, 'title')))
    env.w('</h2>\n    ')
    if (R.t(v.after)) {
      env.w('        <div class="muted small" style="margin-bottom:4pt">')
      env.w(F.e(F.__('يُعبّأ هذا القسم بعد تنفيذ الخدمة')))
      env.w('</div>\n    ')
    }
    env.w('    ')
    v.__currentLoopData = R.at(v.section, 'parts')
    env.addLoop(v.__currentLoopData)
    L2: for (const [, v2] of R.each(v.__currentLoopData)) {
      v.p = v2
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('        ')
      v.v = R.t(v.after)
        ? null
        : (R.at(v.p, 'by') ?? '') === 'team'
          ? (R.at(v.team, R.at(v.p, 'k')) ?? null)
          : (R.at(v.answers, R.at(v.p, 'k') ?? '') ?? null)
      env.w('        ')
      _t1 = R.at(v.p, 'kind')
      L3: switch (true) {
        case R.eq(_t1, 'p'):
          env.w('                <div style="margin-bottom:4pt">')
          env.w(F.e(R.at(v.p, 'text')))
          env.w('</div>\n                ')
          break L3
          env.w('            ')
        case R.eq(_t1, 'list'):
          env.w(
            '                <table class="grid" style="margin-bottom:4pt">\n                    '
          )
          v.__currentLoopData = R.at(v.p, 'items')
          env.addLoop(v.__currentLoopData)
          L4: for (const [, v4] of R.each(v.__currentLoopData)) {
            v.it = v4
            env.incrementLoopIndices()
            v.loop = env.getLastLoop()
            env.w(
              '                        <tr><td style="width:4%; vertical-align:top" class="muted">•</td><td>'
            )
            env.w(F.e(v.it))
            env.w('</td></tr>\n                    ')
          }
          env.popLoop()
          v.loop = env.getLastLoop()
          env.w('                </table>\n                ')
          break L3
          env.w('            ')
        case R.eq(_t1, 'note'):
          env.w('                <div class="note small">')
          env.w(F.e(R.at(v.p, 'text')))
          env.w('</div>\n                ')
          break L3
          env.w('            ')
        case R.eq(_t1, 'cols'):
          env.w(
            '                <table class="grid" style="margin-bottom:4pt">\n                    <tr>\n                        '
          )
          v.__currentLoopData = R.at(v.p, 'cols')
          env.addLoop(v.__currentLoopData)
          L5: for (const [, v5] of R.each(v.__currentLoopData)) {
            v.col = v5
            env.incrementLoopIndices()
            v.loop = env.getLastLoop()
            env.w('                            <td style="vertical-align:top; width:')
            env.w(F.e(F.floor(R.div(100, R.num(F.max(1, F.count(R.at(v.p, 'cols'))))))))
            env.w('%">\n                                ')
            if (R.t(R.at(v.col, 'head') ?? '')) {
              env.w('<div class="b">')
              env.w(F.e(R.at(v.col, 'head')))
              env.w('</div>')
            }
            env.w('                                ')
            v.__currentLoopData = R.at(v.col, 'items')
            env.addLoop(v.__currentLoopData)
            L6: for (const [, v6] of R.each(v.__currentLoopData)) {
              v.it = v6
              env.incrementLoopIndices()
              v.loop = env.getLastLoop()
              env.w('<div class="small">• ')
              env.w(F.e(v.it))
              env.w('</div>')
            }
            env.popLoop()
            v.loop = env.getLastLoop()
            env.w('                            </td>\n                        ')
          }
          env.popLoop()
          v.loop = env.getLastLoop()
          env.w('                    </tr>\n                </table>\n                ')
          break L3
          env.w('            ')
        case R.eq(_t1, 'amount'):
          env.w('                ')
          if (R.prop(v.doc, 'amount') != null) {
            env.w(
              '                    <table class="grid" style="margin-bottom:4pt">\n                        <tr>\n                            <td class="b">'
            )
            env.w(F.e(R.t((_t2 = R.prop(v.doc, 'amount_label'))) ? _t2 : R.at(v.p, 'label')))
            env.w(
              '</td>\n                            <td class="amt" style="width:30%"><span dir="ltr">'
            )
            env.w(F.e(F.number_format(R.num(R.prop(v.doc, 'amount')), 3)))
            env.w('</span> ')
            env.w(F.e(F.__('ر.ع')))
            env.w(
              '</td>\n                        </tr>\n                    </table>\n                '
            )
          }
          env.w('                ')
          break L3
          env.w('            ')
        case R.eq(_t1, 'field'):
          env.w(
            '                <table class="grid">\n                    <tr>\n                        <td style="width:40%" class="muted small">'
          )
          env.w(F.e(R.at(v.p, 'label')))
          env.w('</td>\n                        <td ')
          if ((R.at(v.p, 'dir') ?? '') === 'ltr') {
            env.w(' dir="ltr" ')
          }
          env.w('>')
          env.w(F.e((v.v ?? '') !== '' ? v.v : v.blank))
          env.w('</td>\n                    </tr>\n                </table>\n                ')
          break L3
          env.w('            ')
        case R.eq(_t1, 'checks'):
          env.w(
            '                <table class="grid" style="margin-bottom:4pt">\n                    '
          )
          if (R.t(R.at(v.p, 'head') ?? '')) {
            env.w('<tr><td colspan="2" class="b">')
            env.w(F.e(R.at(v.p, 'head')))
            env.w('</td></tr>')
          }
          env.w('                    ')
          v.__currentLoopData = R.at(v.p, 'items')
          env.addLoop(v.__currentLoopData)
          L7: for (const [k7, v7] of R.each(v.__currentLoopData)) {
            v.i = k7
            v.it = v7
            env.incrementLoopIndices()
            v.loop = env.getLastLoop()
            env.w(
              '                        <tr>\n                            <td style="width:6%; text-align:center">'
            )
            env.w(
              F.e(F.in_array(v.i, F.array_map('intval', R.arr(v.v ?? R.l())), true) ? '☑' : '☐')
            )
            env.w('</td>\n                            <td>')
            env.w(F.e(v.it))
            env.w('</td>\n                        </tr>\n                    ')
          }
          env.popLoop()
          v.loop = env.getLastLoop()
          env.w('                </table>\n                ')
          break L3
          env.w('            ')
        case R.eq(_t1, 'table'):
          env.w(
            '                <table class="grid" style="margin-bottom:4pt">\n                    <thead><tr>'
          )
          v.__currentLoopData = R.at(v.p, 'head')
          env.addLoop(v.__currentLoopData)
          L8: for (const [, v8] of R.each(v.__currentLoopData)) {
            v.h = v8
            env.incrementLoopIndices()
            v.loop = env.getLastLoop()
            env.w('<th>')
            env.w(F.e(v.h))
            env.w('</th>')
          }
          env.popLoop()
          v.loop = env.getLastLoop()
          env.w('</tr></thead>\n                    <tbody>\n                        ')
          v.__currentLoopData = R.at(v.p, 'rows')
          env.addLoop(v.__currentLoopData)
          L9: for (const [k9, v9] of R.each(v.__currentLoopData)) {
            v.r = k9
            v.rowLabel = v9
            env.incrementLoopIndices()
            v.loop = env.getLastLoop()
            env.w('                            <tr>\n                                <td>')
            env.w(F.e(v.rowLabel))
            env.w('</td>\n                                ')
            v.__currentLoopData = R.at(v.p, 'types')
            env.addLoop(v.__currentLoopData)
            L10: for (const [k10, v10] of R.each(v.__currentLoopData)) {
              v.c = k10
              v.type = v10
              env.incrementLoopIndices()
              v.loop = env.getLastLoop()
              env.w('                                    ')
              v.cell = R.s(R.at(R.at(R.arr(v.v ?? R.l()), v.r), v.c) ?? '')
              env.w('                                    <td>')
              env.w(F.e(v.type === 'check' ? (v.cell === '1' ? '☑' : '☐') : v.cell))
              env.w('</td>\n                                ')
            }
            env.popLoop()
            v.loop = env.getLastLoop()
            env.w('                            </tr>\n                        ')
          }
          env.popLoop()
          v.loop = env.getLastLoop()
          env.w('                    </tbody>\n                </table>\n                ')
          break L3
          env.w('            ')
        case R.eq(_t1, 'yesno'):
          env.w('                <div class="small" style="margin:4pt 0">')
          env.w(F.e(R.at(v.p, 'label')))
          env.w(':\n                    ')
          env.w(F.e(v.v === 'yes' ? '☑' : '☐'))
          env.w(' ')
          env.w(F.e(F.__('نعم')))
          env.w(' &nbsp; ')
          env.w(F.e(v.v === 'no' ? '☑' : '☐'))
          env.w(' ')
          env.w(F.e(F.__('لا')))
          env.w('</div>\n                ')
          break L3
          env.w('        ')
      }
      env.w('    ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
  }
  env.popLoop()
  v.loop = env.getLastLoop()
}
