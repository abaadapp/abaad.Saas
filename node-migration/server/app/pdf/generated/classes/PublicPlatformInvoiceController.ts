// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { PlatformPaper } from './PlatformPaper.js'
import { SubscriptionFile } from './SubscriptionFile.js'
import { R, F } from '../../runtime/index.js'

export class PublicPlatformInvoiceController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\PublicPlatformInvoiceController'

  async pdf($token: any): Promise<any> {
    let $invoice: any
    $token = R.s($token)
    $invoice = await PlatformPaper.findShared($token)
    F.abort_if($invoice == null, 404)
    return F.response(
      await SubscriptionFile.invoicePdf($invoice),
      200,
      R.m(
        ['Content-Type', 'application/pdf'],
        [
          'Content-Disposition',
          'inline; filename="invoice-' + R.s(R.prop($invoice, 'number')) + '.pdf"',
        ],
        ['X-Robots-Tag', 'noindex, nofollow'],
        ['X-Content-Type-Options', 'nosniff'],
        ['Cache-Control', 'private, no-store']
      )
    )
  }
}
R.register(PublicPlatformInvoiceController)
