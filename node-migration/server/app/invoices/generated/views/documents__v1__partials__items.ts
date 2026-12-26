// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Paper } from '../classes/Paper.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  env.w('\n')
  v.items = v.items ?? R.l()
  v.prices = R.t(v.showPrices ?? true)
  v.ordered = R.t(v.showOrdered ?? false)
  v.cols = R.add(R.add(2, R.t(v.ordered) ? 1 : 0), R.t(v.prices) ? 2 : 0)
  v.head = ($key: any): any => {
    let _t1c1: any
    $key = R.s($key)
    ;((_t1c1 = Paper.pair($key)), (v.a = R.at(_t1c1, 0)), (v.b = R.at(_t1c1, 1)), _t1c1)
    return (
      '<span class="lbl">' +
      F.e(v.a) +
      '</span>' +
      R.s(v.b !== '' ? '<br><span class="lbl2">' + F.e(v.b) + '</span>' : '')
    )
  }
  env.w('\n<table class="items">\n    <thead>\n        <tr>\n            <th>')
  env.w(R.s(v.head(v.itemsLabel ?? 'البيان')))
  env.w('</th>\n            ')
  if (R.t(v.ordered)) {
    env.w('                <th style="width:14%" class="num">')
    env.w(R.s(v.head('المطلوبة')))
    env.w('</th>\n                <th style="width:14%" class="num">')
    env.w(R.s(v.head('المستلمة')))
    env.w('</th>\n            ')
  } else {
    env.w('                \n                <th style="width:')
    env.w(F.e(R.t(v.prices) ? 16 : 26))
    env.w('%" class="num">')
    env.w(R.s(v.head(v.qtyLabel ?? 'الكمية')))
    env.w('</th>\n            ')
  }
  env.w('            ')
  if (R.t(v.prices)) {
    env.w('                <th style="width:18%" class="amt">')
    env.w(R.s(v.head(v.unitLabel ?? 'السعر')))
    env.w('</th>\n                <th style="width:24%" class="amt">')
    env.w(R.s(v.head(v.totalLabel ?? 'المبلغ')))
    env.w('</th>\n            ')
  }
  env.w('        </tr>\n    </thead>\n    <tbody>\n        ')
  v.__empty_1 = true
  v.__currentLoopData = v.items
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.item = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    v.__empty_1 = false
    env.w('            <tr>\n                \n                <td class="bidi item" dir="')
    env.w(F.e(Paper.dirOf(R.at(v.item, 'name'))))
    env.w('">\n                    ')
    env.w(F.e(R.at(v.item, 'name')))
    env.w('\n                    ')
    if (F.filled(R.at(v.item, 'note') ?? null)) {
      env.w('                        \n                        ')
      if (F.filled(R.at(v.item, 'note_cap') ?? null)) {
        env.w('                            <div class="lbl2">')
        env.w(F.e(F.__(R.at(v.item, 'note_cap'))))
        env.w(': <span class="bidi" dir="')
        env.w(F.e(Paper.dirOf(R.at(v.item, 'note'))))
        env.w('">')
        env.w(F.e(R.at(v.item, 'note')))
        env.w('</span></div>\n                        ')
      } else {
        env.w('                            <div dir="')
        env.w(F.e(Paper.dirOf(R.at(v.item, 'note'))))
        env.w('" class="bidi lbl2">')
        env.w(F.e(R.at(v.item, 'note')))
        env.w('</div>\n                        ')
      }
      env.w('                    ')
    }
    env.w('                    \n                    ')
    v.__currentLoopData = R.at(v.item, 'custom') ?? R.l()
    env.addLoop(v.__currentLoopData)
    L2: for (const [, v2] of R.each(v.__currentLoopData)) {
      v.line = v2
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                        \n                        <div dir="')
      env.w(F.e(Paper.dirOf(R.s(R.at(v.line, 'label')) + ' ' + R.s(R.at(v.line, 'value')))))
      env.w('" class="bidi lbl2">')
      env.w(F.e(R.at(v.line, 'label')))
      env.w(': ')
      env.w(F.e(R.at(v.line, 'value')))
      env.w('</div>\n                    ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('                    ')
    v.extras = R.at(v.item, 'addons') ?? null
    env.w('                    \n                    ')
    if ((R.at(v.extras, 'mode') ?? null) === 'included') {
      env.w('                        ')
      v.__currentLoopData = R.at(v.extras, 'rows')
      env.addLoop(v.__currentLoopData)
      L3: for (const [, v3] of R.each(v.__currentLoopData)) {
        v.addon = v3
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('                            <div class="bidi detail" data-addon="included" dir="')
        env.w(F.e(Paper.dirOf(R.at(v.addon, 'name'))))
        env.w('">+ ')
        env.w(F.e(R.at(v.addon, 'name')))
        env.w(' × <span dir="ltr">')
        env.w(F.e(R.at(v.addon, 'qty')))
        env.w('</span> — ')
        env.w(F.e(F.__('ضمن السعر')))
        env.w('</div>\n                        ')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('                    ')
    }
    env.w('                </td>\n                ')
    if (R.t(v.ordered)) {
      env.w('                    <td class="num lbl2">')
      env.w(F.e(R.at(v.item, 'ordered') ?? '—'))
      env.w('</td>\n                ')
    }
    env.w('                <td class="num">')
    env.w(F.e(R.at(v.item, 'qty')))
    env.w('</td>\n                ')
    if (R.t(v.prices)) {
      env.w('                    \n                    <td class="amt"><span dir="ltr">')
      env.w(F.e(R.at(v.item, 'unit') ?? '—'))
      env.w('</span></td>\n                    <td class="amt"><span dir="ltr">')
      env.w(F.e(R.at(v.item, 'total') ?? '—'))
      env.w('</span></td>\n                ')
    }
    env.w('            </tr>\n            ')
    if ((R.at(v.extras, 'mode') ?? null) === 'priced') {
      env.w('                ')
      v.__currentLoopData = R.at(v.extras, 'rows')
      env.addLoop(v.__currentLoopData)
      L4: for (const [, v4] of R.each(v.__currentLoopData)) {
        v.addon = v4
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w(
          '                    <tr class="sub" data-addon="priced">\n                        <td class="bidi item" dir="'
        )
        env.w(F.e(Paper.dirOf(R.at(v.addon, 'name'))))
        env.w('">+ ')
        env.w(F.e(R.at(v.addon, 'name')))
        env.w('</td>\n                        ')
        if (R.t(v.ordered)) {
          env.w('                            <td class="num lbl2"></td>\n                        ')
        }
        env.w('                        <td class="num">')
        env.w(F.e(R.at(v.addon, 'qty')))
        env.w('</td>\n                        ')
        if (R.t(v.prices)) {
          env.w('                            <td class="amt"><span dir="ltr">')
          env.w(F.e(R.at(v.addon, 'unit')))
          env.w('</span></td>\n                            <td class="amt"><span dir="ltr">')
          env.w(F.e(R.at(v.addon, 'total')))
          env.w('</span></td>\n                        ')
        }
        env.w('                    </tr>\n                ')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('            ')
    } else if ((R.at(v.extras, 'mode') ?? null) === 'bundled') {
      env.w(
        '                \n                <tr class="sub" data-addon="bundled">\n                    <td class="bidi item" dir="'
      )
      env.w(F.e(Paper.dirOf(R.at(v.extras, 'names'))))
      env.w('">+ ')
      env.w(F.e(F.__('إضافات')))
      env.w(': ')
      env.w(F.e(R.at(v.extras, 'names')))
      env.w('</td>\n                    ')
      if (R.t(v.ordered)) {
        env.w('                        <td class="num lbl2"></td>\n                    ')
      }
      env.w('                    <td class="num"></td>\n                    ')
      if (R.t(v.prices)) {
        env.w(
          '                        <td class="amt"></td>\n                        <td class="amt"><span dir="ltr">'
        )
        env.w(F.e(R.at(v.extras, 'total')))
        env.w('</span></td>\n                    ')
      }
      env.w('                </tr>\n            ')
    }
    env.w('        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  if (R.t(v.__empty_1)) {
    env.w('            <tr><td class="empty" colspan="')
    env.w(F.e(v.cols))
    env.w('">')
    env.w(F.e(F.__('لا أصناف على هذا المستند')))
    env.w('</td></tr>\n        ')
  }
  env.w('    </tbody>\n</table>\n\n\n')
  if (R.t(R.at(v.tpl, 'show_items_count') ?? false) && F.count(v.items) > 0) {
    env.w('    <div class="muted xs" style="margin-top:4pt">\n        ')
    env.w(F.e(F.__('عدد الأصناف')))
    env.w(': <span dir="ltr">')
    env.w(F.e(F.count(v.items)))
    env.w('</span>\n    </div>\n')
  }
}
