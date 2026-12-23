// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { DocumentRenderer } from '../classes/DocumentRenderer.js'
import { ReceiptTemplate } from '../classes/ReceiptTemplate.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any
  v.money = ($v: any): any => F.number_format(R.num($v), 3) + ' ' + R.s(F.__('ر.ع'))
  v.business = await R.prop(v.order, 'business')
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
  v.scale = DocumentRenderer.scale(v.line('tpl_font', 'عادي'))
  v.headerNote = v.line('tpl_header')
  v.vat = v.line('vat_number')
  v.vatNumber = R.t(v.show('tpl_show_vat_no', false)) ? v.vat : ''
  env.w('\n')
  env.startSection('title', v.vat !== '' ? F.__('فاتورة ضريبية') : F.__('فاتورة'))
  env.w('\n')
  env.startSection('meta')
  env.w('    <div>')
  env.w(F.e(F.__('رقم الفاتورة')))
  env.w(': <strong dir="ltr">')
  env.w(F.e(R.prop(v.order, 'number')))
  env.w('</strong></div>\n    ')
  if (R.t(v.show('tpl_show_datetime'))) {
    env.w('    <div><span class="k">')
    env.w(F.e(F.__('التاريخ')))
    env.w(':</span> <span dir="ltr">')
    env.w(F.e(R.call(F.optional(R.prop(v.order, 'ordered_at')), 'format', ['Y-m-d H:i'])))
    env.w('</span></div>\n    ')
  }
  env.w('    ')
  if (R.t(v.show('tpl_show_branch'))) {
    env.w('    <div>')
    env.w(F.e((await R.prop(v.order, 'branch')) ?? F.__('الفرع الرئيسي')))
    env.w('</div>\n    ')
  }
  env.stopSection()
  env.w('\n')
  env.startSection('body')
  env.w('    <table class="grid" style="margin-bottom:12pt">\n        <tr>\n            ')
  if (R.t(v.show('tpl_show_customer'))) {
    env.w(
      '                <td style="width:50%; border-bottom:none; vertical-align:top">\n                    <div class="faint small">'
    )
    env.w(F.e(F.__('العميل')))
    env.w('</div>\n                    <div>')
    env.w(F.e(R.t((_t1 = R.prop(v.order, 'customer_name'))) ? _t1 : F.__('عميل نقدي')))
    env.w('</div>\n                    \n                    ')
    if (!!R.t(v.customerTax)) {
      env.w('                        <div class="muted small" style="margin-top:3pt">')
      env.w(F.e(F.__('الرقم الضريبي (TRN)')))
      env.w(': <span dir="ltr">')
      env.w(F.e(v.customerTax))
      env.w('</span></div>\n                    ')
    }
    env.w('                </td>\n            ')
  }
  env.w(
    '            <td style="border-bottom:none; vertical-align:top">\n                <div class="faint small">'
  )
  env.w(F.e(F.__('وسيلة الدفع')))
  env.w('</div>\n                <div>')
  env.w(F.e(F.__(R.prop(v.order, 'payment_method') ?? 'نقدي')))
  env.w('</div>\n                ')
  if (R.t(v.show('tpl_show_employee'))) {
    env.w('                    <div class="muted small" style="margin-top:3pt">')
    env.w(F.e(F.__('الموظف')))
    env.w(': ')
    env.w(F.e(R.prop(v.order, 'employee_name') ?? '—'))
    env.w('</div>\n                ')
  }
  env.w(
    '            </td>\n        </tr>\n    </table>\n\n    <table class="grid">\n        <thead>\n            <tr>\n                <th style="width:6%" class="num">#</th>\n                <th>'
  )
  env.w(F.e(F.__('الصنف')))
  env.w('</th>\n                <th style="width:12%" class="num">')
  env.w(F.e(F.__('الكمية')))
  env.w('</th>\n                <th style="width:19%" class="amt">')
  env.w(F.e(F.__('السعر')))
  env.w('</th>\n                <th style="width:19%" class="amt">')
  env.w(F.e(F.__('الإجمالي')))
  env.w('</th>\n            </tr>\n        </thead>\n        <tbody>\n            ')
  v.__currentLoopData = await R.prop(v.order, 'items')
  env.addLoop(v.__currentLoopData)
  L1: for (const [k1, v1] of R.each(v.__currentLoopData)) {
    v.i = k1
    v.item = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('                <tr>\n                    <td class="num faint">')
    env.w(F.e(R.add(v.i, 1)))
    env.w('</td>\n                    <td>\n                        ')
    env.w(F.e(R.prop(v.item, 'name')))
    env.w('\n                        ')
    if (R.t(await R.prop(v.item, 'note'))) {
      env.w('<div class="muted small">')
      env.w(F.e(await R.prop(v.item, 'note')))
      env.w('</div>')
    }
    env.w('                    </td>\n                    <td class="num">')
    env.w(F.e(R.prop(v.item, 'quantity')))
    env.w('</td>\n                    <td class="amt">')
    env.w(F.e(await v.money(R.prop(v.item, 'price'))))
    env.w('</td>\n                    <td class="amt">')
    env.w(F.e(await v.money(R.prop(v.item, 'total'))))
    env.w('</td>\n                </tr>\n            ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('        </tbody>\n    </table>\n\n    ')
  if (R.t(v.show('tpl_show_items_count'))) {
    env.w('        <div class="muted small" style="margin-bottom:6pt">\n            ')
    env.w(F.e(F.__('عدد الأصناف')))
    env.w(': <span dir="ltr">')
    env.w(F.e(await R.call(await R.prop(v.order, 'items'), 'count', [])))
    env.w('</span>\n        </div>\n    ')
  }
  env.w(
    '\n    \n    <table style="width:100%"><tr>\n        <td style="width:56%; border:none"></td>\n        <td style="width:44%; border:none">\n            <table class="grid" style="margin:0">\n                <tr><td>'
  )
  env.w(F.e(F.__('المجموع الفرعي')))
  env.w('</td><td class="amt">')
  env.w(F.e(await v.money(R.prop(v.order, 'subtotal'))))
  env.w('</td></tr>\n                ')
  if (R.num(R.prop(v.order, 'discount')) > 0) {
    env.w('                    <tr><td>')
    env.w(F.e(F.__('الخصم')))
    env.w('</td><td class="amt">− ')
    env.w(F.e(await v.money(R.prop(v.order, 'discount'))))
    env.w('</td></tr>\n                ')
  }
  env.w('                \n                ')
  v.vatBase = R.num(R.prop(v.order, 'subtotal')) - R.num(R.prop(v.order, 'discount'))
  v.vatRate =
    R.cmp(v.vatBase, 0) > 0
      ? F.round(R.div(R.num(R.prop(v.order, 'tax')), R.num(v.vatBase)) * 100, 2)
      : 0
  env.w('                <tr>\n                    <td>')
  env.w(F.e(F.__('الضريبة')))
  if (R.cmp(v.vatRate, 0) > 0) {
    env.w(' <span class="faint small">(')
    env.w(F.e(F.rtrim(F.rtrim(F.number_format(v.vatRate, 2, '.', ''), '0'), '.')))
    env.w('%)</span>')
  }
  env.w('</td>\n                    <td class="amt">')
  env.w(F.e(await v.money(R.prop(v.order, 'tax'))))
  env.w('</td>\n                </tr>\n                ')
  if (R.num(R.prop(v.order, 'delivery_fee')) > 0) {
    env.w('                    <tr><td>')
    env.w(F.e(F.__('رسوم التوصيل')))
    env.w('</td><td class="amt">')
    env.w(F.e(await v.money(R.prop(v.order, 'delivery_fee'))))
    env.w('</td></tr>\n                ')
  }
  env.w('                <tfoot>\n                    <tr><td>')
  env.w(F.e(F.__('الإجمالي')))
  env.w('</td><td class="amt">')
  env.w(F.e(await v.money(R.prop(v.order, 'total'))))
  env.w(
    '</td></tr>\n                </tfoot>\n            </table>\n        </td>\n    </tr></table>\n\n    '
  )
  env.w(
    R.s(
      await env.render(
        'pdf.partials.qr',
        R.m(
          ['eInvoice', R.t(v.show('tpl_show_qr')) ? (v.qr ?? '') : ''],
          ['paperUrl', v.paperUrl ?? ''],
          ['googleReview', v.googleReview ?? ''],
          ['size', 1]
        ),
        { ...v }
      )
    )
  )
  env.stopSection()
  env.w('\n')
  env.startSection('foot')
  env.w('    ')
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
  env.stopSection()
  env.w('\n')
  env.w(R.s(await env.render('pdf.layout', null, { ...v })))
}
