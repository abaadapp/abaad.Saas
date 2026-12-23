// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { TenantExportGuard } from './TenantExportGuard.js'
import { CustomersList } from './CustomersList.js'
import { PdfRows } from './PdfRows.js'
import { Demo } from './Demo.js'
import { Activity } from './Activity.js'
import { R, F } from '../../render/runtime.js'
import { Pdf } from '../../../pdf/native/pdf.js'

export class CustomerImportExportController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Admin\\CustomerImportExportController'

  async bid(): Promise<any> {
    return await TenantExportGuard.businessId()
  }

  async customerQuery(): Promise<any> {
    return R.call(await CustomersList.query(F.request()), 'with', ['branch'])
  }

  async exportPdf(): Promise<any> {
    let $bid: any, $refused: any, $customers: any, $html: any
    $bid = await this.bid()
    if (
      R.t(
        ($refused = PdfRows.refuse(
          await R.call(R.call(await this.customerQuery(), 'reorder', []), 'count', [])
        ))
      )
    ) {
      return $refused
    }
    $customers = await R.call(await this.customerQuery(), 'get', [])
    $html = await R.call(
      F.view(
        'pdf.customers-list',
        R.m(
          ['business', await Demo.business($bid)],
          ['customers', $customers],
          ['generatedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])]
        )
      ),
      'render',
      []
    )
    await Activity.log('report', 'صدّر قائمة العملاء (PDF)')
    return await Pdf.a4($html, 'customers-' + R.s(R.call(F.now(), 'format', ['Y-m-d'])))
  }
}
R.register(CustomerImportExportController)
