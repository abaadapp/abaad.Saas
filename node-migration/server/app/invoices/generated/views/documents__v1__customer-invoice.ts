// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Money } from '../classes/Money.js'
import { CustomerInvoice } from '../classes/CustomerInvoice.js'
import { InvoiceAfterDocuments } from '../classes/InvoiceAfterDocuments.js'
import { CustomerInvoiceEdits } from '../classes/CustomerInvoiceEdits.js'
import { Paper } from '../classes/Paper.js'
import { InvoiceLineDetails } from '../classes/InvoiceLineDetails.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any, _t2: any, _t3: any, _t4: any
  v.amount = ($v: any): any => Money.amount(R.num($v), v.currency)
  v.money = ($v: any): any => Money.format(R.num($v), v.currency)
  v.vat = F.trim(R.s(v.vatNumber ?? ''))
  v.issuerCap = 'البائع'
  v.orgFields = F.array_values(
    F.array_filter(
      R.l(
        R.m(['label', 'رقم أمر الشراء (PO)'], ['value', R.prop(v.invoice, 'po_number')]),
        R.m(['label', 'رقم العقد'], ['value', R.prop(v.invoice, 'contract_number')]),
        R.m(['label', 'رقم المرجع'], ['value', R.prop(v.invoice, 'external_reference')]),
        R.m(['label', 'القسم / الإدارة'], ['value', R.prop(v.invoice, 'department')]),
        R.m(['label', 'مركز التكلفة'], ['value', R.prop(v.invoice, 'cost_center')]),
        R.m(['label', 'موجه إلى / عناية'], ['value', R.prop(v.invoice, 'attention_to')])
      ),
      ($f: any): any => F.filled(R.at($f, 'value'))
    )
  )
  v.terms =
    R.prop(v.invoice, 'payment_terms_days') == null
      ? null
      : R.int(R.prop(v.invoice, 'payment_terms_days')) === 0
        ? F.__('مستحق فورًا')
        : F.__('صافي :n يومًا', R.m(['n', R.int(R.prop(v.invoice, 'payment_terms_days'))]))
  v.totals = R.l(
    R.m(['label', 'المجموع الفرعي'], ['value', v.amount(R.prop(v.invoice, 'subtotal'))])
  )
  v.ownDiscount = F.round(
    R.num(R.prop(v.invoice, 'discount_total')) - R.num(R.prop(v.invoice, 'loyalty_discount')),
    3
  )
  if (R.cmp(v.ownDiscount, 0) > 0) {
    v.totals = R.put(
      v.totals,
      [R.NEXT],
      R.m(['label', 'الخصم'], ['value', '− ' + R.s(v.amount(v.ownDiscount))])
    )
  }
  if (R.num(R.prop(v.invoice, 'loyalty_discount')) > 0) {
    v.totals = R.put(
      v.totals,
      [R.NEXT],
      R.m(
        ['label', 'خصم نقاط الولاء'],
        ['value', '− ' + R.s(v.amount(R.prop(v.invoice, 'loyalty_discount')))],
        ['hint', R.s(R.int(R.prop(v.invoice, 'loyalty_points'))) + ' ' + R.s(F.__('نقطة'))]
      )
    )
  }
  if (R.num(R.prop(v.invoice, 'tax_total')) > 0) {
    v.totals = R.put(
      v.totals,
      [R.NEXT],
      R.m(['label', 'ضريبة القيمة المضافة'], ['value', v.amount(R.prop(v.invoice, 'tax_total'))])
    )
  }
  v.totals = R.put(
    v.totals,
    [R.NEXT],
    R.m(
      ['label', 'الإجمالي'],
      ['value', await v.money(R.prop(v.invoice, 'total'))],
      ['grand', true]
    )
  )
  v.after = R.same(R.prop(v.invoice, 'status'), CustomerInvoice.DRAFT)
    ? null
    : await InvoiceAfterDocuments.for(v.invoice)
  if (v.after != null) {
    if (F.count(v.totals) === 2 && (R.at(R.at(v.totals, 0), 'label') ?? '') === 'المجموع الفرعي') {
      F.array_shift(v.totals)
    }
    v.totals = R.put(
      v.totals,
      [R.NEXT],
      R.m(
        ['label', 'إشعارات دائنة'],
        [
          'hint',
          R.call(await R.call(F.collect(R.at(v.after, 'notes')), 'pluck', ['number']), 'implode', [
            '، ',
          ]),
        ],
        ['value', '− ' + R.s(v.amount(R.at(v.after, 'credited')))]
      )
    )
    v.totals = R.put(
      v.totals,
      [R.NEXT],
      R.m(
        ['label', 'صافي الفاتورة بعد الإشعارات'],
        ['value', await v.money(R.at(v.after, 'net'))],
        ['grand', true]
      )
    )
    v.totals = R.put(
      v.totals,
      [R.NEXT],
      R.m(['label', 'المسدَّد'], ['value', v.amount(R.at(v.after, 'paid'))])
    )
    v.totals = R.put(
      v.totals,
      [R.NEXT],
      R.m(['label', 'المردود نقدًا للعميل'], ['value', v.amount(R.at(v.after, 'refunded'))])
    )
    v.totals = R.put(
      v.totals,
      [R.NEXT],
      R.m(
        ['label', 'الباقي على العميل'],
        ['value', await v.money(R.at(v.after, 'outstanding'))],
        ['due', R.cmp(R.at(v.after, 'outstanding'), 0) > 0]
      )
    )
    if (R.cmp(R.at(v.after, 'customer_credit'), 0) > 0) {
      v.totals = R.put(
        v.totals,
        [R.NEXT],
        R.m(
          ['label', 'رصيد دائن نشأ عن هذه الفاتورة'],
          ['value', await v.money(R.at(v.after, 'customer_credit'))],
          ['due', true]
        )
      )
    }
    if (R.cmp(R.at(v.after, 'customer_credit_total'), 0) > 0) {
      v.totals = R.put(
        v.totals,
        [R.NEXT],
        R.m(
          ['label', 'رصيد العميل الدائن الكلّي'],
          ['hint', F.__('حتى تاريخ الطباعة')],
          ['hint_date', R.at(v.after, 'as_of')],
          ['value', await v.money(R.at(v.after, 'customer_credit_total'))]
        )
      )
    }
    if (R.cmp(R.at(v.after, 'owed_elsewhere'), 0) > 0) {
      v.totals = R.put(
        v.totals,
        [R.NEXT],
        R.m(
          ['label', 'المستحق على العميل في غير هذه الفاتورة'],
          ['hint', F.__('حتى تاريخ الطباعة')],
          ['hint_date', R.at(v.after, 'as_of')],
          ['value', await v.money(R.at(v.after, 'owed_elsewhere'))]
        )
      )
    }
  }
  if (
    v.after == null &&
    !R.same(R.prop(v.invoice, 'status'), CustomerInvoice.DRAFT) &&
    R.t(await CustomerInvoiceEdits.correctionsShown(v.invoice))
  ) {
    v.debits = await R.call(R.call(R.call(v.invoice, 'debitNotes', []), 'orderBy', ['id']), 'get', [
      R.l('number', 'amount'),
    ])
    v.credits = await R.call(
      R.call(R.call(v.invoice, 'creditNotes', []), 'orderBy', ['id']),
      'get',
      [R.l('number', 'amount')]
    )
    if (R.t(R.call(v.debits, 'isNotEmpty', []))) {
      v.totals = R.put(
        v.totals,
        [R.NEXT],
        R.m(
          ['label', 'إشعارات مدينة'],
          ['hint', R.call(await R.call(v.debits, 'pluck', ['number']), 'implode', ['، '])],
          ['value', '+ ' + R.s(v.amount(await R.call(v.debits, 'sum', ['amount'])))]
        )
      )
    }
    if (R.t(R.call(v.credits, 'isNotEmpty', []))) {
      v.totals = R.put(
        v.totals,
        [R.NEXT],
        R.m(
          ['label', 'إشعارات دائنة'],
          ['hint', R.call(await R.call(v.credits, 'pluck', ['number']), 'implode', ['، '])],
          ['value', '− ' + R.s(v.amount(await R.call(v.credits, 'sum', ['amount'])))]
        )
      )
    }
  }
  if (v.after == null) {
    v.totals = R.put(v.totals, [R.NEXT], R.m(['label', 'المسدَّد'], ['value', v.amount(v.paid)]))
    v.totals = R.put(
      v.totals,
      [R.NEXT],
      R.m(['label', 'الباقي'], ['value', await v.money(v.outstanding)], ['due', true])
    )
  }
  v.doc = R.m(
    ['number', R.t((_t1 = R.prop(v.invoice, 'number'))) ? _t1 : F.__('مسودة')],
    [
      'status',
      R.same(R.prop(v.invoice, 'status'), CustomerInvoice.ISSUED)
        ? ''
        : R.s(R.prop(v.invoice, 'status')),
    ]
  )
  if (
    (v.afterState = await InvoiceAfterDocuments.for(v.invoice)) != null &&
    !R.same(R.at(v.afterState, 'state'), InvoiceAfterDocuments.ISSUED)
  ) {
    v.doc = R.put(v.doc, ['status'], R.cp(F.__(R.at(v.afterState, 'state'))))
  }
  env.w('\n')
  env.startSection(
    'type',
    R.cmp(R.prop(v.invoice, 'tax_total'), 0) > 0 && v.vat !== '' ? 'فاتورة ضريبية' : 'فاتورة'
  )
  env.w('\n')
  env.startSection('number', R.t((_t2 = R.prop(v.invoice, 'number'))) ? _t2 : F.__('مسودة'))
  env.w('\n')
  env.startSection('parties')
  env.w('    ')
  env.w(
    R.s(
      await env.render(
        'documents.v1.partials.parties',
        R.m([
          'parties',
          R.l(
            R.m(
              ['cap', 'العميل'],
              [
                'lines',
                F.array_values(
                  F.array_filter(
                    R.l(
                      R.t((_t3 = R.prop(v.invoice, 'customer_name'))) ? _t3 : null,
                      F.filled(R.prop(v.invoice, 'customer_tax_number'))
                        ? R.s(F.__('الرقم الضريبي')) +
                            ': ' +
                            R.s(R.prop(v.invoice, 'customer_tax_number'))
                        : null,
                      F.filled(R.prop(v.invoice, 'customer_cr'))
                        ? R.s(F.__('السجل التجاري')) + ': ' + R.s(R.prop(v.invoice, 'customer_cr'))
                        : null
                    )
                  )
                ),
              ]
            )
          ),
        ]),
        { ...v }
      )
    )
  )
  env.stopSection()
  env.w('\n')
  v.metaCells = F.array_merge(
    R.l(
      R.m(
        ['label', 'رقم الفاتورة'],
        ['value', R.t((_t4 = R.prop(v.invoice, 'number'))) ? _t4 : F.__('مسودة')]
      )
    ),
    R.l(
      R.m(
        ['label', 'تاريخ الإصدار'],
        ['value', R.call(F.optional(R.prop(v.invoice, 'issued_at')), 'format', ['Y-m-d'])]
      )
    ),
    R.t(R.prop(v.invoice, 'due_at'))
      ? R.l(
          R.m(
            ['label', 'تاريخ الاستحقاق'],
            ['value', R.call(R.prop(v.invoice, 'due_at'), 'format', ['Y-m-d'])]
          )
        )
      : R.l(),
    v.terms != null ? R.l(R.m(['label', 'شروط الدفع'], ['value', v.terms])) : R.l(),
    v.orgFields
  )
  env.w('\n')
  env.startSection('figure')
  env.w('    \n    ')
  env.w(
    R.s(
      await env.render(
        'documents.v1.partials.figure',
        R.m(
          [
            'label',
            v.after != null ? 'الإجمالي' : R.num(v.outstanding) > 0 ? 'الرصيد المستحق' : 'الإجمالي',
          ],
          [
            'value',
            v.after != null
              ? await v.money(R.prop(v.invoice, 'total'))
              : R.num(v.outstanding) > 0
                ? await v.money(v.outstanding)
                : await v.money(R.prop(v.invoice, 'total')),
          ],
          ['status', R.at(v.doc, 'status')]
        ),
        { ...v }
      )
    )
  )
  env.stopSection()
  env.w('\n')
  env.startSection('body')
  env.w('    ')
  v.h = ($k: any): any => {
    let _t1c1: any
    $k = R.s($k)
    ;((_t1c1 = Paper.pair($k)), (v.a = R.at(_t1c1, 0)), (v.b = R.at(_t1c1, 1)), _t1c1)
    return (
      '<span class="lbl">' +
      F.e(v.a) +
      '</span>' +
      R.s(v.b !== '' ? '<br><span class="lbl2">' + F.e(v.b) + '</span>' : '')
    )
  }
  env.w('    <table class="items">\n        <thead>\n            <tr>\n                <th>')
  env.w(R.s(v.h('البيان')))
  env.w('</th>\n                <th style="width:11%" class="num">')
  env.w(R.s(v.h('الكمية')))
  env.w('</th>\n                <th style="width:17%" class="amt">')
  env.w(R.s(v.h('سعر الوحدة')))
  env.w('</th>\n                <th style="width:15%" class="amt">')
  env.w(R.s(v.h('الضريبة')))
  env.w('</th>\n                <th style="width:21%" class="amt">')
  env.w(R.s(v.h('المبلغ')))
  env.w('</th>\n            </tr>\n        </thead>\n        <tbody>\n            \n            ')
  v.__empty_1 = true
  v.__currentLoopData = await InvoiceLineDetails.rows(await R.prop(v.invoice, 'items'))
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.row = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    v.__empty_1 = false
    env.w('                ')
    v.item = R.at(v.row, 'item')
    env.w('                \n                <tr ')
    if (R.t(R.at(v.row, 'child'))) {
      env.w(' class="sub" data-line="addon" ')
    }
    env.w(
      '>\n                    \n                    \n                    <td class="bidi item"><div class="bidi" dir="'
    )
    env.w(F.e(Paper.dirOf(R.at(v.row, 'label'))))
    env.w('">')
    if (R.t(R.at(v.row, 'child'))) {
      env.w('+ ')
    }
    env.w(F.e(R.at(v.row, 'label')))
    env.w('</div>\n                        ')
    v.__currentLoopData = R.at(v.row, 'subs')
    env.addLoop(v.__currentLoopData)
    L2: for (const [, v2] of R.each(v.__currentLoopData)) {
      v.sub = v2
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w(
        '                            \n                            <div class="detail" data-detail dir="'
      )
      env.w(F.e(R.t(Paper.rtl()) ? 'rtl' : 'ltr'))
      env.w('">')
      env.w(F.e(R.at(v.sub, 'label')))
      env.w(': <span dir="')
      env.w(F.e(Paper.dirOf(R.at(v.sub, 'text'))))
      env.w('">')
      env.w(F.e(R.at(v.sub, 'text')))
      env.w('</span></div>\n                        ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('                        ')
    v.__currentLoopData = R.at(v.row, 'included')
    env.addLoop(v.__currentLoopData)
    L3: for (const [, v3] of R.each(v.__currentLoopData)) {
      v.inc = v3
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                            <div class="detail" data-detail="included">+ <span dir="')
      env.w(F.e(Paper.dirOf(R.at(v.inc, 'name'))))
      env.w('">')
      env.w(F.e(R.at(v.inc, 'name')))
      env.w('</span> × <span dir="ltr">')
      env.w(F.e(R.at(v.inc, 'qty')))
      env.w('</span> — ')
      env.w(F.e(F.__('ضمن السعر')))
      env.w('</div>\n                        ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('                    </td>\n                    <td class="num">')
    env.w(
      F.e(
        F.rtrim(F.rtrim(F.number_format(R.num(R.prop(v.item, 'quantity')), 3, '.', ''), '0'), '.')
      )
    )
    env.w('</td>\n                    \n                    <td class="amt"><span dir="ltr">')
    env.w(F.e(v.amount(R.prop(v.item, 'unit_price'))))
    env.w('</span></td>\n                    <td class="amt"><span dir="ltr">')
    env.w(F.e(v.amount(R.prop(v.item, 'tax_amount'))))
    env.w('</span></td>\n                    <td class="amt"><span dir="ltr">')
    env.w(F.e(v.amount(R.prop(v.item, 'line_total'))))
    env.w('</span></td>\n                </tr>\n            ')
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  if (R.t(v.__empty_1)) {
    env.w('                <tr><td class="empty" colspan="5">')
    env.w(F.e(F.__('لا بنود على هذه الفاتورة')))
    env.w('</td></tr>\n            ')
  }
  env.w('        </tbody>\n    </table>\n\n    \n    ')
  env.w(
    R.s(
      v.after != null
        ? await env.render(
            'documents.v1.partials.after-documents',
            R.m(['after', v.after], ['amount', v.amount], ['h', v.h]),
            { ...v }
          )
        : ''
    )
  )
  env.w(
    R.s(
      await env.render(
        'documents.v1.partials.totals',
        R.m(['totals', v.totals], ['wide', v.after != null]),
        { ...v }
      )
    )
  )
  env.w('\n    ')
  env.w(
    R.s(
      await env.render(
        'documents.v1.partials.close',
        R.m(
          [
            'panels',
            R.l(
              R.t(await R.prop(v.invoice, 'notes')) && R.t(v.showNotes ?? true)
                ? R.m(['cap', 'ملاحظات'], ['text', await R.prop(v.invoice, 'notes')])
                : R.l(),
              R.t(v.bank)
                ? R.m(
                    ['cap', 'تعليمات السداد'],
                    [
                      'rows',
                      R.l(
                        R.t(R.prop(v.bank, 'bank_name'))
                          ? R.m(['label', F.__('البنك')], ['value', R.prop(v.bank, 'bank_name')])
                          : R.l(),
                        R.t(R.prop(v.bank, 'account_name'))
                          ? R.m(
                              ['label', F.__('اسم الحساب')],
                              ['value', R.prop(v.bank, 'account_name')]
                            )
                          : R.l(),
                        R.t(R.prop(v.bank, 'iban'))
                          ? R.m(
                              ['label', F.__('الآيبان')],
                              ['value', R.prop(v.bank, 'iban')],
                              ['ltr', true]
                            )
                          : R.l()
                      ),
                    ]
                  )
                : R.l()
            ),
          ],
          ['paperUrl', v.paperUrl ?? ''],
          ['verify', true]
        ),
        { ...v }
      )
    )
  )
  env.stopSection()
  env.w('\n')
  if (F.trim(R.s(v.footerNote ?? '')) !== '') {
    env.w('    ')
    env.startSection('foot')
    env.w('        ')
    env.w(F.e(v.footerNote))
    env.w('\n    ')
    env.stopSection()
  }
  env.w('\n')
  env.w(R.s(await env.render('documents.v1.layout', null, { ...v })))
}
