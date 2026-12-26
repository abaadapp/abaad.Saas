// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { BranchGooglePlace } from './BranchGooglePlace.js'
import { GoogleReviews } from './GoogleReviews.js'
import { R } from '../../render/runtime.js'

export class BranchGoogle {
  static fqcn = 'App\\Support\\BranchGoogle'

  static async for($branch: any): Promise<any> {
    return await R.call(
      R.call(R.call(BranchGooglePlace.query(), 'linked', []), 'where', [
        'branch_id',
        R.prop($branch, 'id'),
      ]),
      'first',
      []
    )
  }

  static async primaryFor($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(R.call(BranchGooglePlace.query(), 'linked', []), 'join', [
                'branches',
                'branches.id',
                '=',
                'branch_google_places.branch_id',
              ]),
              'where',
              ['branches.business_id', $businessId]
            ),
            'whereNull',
            ['branches.deleted_at']
          ),
          'orderBy',
          ['branches.id']
        ),
        'select',
        ['branch_google_places.*']
      ),
      'first',
      []
    )
  }

  static reviewUrl($place: any): any {
    return R.t($place) && R.t(R.call($place, 'isLinked', []))
      ? GoogleReviews.reviewUrl(R.prop($place, 'place_id'))
      : null
  }
}
R.register(BranchGoogle)
