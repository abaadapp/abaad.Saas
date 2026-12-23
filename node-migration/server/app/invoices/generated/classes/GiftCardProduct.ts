// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Product } from './Product.js'
import { SalesChannel } from './SalesChannel.js'
import { R, F } from '../../render/runtime.js'

export class GiftCardProduct {
  static fqcn = 'App\\Support\\Store\\GiftCardProduct'

  static async cardLine($item: any, $order: any): Promise<any> {
    let $loaded: any, $product: any, $note: any
    $loaded = R.t(R.call($item, 'relationLoaded', ['product']))
      ? R.call($item, 'getRelation', ['product'])
      : null
    $product =
      R.t($loaded) &&
      R.same(R.int(R.prop($loaded, 'business_id')), R.int(R.prop($order, 'business_id')))
        ? $loaded
        : R.t(R.prop($item, 'product_id'))
          ? await R.call(
              R.call(
                R.call(Product.query().withTrashed(), 'whereKey', [R.prop($item, 'product_id')]),
                'where',
                ['business_id', R.prop($order, 'business_id')]
              ),
              'first',
              []
            )
          : null
    if (R.t(R.prop($product, 'is_gift_card'))) {
      return true
    }
    $note = F.trim(R.s(await R.prop($item, 'note')))
    return $note !== '' && R.t(GiftCardProduct.legacyCardLine($note, $product, $order))
  }

  static legacyCardLine($note: any, $product: any, $order: any): any {
    let $message: any, $whole: any
    $note = R.s($note)
    $message = F.trim(R.s(R.prop($order, 'card_message')))
    if (!R.same(R.prop($order, 'channel'), SalesChannel.WEBSITE) || $message === '') {
      return false
    }
    $whole =
      R.same($message, $note) ||
      F.str_starts_with($message, R.s($note) + '\n\n') ||
      F.str_ends_with($message, '\n\n' + R.s($note)) ||
      F.str_contains($message, '\n\n' + R.s($note) + '\n\n')
    return R.t($whole) && ($product == null || !R.t(R.call($product, 'tracksStock', [])))
  }

  static async paperNote($item: any, $order: any): Promise<any> {
    let $note: any
    $note = F.trim(R.s(await R.prop($item, 'note')))
    if ($note === '' || R.t(await GiftCardProduct.cardLine($item, $order))) {
      return null
    }
    return await R.prop($item, 'note')
  }
}
R.register(GiftCardProduct)
