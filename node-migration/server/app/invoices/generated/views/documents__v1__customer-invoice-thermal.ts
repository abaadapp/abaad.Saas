// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Paper } from '../classes/Paper.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  env.w('\n')
  v.width = v.width ?? 80
  v.branch = R.s(R.at(v.doc, 'branch') ?? '')
  v.phone = F.trim(R.s(R.at(v.shop, 'phone') ?? ''))
  v.recipient = R.at(v.doc, 'recipient')
  v.reached = F.array_filter(v.recipient)
  v.gift = R.at(v.doc, 'gift')
  v.payment = R.at(v.doc, 'payment')
  v.narrow = R.cmp(v.width, 60) <= 0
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
  env.w(F.e(F.__('فاتورة عميل — نسخة داخلية')))
  env.w('</div>\n\n\n<table class="kv">\n    <tr><td class="k">')
  env.w(F.e(F.__('رقم الفاتورة')))
  env.w('</td><td class="l">')
  env.w(F.e(R.at(v.doc, 'number')))
  env.w('</td></tr>\n    ')
  if (R.t(R.at(v.doc, 'date'))) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('تاريخ الفاتورة')))
    env.w('</td><td class="l">')
    env.w(F.e(R.at(v.doc, 'date')))
    env.w('</td></tr>\n    ')
  }
  env.w('    ')
  if (R.t(R.at(R.at(v.doc, 'customer'), 'name'))) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('العميل')))
    env.w('</td><td class="v" dir="')
    env.w(F.e(Paper.dirOf(R.at(R.at(v.doc, 'customer'), 'name'))))
    env.w('">')
    env.w(F.e(R.at(R.at(v.doc, 'customer'), 'name')))
    env.w('</td></tr>\n    ')
  }
  env.w('    ')
  if (R.t(R.at(R.at(v.doc, 'customer'), 'phone'))) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('هاتف العميل')))
    env.w('</td><td class="l">')
    env.w(F.e(R.at(R.at(v.doc, 'customer'), 'phone')))
    env.w('</td></tr>\n    ')
  }
  env.w('    ')
  if (R.t(R.at(v.doc, 'fulfilment'))) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('نوع التسليم')))
    env.w('</td><td class="v">')
    env.w(F.e(R.at(v.doc, 'fulfilment')))
    env.w('</td></tr>\n    ')
  }
  env.w('    ')
  if (R.t(R.at(v.doc, 'scheduled_for'))) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('الموعد')))
    env.w('</td><td class="l b">')
    env.w(F.e(R.at(v.doc, 'scheduled_for')))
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
      env.w(F.e(F.__('تعليمات التوصيل')))
      env.w('</div>\n        <div class="bidi block" dir="')
      env.w(F.e(Paper.dirOf(R.at(v.recipient, 'notes'))))
      env.w('">')
      env.w(R.s(v.lines(R.at(v.recipient, 'notes'))))
      env.w('</div>\n    ')
    }
  }
  env.w(
    '\n\n<div class="rule"></div>\n<table class="items">\n    <tbody>\n        <tr>\n            <td class="b">'
  )
  env.w(F.e(F.__('الصنف')))
  env.w('</td>\n            <td class="c b" style="width:')
  env.w(F.e(R.t(v.narrow) ? 24 : 22))
  env.w('%">')
  env.w(F.e(F.__('السعر')))
  env.w('</td>\n            <td class="c b" style="width:')
  env.w(F.e(R.t(v.narrow) ? 14 : 12))
  env.w('%">')
  env.w(F.e(F.__('كمية')))
  env.w('</td>\n            <td class="l b" style="width:')
  env.w(F.e(R.t(v.narrow) ? 26 : 24))
  env.w('%">')
  env.w(F.e(F.__('الإجمالي')))
  env.w('</td>\n        </tr>\n        ')
  v.__currentLoopData = R.at(v.doc, 'items')
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.it = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('            \n            ')
    v.sub = R.t(R.at(v.it, 'child') ?? false) ? 'addon' : ''
    env.w('            <tr ')
    if (R.t(v.sub)) {
      env.w(' data-line="addon" ')
    }
    env.w('>\n                \n                \n                <td class="bidi name ')
    env.w(F.e(v.sub))
    env.w('">\n                    \n                    <div class="bidi" dir="')
    env.w(F.e(Paper.dirOf(R.at(v.it, 'name'))))
    env.w('">')
    if (R.t(R.at(v.it, 'addon') ?? false)) {
      env.w('<span data-addon>+ </span>')
    }
    env.w(R.s(v.lines(R.at(v.it, 'name'))))
    env.w('</div>\n                    ')
    if (R.t(R.at(v.it, 'addon') ?? false) && !R.t(R.at(v.it, 'child') ?? false)) {
      env.w('                        \n                        <div class="muted tiny">')
      env.w(F.e(F.__('بند إضافة')))
      env.w('</div>\n                    ')
    }
    env.w('                    \n                    ')
    v.__currentLoopData = R.at(v.it, 'details') ?? R.l()
    env.addLoop(v.__currentLoopData)
    L2: for (const [, v2] of R.each(v.__currentLoopData)) {
      v.d = v2
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                        <div class="muted tiny" data-detail dir="')
      env.w(F.e(R.t(Paper.rtl()) ? 'rtl' : 'ltr'))
      env.w('">— ')
      if (R.t(R.at(v.d, 'internal'))) {
        env.w('(')
        env.w(F.e(F.__('داخلي')))
        env.w(') ')
      }
      env.w(F.e(R.at(v.d, 'label')))
      env.w(': <span dir="')
      env.w(F.e(Paper.dirOf(R.at(v.d, 'text'))))
      env.w('">')
      env.w(F.e(R.at(v.d, 'text')))
      env.w('</span></div>\n                    ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('                    ')
    v.__currentLoopData = R.at(v.it, 'included') ?? R.l()
    env.addLoop(v.__currentLoopData)
    L3: for (const [, v3] of R.each(v.__currentLoopData)) {
      v.inc = v3
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                        <div class="muted tiny" data-detail="included">+ <span dir="')
      env.w(F.e(Paper.dirOf(R.at(v.inc, 'name'))))
      env.w('">')
      env.w(F.e(R.at(v.inc, 'name')))
      env.w('</span> × <span dir="ltr">')
      env.w(F.e(R.at(v.inc, 'qty')))
      env.w('</span> — ')
      env.w(F.e(F.__('ضمن السعر')))
      env.w('</div>\n                    ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('                    ')
    if (R.t(R.at(v.it, 'discount'))) {
      env.w('                        <div class="muted tiny">')
      env.w(F.e(F.__('خصم')))
      env.w(': <span dir="ltr">')
      env.w(F.e(R.at(v.it, 'discount')))
      env.w('</span></div>\n                    ')
    }
    env.w('                </td>\n                <td class="c ')
    env.w(F.e(v.sub))
    env.w('" style="vertical-align:top"><span dir="ltr">')
    env.w(F.e(R.at(v.it, 'price')))
    env.w('</span></td>\n                <td class="c b ')
    env.w(F.e(v.sub))
    env.w('" style="vertical-align:top" dir="ltr">')
    env.w(F.e(R.at(v.it, 'qty')))
    env.w('</td>\n                <td class="l ')
    env.w(F.e(v.sub))
    env.w('" style="vertical-align:top"><span dir="ltr">')
    env.w(F.e(R.at(v.it, 'total')))
    env.w('</span></td>\n            </tr>\n        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('    </tbody>\n</table>\n<div class="muted tiny" style="margin-top:2pt">')
  env.w(F.e(F.__('عدد القطع')))
  env.w(': <span dir="ltr">')
  env.w(F.e(R.at(v.doc, 'pieces')))
  env.w('</span></div>\n\n\n<div class="rule"></div>\n<table class="tot">\n    <tr><td class="k">')
  env.w(F.e(F.__('المجموع الفرعي')))
  env.w('</td><td class="l"><span dir="ltr">')
  env.w(F.e(R.at(R.at(v.doc, 'totals'), 'subtotal')))
  env.w('</span></td></tr>\n    ')
  if (R.t(R.at(R.at(v.doc, 'totals'), 'discount'))) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('الخصم')))
    env.w('</td><td class="l"><span dir="ltr">')
    env.w(F.e(R.at(R.at(v.doc, 'totals'), 'discount')))
    env.w('</span></td></tr>\n    ')
  }
  env.w('    ')
  if (R.t(R.at(R.at(v.doc, 'totals'), 'loyalty') ?? null)) {
    env.w('        <tr data-loyalty><td class="k">')
    env.w(F.e(F.__('خصم نقاط الولاء')))
    env.w(' (<span dir="ltr">')
    env.w(F.e(R.at(R.at(R.at(v.doc, 'totals'), 'loyalty'), 'points')))
    env.w('</span> ')
    env.w(F.e(F.__('نقطة')))
    env.w(')</td><td class="l"><span dir="ltr">')
    env.w(F.e(R.at(R.at(R.at(v.doc, 'totals'), 'loyalty'), 'value')))
    env.w('</span></td></tr>\n    ')
  }
  env.w('    ')
  if (R.t(R.at(R.at(v.doc, 'totals'), 'tax'))) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('الضريبة')))
    env.w('</td><td class="l"><span dir="ltr">')
    env.w(F.e(R.at(R.at(v.doc, 'totals'), 'tax')))
    env.w('</span></td></tr>\n    ')
  }
  env.w('    <tr class="grand"><td>')
  env.w(F.e(F.__('الإجمالي')))
  env.w('</td><td class="l"><span dir="ltr">')
  env.w(F.e(R.at(R.at(v.doc, 'totals'), 'total')))
  env.w('</span></td></tr>\n    <tr><td class="k">')
  env.w(F.e(F.__('حالة السداد')))
  env.w('</td><td class="l b">')
  env.w(F.e(R.at(v.payment, 'state')))
  env.w('</td></tr>\n    <tr><td class="k">')
  env.w(F.e(F.__('المدفوع')))
  env.w('</td><td class="l"><span dir="ltr">')
  env.w(F.e(R.at(v.payment, 'paid')))
  env.w('</span></td></tr>\n    ')
  if (R.t(R.at(v.payment, 'outstanding'))) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('المتبقي')))
    env.w('</td><td class="l"><span dir="ltr">')
    env.w(F.e(R.at(v.payment, 'outstanding')))
    env.w('</span></td></tr>\n    ')
  }
  env.w('    ')
  if (!R.same(R.at(v.payment, 'methods'), R.l())) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('وسيلة الدفع')))
    env.w('</td><td class="l">')
    env.w(F.e(F.implode('، ', R.at(v.payment, 'methods'))))
    env.w('</td></tr>\n    ')
  }
  env.w('</table>\n\n\n')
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
    if (R.t(R.at(v.gift, 'hidden'))) {
      env.w('        \n        <div class="b tiny bidi">')
      env.w(R.s(v.lines(F.__('الاسم مخفيّ عن المستلم — لا يُكتب على البطاقة ولا على سند التسليم'))))
      env.w('</div>\n    ')
    }
    env.w('    ')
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
  if (
    R.t(R.at(v.doc, 'prep_notes')) ||
    R.t(R.at(v.doc, 'invoice_notes')) ||
    R.t(R.at(v.doc, 'notes'))
  ) {
    env.w('    <div class="rule"></div>\n    ')
    if (R.t(R.at(v.doc, 'prep_notes'))) {
      env.w('        <div class="cap">')
      env.w(F.e(F.__('تعليمات التجهيز')))
      env.w('</div>\n        <div class="bidi block" dir="')
      env.w(F.e(Paper.dirOf(R.at(v.doc, 'prep_notes'))))
      env.w('">')
      env.w(R.s(v.lines(R.at(v.doc, 'prep_notes'))))
      env.w('</div>\n    ')
    }
    env.w('    ')
    if (R.t(R.at(v.doc, 'invoice_notes'))) {
      env.w('        <div class="cap">')
      env.w(F.e(F.__('ملاحظات داخلية')))
      env.w('</div>\n        <div class="bidi block" dir="')
      env.w(F.e(Paper.dirOf(R.at(v.doc, 'invoice_notes'))))
      env.w('">')
      env.w(R.s(v.lines(R.at(v.doc, 'invoice_notes'))))
      env.w('</div>\n    ')
    }
    env.w('    ')
    if (R.t(R.at(v.doc, 'notes'))) {
      env.w('        <div class="cap">')
      env.w(F.e(F.__('ملاحظات الفاتورة')))
      env.w('</div>\n        <div class="bidi block" dir="')
      env.w(F.e(Paper.dirOf(R.at(v.doc, 'notes'))))
      env.w('">')
      env.w(R.s(v.lines(R.at(v.doc, 'notes'))))
      env.w('</div>\n    ')
    }
  }
  env.w('\n<div class="rule"></div>\n<div class="c muted tiny">')
  env.w(F.e(F.__('نسخة داخلية للتجهيز — ليست فاتورة ضريبية ولا إيصال دفع')))
  env.w('</div>\n\n</div>\n')
}
