// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { BankAccount } from './BankAccount.js'
import { PublicDocument } from './PublicDocument.js'
import { CustomerInvoiceController } from './CustomerInvoiceController.js'
import { InvoiceBranding } from './InvoiceBranding.js'
import { DocumentTemplates } from './DocumentTemplates.js'
import { PaperSize } from './PaperSize.js'
import { Demo } from './Demo.js'
import { EInvoice } from './EInvoice.js'
import { Customer } from './Customer.js'
import { GoogleReviews } from './GoogleReviews.js'
import { DocumentRenderer } from './DocumentRenderer.js'
import { PosTerminal } from './PosTerminal.js'
import { PosPeripheral } from './PosPeripheral.js'
import { R, F } from '../../runtime/index.js'

export class PdfController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\PdfController'

  static async customerInvoiceHtml($bid: any, $invoice: any): Promise<any> {
    $bid = R.int($bid)
    await R.call($invoice, 'loadMissing', ['items'])
    return await InvoiceBranding.render(
      $bid,
      null,
      async () =>
        await R.call(
          await CustomerInvoiceController.paper(
            $bid,
            $invoice,
            await R.call($invoice, 'paidTotal', []),
            await R.call($invoice, 'outstanding', []),
            await R.call(
              R.call(BankAccount.query().where('business_id', $bid), 'orderBy', ['id']),
              'first',
              []
            ),
            null,
            R.m(['paperUrl', (await PublicDocument.url($invoice)) ?? ''])
          ),
          'render',
          []
        )
    )
  }

  static async saleHtml($bid: any, $order: any, $thermal: any = false): Promise<any> {
    let $values: any, $paper: any, $width: any, $extra: any
    $bid = R.int($bid)
    $thermal = R.t($thermal)
    $values = await DocumentTemplates.settings($bid, 'sale')
    $paper = R.t($thermal)
      ? R.s(R.at($values, 'strip') ?? PaperSize.T80)
      : R.s(R.at($values, 'paper') ?? PaperSize.A4)
    $width = R.t($thermal) ? await PdfController.stripWidth($paper) : 0
    $extra = R.m(
      ['qr', EInvoice.forOrder($order, await Demo.vatSettings($bid), await Demo.business($bid))],
      ['paperUrl', (await PublicDocument.url($order)) ?? ''],
      [
        'customerTax',
        R.t(R.prop($order, 'customer_id'))
          ? R.prop(
              F.optional(await Customer.query().find(R.prop($order, 'customer_id'))),
              'tax_number'
            )
          : null,
      ],
      ['googleReview', await GoogleReviews.onReceipt($bid, R.prop($order, 'branch_id'))]
    )
    return R.m(
      ['paper', R.t($thermal) ? (R.cmp($width, 60) <= 0 ? PaperSize.T58 : PaperSize.T80) : $paper],
      [
        'html',
        R.t($thermal)
          ? await DocumentRenderer.saleStrip($bid, $order, $values, $width, $extra)
          : await DocumentRenderer.saleSheet(
              $bid,
              $order,
              $values,
              R.add($extra, R.m(['paper', $paper]))
            ),
      ]
    )
  }

  static async stripWidth($paper: any): Promise<any> {
    let $terminal: any, _t1: any
    $paper = R.s($paper)
    $terminal = R.prop(
      await PosPeripheral.receiptAmong(
        (await R.call(
          R.call(
            R.call(await PosTerminal.current(), 'peripherals', [], true),
            'where',
            ['active', true],
            true
          ),
          'get',
          [],
          true
        )) ?? R.l()
      ),
      'paper_width'
    )
    return R.int(R.t((_t1 = $terminal)) ? _t1 : $paper === '58mm' ? 58 : 80)
  }
}
