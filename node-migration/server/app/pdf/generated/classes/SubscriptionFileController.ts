// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { SubscriptionFile } from './SubscriptionFile.js'
import { Business } from './Business.js'
import { Activity } from './Activity.js'
import { R, F, Log } from '../../runtime/index.js'

export class SubscriptionFileController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\SuperAdmin\\SubscriptionFileController'

  async chosen($request: any, $shop: any): Promise<any> {
    let _t1: any, $id: any, $invoice: any
    $id = R.t((_t1 = R.call($request, 'integer', ['invoice']))) ? _t1 : null
    $invoice = await SubscriptionFile.pick($shop, $id)
    F.abort_if($id != null && $invoice == null, 404)
    return $invoice
  }

  async full($request: any, $business: any): Promise<any> {
    let $shop: any, $invoice: any
    $business = R.int($business)
    $shop = await Business.query().findOrFail($business)
    $invoice = await this.chosen($request, $shop)
    return await this.pdf(async () => {
      let $full: any
      $full = await SubscriptionFile.full(
        $shop,
        R.call($request, 'boolean', ['addenda', true]),
        $invoice
      )
      await Activity.log(
        'viewed',
        'حمّل ملفّ الاشتراك الكامل: ' + R.s(R.prop($shop, 'name')),
        R.m(
          ['business_id', null],
          ['subject_id', R.prop($shop, 'id')],
          ['subject_type', 'business']
        )
      )
      return R.l(R.at($full, 'bytes'), R.at($full, 'name'))
    })
  }

  async invoice($request: any, $business: any): Promise<any> {
    let $shop: any, $invoice: any
    $business = R.int($business)
    $shop = await Business.query().findOrFail($business)
    $invoice = (await this.chosen($request, $shop)) ?? F.abort(404)
    return await this.pdf(async () =>
      R.l(
        await SubscriptionFile.invoicePdf($invoice),
        'invoice-' + R.s(R.prop($invoice, 'number')) + '.pdf'
      )
    )
  }

  async pdf($make: any): Promise<any> {
    let _t1: any, $body: any, $name: any, $e: any
    try {
      ;((_t1 = await R.fn($make)()), ($body = R.at(_t1, 0)), ($name = R.at(_t1, 1)), _t1)
    } catch (err: any) {
      err = R.caught(err)
      if (R.isA(err, 'DomainException')) {
        $e = err
        return F.response(
          R.call($e, 'getMessage', []),
          422,
          R.m(['Content-Type', 'text/plain; charset=utf-8'])
        )
      } else {
        $e = err
        Log.error('subscription file failed', R.m(['error', R.call($e, 'getMessage', [])]))
        return F.response(
          F.__('تعذّر تجهيز الملفّ الآن — أعد المحاولة.'),
          503,
          R.m(['Content-Type', 'text/plain; charset=utf-8'])
        )
      }
    }
    return F.response(
      $body,
      200,
      R.m(
        ['Content-Type', 'application/pdf'],
        ['Content-Disposition', 'inline; filename="' + R.s($name) + '"'],
        ['X-Content-Type-Options', 'nosniff'],
        ['Cache-Control', 'private, no-store']
      )
    )
  }
}
R.register(SubscriptionFileController)
