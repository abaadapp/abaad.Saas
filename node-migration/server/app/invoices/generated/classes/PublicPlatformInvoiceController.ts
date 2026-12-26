// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { PlatformPaper } from './PlatformPaper.js'
import { SubscriptionFile } from './SubscriptionFile.js'
import { R, F } from '../../render/runtime.js'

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

  async show($token: any): Promise<any> {
    let $invoice: any, _t1: any, $snapshot: any, $doc: any
    $token = R.s($token)
    $invoice = await PlatformPaper.findShared($token)
    F.abort_if($invoice == null, 404)
    ;((_t1 = await PlatformPaper.forInvoice($invoice)),
      ($snapshot = R.at(_t1, 0)),
      ($doc = R.at(_t1, 1)),
      _t1)
    return R.call(
      R.call(
        F.response(
          await PlatformPaper.html(
            $snapshot,
            $doc,
            R.m(['pdfLink', F.route('platform-invoice.pdf', $token)])
          )
        ),
        'header',
        ['X-Robots-Tag', 'noindex, nofollow']
      ),
      'header',
      ['Cache-Control', 'private, no-store']
    )
  }
}
R.register(PublicPlatformInvoiceController)
