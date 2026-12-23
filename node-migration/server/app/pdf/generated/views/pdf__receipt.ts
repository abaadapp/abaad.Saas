// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ReceiptTemplate } from '../classes/ReceiptTemplate.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any
  env.w('\n')
  v.money = ($v: any): any => F.number_format(R.num($v), 3) + ' ' + R.s(F.__('ر.ع'))
  v.business = await R.prop(v.order, 'business')
  v.itemsCount = await R.call(await R.prop(v.order, 'items'), 'sum', ['quantity'])
  v.tpl = v.tpl ?? R.l()
  v.show = ($k: any, $default: any = true): any => {
    $k = R.s($k)
    $default = R.t($default)
    return R.t(R.at(v.tpl, $k) ?? $default)
  }
  v.line = ($k: any, $default: any = ''): any => {
    $k = R.s($k)
    $default = R.s($default)
    return F.trim(R.s(R.at(v.tpl, $k) ?? $default))
  }
  v.width = v.width ?? 80
  v.scale = R.at(R.m(['صغير', 0.9], ['كبير', 1.12]), R.at(v.tpl, 'tpl_font') ?? '') ?? 1
  env.w(R.s(await env.render('pdf.partials.strip-style', null, { ...v })))
  env.w('\n<div class="c">\n    ')
  if (R.t(v.show('tpl_show_logo', false)) && R.t(R.prop(v.business, 'logo') ?? null)) {
    env.w('        <img src="')
    env.w(F.e(R.prop(v.business, 'logo')))
    env.w('" style="max-height:30pt; margin-bottom:2pt;" alt="">\n    ')
  }
  env.w('    <div class="shop">')
  env.w(F.e(R.prop(v.business, 'name') ?? F.__('نظام Abad POS')))
  env.w('</div>\n    ')
  if (v.line('tpl_header') !== '') {
    env.w('        <div class="muted tiny">')
    env.w(F.e(v.line('tpl_header')))
    env.w('</div>\n    ')
  }
  env.w('    ')
  if (R.t(v.show('tpl_show_branch'))) {
    env.w('        <div class="muted tiny">')
    env.w(F.e((await R.prop(v.order, 'branch')) ?? F.__('الفرع الرئيسي')))
    env.w('</div>\n    ')
  }
  env.w('    ')
  if (R.t(v.business) && (R.t(R.prop(v.business, 'city')) || R.t(R.prop(v.business, 'phone')))) {
    env.w('        <div class="muted tiny">\n            ')
    env.w(F.e(R.prop(v.business, 'city')))
    if (R.t(R.prop(v.business, 'city')) && R.t(R.prop(v.business, 'phone'))) {
      env.w(' · ')
    }
    env.w('<span dir="ltr">')
    env.w(F.e(R.prop(v.business, 'phone')))
    env.w('</span>\n        </div>\n    ')
  }
  env.w('    ')
  if (R.t(v.show('tpl_show_vat_no', false)) && v.line('vat_number') !== '') {
    env.w('        <div class="muted tiny">')
    env.w(F.e(F.__('الرقم الضريبي')))
    env.w(': <span dir="ltr">')
    env.w(F.e(v.line('vat_number')))
    env.w('</span></div>\n    ')
  }
  env.w('    ')
  if (!!R.t(v.customerTax)) {
    env.w('        <div class="muted tiny">')
    env.w(F.e(F.__('الرقم الضريبي للعميل')))
    env.w(': <span dir="ltr">')
    env.w(F.e(v.customerTax))
    env.w('</span></div>\n    ')
  }
  env.w('</div>\n\n<div class="rule"></div>\n\n<table class="kv">\n    <tr><td class="k">')
  env.w(F.e(F.__('رقم الفاتورة')))
  env.w('</td><td class="l">')
  env.w(F.e(R.prop(v.order, 'number')))
  env.w('</td></tr>\n    ')
  if (R.t(v.show('tpl_show_datetime'))) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('التاريخ')))
    env.w('</td><td class="l">')
    env.w(F.e(R.call(F.optional(R.prop(v.order, 'ordered_at')), 'format', ['Y-m-d H:i'])))
    env.w('</td></tr>\n    ')
  }
  env.w('    ')
  if (R.t(v.show('tpl_show_employee'))) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('الموظف')))
    env.w('</td><td class="l">')
    env.w(F.e(R.prop(v.order, 'employee_name') ?? '—'))
    env.w('</td></tr>\n    ')
  }
  env.w('    ')
  if (R.t(v.show('tpl_show_customer'))) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('العميل')))
    env.w('</td><td class="l">')
    env.w(F.e(R.t((_t1 = R.prop(v.order, 'customer_name'))) ? _t1 : F.__('عميل نقدي')))
    env.w('</td></tr>\n    ')
  }
  env.w(
    '</table>\n\n<div class="rule"></div>\n\n<table class="items">\n    <thead>\n        <tr>\n            <th>'
  )
  env.w(F.e(F.__('الصنف')))
  env.w('</th>\n            <th style="width:22%; text-align:center">')
  env.w(F.e(F.__('السعر')))
  env.w('</th>\n            <th style="width:12%; text-align:center">')
  env.w(F.e(F.__('الكمية')))
  env.w('</th>\n            <th style="width:24%; text-align:left">')
  env.w(F.e(F.__('الإجمالي')))
  env.w('</th>\n        </tr>\n    </thead>\n    <tbody>\n        ')
  v.__currentLoopData = await R.prop(v.order, 'items')
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.it = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('            <tr>\n                <td>\n                    ')
    env.w(F.e(R.prop(v.it, 'name')))
    env.w('\n                    ')
    if (R.t(await R.prop(v.it, 'note'))) {
      env.w('                        <div class="muted tiny">— ')
      env.w(F.e(await R.prop(v.it, 'note')))
      env.w('</div>\n                    ')
    }
    env.w('                </td>\n                <td class="c" dir="ltr">')
    env.w(F.e(await v.money(R.prop(v.it, 'price'))))
    env.w('</td>\n                <td class="c" dir="ltr">')
    env.w(F.e(R.prop(v.it, 'quantity')))
    env.w('</td>\n                <td class="l">')
    env.w(F.e(await v.money(R.prop(v.it, 'total'))))
    env.w('</td>\n            </tr>\n        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('    </tbody>\n</table>\n\n')
  if (R.t(v.show('tpl_show_items_count'))) {
    env.w('    <div class="muted tiny" style="margin-top:2pt">')
    env.w(F.e(F.__('عدد الأصناف')))
    env.w(': <span dir="ltr">')
    env.w(F.e(v.itemsCount))
    env.w('</span></div>\n')
  }
  env.w('\n<div class="rule"></div>\n\n<table class="tot">\n    <tr><td class="k">')
  env.w(F.e(F.__('المجموع الفرعي')))
  env.w('</td><td class="l">')
  env.w(F.e(await v.money(R.prop(v.order, 'subtotal'))))
  env.w('</td></tr>\n    ')
  if (R.num(R.prop(v.order, 'discount')) > 0) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('الخصم')))
    env.w('</td><td class="l">')
    env.w(F.e(await v.money(R.prop(v.order, 'discount'))))
    env.w('</td></tr>\n    ')
  }
  env.w('    ')
  if (R.num(R.prop(v.order, 'tax')) > 0) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('الضريبة')))
    env.w('</td><td class="l">')
    env.w(F.e(await v.money(R.prop(v.order, 'tax'))))
    env.w('</td></tr>\n    ')
  }
  env.w('    ')
  if (R.num(R.prop(v.order, 'delivery_fee')) > 0) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('رسوم التوصيل')))
    env.w('</td><td class="l">')
    env.w(F.e(await v.money(R.prop(v.order, 'delivery_fee'))))
    env.w('</td></tr>\n    ')
  }
  env.w('    <tr class="grand"><td>')
  env.w(F.e(F.__('الإجمالي')))
  env.w('</td><td class="l">')
  env.w(F.e(await v.money(R.prop(v.order, 'total'))))
  env.w('</td></tr>\n    <tr><td class="k">')
  env.w(F.e(F.__('وسيلة الدفع')))
  env.w('</td><td class="l">')
  env.w(
    F.e(
      R.prop(v.order, 'payment_method') === 'بطاقة'
        ? F.__('فيزا')
        : F.__(R.prop(v.order, 'payment_method'))
    )
  )
  env.w('</td></tr>\n    ')
  if (R.cmp(R.prop(v.order, 'points_earned') ?? 0, 0) > 0) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('نقاط ولاء مكتسبة')))
    env.w('</td><td class="l" dir="ltr">')
    env.w(F.e(R.prop(v.order, 'points_earned')))
    env.w('</td></tr>\n    ')
  }
  env.w('</table>\n\n<div class="rule"></div>\n\n\n')
  env.w(
    R.s(
      await env.render(
        'pdf.partials.qr',
        R.m(
          ['eInvoice', R.t(v.show('tpl_show_qr')) ? (v.qr ?? '') : ''],
          ['paperUrl', v.paperUrl ?? ''],
          ['googleReview', v.googleReview ?? ''],
          ['compact', true],
          ['size', R.cmp(v.width, 60) <= 0 ? 0.8 : 0.95]
        ),
        { ...v }
      )
    )
  )
  env.w('\n<div class="rule"></div>\n\n\n<div class="c muted tiny">\n    ')
  v.__currentLoopData = F.preg_split(
    '/\\r\\n|\\r|\\n/',
    v.line('tpl_footer', R.s(F.__('شكرًا لزيارتكم')) + '\n' + R.s(F.__('نتشرف بخدمتكم دائمًا')))
  )
  env.addLoop(v.__currentLoopData)
  L2: for (const [, v2] of R.each(v.__currentLoopData)) {
    v.l = v2
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('        ')
    v.clean = ReceiptTemplate.printableHtml(v.l)
    env.w('        ')
    if (v.clean !== '') {
      env.w(R.s(v.clean))
      if (!R.t(R.prop(v.loop, 'last'))) {
        env.w('<br>')
      }
      env.w(' ')
    }
    env.w('    ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('</div>\n')
}
