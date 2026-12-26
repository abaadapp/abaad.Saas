// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { TenantExportGuard } from './TenantExportGuard.js'
import { PdfRows } from './PdfRows.js'
import { Demo } from './Demo.js'
import { Activity } from './Activity.js'
import { SuppliersList } from './SuppliersList.js'
import { Supplier } from './Supplier.js'
import { R, F } from '../../render/runtime.js'
import { Pdf } from '../../../pdf/native/pdf.js'

export class SupplierExportController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Admin\\SupplierExportController'

  async bid(): Promise<any> {
    return await TenantExportGuard.businessId()
  }

  async pdf(): Promise<any> {
    let $suppliers: any, $refused: any, $html: any
    $suppliers = await this.suppliers()
    if (R.t(($refused = PdfRows.refuse(F.count($suppliers))))) {
      return $refused
    }
    $html = await R.call(
      F.view(
        'pdf.suppliers-list',
        R.m(
          ['business', await Demo.business(await this.bid())],
          ['suppliers', $suppliers],
          ['generatedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])]
        )
      ),
      'render',
      []
    )
    await Activity.log('report', 'صدّر قائمة الموردين (PDF)')
    return await Pdf.a4($html, 'suppliers-' + R.s(R.call(F.now(), 'format', ['Y-m-d'])))
  }

  async suppliers(): Promise<any> {
    let $order: any
    $order = F.array_flip(F.array_column(await SuppliersList.rows(F.request()), 'id'))
    return R.call(
      R.call(
        await R.call(
          R.call(
            R.call(Supplier.query().where('business_id', await this.bid()), 'whereIn', [
              'id',
              F.array_keys($order),
            ]),
            'withCount',
            ['purchaseOrders']
          ),
          'get',
          []
        ),
        'sortBy',
        [($s: any): any => R.at($order, R.prop($s, 'id'))]
      ),
      'values',
      []
    )
  }
}
R.register(SupplierExportController)
