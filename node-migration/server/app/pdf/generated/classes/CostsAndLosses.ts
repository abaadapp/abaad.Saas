// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class CostsAndLosses {
  static fqcn = 'App\\Support\\CostsAndLosses'

  static async allowedBranches($bid: any, $user: any): Promise<any> {
    let $ids: any, $any: any
    $bid = R.int($bid)
    if ($user == null) {
      return null
    }
    $ids = R.call(
      R.call(
        await R.call(
          R.call(R.call(await R.call($user, 'branches', []), 'withTrashed', []), 'where', [
            'branches.business_id',
            $bid,
          ]),
          'pluck',
          ['branches.id']
        ),
        'map',
        [($id: any): any => R.int($id)]
      ),
      'all',
      []
    )
    $any = await R.call(
      R.call(await R.call($user, 'branches', []), 'withTrashed', []),
      'exists',
      []
    )
    return R.t($any) ? $ids : null
  }
}
R.register(CostsAndLosses)
