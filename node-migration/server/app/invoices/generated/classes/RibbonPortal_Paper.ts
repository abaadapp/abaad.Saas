// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Texts } from './Texts.js'
import { InvoiceBranding } from './InvoiceBranding.js'
import { Order } from './Order.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { PdfController } from './PdfController.js'
import { R, F, DB, URL } from '../../render/runtime.js'
import { Qr } from '../../../pdf/native/qr.js'

export class RibbonPortal_Paper {
  static fqcn = 'App\\Support\\RibbonPortal\\Paper'

  static async asTheShopPrints($businessId: any, $draw: any): Promise<any> {
    let $saved: any
    $businessId = R.int($businessId)
    $saved = R.s(
      await R.call(
        R.call(R.call(DB.table('settings'), 'where', ['business_id', $businessId]), 'where', [
          'key',
          'locale',
        ]),
        'value',
        ['value']
      )
    )
    URL.forceRootUrl(R.s(F.config('app.url')))
    try {
      return await InvoiceBranding.render(
        $businessId,
        F.in_array($saved, Texts.LANGS, true) ? $saved : 'ar',
        $draw
      )
    } finally {
      URL.forceRootUrl(null)
    }
  }

  static drawCodes($html: any): any {
    $html = R.s($html)
    return R.s(
      F.preg_replace_callback(
        '/<barcode\\b[^>]*\\btype="QR"[^>]*>/u',
        ($m: any): any => {
          let $code: any, $size: any, $mm: any
          if (
            !R.t(F.preg_match('/\\bcode="([^"]*)"/u', R.at($m, 0), (m: any) => ($code = m))) ||
            F.trim(R.at($code, 1)) === ''
          ) {
            return ''
          }
          $mm = F.round(
            25 *
              R.num(
                R.t(F.preg_match('/\\bsize="([0-9.]+)"/', R.at($m, 0), (m: any) => ($size = m)))
                  ? R.num(R.at($size, 1))
                  : 1
              ),
            1
          )
          return (
            '<img alt="" style="width:' +
            R.s($mm) +
            'mm;height:' +
            R.s($mm) +
            'mm" src="' +
            R.s(Qr.dataUri(F.html_entity_decode(R.at($code, 1), 3))) +
            '">'
          )
        },
        $html
      )
    )
  }

  static async find($customer: any, $kind: any, $id: any): Promise<any> {
    let _t1: any
    $kind = R.s($kind)
    $id = R.int($id)
    return (
      (_t1 = $kind),
      _t1 === 'order'
        ? await R.call(
            R.call(
              R.call(
                R.call(
                  Order.query().where('business_id', R.prop($customer, 'business_id')),
                  'where',
                  ['customer_id', R.prop($customer, 'id')]
                ),
                'where',
                ['is_held', false]
              ),
              'with',
              ['items']
            ),
            'find',
            [$id]
          )
        : _t1 === 'invoice'
          ? await R.call(
              R.call(
                R.call(
                  R.call(
                    CustomerInvoice.query().where('business_id', R.prop($customer, 'business_id')),
                    'where',
                    ['customer_id', R.prop($customer, 'id')]
                  ),
                  'where',
                  ['status', '!=', CustomerInvoice.DRAFT]
                ),
                'with',
                ['items']
              ),
              'find',
              [$id]
            )
          : null
    )
  }

  static async html($document: any): Promise<any> {
    let $bid: any
    $bid = R.int(R.prop($document, 'business_id'))
    return RibbonPortal_Paper.drawCodes(
      await RibbonPortal_Paper.asTheShopPrints($bid, async () =>
        R.isA($document, 'App\\Models\\Order')
          ? R.at(await PdfController.saleHtml($bid, $document), 'html')
          : await PdfController.customerInvoiceHtml($bid, $document)
      )
    )
  }

  static async pdf($document: any, $download: any): Promise<any> {
    let $bid: any, $response: any
    $download = R.t($download)
    $bid = R.int(R.prop($document, 'business_id'))
    $response = await RibbonPortal_Paper.asTheShopPrints($bid, async () =>
      R.isA($document, 'App\\Models\\Order')
        ? await PdfController.salePdf($bid, $document)
        : await PdfController.customerInvoicePdf($bid, $document)
    )
    if (R.t($download)) {
      R.call(R.prop($response, 'headers'), 'set', [
        'Content-Disposition',
        F.preg_replace(
          '/^inline/',
          'attachment',
          R.s(await R.call(R.prop($response, 'headers'), 'get', ['Content-Disposition']))
        ),
      ])
    }
    return $response
  }
}
R.register(RibbonPortal_Paper)
