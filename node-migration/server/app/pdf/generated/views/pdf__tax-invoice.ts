// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { DocumentRenderer } from '../classes/DocumentRenderer.js'
import { Demo } from '../classes/Demo.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any, _t2: any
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
  v.money = async ($v: any) => await Demo.moneyBase($v)
  v.business = R.t(v.show('tpl_show_logo', false))
    ? v.business
    : F.array_merge(v.business ?? R.l(), R.m(['logo', null]))
  v.vatNumber = R.s(R.at(v.vat, 'number') ?? '')
  v.headerNote = v.line('tpl_header')
  env.w('\n')
  env.startSection('title', F.__('فاتورة ضريبية'))
  env.w('\n')
  env.startSection('meta')
  env.w('    <div>')
  env.w(F.e(F.__('رقم:')))
  env.w(' <strong dir="ltr">')
  env.w(F.e(R.prop(v.order, 'number')))
  env.w('</strong></div>\n    ')
  if (R.t(v.show('tpl_show_datetime'))) {
    env.w('    <div><span class="k">')
    env.w(F.e(F.__('التاريخ:')))
    env.w('</span> <span dir="ltr">')
    env.w(
      F.e(
        R.call(F.optional(R.prop(v.order, 'ordered_at')), 'format', ['Y-m-d H:i']) ?? v.generatedAt
      )
    )
    env.w('</span></div>\n    ')
  }
  env.w('    ')
  if (v.line('tpl_header') !== '') {
    env.w('    <div>')
    env.w(F.e(v.line('tpl_header')))
    env.w('</div>\n    ')
  }
  env.stopSection()
  env.w('\n')
  env.startSection('body')
  env.w(
    '    <table class="grid" style="margin-bottom:12pt">\n        <tr>\n            <td style="width:50%; border-bottom:none; vertical-align:top">\n                <div class="faint small">'
  )
  env.w(F.e(F.__('العميل')))
  env.w('</div>\n                <div>')
  env.w(F.e(R.t((_t1 = R.prop(v.order, 'customer_name'))) ? _t1 : F.__('عميل نقدي')))
  env.w('</div>\n                ')
  if (!!R.t(v.customerTax)) {
    env.w('                    <div class="muted small" style="margin-top:3pt">')
    env.w(F.e(F.__('الرقم الضريبي (TRN):')))
    env.w(' <span dir="ltr">')
    env.w(F.e(v.customerTax))
    env.w('</span></div>\n                ')
  }
  env.w(
    '            </td>\n            <td style="border-bottom:none; vertical-align:top">\n                <div class="faint small">'
  )
  env.w(F.e(F.__('وسيلة الدفع')))
  env.w('</div>\n                <div>')
  env.w(F.e(F.__(R.prop(v.order, 'payment_method'))))
  env.w('</div>\n                ')
  if (R.t(v.show('tpl_show_branch')) && R.t(await R.prop(v.order, 'branch'))) {
    env.w('                    <div class="muted small" style="margin-top:3pt">')
    env.w(F.e(F.__('الفرع:')))
    env.w(' ')
    env.w(F.e(await R.prop(v.order, 'branch')))
    env.w('</div>\n                ')
  }
  env.w('                ')
  if (R.t(v.show('tpl_show_employee'))) {
    env.w('                    <div class="muted small">')
    env.w(F.e(F.__('الموظف:')))
    env.w(' ')
    env.w(F.e(R.t((_t2 = R.prop(v.order, 'employee_name'))) ? _t2 : '—'))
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
    v.it = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('                <tr>\n                    <td class="num faint">')
    env.w(F.e(R.add(v.i, 1)))
    env.w('</td>\n                    <td>')
    env.w(F.e(R.prop(v.it, 'name')))
    env.w('</td>\n                    <td class="num">')
    env.w(F.e(R.prop(v.it, 'quantity')))
    env.w('</td>\n                    <td class="amt">')
    env.w(F.e(await v.money(R.prop(v.it, 'price'))))
    env.w('</td>\n                    <td class="amt">')
    env.w(F.e(await v.money(R.prop(v.it, 'total'))))
    env.w('</td>\n                </tr>\n            ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('        </tbody>\n    </table>\n\n    ')
  if (R.t(v.show('tpl_show_items_count'))) {
    env.w('        <div class="muted small" style="margin-bottom:6pt">\n            ')
    env.w(F.e(F.__('عدد الأصناف:')))
    env.w(' <span dir="ltr">')
    env.w(F.e(await R.call(await R.prop(v.order, 'items'), 'count', [])))
    env.w('</span>\n        </div>\n    ')
  }
  env.w(
    '\n    <table style="width:100%"><tr>\n        <td style="width:56%; border:none"></td>\n        <td style="width:44%; border:none">\n            <table class="grid" style="margin:0">\n                <tr><td>'
  )
  env.w(F.e(F.__('المجموع الفرعي (قبل الضريبة)')))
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
  env.w('                ')
  if (R.num(R.prop(v.order, 'delivery_fee')) > 0) {
    env.w('                    <tr><td>')
    env.w(F.e(F.__('رسوم التوصيل')))
    env.w('</td><td class="amt">')
    env.w(F.e(await v.money(R.prop(v.order, 'delivery_fee'))))
    env.w('</td></tr>\n                ')
  }
  env.w('                <tr>\n                    <td>')
  env.w(F.e(F.__('ضريبة القيمة المضافة')))
  env.w('\n                        <span class="faint small">(')
  env.w(
    F.e(F.rtrim(F.rtrim(F.number_format(R.num(R.at(v.vat, 'rate') ?? 0), 2, '.', ''), '0'), '.'))
  )
  env.w('%)</span>\n                    </td>\n                    <td class="amt">')
  env.w(F.e(await v.money(R.prop(v.order, 'tax'))))
  env.w('</td>\n                </tr>\n                <tfoot>\n                    <tr><td>')
  env.w(F.e(F.__('الإجمالي المستحقّ')))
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
          ['googleReview', ''],
          ['size', 1]
        ),
        { ...v }
      )
    )
  )
  env.stopSection()
  env.w('\n')
  env.startSection('foot')
  env.w('    <div class="c">\n        ')
  v.__currentLoopData = F.preg_split('/\\r\\n|\\r|\\n/', v.line('tpl_footer'))
  env.addLoop(v.__currentLoopData)
  L2: for (const [, v2] of R.each(v.__currentLoopData)) {
    v.l = v2
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('            ')
    if (F.trim(v.l) !== '') {
      env.w('<div>')
      env.w(F.e(v.l))
      env.w('</div>')
    }
    env.w('        ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('        <div>')
  env.w(F.e(F.__('فاتورة ضريبية صادرة آليًا عبر نظام Abad POS')))
  env.w(' — <span dir="ltr">')
  env.w(F.e(v.generatedAt))
  env.w('</span> — ')
  env.w(F.e(F.__('القيم بالريال العماني')))
  env.w('</div>\n    </div>\n')
  env.stopSection()
  env.w('\n')
  env.w(R.s(await env.render('pdf.layout', null, { ...v })))
}
