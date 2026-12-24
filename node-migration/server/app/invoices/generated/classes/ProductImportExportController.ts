// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { TenantExportGuard } from './TenantExportGuard.js'
import { Product } from './Product.js'
import { PdfRows } from './PdfRows.js'
import { Demo } from './Demo.js'
import { Activity } from './Activity.js'
import { R, F } from '../../render/runtime.js'
import { Pdf } from '../../../pdf/native/pdf.js'

export class ProductImportExportController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Admin\\ProductImportExportController'

  async bid(): Promise<any> {
    return await TenantExportGuard.businessId()
  }

  async exportPdf(): Promise<any> {
    let $bid: any, $refused: any, $products: any, $html: any
    $bid = await this.bid()
    if (
      R.t(
        ($refused = PdfRows.refuse(
          await R.call(Product.query().where('business_id', $bid), 'count', [])
        ))
      )
    ) {
      return $refused
    }
    $products = await R.call(
      R.call(R.call(Product.query().where('business_id', $bid), 'with', ['category']), 'orderBy', [
        'id',
      ]),
      'get',
      []
    )
    $html = await R.call(
      F.view(
        'pdf.products-list',
        R.m(
          ['business', await Demo.business($bid)],
          ['products', $products],
          ['generatedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])]
        )
      ),
      'render',
      []
    )
    await Activity.log('report', 'صدّر قائمة المنتجات (PDF)')
    return await Pdf.a4($html, 'products-' + R.s(R.call(F.now(), 'format', ['Y-m-d'])))
  }
}
R.register(ProductImportExportController)
