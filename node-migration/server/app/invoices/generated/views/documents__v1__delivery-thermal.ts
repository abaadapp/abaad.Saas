// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Paper } from '../classes/Paper.js'
import { DocumentTemplates } from '../classes/DocumentTemplates.js'
import { ReceiptTemplate } from '../classes/ReceiptTemplate.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  env.w('\n')
  v.show = ($k: any, $default: any = true): any => {
    $k = R.s($k)
    $default = R.t($default)
    return R.t(R.at(v.tpl, $k) ?? $default)
  }
  v.line = ($k: any): any => {
    $k = R.s($k)
    return F.trim(R.s(R.at(v.tpl, $k) ?? ''))
  }
  v.width = v.width ?? 80
  v.branch = R.t(v.show('show_branch')) ? R.s(R.at(v.note, 'branch')) : ''
  v.phone = F.trim(R.s(R.at(v.shop, 'phone') ?? ''))
  v.recipient = R.at(v.note, 'recipient')
  v.reached = F.array_filter(v.recipient)
  v.items = R.at(v.note, 'items')
  v.gift = R.at(v.note, 'gift')
  v.lines = ($s: any): any => {
    if ($s != null) $s = R.s($s)
    return Paper.keepWords($s)
  }
  env.w(R.s(await env.render('documents.v1.partials.thermal-tokens', null, { ...v })))
  env.w('\n<div class="paper">\n\n\n<div class="c">\n    ')
  if (R.t(v.logo)) {
    env.w('        <img src="')
    env.w(F.e(v.logo))
    env.w('" style="max-height:30pt; margin-bottom:2pt;" alt="">\n    ')
  }
  env.w('    <div class="shop">')
  env.w(F.e(R.at(v.shop, 'name') ?? F.__('نظام Abad POS')))
  env.w('</div>\n    ')
  if (v.line('header') !== '') {
    env.w('        <div class="muted tiny">')
    env.w(F.e(v.line('header')))
    env.w('</div>\n    ')
  }
  env.w('    ')
  if (v.branch !== '') {
    env.w('        <div class="muted tiny">')
    env.w(F.e(v.branch))
    env.w('</div>\n    ')
  }
  env.w('    ')
  if (v.phone !== '') {
    env.w('        <div class="muted tiny" dir="ltr">')
    env.w(F.e(v.phone))
    env.w('</div>\n    ')
  }
  env.w('</div>\n\n<div class="rule"></div>\n\n<div class="c title">')
  env.w(F.e(F.__('سند تسليم')))
  env.w('</div>\n\n\n<table class="kv">\n    \n    <tr><td class="k">')
  env.w(F.e(R.at(v.note, 'number_label') ?? F.__('رقم الطلب')))
  env.w('</td><td class="l">')
  env.w(F.e(R.at(v.note, 'number')))
  env.w('</td></tr>\n    ')
  if (R.t(v.show('show_datetime')) && R.t(R.at(v.note, 'ordered_at'))) {
    env.w('        <tr><td class="k">')
    env.w(F.e(R.at(v.note, 'date_label') ?? F.__('تاريخ الطلب')))
    env.w('</td><td class="l">')
    env.w(F.e(R.at(v.note, 'ordered_at')))
    env.w('</td></tr>\n    ')
  }
  env.w('    ')
  if (R.t(R.at(v.note, 'scheduled_for'))) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('موعد التسليم')))
    env.w('</td><td class="l b">')
    env.w(F.e(R.at(v.note, 'scheduled_for')))
    env.w('</td></tr>\n    ')
  }
  env.w('    ')
  if (R.t(R.at(v.note, 'fulfilment'))) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('نوع التسليم')))
    env.w('</td><td class="v">')
    env.w(F.e(R.at(v.note, 'fulfilment')))
    env.w('</td></tr>\n    ')
  }
  env.w('</table>\n\n\n')
  if (!R.same(v.reached, R.l())) {
    env.w('    <div class="rule"></div>\n    <div class="sec">')
    env.w(F.e(F.__('بيانات المستلم')))
    env.w('</div>\n    <table class="kv">\n        ')
    if (R.t(R.at(v.recipient, 'name'))) {
      env.w('            <tr><td class="k">')
      env.w(F.e(F.__('الاسم')))
      env.w('</td><td class="v" dir="')
      env.w(F.e(Paper.dirOf(R.at(v.recipient, 'name'))))
      env.w('">')
      env.w(F.e(R.at(v.recipient, 'name')))
      env.w('</td></tr>\n        ')
    }
    env.w('        ')
    if (R.t(R.at(v.recipient, 'phone'))) {
      env.w('            <tr><td class="k">')
      env.w(F.e(F.__('الهاتف')))
      env.w('</td><td class="l">')
      env.w(F.e(R.at(v.recipient, 'phone')))
      env.w('</td></tr>\n        ')
    }
    env.w('    </table>\n    ')
    if (R.t(R.at(v.recipient, 'address'))) {
      env.w('        <div class="cap">')
      env.w(F.e(F.__('العنوان')))
      env.w('</div>\n        <div class="bidi block" dir="')
      env.w(F.e(Paper.dirOf(R.at(v.recipient, 'address'))))
      env.w('">')
      env.w(R.s(v.lines(R.at(v.recipient, 'address'))))
      env.w('</div>\n    ')
    }
    env.w('    ')
    if (R.t(R.at(v.recipient, 'notes'))) {
      env.w('        <div class="cap">')
      env.w(F.e(F.__('ملاحظات التوصيل')))
      env.w('</div>\n        <div class="bidi block" dir="')
      env.w(F.e(Paper.dirOf(R.at(v.recipient, 'notes'))))
      env.w('">')
      env.w(R.s(v.lines(R.at(v.recipient, 'notes'))))
      env.w('</div>\n    ')
    }
  }
  env.w('\n\n<div class="rule"></div>\n<div class="sec">')
  env.w(F.e(F.__('الأصناف')))
  env.w('</div>\n<table class="items">\n    <tbody>\n        ')
  v.__currentLoopData = v.items
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.it = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('            <tr>\n                \n                <td class="bidi" dir="')
    env.w(F.e(Paper.dirOf(R.at(v.it, 'name'))))
    env.w('">\n                    ')
    env.w(R.s(v.lines(R.at(v.it, 'name'))))
    env.w('\n                    ')
    if (R.t(R.at(v.it, 'note'))) {
      env.w('                        <div class="bidi muted tiny" dir="')
      env.w(F.e(Paper.dirOf(R.at(v.it, 'note'))))
      env.w('">— ')
      env.w(R.s(v.lines(R.at(v.it, 'note'))))
      env.w('</div>\n                    ')
    }
    env.w('                    ')
    v.__currentLoopData = R.at(v.it, 'options')
    env.addLoop(v.__currentLoopData)
    L2: for (const [, v2] of R.each(v.__currentLoopData)) {
      v.opt = v2
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                        <div class="bidi muted tiny" dir="')
      env.w(F.e(Paper.dirOf(R.s(R.at(v.opt, 'label')) + ' ' + R.s(R.at(v.opt, 'value')))))
      env.w('">— ')
      env.w(R.s(v.lines(R.s(R.at(v.opt, 'label')) + ': ' + R.s(R.at(v.opt, 'value')))))
      env.w('</div>\n                    ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('                </td>\n                <td class="c b" style="width:')
    env.w(F.e(R.cmp(v.width, 60) <= 0 ? 16 : 12))
    env.w('%; vertical-align:top" dir="ltr">× ')
    env.w(F.e(R.at(v.it, 'qty')))
    env.w('</td>\n            </tr>\n        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('    </tbody>\n</table>\n')
  if (R.t(v.show('show_items_count'))) {
    env.w('    <div class="muted tiny" style="margin-top:2pt">')
    env.w(F.e(F.__('عدد القطع')))
    env.w(': <span dir="ltr">')
    env.w(F.e(R.at(v.note, 'pieces')))
    env.w('</span></div>\n')
  }
  env.w('\n\n')
  if (R.t(v.gift)) {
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
      env.w(F.e(Paper.dirOf(R.at(v.gift, 'sender'))))
      env.w('">')
      env.w(F.e(R.at(v.gift, 'sender')))
      env.w('</td></tr>\n        ')
    }
    env.w('    </table>\n    ')
    if (R.t(R.at(v.gift, 'message'))) {
      env.w('        <div class="cap">')
      env.w(F.e(F.__('رسالة البطاقة')))
      env.w('</div>\n        <div class="bidi block" dir="')
      env.w(F.e(Paper.dirOf(R.at(v.gift, 'message'))))
      env.w('">')
      env.w(R.s(v.lines(R.at(v.gift, 'message'))))
      env.w('</div>\n    ')
    }
  }
  env.w('\n\n')
  if (R.t(v.show('show_signature'))) {
    env.w('    <div class="rule"></div>\n    ')
    v.labelWidth = R.cmp(v.width, 60) <= 0 ? 44 : 34
    env.w('    <table class="sign">\n        <tr><td class="k" style="width:')
    env.w(F.e(v.labelWidth))
    env.w('%">')
    env.w(F.e(F.__('اسم المستلم')))
    env.w('</td><td class="line">&nbsp;</td></tr>\n        <tr><td class="k" style="width:')
    env.w(F.e(v.labelWidth))
    env.w('%">')
    env.w(F.e(F.__('التوقيع')))
    env.w('</td><td class="line">&nbsp;</td></tr>\n        <tr><td class="k" style="width:')
    env.w(F.e(v.labelWidth))
    env.w('%">')
    env.w(F.e(F.__('تاريخ/وقت الاستلام')))
    env.w('</td><td class="line">&nbsp;</td></tr>\n    </table>\n')
  }
  env.w('\n\n')
  v.footer = v.line('footer')
  v.untouched = R.same(v.footer, F.trim(DocumentTemplates.DEFAULT_FOOTER))
  if (v.footer !== '') {
    env.w('    <div class="rule"></div>\n    <div class="c muted tiny">\n        ')
    v.__currentLoopData = F.preg_split('/\\r\\n|\\r|\\n/', v.footer)
    env.addLoop(v.__currentLoopData)
    L3: for (const [, v3] of R.each(v.__currentLoopData)) {
      v.l = v3
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('            ')
      v.l = R.t(v.untouched) ? F.__(v.l) : v.l
      env.w('            ')
      v.clean = ReceiptTemplate.printableHtml(v.l)
      env.w('            ')
      if (v.clean !== '') {
        env.w(R.s(v.clean))
        if (!R.t(R.prop(v.loop, 'last'))) {
          env.w('<br>')
        }
        env.w(' ')
      }
      env.w('        ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('    </div>\n')
  }
  env.w('\n</div>\n')
}
