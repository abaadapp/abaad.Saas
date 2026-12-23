// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { OrderStatus } from './OrderStatus.js'
import { Order } from './Order.js'
import { Review } from './Review.js'
import { OrderItem } from './OrderItem.js'
import { R, F } from '../../render/runtime.js'

export class ReviewInvite {
  static fqcn = 'App\\Support\\ReviewInvite'

  static author($order: any): any {
    let $name: any
    if (R.prop($order, 'customer_id') != null) {
      return null
    }
    $name = F.trim(R.s(R.prop($order, 'customer_name') ?? ''))
    return $name === '' ? null : F.mb_substr($name, 0, 255)
  }

  static eligible($order: any): any {
    return (
      $order != null &&
      R.t(R.prop($order, 'exists')) &&
      !R.t(R.prop($order, 'is_held')) &&
      R.t(OrderStatus.fulfilled(R.prop($order, 'status')))
    )
  }

  static async find($token: any): Promise<any> {
    $token = R.s($token)
    return await R.call(
      R.call(
        R.call(Order.query().with(R.l('business', 'customer')), 'where', ['review_token', $token]),
        'where',
        ['is_held', false]
      ),
      'first',
      []
    )
  }

  static async item($order: any, $itemId: any): Promise<any> {
    $itemId = R.int($itemId)
    return R.call(await ReviewInvite.items($order), 'firstWhere', ['id', $itemId])
  }

  static async items($order: any): Promise<any> {
    return await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(
                OrderItem.query().where('order_items.order_id', R.call($order, 'getKey', [])),
                'whereNotNull',
                ['order_items.product_id']
              ),
              'whereHas',
              [
                'product',
                ($q: any): any =>
                  R.call($q, 'where', ['business_id', R.prop($order, 'business_id')]),
              ]
            ),
            'with',
            ['product:id,name,name_en,image']
          ),
          'addSelect',
          [
            R.m([
              'review_id',
              R.call(
                R.call(
                  R.call(Review.query().select('id'), 'whereColumn', [
                    'reviews.order_item_id',
                    'order_items.id',
                  ]),
                  'where',
                  ['reviews.type', Review.TYPE_PRODUCT]
                ),
                'limit',
                [1]
              ),
            ]),
          ]
        ),
        'orderBy',
        ['order_items.id']
      ),
      'get',
      []
    )
  }

  static async written($order: any): Promise<any> {
    let $items: any
    if ($order == null || !R.t(R.prop($order, 'exists'))) {
      return false
    }
    $items = await ReviewInvite.items($order)
    if (R.t(R.call($items, 'isEmpty', []))) {
      return await R.call(
        R.call(Review.query().where('order_id', R.call($order, 'getKey', [])), 'where', [
          'type',
          Review.TYPE_ORDER,
        ]),
        'exists',
        []
      )
    }
    return R.call($items, 'every', [($i: any): any => R.prop($i, 'review_id') != null])
  }
}
R.register(ReviewInvite)
