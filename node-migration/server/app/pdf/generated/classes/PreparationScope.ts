// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Branch } from './Branch.js'
import { Permissions } from './Permissions.js'
import { CostsAndLosses } from './CostsAndLosses.js'
import { Order } from './Order.js'
import { R } from '../../runtime/index.js'

export class PreparationScope {
  static fqcn = 'App\\Support\\PreparationScope'
  businessId: any
  allowed: any
  chosen: any

  constructor($businessId: any, $allowed: any, $chosen: any = null) {
    $businessId = R.int($businessId)
    if ($chosen != null) $chosen = R.int($chosen)
    this.businessId = $businessId
    this.allowed = $allowed
    this.chosen = $chosen
  }

  apply($query: any): any {
    return R.call(
      R.call($query, 'when', [
        this.allowed != null,
        ($q: any): any => R.call($q, 'whereIn', ['branch_id', this.allowed]),
      ]),
      'when',
      [this.chosen != null, ($q: any): any => R.call($q, 'where', ['branch_id', this.chosen])]
    )
  }

  async branches(): Promise<any> {
    return R.call(
      R.call(
        R.call(
          await R.call(
            R.call(
              R.call(Branch.query().where('business_id', this.businessId), 'when', [
                this.allowed != null,
                ($q: any): any => R.call($q, 'whereIn', ['id', this.allowed]),
              ]),
              'orderBy',
              ['id']
            ),
            'get',
            [R.l('id', 'name')]
          ),
          'map',
          [
            ($b: any): any =>
              R.m(['id', R.int(R.prop($b, 'id'))], ['name', R.s(R.prop($b, 'name'))]),
          ]
        ),
        'values',
        []
      ),
      'all',
      []
    )
  }

  static async of($user: any, $businessId: any): Promise<any> {
    let $allowed: any
    $businessId = R.int($businessId)
    $allowed = R.t(Permissions.isOwner($user))
      ? null
      : await CostsAndLosses.allowedBranches($businessId, $user)
    if (
      $allowed != null &&
      !R.same($allowed, R.l()) &&
      R.t(
        await R.call(
          R.call(
            R.call(Branch.query().withTrashed(), 'where', ['business_id', $businessId]),
            'whereNotIn',
            ['id', $allowed]
          ),
          'doesntExist',
          []
        )
      )
    ) {
      $allowed = null
    }
    return new PreparationScope($businessId, $allowed)
  }

  orders(): any {
    return this.apply(Order.query().where('business_id', this.businessId))
  }
}
R.register(PreparationScope)
