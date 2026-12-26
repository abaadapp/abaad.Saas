// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Demo } from './Demo.js'
import { Quotation } from './Quotation.js'
import { Activity } from './Activity.js'
import { DocumentPaper } from './DocumentPaper.js'
import { DocumentRenderer } from './DocumentRenderer.js'
import { R, F } from '../../runtime/index.js'

export class QuotationController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Admin\\QuotationController'

  async bid(): Promise<any> {
    return R.int(R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid()))
  }

  async find($id: any): Promise<any> {
    return await R.call(
      R.call(Quotation.query().where('business_id', await this.bid()), 'whereKey', [R.int($id)]),
      'firstOrFail',
      []
    )
  }

  async pdf($id: any): Promise<any> {
    let $bid: any, $quotation: any
    $bid = await this.bid()
    $quotation = await R.call(await this.find($id), 'load', ['items', 'customer', 'project'])
    await Activity.log(
      'report',
      'طبع عرض السعر: ' + R.s(R.prop($quotation, 'number')),
      R.m(['subject_id', R.prop($quotation, 'id')], ['subject_type', 'quotation'])
    )
    return await DocumentRenderer.pdf(
      await DocumentRenderer.generic(
        $bid,
        'quotation',
        await DocumentPaper.forQuotation($quotation)
      ),
      'quotation-' + R.s(R.prop($quotation, 'number')),
      R.s(F.__('عرض سعر')) + ' ' + R.s(R.prop($quotation, 'number'))
    )
  }
}
R.register(QuotationController)
