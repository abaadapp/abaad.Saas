// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class EInvoice {
  static fqcn = 'App\\Support\\EInvoice'

  static forOrder($order: any, $vat: any, $business: any): any {
    let $timestamp: any
    if (F.trim(R.s(R.at($vat, 'number') ?? '')) === '') {
      return ''
    }
    $timestamp = R.t(R.prop($order, 'ordered_at'))
      ? R.call(R.prop($order, 'ordered_at'), 'toIso8601String', [])
      : R.call(F.now(), 'toIso8601String', [])
    return EInvoice.qrPayload(
      R.at($business, 'name') ?? 'Abad POS',
      R.s(R.at($vat, 'number') ?? ''),
      $timestamp,
      F.number_format(R.num(R.prop($order, 'total')), 3, '.', ''),
      F.number_format(R.num(R.prop($order, 'tax')), 3, '.', '')
    )
  }

  static qrPayload($seller: any, $vatNumber: any, $timestamp: any, $total: any, $vat: any): any {
    let $tlv: any
    $seller = R.s($seller)
    $vatNumber = R.s($vatNumber)
    $timestamp = R.s($timestamp)
    $total = R.s($total)
    $vat = R.s($vat)
    $tlv =
      R.s(EInvoice.tag(1, $seller)) +
      R.s(EInvoice.tag(2, $vatNumber)) +
      R.s(EInvoice.tag(3, $timestamp)) +
      R.s(EInvoice.tag(4, $total)) +
      R.s(EInvoice.tag(5, $vat))
    return F.base64_encode($tlv)
  }

  static tag($tag: any, $value: any): any {
    $tag = R.int($tag)
    $value = R.s($value)
    $value = F.mb_strcut($value, 0, 255, 'UTF-8')
    return R.s(F.chr($tag)) + R.s(F.chr(F.strlen($value))) + R.s($value)
  }
}
R.register(EInvoice)
