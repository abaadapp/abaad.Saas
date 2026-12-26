// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Money } from '../classes/Money.js'
import { ReceiptTemplate } from '../classes/ReceiptTemplate.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any
  v.show = ($k: any, $default: any = true): any => {
    $k = R.s($k)
    $default = R.t($default)
    return R.t(R.at(v.tpl, $k) ?? $default)
  }
  v.vat = F.trim(R.s(v.vatNumber ?? ''))
  v.headerNote = F.trim(R.s(R.at(v.tpl, 'header') ?? ''))
  v.numberLabel = F.__('رقم الفاتورة')
  v.issuerCap = 'البائع'
  v.taxInvoice = R.t(v.taxInvoice ?? false)
  v.vatNumber = R.t(v.taxInvoice) || R.t(v.show('show_vat_no', false)) ? v.vat : ''
  env.w('\n\n')
  env.startSection('type', R.t(v.taxInvoice) || v.vat !== '' ? 'فاتورة ضريبية' : 'فاتورة')
  env.startSection('number', R.at(v.doc, 'number'))
  env.w('\n')
  env.startSection('parties')
  env.w('    ')
  if (R.t(v.show('show_customer'))) {
    env.w('        ')
    env.w(
      R.s(
        await env.render(
          'documents.v1.partials.parties',
          R.m(['parties', R.at(v.doc, 'parties')]),
          { ...v }
        )
      )
    )
    env.w('    ')
  }
  env.stopSection()
  env.w('\n')
  v.metaCells = F.array_merge(
    R.l(R.m(['label', 'رقم الفاتورة'], ['value', R.at(v.doc, 'number')])),
    R.t(v.show('show_datetime')) && F.filled(R.at(v.doc, 'date'))
      ? R.l(R.m(['label', 'التاريخ'], ['value', R.at(v.doc, 'date')]))
      : R.l(),
    R.at(v.doc, 'meta') ?? R.l(),
    R.t(v.show('show_branch')) && F.filled(R.at(v.doc, 'branch'))
      ? R.l(R.m(['label', 'الفرع'], ['value', R.at(v.doc, 'branch')]))
      : R.l(),
    R.t(v.show('show_employee')) && F.filled(R.at(v.doc, 'employee'))
      ? R.l(R.m(['label', 'الموظف'], ['value', R.at(v.doc, 'employee')]))
      : R.l()
  )
  v.due = R.call(F.collect(R.at(v.doc, 'totals')), 'firstWhere', ['due', true])
  v.grand = R.call(F.collect(R.at(v.doc, 'totals')), 'firstWhere', ['grand', true])
  v.figure = R.t((_t1 = v.due)) ? _t1 : v.grand
  env.w('\n')
  env.startSection('figure')
  env.w('    \n    ')
  env.w(
    R.s(
      await env.render(
        'documents.v1.partials.figure',
        R.m(
          ['label', R.t(v.due) ? 'الرصيد المستحق' : (R.at(v.grand, 'label') ?? 'الإجمالي')],
          ['value', R.at(v.figure, 'value') ?? ''],
          ['status', R.at(v.doc, 'status') ?? '']
        ),
        { ...v }
      )
    )
  )
  env.stopSection()
  env.w('\n')
  env.startSection('body')
  env.w('    ')
  env.w(
    R.s(
      await env.render(
        'documents.v1.partials.items',
        R.m(['items', R.at(v.doc, 'items')], ['showPrices', true], ['itemsLabel', 'البيان']),
        { ...v }
      )
    )
  )
  env.w('\n    ')
  env.w(
    R.s(
      await env.render('documents.v1.partials.totals', R.m(['totals', R.at(v.doc, 'totals')]), {
        ...v,
      })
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
              R.t(v.show('show_notes', false))
                ? R.m(['cap', 'ملاحظات'], ['text', R.at(v.doc, 'notes')])
                : R.l(),
              F.filled(R.at(v.doc, 'order_notes') ?? '')
                ? R.m(['cap', 'ملاحظات الطلب'], ['text', R.at(v.doc, 'order_notes')])
                : R.l()
            ),
          ],
          ['eInvoice', R.t(v.show('show_qr')) ? (v.qr ?? '') : ''],
          ['paperUrl', v.paperUrl ?? ''],
          ['googleReview', v.googleReview ?? '']
        ),
        { ...v }
      )
    )
  )
  env.stopSection()
  env.w('\n')
  if (R.t(v.taxInvoice) || F.trim(R.s(R.at(v.tpl, 'footer') ?? '')) !== '') {
    env.w('    ')
    env.startSection('foot')
    env.w('        \n        ')
    if (R.t(v.taxInvoice)) {
      env.w('            <div class="c xs faint" style="margin-bottom:3pt">\n                ')
      env.w(F.e(F.__('فاتورة ضريبية صادرة آليًا عبر نظام أبعاد')))
      env.w('\n                — <span class="ltr">')
      env.w(F.e(v.generatedAt ?? R.call(F.now(), 'format', ['Y-m-d H:i'])))
      env.w('</span>\n                \n                — ')
      env.w(F.e(F.__('القيم بعملة')))
      env.w(' <span class="ltr">')
      env.w(
        F.e(R.at(await Money.of(R.at(v.business, 'id') ?? R.prop(v.business, 'id') ?? 0), 'code'))
      )
      env.w('</span>\n            </div>\n        ')
    }
    env.w('        <div class="c">\n            ')
    v.__currentLoopData = F.preg_split('/\\r\\n|\\r|\\n/', R.at(v.tpl, 'footer'))
    env.addLoop(v.__currentLoopData)
    L1: for (const [, v1] of R.each(v.__currentLoopData)) {
      v.l = v1
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                ')
      v.clean = ReceiptTemplate.printableHtml(v.l)
      env.w('                ')
      if (v.clean !== '') {
        env.w(R.s(v.clean))
        if (!R.t(R.prop(v.loop, 'last'))) {
          env.w('<br>')
        }
        env.w(' ')
      }
      env.w('            ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('        </div>\n    ')
    env.stopSection()
  }
  env.w('\n')
  env.w(R.s(await env.render('documents.v1.layout', null, { ...v })))
}
