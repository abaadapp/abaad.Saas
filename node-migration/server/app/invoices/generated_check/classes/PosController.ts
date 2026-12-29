// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Demo } from './Demo.js'
import { Order } from './Order.js'
import { PdfController } from './PdfController.js'
import { R, F } from '../../render/runtime.js'

export class PosController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Pos\\PosController'
  till: any = null

  async bid(): Promise<any> {
    return R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid())
  }

  async receiptPaper($number: any): Promise<any> {
    let $bid: any, $order: any, $paper: any
    $number = R.s($number)
    $bid = await this.bid()
    $order = await R.call(
      R.call(
        R.call(Order.query().where('business_id', $bid), 'where', ['number', $number]),
        'with',
        ['items.addons']
      ),
      'first',
      []
    )
    F.abort_if($order == null, 404)
    $paper = await PdfController.saleHtml($bid, $order, true)
    return R.call(F.response(), 'json', [
      R.m(['html', R.at($paper, 'html')], ['size', R.at($paper, 'paper')]),
    ])
  }
}
R.register(PosController)
