// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Demo } from './Demo.js'
import { DeliveryNote } from './DeliveryNote.js'
import { Activity } from './Activity.js'
import { DocumentPaper } from './DocumentPaper.js'
import { DocumentRenderer } from './DocumentRenderer.js'
import { R, F } from '../../render/runtime.js'

export class DeliveryNoteController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Admin\\DeliveryNoteController'

  async bid(): Promise<any> {
    return R.int(R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid()))
  }

  async find($id: any): Promise<any> {
    return await R.call(
      R.call(
        R.call(DeliveryNote.query().where('business_id', await this.bid()), 'whereNotNull', [
          'customer_invoice_id',
        ]),
        'whereKey',
        [R.int($id)]
      ),
      'firstOrFail',
      []
    )
  }

  async pdf($id: any): Promise<any> {
    let $bid: any, $note: any
    $bid = await this.bid()
    $note = await R.call(await this.find($id), 'load', [
      'items',
      'invoice',
      'project',
      'branch',
      'customer',
    ])
    await Activity.log(
      'report',
      'طبع مذكّرة التسليم: ' + R.s(R.prop($note, 'number')),
      R.m(['subject_id', R.prop($note, 'id')], ['subject_type', 'delivery_note'])
    )
    return await DocumentRenderer.pdf(
      await DocumentRenderer.generic(
        $bid,
        'delivery',
        await DocumentPaper.forInvoiceDelivery($note),
        R.m(['show_prices', false])
      ),
      'delivery-note-' + R.s(R.prop($note, 'number')),
      R.s(F.__('مذكرة تسليم')) + ' ' + R.s(R.prop($note, 'number'))
    )
  }
}
R.register(DeliveryNoteController)
