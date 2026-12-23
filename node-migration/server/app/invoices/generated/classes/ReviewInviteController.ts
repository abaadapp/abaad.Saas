// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { ReviewInvite } from './ReviewInvite.js'
import { Paper } from './Paper.js'
import { R, F } from '../../render/runtime.js'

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
}
R.register(ReviewInviteController)
