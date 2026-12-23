// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { ReviewInvite } from './ReviewInvite.js'
import { Paper } from './Paper.js'
import { Review } from './Review.js'
import { Activity } from './Activity.js'
import { R, F } from '../../render/runtime.js'
import { Contention } from '../../render/contention.js'

export class ReviewInviteController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\ReviewInviteController'

  async canvas($order: any): Promise<any> {
    let $items: any
    $items = await ReviewInvite.items($order)
    return R.m(
      ['brand', await Paper.brand(await R.prop($order, 'business'))],
      ['number', R.s(R.prop($order, 'number'))],
      ['token', R.s(R.prop($order, 'review_token'))],
      [
        'items',
        R.call(
          await R.call($items, 'map', [
            async ($i: any) =>
              R.m(
                ['id', R.int(R.call($i, 'getKey', []))],
                ['name', await R.call($i, 'displayName', [])],
                ['image', R.prop(await R.prop($i, 'product'), 'image')],
                ['reviewed', R.prop($i, 'review_id') != null]
              ),
          ]),
          'all',
          []
        ),
      ],
      ['justReviewed', R.int(F.session('reviewed', 0))],
      [
        'done',
        R.t(R.call($items, 'isEmpty', []))
          ? F.session('done') === true || R.t(await ReviewInvite.written($order))
          : R.call($items, 'every', [($i: any): any => R.prop($i, 'review_id') != null]),
      ]
    )
  }

  async show($token: any): Promise<any> {
    let $order: any
    $token = R.s($token)
    $order = await ReviewInvite.find($token)
    F.abort_if(
      !R.t(ReviewInvite.eligible($order)) || (await R.prop($order, 'business')) == null,
      404
    )
    return F.view('public.review', await this.canvas($order))
  }

  async store($request: any, $token: any): Promise<any> {
    let $order: any, $data: any, $item: any, $review: any
    $token = R.s($token)
    $order = await ReviewInvite.find($token)
    F.abort_if(
      !R.t(ReviewInvite.eligible($order)) || (await R.prop($order, 'business')) == null,
      404
    )
    $data = await R.call($request, 'validate', [
      R.m(
        ['rating', R.l('required', 'integer', 'min:1', 'max:5')],
        ['comment', R.l('nullable', 'string', 'max:2000')],
        ['order_item_id', R.l('nullable', 'integer')]
      ),
    ])
    if (F.filled(R.at($data, 'order_item_id') ?? null)) {
      $item = await ReviewInvite.item($order, R.int(R.at($data, 'order_item_id')))
      F.abort_if($item == null, 404)
      return await this.storeForItem($order, $item, $data, $token)
    }
    $review = await Contention.attempt(
      async () =>
        await Review.query().create(
          R.m(
            ['business_id', R.int(R.prop($order, 'business_id'))],
            ['customer_id', R.prop($order, 'customer_id')],
            ['order_id', R.call($order, 'getKey', [])],
            ['type', Review.TYPE_ORDER],
            ['author_name', ReviewInvite.author($order)],
            ['rating', R.int(R.at($data, 'rating'))],
            ['comment', R.at($data, 'comment') ?? null],
            ['status', 'معلّق']
          )
        )
    )
    if ($review != null) {
      await Activity.log(
        'created',
        'كتب زبونٌ تقييمًا بـ' +
          R.s(R.prop($review, 'rating')) +
          ' نجوم عن الطلب ' +
          R.s(R.prop($order, 'number')),
        R.m(
          ['business_id', R.int(R.prop($order, 'business_id'))],
          ['subject_id', R.prop($review, 'id')],
          ['subject_type', 'review']
        )
      )
    }
    return R.call(R.call(F.redirect(), 'route', ['review.write', $token]), 'with', ['done', true])
  }

  async storeForItem($order: any, $item: any, $data: any, $token: any): Promise<any> {
    let $review: any
    $token = R.s($token)
    $review = await Contention.attempt(
      async () =>
        await Review.query().create(
          R.m(
            ['business_id', R.int(R.prop($order, 'business_id'))],
            ['type', Review.TYPE_PRODUCT],
            ['customer_id', R.prop($order, 'customer_id')],
            ['order_id', R.call($order, 'getKey', [])],
            ['order_item_id', R.call($item, 'getKey', [])],
            ['product_id', R.int(R.prop($item, 'product_id'))],
            ['author_name', ReviewInvite.author($order)],
            ['rating', R.int(R.at($data, 'rating'))],
            ['comment', R.at($data, 'comment') ?? null],
            ['status', 'معلّق']
          )
        )
    )
    if ($review != null) {
      await Activity.log(
        'created',
        'كتب زبونٌ تقييمًا بـ' +
          R.s(R.prop($review, 'rating')) +
          ' نجوم عن «' +
          R.s(await R.call($item, 'displayName', [])) +
          '» في الطلب ' +
          R.s(R.prop($order, 'number')),
        R.m(
          ['business_id', R.int(R.prop($order, 'business_id'))],
          ['subject_id', R.prop($review, 'id')],
          ['subject_type', 'review']
        )
      )
    }
    return R.call(R.call(F.redirect(), 'route', ['review.write', $token]), 'with', [
      'reviewed',
      R.int(R.call($item, 'getKey', [])),
    ])
  }
}
R.register(ReviewInviteController)
