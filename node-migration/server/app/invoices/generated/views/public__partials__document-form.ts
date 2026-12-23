// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any, _t2: any
  env.w('\n')
  v.blank = '______'
  v.value = ($p: any): any =>
    (R.at($p, 'by') ?? '') === 'team'
      ? (R.at(v.team, R.at($p, 'k')) ?? null)
      : (R.at(v.answers, R.at($p, 'k')) ?? null)
  v.__currentLoopData = R.at(v.form, 'sections')
  env.addLoop(v.__currentLoopData)
  L1: for (const [k1, v1] of R.each(v.__currentLoopData)) {
    v.si = k1
    v.section = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('    ')
    v.after = !!R.t(R.at(v.section, 'after'))
    env.w('    <div class="pad rule form-section" data-section="')
    env.w(F.e(v.si))
    env.w('">\n        <h2><span class="n">')
    env.w(F.e(v.next()))
    env.w(' —</span> ')
    env.w(F.e(R.at(v.section, 'title')))
    env.w('</h2>\n        ')
    if (R.t(v.after)) {
      env.w(
        '            <div class="after">يُعبّأ هذا القسم بعد تنفيذ الخدمة · Completed on delivery</div>\n        '
      )
    }
    env.w('        ')
    v.__currentLoopData = R.at(v.section, 'parts')
    env.addLoop(v.__currentLoopData)
    L2: for (const [k2, v2] of R.each(v.__currentLoopData)) {
      v.pi = k2
      v.p = v2
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('            ')
      v.kind = R.at(v.p, 'kind')
      v.live = R.t(v.open) && !R.t(v.after) && (R.at(v.p, 'by') ?? '') === 'client'
      v.v = R.t(v.after) || !(R.at(v.p, 'k') != null) ? null : v.value(v.p)
      env.w('            ')
      _t1 = v.kind
      L3: switch (true) {
        case R.eq(_t1, 'p'):
          env.w('                    <p class="para">')
          env.w(F.e(R.at(v.p, 'text')))
          env.w('</p>\n                    ')
          break L3
          env.w('                ')
        case R.eq(_t1, 'list'):
          env.w('                    <ul class="items">')
          v.__currentLoopData = R.at(v.p, 'items')
          env.addLoop(v.__currentLoopData)
          L4: for (const [, v4] of R.each(v.__currentLoopData)) {
            v.it = v4
            env.incrementLoopIndices()
            v.loop = env.getLastLoop()
            env.w('<li>')
            env.w(F.e(v.it))
            env.w('</li>')
          }
          env.popLoop()
          v.loop = env.getLastLoop()
          env.w('</ul>\n                    ')
          break L3
          env.w('                ')
        case R.eq(_t1, 'note'):
          env.w('                    <div class="note">')
          env.w(F.e(R.at(v.p, 'text')))
          env.w('</div>\n                    ')
          break L3
          env.w('                ')
        case R.eq(_t1, 'cols'):
          env.w('                    <div class="cols">\n                        ')
          v.__currentLoopData = R.at(v.p, 'cols')
          env.addLoop(v.__currentLoopData)
          L5: for (const [, v5] of R.each(v.__currentLoopData)) {
            v.col = v5
            env.incrementLoopIndices()
            v.loop = env.getLastLoop()
            env.w('                            <div class="col">\n                                ')
            if (R.t(R.at(v.col, 'head') ?? '')) {
              env.w('<div class="col-head">')
              env.w(F.e(R.at(v.col, 'head')))
              env.w('</div>')
            }
            env.w('                                <ul class="items">')
            v.__currentLoopData = R.at(v.col, 'items')
            env.addLoop(v.__currentLoopData)
            L6: for (const [, v6] of R.each(v.__currentLoopData)) {
              v.it = v6
              env.incrementLoopIndices()
              v.loop = env.getLastLoop()
              env.w('<li>')
              env.w(F.e(v.it))
              env.w('</li>')
            }
            env.popLoop()
            v.loop = env.getLastLoop()
            env.w('</ul>\n                            </div>\n                        ')
          }
          env.popLoop()
          v.loop = env.getLastLoop()
          env.w('                    </div>\n                    ')
          break L3
          env.w('                ')
        case R.eq(_t1, 'amount'):
          env.w('                    ')
          if (R.prop(v.doc, 'amount') != null) {
            env.w(
              '                        <div class="plan" style="margin:8px 0">\n                            <div class="name">'
            )
            env.w(F.e(R.t((_t2 = R.prop(v.doc, 'amount_label'))) ? _t2 : R.at(v.p, 'label')))
            env.w('</div>\n                            <div class="price"><span class="ltr">')
            env.w(F.e(F.number_format(R.num(R.prop(v.doc, 'amount')), 3)))
            env.w(
              '</span> <small>ر.ع</small></div>\n                        </div>\n                    '
            )
          }
          env.w('                    ')
          break L3
          env.w('                ')
        case R.eq(_t1, 'field'):
          env.w('                    <label class="f form-field">\n                        ')
          env.w(F.e(R.at(v.p, 'label')))
          if (!!R.t(R.at(v.p, 'req')) && R.t(v.live)) {
            env.w('<span class="req"> *</span>')
          }
          env.w('                        ')
          if (R.t(v.live)) {
            env.w('                            <input class="t" name="answers[')
            env.w(F.e(R.at(v.p, 'k')))
            env.w(']" value="')
            env.w(F.e(v.v))
            env.w('" type="')
            env.w(
              F.e(
                F.in_array(
                  R.at(v.p, 'type') ?? 'text',
                  R.l('tel', 'email', 'date', 'number', 'time')
                )
                  ? R.at(v.p, 'type')
                  : 'text'
              )
            )
            env.w('"\n                                   dir="')
            env.w(F.e(R.at(v.p, 'dir') ?? 'rtl'))
            env.w('" placeholder="')
            env.w(F.e(R.at(v.p, 'ph') ?? ''))
            env.w('" maxlength="500" autocomplete="off" ')
            if (!!R.t(R.at(v.p, 'req'))) {
              env.w(' required ')
            }
            env.w('>\n                        ')
          } else {
            env.w('                            <div class="ro" dir="')
            env.w(F.e(R.at(v.p, 'dir') ?? 'rtl'))
            env.w('">')
            env.w(F.e((v.v ?? '') !== '' ? v.v : v.blank))
            env.w('</div>\n                        ')
          }
          env.w('                    </label>\n                    ')
          break L3
          env.w('                ')
        case R.eq(_t1, 'checks'):
          env.w('                    <div class="checks">\n                        ')
          if (R.t(R.at(v.p, 'head') ?? '')) {
            env.w('<div class="col-head">')
            env.w(F.e(R.at(v.p, 'head')))
            env.w('</div>')
          }
          env.w('                        ')
          v.__currentLoopData = R.at(v.p, 'items')
          env.addLoop(v.__currentLoopData)
          L7: for (const [k7, v7] of R.each(v.__currentLoopData)) {
            v.i = k7
            v.it = v7
            env.incrementLoopIndices()
            v.loop = env.getLastLoop()
            env.w('                            ')
            v.on = F.in_array(v.i, F.array_map('intval', R.arr(v.v ?? R.l())), true)
            env.w(
              '                            <label class="check">\n                                '
            )
            if (R.t(v.live)) {
              env.w('                                    <input type="checkbox" name="answers[')
              env.w(F.e(R.at(v.p, 'k')))
              env.w('][]" value="')
              env.w(F.e(v.i))
              env.w('" ')
              if (R.t(v.on)) {
                env.w('checked')
              }
              env.w('>\n                                ')
            } else {
              env.w('                                    <span class="box">')
              env.w(F.e(R.t(v.on) ? '✓' : ''))
              env.w('</span>\n                                ')
            }
            env.w('                                <span>')
            env.w(F.e(v.it))
            env.w('</span>\n                            </label>\n                        ')
          }
          env.popLoop()
          v.loop = env.getLastLoop()
          env.w('                    </div>\n                    ')
          break L3
          env.w('                ')
        case R.eq(_t1, 'table'):
          env.w(
            '                    <div class="grid-wrap">\n                        <table class="grid">\n                            <thead><tr>'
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
          env.w('</tr></thead>\n                            <tbody>\n                            ')
          v.__currentLoopData = R.at(v.p, 'rows')
          env.addLoop(v.__currentLoopData)
          L9: for (const [k9, v9] of R.each(v.__currentLoopData)) {
            v.r = k9
            v.rowLabel = v9
            env.incrementLoopIndices()
            v.loop = env.getLastLoop()
            env.w(
              '                                <tr>\n                                    <td class="row-label">'
            )
            env.w(F.e(v.rowLabel))
            env.w('</td>\n                                    ')
            v.__currentLoopData = R.at(v.p, 'types')
            env.addLoop(v.__currentLoopData)
            L10: for (const [k10, v10] of R.each(v.__currentLoopData)) {
              v.c = k10
              v.type = v10
              env.incrementLoopIndices()
              v.loop = env.getLastLoop()
              env.w('                                        ')
              v.cell = R.s(R.at(R.at(R.arr(v.v ?? R.l()), v.r), v.c) ?? '')
              env.w(
                '                                        <td>\n                                            '
              )
              if (R.t(v.live) && v.type === 'check') {
                env.w(
                  '                                                <input type="checkbox" name="answers['
                )
                env.w(F.e(R.at(v.p, 'k')))
                env.w('][')
                env.w(F.e(v.r))
                env.w('][')
                env.w(F.e(v.c))
                env.w(']" value="1" ')
                if (v.cell === '1') {
                  env.w('checked')
                }
                env.w('>\n                                            ')
              } else if (R.t(v.live) && v.type === 'pick') {
                env.w('                                                <select name="answers[')
                env.w(F.e(R.at(v.p, 'k')))
                env.w('][')
                env.w(F.e(v.r))
                env.w('][')
                env.w(F.e(v.c))
                env.w(
                  ']" class="t">\n                                                    <option value=""></option>\n                                                    '
                )
                v.__currentLoopData = R.at(v.p, 'picks')
                env.addLoop(v.__currentLoopData)
                L11: for (const [, v11] of R.each(v.__currentLoopData)) {
                  v.pick = v11
                  env.incrementLoopIndices()
                  v.loop = env.getLastLoop()
                  env.w('<option value="')
                  env.w(F.e(v.pick))
                  env.w('" ')
                  if (R.same(v.cell, v.pick)) {
                    env.w('selected')
                  }
                  env.w('>')
                  env.w(F.e(v.pick))
                  env.w('</option>')
                }
                env.popLoop()
                v.loop = env.getLastLoop()
                env.w(
                  '                                                </select>\n                                            '
                )
              } else if (R.t(v.live)) {
                env.w(
                  '                                                <input class="t" name="answers['
                )
                env.w(F.e(R.at(v.p, 'k')))
                env.w('][')
                env.w(F.e(v.r))
                env.w('][')
                env.w(F.e(v.c))
                env.w(']" value="')
                env.w(F.e(v.cell))
                env.w('" placeholder="')
                env.w(F.e(R.at(R.at(v.p, 'ph'), v.c) ?? ''))
                env.w(
                  '" maxlength="200" autocomplete="off">\n                                            '
                )
              } else if (v.type === 'check') {
                env.w('                                                ')
                env.w(F.e(v.cell === '1' ? '✓' : ''))
                env.w('\n                                            ')
              } else {
                env.w('                                                ')
                env.w(F.e(v.cell !== '' ? v.cell : ''))
                env.w('\n                                            ')
              }
              env.w(
                '                                        </td>\n                                    '
              )
            }
            env.popLoop()
            v.loop = env.getLastLoop()
            env.w('                                </tr>\n                            ')
          }
          env.popLoop()
          v.loop = env.getLastLoop()
          env.w(
            '                            </tbody>\n                        </table>\n                    </div>\n                    '
          )
          break L3
          env.w('                ')
        case R.eq(_t1, 'yesno'):
          env.w('                    <div class="yesno">\n                        <span>')
          env.w(F.e(R.at(v.p, 'label')))
          env.w(':</span>\n                        ')
          v.__currentLoopData = R.m(['yes', 'نعم'], ['no', 'لا'])
          env.addLoop(v.__currentLoopData)
          L12: for (const [k12, v12] of R.each(v.__currentLoopData)) {
            v.opt = k12
            v.optLabel = v12
            env.incrementLoopIndices()
            v.loop = env.getLastLoop()
            env.w(
              '                            <label class="check">\n                                '
            )
            if (R.t(v.live)) {
              env.w('                                    <input type="radio" name="answers[')
              env.w(F.e(R.at(v.p, 'k')))
              env.w(']" value="')
              env.w(F.e(v.opt))
              env.w('" ')
              if (R.same(v.v, v.opt)) {
                env.w('checked')
              }
              env.w('>\n                                ')
            } else {
              env.w('                                    <span class="box">')
              env.w(F.e(R.same(v.v, v.opt) ? '✓' : ''))
              env.w('</span>\n                                ')
            }
            env.w('                                <span>')
            env.w(F.e(v.optLabel))
            env.w('</span>\n                            </label>\n                        ')
          }
          env.popLoop()
          v.loop = env.getLastLoop()
          env.w('                    </div>\n                    ')
          break L3
          env.w('            ')
      }
      env.w('        ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('    </div>\n')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
}
