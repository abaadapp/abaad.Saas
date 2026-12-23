// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any, _t2: any, _t3: any
  env.startSection(
    'title',
    R.cmp(R.prop(v.invoice, 'tax_total'), 0) > 0 && v.vatNumber !== ''
      ? F.__('فاتورة ضريبية')
      : F.__('فاتورة')
  )
  env.w('\n')
  env.startSection('meta')
  env.w('    \n    <div>')
  env.w(F.e(F.__('رقم الفاتورة:')))
  env.w(' ')
  env.w(F.e(R.t((_t1 = R.prop(v.invoice, 'number'))) ? _t1 : F.__('مسودة')))
  env.w('</div>\n    <div>')
  env.w(F.e(F.__('تاريخ الإصدار:')))
  env.w(' ')
  env.w(F.e(R.call(F.optional(R.prop(v.invoice, 'issued_at')), 'format', ['Y-m-d'])))
  env.w('</div>\n    ')
  if (R.t(R.prop(v.invoice, 'due_at'))) {
    env.w('        <div>')
    env.w(F.e(F.__('تاريخ الاستحقاق:')))
    env.w(' ')
    env.w(F.e(R.call(R.prop(v.invoice, 'due_at'), 'format', ['Y-m-d'])))
    env.w('</div>\n    ')
  }
  env.w('    \n    ')
  if (R.prop(v.invoice, 'payment_terms_days') != null) {
    env.w('        <div>\n            ')
    env.w(F.e(F.__('شروط الدفع:')))
    env.w('\n            ')
    env.w(
      F.e(
        R.int(R.prop(v.invoice, 'payment_terms_days')) === 0
          ? F.__('مستحق فورًا')
          : F.__('صافي :n يومًا', R.m(['n', R.int(R.prop(v.invoice, 'payment_terms_days'))]))
      )
    )
    env.w('\n        </div>\n    ')
  }
  env.stopSection()
  env.w('\n')
  env.startSection('body')
  env.w('    \n    ')
  v.partyFields = F.array_values(
    F.array_filter(
      R.l(
        R.m(['label', F.__('الرقم الضريبي')], ['value', R.prop(v.invoice, 'customer_tax_number')]),
        R.m(['label', F.__('السجل التجاري')], ['value', R.prop(v.invoice, 'customer_cr')])
      ),
      ($f: any): any => F.filled(R.at($f, 'value'))
    )
  )
  env.w(
    '\n    <table class="grid">\n        <tr>\n            \n            <td style="width:50%;"><strong>'
  )
  env.w(F.e(F.__('فاتورة إلى:')))
  env.w('</strong> ')
  env.w(F.e(R.t((_t2 = R.prop(v.invoice, 'customer_name'))) ? _t2 : '—'))
  env.w('</td>\n            ')
  if (!R.same(v.partyFields, R.l())) {
    env.w('                <td style="width:50%;"><strong>')
    env.w(F.e(R.at(R.at(v.partyFields, 0), 'label')))
    env.w(':</strong> ')
    env.w(F.e(R.at(R.at(v.partyFields, 0), 'value')))
    env.w('</td>\n            ')
  } else {
    env.w('                <td style="width:50%;"></td>\n            ')
  }
  env.w('        </tr>\n        ')
  if (F.count(v.partyFields) > 1) {
    env.w('            <tr>\n                <td><strong>')
    env.w(F.e(R.at(R.at(v.partyFields, 1), 'label')))
    env.w(':</strong> ')
    env.w(F.e(R.at(R.at(v.partyFields, 1), 'value')))
    env.w('</td>\n                <td></td>\n            </tr>\n        ')
  }
  env.w('    </table>\n\n    \n    ')
  v.orgFields = F.array_values(
    F.array_filter(
      R.l(
        R.m(['label', F.__('رقم أمر الشراء (PO)')], ['value', R.prop(v.invoice, 'po_number')]),
        R.m(['label', F.__('رقم العقد')], ['value', R.prop(v.invoice, 'contract_number')]),
        R.m(['label', F.__('رقم المرجع')], ['value', R.prop(v.invoice, 'external_reference')]),
        R.m(['label', F.__('القسم / الإدارة')], ['value', R.prop(v.invoice, 'department')]),
        R.m(['label', F.__('مركز التكلفة')], ['value', R.prop(v.invoice, 'cost_center')]),
        R.m(['label', F.__('موجه إلى / عناية')], ['value', R.prop(v.invoice, 'attention_to')])
      ),
      ($f: any): any => F.filled(R.at($f, 'value'))
    )
  )
  env.w('\n    ')
  if (!R.same(v.orgFields, R.l())) {
    env.w('        <table class="grid">\n            ')
    v.__currentLoopData = F.array_chunk(v.orgFields, 2)
    env.addLoop(v.__currentLoopData)
    L1: for (const [, v1] of R.each(v.__currentLoopData)) {
      v.pair = v1
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                <tr>\n                    ')
      v.__currentLoopData = v.pair
      env.addLoop(v.__currentLoopData)
      L2: for (const [, v2] of R.each(v.__currentLoopData)) {
        v.field = v2
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('                        <td style="width:50%;"><strong>')
        env.w(F.e(R.at(v.field, 'label')))
        env.w(':</strong> ')
        env.w(F.e(R.at(v.field, 'value')))
        env.w('</td>\n                    ')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('                    \n                    ')
      if (F.count(v.pair) === 1) {
        env.w('                        <td style="width:50%;"></td>\n                    ')
      }
      env.w('                </tr>\n            ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('        </table>\n    ')
  }
  env.w('\n    <table class="grid">\n        <thead>\n            <tr>\n                <th>')
  env.w(F.e(F.__('البيان')))
  env.w('</th>\n                <th>')
  env.w(F.e(F.__('الكمية')))
  env.w('</th>\n                <th>')
  env.w(F.e(F.__('السعر')))
  env.w('</th>\n                <th>')
  env.w(F.e(F.__('الضريبة')))
  env.w('</th>\n                <th>')
  env.w(F.e(F.__('الإجمالي')))
  env.w('</th>\n            </tr>\n        </thead>\n        <tbody>\n            ')
  v.__currentLoopData = await R.prop(v.invoice, 'items')
  env.addLoop(v.__currentLoopData)
  L3: for (const [, v3] of R.each(v.__currentLoopData)) {
    v.item = v3
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w('                <tr>\n                    <td>')
    env.w(F.e(R.prop(v.item, 'description')))
    env.w('</td>\n                    <td>')
    env.w(
      F.e(
        F.rtrim(F.rtrim(F.number_format(R.num(R.prop(v.item, 'quantity')), 3, '.', ''), '0'), '.')
      )
    )
    env.w('</td>\n                    <td>')
    env.w(F.e(F.number_format(R.num(R.prop(v.item, 'unit_price')), 3)))
    env.w('</td>\n                    <td>')
    env.w(F.e(F.number_format(R.num(R.prop(v.item, 'tax_amount')), 3)))
    env.w('</td>\n                    <td>')
    env.w(F.e(F.number_format(R.num(R.prop(v.item, 'line_total')), 3)))
    env.w('</td>\n                </tr>\n            ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('        </tbody>\n    </table>\n\n    <table class="grid">\n        <tr><td>')
  env.w(F.e(F.__('المجموع الفرعي')))
  env.w('</td><td>')
  env.w(F.e(F.number_format(R.num(R.prop(v.invoice, 'subtotal')), 3)))
  env.w('</td></tr>\n        \n        ')
  v.ownDiscount = F.round(
    R.num(R.prop(v.invoice, 'discount_total')) - R.num(R.prop(v.invoice, 'loyalty_discount')),
    3
  )
  env.w('        ')
  if (R.cmp(v.ownDiscount, 0) > 0) {
    env.w('            <tr><td>')
    env.w(F.e(F.__('الخصم')))
    env.w('</td><td>')
    env.w(F.e(F.number_format(v.ownDiscount, 3)))
    env.w('</td></tr>\n        ')
  }
  env.w('        ')
  if (R.num(R.prop(v.invoice, 'loyalty_discount')) > 0) {
    env.w('            <tr data-loyalty><td>')
    env.w(F.e(F.__('خصم نقاط الولاء')))
    env.w(' (')
    env.w(F.e(R.int(R.prop(v.invoice, 'loyalty_points'))))
    env.w(' ')
    env.w(F.e(F.__('نقطة')))
    env.w(')</td><td>')
    env.w(F.e(F.number_format(R.num(R.prop(v.invoice, 'loyalty_discount')), 3)))
    env.w('</td></tr>\n        ')
  }
  env.w('        ')
  if (R.num(R.prop(v.invoice, 'tax_total')) > 0) {
    env.w('            <tr><td>')
    env.w(F.e(F.__('الضريبة')))
    env.w('</td><td>')
    env.w(F.e(F.number_format(R.num(R.prop(v.invoice, 'tax_total')), 3)))
    env.w('</td></tr>\n        ')
  }
  env.w('        <tr><td><strong>')
  env.w(F.e(F.__('الإجمالي')))
  env.w('</strong></td><td><strong>')
  env.w(F.e(F.number_format(R.num(R.prop(v.invoice, 'total')), 3)))
  env.w('</strong></td></tr>\n        <tr><td>')
  env.w(F.e(F.__('المسدَّد')))
  env.w('</td><td>')
  env.w(F.e(F.number_format(v.paid, 3)))
  env.w('</td></tr>\n        <tr><td><strong>')
  env.w(F.e(F.__('الباقي')))
  env.w('</strong></td><td><strong>')
  env.w(F.e(F.number_format(v.outstanding, 3)))
  env.w('</strong></td></tr>\n    </table>\n\n    \n    ')
  if (R.t(await R.prop(v.invoice, 'notes')) && R.t(v.showNotes ?? true)) {
    env.w('        <p class="small">')
    env.w(F.e(await R.prop(v.invoice, 'notes')))
    env.w('</p>\n    ')
  }
  env.w('\n    \n    ')
  if (R.t(v.bank)) {
    env.w('        <p class="small">\n            ')
    env.w(F.e(F.__('للسداد:')))
    env.w(' ')
    env.w(F.e(R.t((_t3 = R.prop(v.bank, 'bank_name'))) ? _t3 : ''))
    env.w('\n            ')
    if (R.t(R.prop(v.bank, 'account_name'))) {
      env.w(' — ')
      env.w(F.e(R.prop(v.bank, 'account_name')))
      env.w(' ')
    }
    env.w('            ')
    if (R.t(R.prop(v.bank, 'iban'))) {
      env.w(' — ')
      env.w(F.e(F.__('الآيبان:')))
      env.w(' <span dir="ltr">')
      env.w(F.e(R.prop(v.bank, 'iban')))
      env.w('</span> ')
    }
    env.w('        </p>\n    ')
  }
  env.stopSection()
  env.w('\n\n')
  env.startSection('foot')
  env.w('    ')
  env.w(F.e(v.footerNote ?? ''))
  env.w('\n')
  env.stopSection()
  env.w('\n')
  env.w(R.s(await env.render('pdf.layout', null, { ...v })))
}
