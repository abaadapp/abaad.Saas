// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { PrintJob } from './PrintJob.js'
import { PrintJobs } from './PrintJobs.js'
import { CustomerInvoicePreparations } from './CustomerInvoicePreparations.js'
import { CustomerInvoicePreparation } from './CustomerInvoicePreparation.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { PosTerminal } from './PosTerminal.js'
import { Demo } from './Demo.js'
import { R, F } from '../../runtime/index.js'

export class PrintJobController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Pos\\PrintJobController'

  static justOpenedInATab($job: any): any {
    return (
      R.same(R.prop($job, 'status'), PrintJob.REQUESTED) &&
      R.prop($job, 'via') === 'browser' &&
      R.prop($job, 'requested_at') != null &&
      R.t(
        R.call(R.prop($job, 'requested_at'), 'gt', [
          R.call(F.now(), 'subSeconds', [PrintJobs.CLAIM_SECONDS]),
        ])
      )
    )
  }

  async pdf($id: any): Promise<any> {
    let $device: any, $job: any, _t1: any, $prep: any, $invoice: any
    $id = R.int($id)
    $device = await this.terminal()
    F.abort_unless(
      R.t($device) &&
        R.t(await CustomerInvoicePreparations.on(R.int(R.prop($device, 'business_id')))),
      404
    )
    $job = await R.call(
      PrintJob.query().where('business_id', R.prop($device, 'business_id')),
      'findOrFail',
      [$id]
    )
    F.abort_unless(
      R.same(R.int(R.prop($job, 'claimed_by_device_id')), R.int(R.prop($device, 'id'))) &&
        (R.same(R.prop($job, 'status'), PrintJob.CLAIMED) ||
          R.t(PrintJobController.justOpenedInATab($job))),
      404
    )
    ;((_t1 = await this.subject($job)), ($prep = R.at(_t1, 0)), ($invoice = R.at(_t1, 1)), _t1)
    return await CustomerInvoicePreparations.internalPdf($prep, $invoice)
  }

  async subject($job: any): Promise<any> {
    let $prep: any, $invoice: any
    F.abort_unless(R.same(R.prop($job, 'kind'), PrintJob.KIND_INVOICE_INTERNAL), 404)
    $prep = await R.call(
      CustomerInvoicePreparation.query().where('business_id', R.prop($job, 'business_id')),
      'findOrFail',
      [R.prop($job, 'subject_id')]
    )
    $invoice = await R.call(
      R.call(CustomerInvoice.query().where('business_id', R.prop($job, 'business_id')), 'with', [
        'items',
      ]),
      'findOrFail',
      [R.prop($prep, 'customer_invoice_id')]
    )
    return R.l($prep, $invoice)
  }

  async terminal(): Promise<any> {
    let $device: any
    $device = await PosTerminal.current()
    return R.t($device) && R.same(R.int(R.prop($device, 'business_id')), R.int(await Demo.bid()))
      ? $device
      : null
  }
}
R.register(PrintJobController)
