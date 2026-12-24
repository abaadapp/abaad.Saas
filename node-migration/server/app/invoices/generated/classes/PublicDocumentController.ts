// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { PublicDocument } from './PublicDocument.js'
import { DocumentPaper } from './DocumentPaper.js'
import { Paper } from './Paper.js'
import { InvoiceBranding } from './InvoiceBranding.js'
import { Branding } from './Branding.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { Money } from './Money.js'
import { R, F } from '../../render/runtime.js'

export class PublicDocumentController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\PublicDocumentController'

  async show($token: any): Promise<any> {
    let $link: any, $document: any
    $token = R.s($token)
    $link = await PublicDocument.find($token)
    F.abort_if($link == null, 404)
    $document = await R.prop($link, 'linkable')
    F.abort_if($document == null || (await R.prop($link, 'business')) == null, 404)
    if (R.isA($document, 'App\\Models\\Order')) {
      await R.call($document, 'loadMissing', ['items'])
      return F.view(
        'public.paper',
        R.m(
          ['order', $document],
          ['paper', await DocumentPaper.forSale($document)],
          [
            'brand',
            await Paper.brand(
              await R.prop($link, 'business'),
              await Paper.vatNumber(R.prop($link, 'business_id'))
            ),
          ],
          ['stampedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])]
        )
      )
    }
    F.abort_unless(R.isA($document, 'App\\Models\\CustomerInvoice'), 404)
    return await InvoiceBranding.render(R.prop($link, 'business_id'), null, async () =>
      F.view(
        'public.verify',
        R.m(
          ['doc', await this.summary($document)],
          ['brand', await Paper.brand(await InvoiceBranding.paper(R.prop($link, 'business_id')))],
          ['primary', R.at(await Branding.tokens(R.prop($link, 'business_id')), 'primary_ink')],
          ['stampedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])]
        )
      )
    )
  }

  async summary($invoice: any): Promise<any> {
    let $outstanding: any, _t1: any, $state: any, $status: any, _t2: any, _t3: any, _t4: any
    $outstanding = await R.call($invoice, 'outstanding', [])
    ;((_t1 = R.same(R.prop($invoice, 'status'), CustomerInvoice.CANCELLED)
      ? R.l('void', F.__('ملغاة'))
      : R.same(R.prop($invoice, 'status'), CustomerInvoice.DRAFT)
        ? R.l('void', F.__('مسودة'))
        : R.cmp($outstanding, 0) <= 0
          ? R.l('ok', F.__('مسدَّدة بالكامل'))
          : R.t(R.prop($invoice, 'due_at')) &&
              R.t(R.call(R.call(R.prop($invoice, 'due_at'), 'endOfDay', []), 'isPast', []))
            ? R.l('late', F.__('متأخرة عن الاستحقاق'))
            : R.l('due', F.__('مستحقة'))),
      ($state = R.at(_t1, 0)),
      ($status = R.at(_t1, 1)),
      _t1)
    return R.m(
      [
        'type',
        R.cmp(R.prop($invoice, 'tax_total'), 0) > 0 ? F.__('فاتورة ضريبية') : F.__('فاتورة'),
      ],
      ['number', R.s(R.t((_t2 = R.prop($invoice, 'number'))) ? _t2 : F.__('مسودة'))],
      [
        'date',
        R.s(
          R.t((_t3 = R.call(F.optional(R.prop($invoice, 'issued_at')), 'format', ['Y-m-d'])))
            ? _t3
            : ''
        ),
      ],
      [
        'due',
        R.s(
          R.t((_t4 = R.call(F.optional(R.prop($invoice, 'due_at')), 'format', ['Y-m-d'])))
            ? _t4
            : ''
        ),
      ],
      [
        'total',
        Money.format(
          R.num(R.prop($invoice, 'total')),
          await Money.of(R.int(R.prop($invoice, 'business_id')))
        ),
      ],
      ['state', $state],
      ['status', $status]
    )
  }
}
R.register(PublicDocumentController)
