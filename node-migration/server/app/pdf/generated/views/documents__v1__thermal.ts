// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Money } from '../classes/Money.js'
import { NotesAndEdits } from '../classes/NotesAndEdits.js'
import { ItemAddons } from '../classes/ItemAddons.js'
import { Paper } from '../classes/Paper.js'
import { GiftCardProduct } from '../classes/GiftCardProduct.js'
import { CustomArrangement } from '../classes/CustomArrangement.js'
import { PaymentMethods } from '../classes/PaymentMethods.js'
import { OrderPaymentState } from '../classes/OrderPaymentState.js'
import { ReceiptTemplate } from '../classes/ReceiptTemplate.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any
  env.w('\n')
  v.money = ($v: any): any => Money.format(R.num($v), v.currency)
  v.notesOn = await NotesAndEdits.on(R.int(R.prop(v.order, 'business_id')))
  v.business = await R.prop(v.order, 'business')
  v.stamped = R.obj(
    R.add(
      F.array_filter(v.seller ?? R.l()),
      R.m(
        ['name', R.prop(v.business, 'name') ?? null],
        ['city', R.prop(v.business, 'city') ?? null],
        ['phone', R.prop(v.business, 'phone') ?? null]
      )
    )
  )
  R.setProp(v.stamped, 'logo', v.logo ?? null)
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
  v.vat = v.line('vat_number')
  v.phone = R.t(v.show('tpl_show_phone')) ? (R.prop(v.stamped, 'phone') ?? null) : null
  env.w(R.s(await env.render('documents.v1.partials.thermal-tokens', null, { ...v })))
  env.w('\n\n<div class="paper">\n\n<div class="c">\n    \n    ')
  if (R.t(v.show('tpl_show_logo')) && R.t(R.prop(v.stamped, 'logo') ?? null)) {
    env.w('        <img src="')
    env.w(F.e(R.prop(v.stamped, 'logo')))
    env.w('" style="max-height:30pt; margin-bottom:2pt;" alt="">\n    ')
  }
  env.w('    <div class="shop">')
  env.w(F.e(R.prop(v.stamped, 'name') ?? F.__('نظام Abad POS')))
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
  if (R.t(R.prop(v.stamped, 'city')) || R.t(v.phone)) {
    env.w('        <div class="muted tiny">\n            ')
    env.w(F.e(R.prop(v.stamped, 'city')))
    if (R.t(R.prop(v.stamped, 'city')) && R.t(v.phone)) {
      env.w(' · ')
    }
    env.w('<span dir="ltr">')
    env.w(F.e(v.phone))
    env.w('</span>\n        </div>\n    ')
  }
  env.w('    \n    ')
  if ((v.website ?? '') !== '') {
    env.w('        <div class="muted tiny" dir="ltr">')
    env.w(F.e(v.website))
    env.w('</div>\n    ')
  }
  env.w('    ')
  if (R.t(v.show('tpl_show_vat_no', false)) && v.vat !== '') {
    env.w('        <div class="muted tiny">')
    env.w(F.e(F.__('الرقم الضريبي')))
    env.w(': <span dir="ltr">')
    env.w(F.e(v.vat))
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
  env.w('</div>\n\n<div class="rule"></div>\n\n\n<div class="c doctype">')
  env.w(F.e(v.vat !== '' ? F.__('فاتورة ضريبية') : F.__('فاتورة')))
  env.w('</div>\n\n<table class="kv">\n    <tr><td class="k">')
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
    '</table>\n\n<div class="rule"></div>\n\n<table class="items">\n    <thead>\n        <tr>\n            \n            <th>'
  )
  env.w(F.e(F.__('الصنف')))
  env.w('</th>\n            <th style="width:24%; text-align:center">')
  env.w(F.e(F.__('السعر')))
  env.w('</th>\n            <th style="width:14%; text-align:center">')
  env.w(F.e(F.__('كمية')))
  env.w('</th>\n            <th style="width:26%">')
  env.w(F.e(F.__('الإجمالي')))
  env.w('</th>\n        </tr>\n    </thead>\n    <tbody>\n        ')
  v.__currentLoopData = await R.prop(v.order, 'items')
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.it = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('            \n            \n            ')
    v.extras = await ItemAddons.of(v.it)
    env.w('            ')
    v.joined = F.in_array(R.at(v.extras, 'mode'), R.l('priced', 'bundled'), true) ? 'joined' : ''
    env.w('            <tr>\n                \n                <td class="name bidi ')
    env.w(F.e(v.joined))
    env.w('" dir="')
    env.w(F.e(Paper.dirOf(R.prop(v.it, 'name'))))
    env.w('">\n                    ')
    env.w(F.e(R.prop(v.it, 'name')))
    env.w('\n                    \n                    ')
    if (F.filled(R.prop(v.it, 'variant_name'))) {
      env.w('                        <div class="muted tiny">')
      env.w(F.e(F.__('المقاس')))
      env.w(': <span dir="')
      env.w(F.e(Paper.dirOf(R.prop(v.it, 'variant_name'))))
      env.w('">')
      env.w(F.e(R.prop(v.it, 'variant_name')))
      env.w('</span></div>\n                    ')
    }
    env.w('                    \n                    ')
    v.itemNote = await GiftCardProduct.paperNote(v.it, v.order)
    env.w('                    ')
    if (R.t(v.itemNote)) {
      env.w('                        \n                        ')
      if (R.t(v.notesOn)) {
        env.w('                            <div class="muted tiny">')
        env.w(F.e(F.__('ملاحظة المنتج')))
        env.w(': <span dir="')
        env.w(F.e(Paper.dirOf(v.itemNote)))
        env.w('">')
        env.w(F.e(v.itemNote))
        env.w('</span></div>\n                        ')
      } else {
        env.w('                            <div class="muted tiny">— ')
        env.w(F.e(v.itemNote))
        env.w('</div>\n                        ')
      }
      env.w('                    ')
    }
    env.w('                    \n                    \n                    ')
    v.customLines = R.t(R.call(v.it, 'isCustom', []))
      ? CustomArrangement.paperLines(R.prop(v.it, 'custom_details'))
      : R.l()
    env.w('                    ')
    v.__currentLoopData = v.customLines
    env.addLoop(v.__currentLoopData)
    L2: for (const [, v2] of R.each(v.__currentLoopData)) {
      v.opt = v2
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                        \n                        <div class="muted tiny" dir="')
      env.w(F.e(Paper.dirOf(R.s(R.at(v.opt, 'label')) + ' ' + R.s(R.at(v.opt, 'value')))))
      env.w('">— ')
      env.w(F.e(R.at(v.opt, 'label')))
      env.w(': ')
      env.w(F.e(R.at(v.opt, 'value')))
      env.w('</div>\n                    ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('                    \n                    ')
    if (R.at(v.extras, 'mode') === 'included') {
      env.w('                        ')
      v.__currentLoopData = R.at(v.extras, 'rows')
      env.addLoop(v.__currentLoopData)
      L3: for (const [, v3] of R.each(v.__currentLoopData)) {
        v.addon = v3
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('                            <div class="tiny" data-addon="included">+ <span dir="')
        env.w(F.e(Paper.dirOf(R.at(v.addon, 'name'))))
        env.w('">')
        env.w(F.e(R.at(v.addon, 'name')))
        env.w('</span> × <span dir="ltr">')
        env.w(F.e(R.at(v.addon, 'qty')))
        env.w('</span> <span class="muted">— ')
        env.w(F.e(F.__('ضمن السعر')))
        env.w('</span></div>\n                        ')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('                    ')
    }
    env.w('                </td>\n                <td class="c ')
    env.w(F.e(v.joined))
    env.w('"><span dir="ltr">')
    env.w(F.e(await v.money(R.prop(v.it, 'price'))))
    env.w('</span></td>\n                <td class="c ')
    env.w(F.e(v.joined))
    env.w('" dir="ltr">')
    env.w(F.e(R.prop(v.it, 'quantity')))
    env.w('</td>\n                <td class="l ')
    env.w(F.e(v.joined))
    env.w('"><span dir="ltr">')
    env.w(F.e(await v.money(R.prop(v.it, 'total'))))
    env.w('</span></td>\n            </tr>\n            ')
    if (R.at(v.extras, 'mode') === 'priced') {
      env.w('                ')
      v.__currentLoopData = R.at(v.extras, 'rows')
      env.addLoop(v.__currentLoopData)
      L4: for (const [, v4] of R.each(v.__currentLoopData)) {
        v.addon = v4
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('                    ')
        v.edge = R.t(R.prop(v.loop, 'last')) ? 'addon addon-last' : 'addon'
        env.w(
          '                    <tr data-addon="priced">\n                        <td class="name '
        )
        env.w(F.e(v.edge))
        env.w('">+ <span dir="')
        env.w(F.e(Paper.dirOf(R.at(v.addon, 'name'))))
        env.w('">')
        env.w(F.e(R.at(v.addon, 'name')))
        env.w('</span></td>\n                        <td class="c ')
        env.w(F.e(v.edge))
        env.w('"><span dir="ltr">')
        env.w(F.e(await v.money(R.at(v.addon, 'unit'))))
        env.w('</span></td>\n                        <td class="c ')
        env.w(F.e(v.edge))
        env.w('" dir="ltr">')
        env.w(F.e(R.at(v.addon, 'qty')))
        env.w('</td>\n                        <td class="l ')
        env.w(F.e(v.edge))
        env.w('"><span dir="ltr">')
        env.w(F.e(await v.money(R.at(v.addon, 'total'))))
        env.w('</span></td>\n                    </tr>\n                ')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('            ')
    } else if (R.at(v.extras, 'mode') === 'bundled') {
      env.w(
        '                \n                <tr data-addon="bundled">\n                    <td class="name addon addon-last">+ '
      )
      env.w(F.e(F.__('إضافات')))
      env.w(': <span dir="')
      env.w(F.e(Paper.dirOf(R.at(v.extras, 'names'))))
      env.w('">')
      env.w(F.e(R.at(v.extras, 'names')))
      env.w(
        '</span></td>\n                    <td class="addon addon-last"></td>\n                    <td class="addon addon-last"></td>\n                    <td class="l addon addon-last"><span dir="ltr">'
      )
      env.w(F.e(await v.money(R.at(v.extras, 'total'))))
      env.w('</span></td>\n                </tr>\n            ')
    }
    env.w('        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('    </tbody>\n</table>\n\n\n')
  if (R.t(v.notesOn) && F.filled(await R.prop(v.order, 'notes'))) {
    env.w(
      '    <div class="tiny" style="margin-top:3pt" data-order-notes>\n        <span class="muted">'
    )
    env.w(F.e(F.__('ملاحظات الطلب')))
    env.w(':</span>\n        <div dir="')
    env.w(F.e(Paper.dirOf(await R.prop(v.order, 'notes'))))
    env.w('" style="white-space:pre-wrap">')
    env.w(F.e(await R.prop(v.order, 'notes')))
    env.w('</div>\n    </div>\n')
  }
  env.w('\n')
  if (R.t(v.show('tpl_show_items_count'))) {
    env.w('    \n    <div class="muted tiny" style="margin-top:2pt">')
    env.w(F.e(F.__('عدد القطع')))
    env.w(': <span dir="ltr">')
    env.w(F.e(v.itemsCount))
    env.w('</span></div>\n')
  }
  env.w('\n<div class="rule"></div>\n\n<table class="tot">\n    <tr><td class="k">')
  env.w(F.e(F.__('المجموع الفرعي')))
  env.w('</td><td class="l"><span dir="ltr">')
  env.w(F.e(await v.money(R.prop(v.order, 'subtotal'))))
  env.w('</span></td></tr>\n    \n    ')
  v.loyaltyOff = R.call(v.order, 'loyaltyDiscount', [])
  env.w('    ')
  if (F.round(R.num(R.prop(v.order, 'discount')) - R.num(v.loyaltyOff), 3) > 0) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('الخصم')))
    env.w('</td><td class="l"><span dir="ltr">')
    env.w(F.e(await v.money(R.num(R.prop(v.order, 'discount')) - R.num(v.loyaltyOff))))
    env.w('</span></td></tr>\n    ')
  }
  env.w('    ')
  if (R.cmp(v.loyaltyOff, 0) > 0) {
    env.w('        <tr data-loyalty><td class="k">')
    env.w(F.e(F.__('خصم نقاط الولاء')))
    env.w(' (<span dir="ltr">')
    env.w(F.e(R.int(R.prop(v.order, 'redeemed_points'))))
    env.w('</span> ')
    env.w(F.e(F.__('نقطة')))
    env.w(')</td><td class="l"><span dir="ltr">')
    env.w(F.e(await v.money(v.loyaltyOff)))
    env.w('</span></td></tr>\n    ')
  }
  env.w('    ')
  if (R.num(R.prop(v.order, 'tax')) > 0) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('الضريبة')))
    env.w('</td><td class="l"><span dir="ltr">')
    env.w(F.e(await v.money(R.prop(v.order, 'tax'))))
    env.w('</span></td></tr>\n    ')
  }
  env.w('    ')
  if (R.num(R.prop(v.order, 'delivery_fee')) > 0) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('رسوم التوصيل')))
    env.w('</td><td class="l"><span dir="ltr">')
    env.w(F.e(await v.money(R.prop(v.order, 'delivery_fee'))))
    env.w('</span></td></tr>\n    ')
  }
  env.w('    <tr class="grand"><td>')
  env.w(F.e(F.__('الإجمالي')))
  env.w('</td><td class="l"><span dir="ltr">')
  env.w(F.e(await v.money(R.prop(v.order, 'total'))))
  env.w('</span></td></tr>\n    \n    <tr><td class="k">')
  env.w(F.e(F.__('وسيلة الدفع')))
  env.w('</td><td class="l">')
  env.w(F.e(PaymentMethods.onReceipt(v.order)))
  env.w('</td></tr>\n    \n    \n    ')
  if (
    R.t(v.show('tpl_show_payment_status', false)) &&
    F.filled(R.prop(v.order, 'payment_status'))
  ) {
    env.w('        ')
    v.pay = R.t(R.prop(v.order, 'exists')) ? await OrderPaymentState.of(v.order) : null
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('حالة الدفع')))
    env.w('</td><td class="l">')
    env.w(F.e(F.__(R.t(v.pay) ? R.at(v.pay, 'label') : R.prop(v.order, 'payment_status'))))
    env.w('</td></tr>\n    ')
  }
  env.w('    ')
  if (R.cmp(R.prop(v.order, 'points_earned') ?? 0, 0) > 0) {
    env.w('        <tr><td class="k">')
    env.w(F.e(F.__('نقاط ولاء مكتسبة')))
    env.w('</td><td class="l" dir="ltr">')
    env.w(F.e(R.prop(v.order, 'points_earned')))
    env.w('</td></tr>\n    ')
  }
  env.w('</table>\n\n<div class="rule"></div>\n\n')
  env.w(
    R.s(
      await env.render(
        'documents.v1.partials.qr',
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
  L5: for (const [, v5] of R.each(v.__currentLoopData)) {
    v.l = v5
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
  env.w('</div>\n\n</div>\n')
}
