// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Paper } from '../classes/Paper.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  env.w('\n')
  v.width = v.width ?? 80
  v.narrow = R.cmp(v.width, 60) <= 0
  v.text = ($s: any): any => {
    if ($s != null) $s = R.s($s)
    return F.nl2br(F.e(F.trim(R.s($s))), false)
  }
  v.dir = ($s: any): any => {
    if ($s != null) $s = R.s($s)
    return Paper.dirOf(R.s($s))
  }
  v.qtyw = R.t(v.narrow) ? 15 : 12
  v.boxSvg = ($on: any): any => {
    $on = R.t($on)
    return (
      'data:image/svg+xml;base64,' +
      R.s(
        F.base64_encode(
          '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 10 10">' +
            '<rect x="0.6" y="0.6" width="8.8" height="8.8" fill="' +
            R.s(R.t($on) ? '#000' : '#fff') +
            '" stroke="#000" stroke-width="1.2"/></svg>'
        )
      )
    )
  }
  v.box = ($mark: any): any =>
    '<img src="' +
    R.s(v.boxSvg(R.t($mark))) +
    '" width="' +
    R.s(R.t(v.narrow) ? 8 : 9) +
    '" height="' +
    R.s(R.t(v.narrow) ? 8 : 9) +
    '" alt="">'
  v.who = ($m: any): any =>
    R.t($m)
      ? R.s(F.__('أُشِّر')) +
        ': <span dir="' +
        R.s(Paper.dirOf(R.s(R.at($m, 'by') ?? ''))) +
        '">' +
        F.e(R.s(R.at($m, 'by') ?? '')) +
        '</span> · <span dir="ltr">' +
        F.e(R.s(R.at($m, 'at') ?? '')) +
        '</span>'
      : null
  v.paperDir = R.t(Paper.rtl()) ? 'rtl' : 'ltr'
  v.boxCol = R.t(v.narrow) ? 9 : 7
  v.recipient = F.array_filter(R.at(v.sheet, 'recipient'))
  v.customer = F.array_filter(R.at(v.sheet, 'customer'))
  env.w(R.s(await env.render('documents.v1.partials.thermal-tokens', null, { ...v })))
  env.w(
    '<style>\n    .prep td { padding: 2pt 0; vertical-align: top; border-bottom: 0.4pt dotted #999; }\n    .prep td.sub { border-bottom: none; padding: 0.6pt 0; }\n    .prep td.last { border-bottom: 0.4pt dotted #999; padding-bottom: 2pt; }\n    .prep .item { font-size: '
  )
  env.w(F.e(F.round(7.8 * R.num(R.t(v.narrow) ? 0.86 : 1), 2)))
  env.w('pt; font-weight: bold; }\n    .prep .who { font-size: ')
  env.w(F.e(F.round(6 * R.num(R.t(v.narrow) ? 0.86 : 1), 2)))
  env.w(
    'pt; color: #444; }\n    .internal { font-weight: bold; }\n</style>\n\n<div class="paper">\n\n\n<div class="c">\n    '
  )
  if (R.t(v.logo)) {
    env.w('        <img src="')
    env.w(F.e(v.logo))
    env.w('" style="max-height:26pt; margin-bottom:2pt;" alt="">\n    ')
  }
  env.w('    <div class="shop">')
  env.w(F.e(R.at(v.shop, 'name') ?? F.__('نظام Abad POS')))
  env.w('</div>\n    ')
  if (R.t(R.at(v.sheet, 'branch'))) {
    env.w('        <div class="muted tiny">')
    env.w(F.e(R.at(v.sheet, 'branch')))
    env.w('</div>\n    ')
  }
  env.w('</div>\n\n<div class="rule"></div>\n<div class="c title">')
  env.w(F.e(F.__('ورقة تجهيز داخلية')))
  env.w('</div>\n\n\n<table class="kv">\n    <tr><td class="k">')
  env.w(F.e(R.at(v.sheet, 'number_label')))
  env.w('</td><td class="l b">')
  env.w(F.e(R.at(v.sheet, 'number')))
  env.w('</td></tr>\n    ')
  if (R.t(R.at(v.sheet, 'source'))) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('المصدر')))
    env.w('</td><td class="v">')
    env.w(F.e(R.at(v.sheet, 'source')))
    env.w('</td></tr>\n    ')
  }
  env.w('    ')
  if (R.t(R.at(v.sheet, 'scheduled_for'))) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('الموعد')))
    env.w('</td><td class="l b">')
    env.w(F.e(R.at(v.sheet, 'scheduled_for')))
    env.w('</td></tr>\n    ')
  }
  env.w('    ')
  if (R.t(R.at(v.sheet, 'fulfilment'))) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('نوع التسليم')))
    env.w('</td><td class="v">')
    env.w(F.e(R.at(v.sheet, 'fulfilment')))
    env.w('</td></tr>\n    ')
  }
  env.w('    <tr><td class="k">')
  env.w(F.e(F.__('تاريخ الطباعة')))
  env.w('</td><td class="l">')
  env.w(F.e(R.at(v.sheet, 'printed_at')))
  env.w('</td></tr>\n</table>\n\n\n')
  if (!R.same(v.customer, R.l()) || !R.same(v.recipient, R.l())) {
    env.w('    <div class="rule"></div>\n    <table class="kv">\n        ')
    if (!!R.t(R.at(v.customer, 'name'))) {
      env.w('            <tr><td class="k">')
      env.w(F.e(F.__('العميل')))
      env.w('</td><td class="v" dir="')
      env.w(F.e(v.dir(R.at(v.customer, 'name'))))
      env.w('">')
      env.w(F.e(R.at(v.customer, 'name')))
      env.w('</td></tr>\n        ')
    }
    env.w('        ')
    if (!!R.t(R.at(v.customer, 'phone'))) {
      env.w('            <tr><td class="k">')
      env.w(F.e(F.__('هاتف العميل')))
      env.w('</td><td class="l">')
      env.w(F.e(R.at(v.customer, 'phone')))
      env.w('</td></tr>\n        ')
    }
    env.w('        ')
    if (!!R.t(R.at(v.recipient, 'name'))) {
      env.w('            <tr><td class="k">')
      env.w(F.e(F.__('المستلم')))
      env.w('</td><td class="v" dir="')
      env.w(F.e(v.dir(R.at(v.recipient, 'name'))))
      env.w('">')
      env.w(F.e(R.at(v.recipient, 'name')))
      env.w('</td></tr>\n        ')
    }
    env.w('        ')
    if (!!R.t(R.at(v.recipient, 'phone'))) {
      env.w('            <tr><td class="k">')
      env.w(F.e(F.__('هاتف المستلم')))
      env.w('</td><td class="l">')
      env.w(F.e(R.at(v.recipient, 'phone')))
      env.w('</td></tr>\n        ')
    }
    env.w('    </table>\n    ')
    if (!!R.t(R.at(v.recipient, 'address'))) {
      env.w('        <div class="cap">')
      env.w(F.e(F.__('العنوان')))
      env.w('</div>\n        <div class="bidi block" dir="')
      env.w(F.e(v.dir(R.at(v.recipient, 'address'))))
      env.w('">')
      env.w(R.s(v.text(R.at(v.recipient, 'address'))))
      env.w('</div>\n    ')
    }
  }
  env.w('\n\n<div class="rule"></div>\n<div class="sec">')
  env.w(F.e(F.__('الأصناف')))
  env.w(
    '</div>\n<table class="prep" style="width:100%; border-collapse:collapse">\n    <tbody>\n        '
  )
  v.__currentLoopData = R.at(v.sheet, 'items')
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.it = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('            ')
    v.tail = R.same(R.at(v.it, 'addons'), R.l()) && R.same(R.at(v.it, 'components'), R.l())
    env.w('            <tr data-key="')
    env.w(F.e(R.at(v.it, 'key')))
    env.w('">\n                <td class="')
    env.w(F.e(R.t(v.tail) ? '' : 'sub'))
    env.w('" style="width:')
    env.w(F.e(v.boxCol))
    env.w('%">')
    env.w(R.s(v.box(R.at(v.it, 'checked'))))
    env.w('</td>\n                \n                <td class="')
    env.w(F.e(R.t(v.tail) ? '' : 'sub'))
    env.w('">\n                    <div class="bidi item" dir="')
    env.w(F.e(v.dir(R.at(v.it, 'name'))))
    env.w('">')
    env.w(F.e(R.at(v.it, 'name')))
    env.w('</div>\n                    \n                    ')
    if (R.t(R.at(v.it, 'variant'))) {
      env.w('                        <div class="tiny" dir="')
      env.w(F.e(v.paperDir))
      env.w('">')
      env.w(F.e(F.__('المقاس')))
      env.w(': <span dir="')
      env.w(F.e(v.dir(R.at(v.it, 'variant'))))
      env.w('">')
      env.w(F.e(R.at(v.it, 'variant')))
      env.w('</span></div>\n                    ')
    }
    env.w('                    ')
    v.__currentLoopData = R.at(v.it, 'options')
    env.addLoop(v.__currentLoopData)
    L2: for (const [, v2] of R.each(v.__currentLoopData)) {
      v.opt = v2
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                        <div class="tiny ')
      if (R.t(R.at(v.opt, 'internal'))) {
        env.w(' internal ')
      }
      env.w('" dir="')
      env.w(F.e(v.paperDir))
      env.w('">— ')
      if (R.t(R.at(v.opt, 'internal'))) {
        env.w('(')
        env.w(F.e(F.__('داخلي')))
        env.w(') ')
      }
      env.w('<span dir="')
      env.w(F.e(v.dir(R.s(R.at(v.opt, 'label')) + ' ' + R.s(R.at(v.opt, 'value')))))
      env.w('">')
      env.w(F.e(R.at(v.opt, 'label')))
      env.w(': ')
      env.w(F.e(R.at(v.opt, 'value')))
      env.w('</span></div>\n                    ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('                    ')
    if (R.t(R.at(v.it, 'note'))) {
      env.w('                        <div class="tiny" dir="')
      env.w(F.e(v.paperDir))
      env.w('">')
      env.w(F.e(R.at(v.it, 'note_label')))
      env.w(': <span dir="')
      env.w(F.e(v.dir(R.at(v.it, 'note'))))
      env.w('">')
      env.w(R.s(v.text(R.at(v.it, 'note'))))
      env.w('</span></div>\n                    ')
    }
    env.w('                    ')
    if (R.t(v.who(R.at(v.it, 'checked')))) {
      env.w('                        <div class="who" dir="')
      env.w(F.e(v.paperDir))
      env.w('">')
      env.w(R.s(v.who(R.at(v.it, 'checked'))))
      env.w('</div>\n                    ')
    }
    env.w('                </td>\n                <td class="c b ')
    env.w(F.e(R.t(v.tail) ? '' : 'sub'))
    env.w('" style="width:')
    env.w(F.e(v.qtyw))
    env.w('%" dir="ltr">× ')
    env.w(F.e(R.at(v.it, 'qty')))
    env.w('</td>\n            </tr>\n            ')
    v.__currentLoopData = R.at(v.it, 'addons')
    env.addLoop(v.__currentLoopData)
    L3: for (const [, v3] of R.each(v.__currentLoopData)) {
      v.addon = v3
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                ')
      v.last = R.t(R.prop(v.loop, 'last')) && R.same(R.at(v.it, 'components'), R.l())
      env.w('                <tr data-addon>\n                    <td class="')
      env.w(F.e(R.t(v.last) ? 'last' : 'sub'))
      env.w('" style="text-align:')
      env.w(F.e(R.t(Paper.rtl()) ? 'left' : 'right'))
      env.w('">')
      env.w(R.s(v.box(R.at(v.addon, 'checked'))))
      env.w('</td>\n                    <td class="tiny ')
      env.w(F.e(R.t(v.last) ? 'last' : 'sub'))
      env.w('"><div class="bidi" dir="')
      env.w(F.e(v.dir(R.at(v.addon, 'name'))))
      env.w('">+ ')
      env.w(F.e(R.at(v.addon, 'name')))
      env.w('</div>\n                        ')
      if (R.t(v.who(R.at(v.addon, 'checked')))) {
        env.w('                            <div class="who" dir="')
        env.w(F.e(v.paperDir))
        env.w('">')
        env.w(R.s(v.who(R.at(v.addon, 'checked'))))
        env.w('</div>\n                        ')
      }
      env.w('                    </td>\n                    <td class="c ')
      env.w(F.e(R.t(v.last) ? 'last' : 'sub'))
      env.w('" dir="ltr">× ')
      env.w(F.e(R.at(v.addon, 'qty')))
      env.w('</td>\n                </tr>\n            ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('            ')
    v.__currentLoopData = R.at(v.it, 'components')
    env.addLoop(v.__currentLoopData)
    L4: for (const [, v4] of R.each(v.__currentLoopData)) {
      v.c = v4
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                <tr data-component>\n                    <td class="')
      env.w(F.e(R.t(R.prop(v.loop, 'last')) ? 'last' : 'sub'))
      env.w('"></td>\n                    <td class="tiny muted ')
      env.w(F.e(R.t(R.prop(v.loop, 'last')) ? 'last' : 'sub'))
      env.w('"><div class="bidi" dir="')
      env.w(F.e(v.dir(R.at(v.c, 'name'))))
      env.w('">· ')
      env.w(F.e(R.at(v.c, 'name')))
      env.w('</div></td>\n                    <td class="c tiny ')
      env.w(F.e(R.t(R.prop(v.loop, 'last')) ? 'last' : 'sub'))
      env.w('" dir="ltr">× ')
      env.w(F.e(R.at(v.c, 'qty')))
      env.w('</td>\n                </tr>\n            ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('    </tbody>\n</table>\n\n\n<div class="sec" style="margin-top:4pt">')
  env.w(F.e(F.__('قائمة التحقق')))
  env.w(
    '</div>\n<table class="prep" style="width:100%; border-collapse:collapse">\n    <tbody>\n        '
  )
  v.__currentLoopData = R.at(v.sheet, 'tasks')
  env.addLoop(v.__currentLoopData)
  L5: for (const [, v5] of R.each(v.__currentLoopData)) {
    v.task = v5
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('            <tr data-key="')
    env.w(F.e(R.at(v.task, 'key')))
    env.w('">\n                <td style="width:')
    env.w(F.e(v.boxCol))
    env.w('%">')
    env.w(R.s(v.box(R.at(v.task, 'checked'))))
    env.w('</td>\n                <td>')
    env.w(F.e(R.at(v.task, 'label')))
    env.w('\n                    ')
    if (R.t(v.who(R.at(v.task, 'checked')))) {
      env.w('                        <div class="who" dir="')
      env.w(F.e(v.paperDir))
      env.w('">')
      env.w(R.s(v.who(R.at(v.task, 'checked'))))
      env.w('</div>\n                    ')
    }
    env.w('                </td>\n            </tr>\n        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('    </tbody>\n</table>\n')
  if (!R.t(R.at(v.sheet, 'saved_checks'))) {
    env.w('    <div class="muted tiny">')
    env.w(F.e(F.__('أشّر المربّعات بالقلم — لا علامات محفوظة لمهمّة الفاتورة.')))
    env.w('</div>\n')
  }
  env.w('\n\n')
  v.__currentLoopData = R.at(v.sheet, 'notes')
  env.addLoop(v.__currentLoopData)
  L6: for (const [, v6] of R.each(v.__currentLoopData)) {
    v.note = v6
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('    ')
    if (R.t(R.prop(v.loop, 'first'))) {
      env.w('<div class="rule"></div>')
    }
    env.w('    <div class="cap">')
    env.w(F.e(R.at(v.note, 'label')))
    env.w('</div>\n    <div class="bidi block" dir="')
    env.w(F.e(v.dir(R.at(v.note, 'text'))))
    env.w('">')
    env.w(R.s(v.text(R.at(v.note, 'text'))))
    env.w('</div>\n')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('\n\n')
  if (R.t(R.at(v.sheet, 'gift'))) {
    env.w('    ')
    v.gift = R.at(v.sheet, 'gift')
    env.w('    <div class="rule"></div>\n    <div class="sec">')
    env.w(F.e(F.__('هدية')))
    env.w('</div>\n    <table class="kv">\n        ')
    if (R.t(R.at(v.gift, 'occasion'))) {
      env.w('            <tr><td class="k">')
      env.w(F.e(F.__('المناسبة')))
      env.w('</td><td class="v">')
      env.w(F.e(R.at(v.gift, 'occasion')))
      env.w('</td></tr>\n        ')
    }
    env.w('        ')
    if (R.t(R.at(v.gift, 'sender'))) {
      env.w('            <tr><td class="k">')
      env.w(F.e(F.__('من')))
      env.w('</td><td class="v" dir="')
      env.w(F.e(v.dir(R.at(v.gift, 'sender'))))
      env.w('">')
      env.w(F.e(R.at(v.gift, 'sender')))
      env.w('</td></tr>\n        ')
    }
    env.w('    </table>\n    ')
    if (R.t(R.at(v.gift, 'sender')) && R.t(R.at(v.gift, 'hidden'))) {
      env.w('        <div class="tiny b">')
      env.w(F.e(F.__('الاسم مخفيّ عن المستلم — لا يُكتب على البطاقة ولا على سند التسليم')))
      env.w('</div>\n    ')
    }
    env.w('    ')
    if (R.t(R.at(v.gift, 'message'))) {
      env.w('        <div class="cap">')
      env.w(F.e(F.__('رسالة البطاقة')))
      env.w('</div>\n        <div class="bidi block" dir="')
      env.w(F.e(v.dir(R.at(v.gift, 'message'))))
      env.w('">')
      env.w(R.s(v.text(R.at(v.gift, 'message'))))
      env.w('</div>\n    ')
    }
  }
  env.w('\n<div class="rule"></div>\n<div class="c tiny b">')
  env.w(F.e(F.__('للاستخدام الداخلي فقط — ليست فاتورة ولا سند تسليم.')))
  env.w('</div>\n\n</div>\n')
}
