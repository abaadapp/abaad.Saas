// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { BankAccount } from './BankAccount.js'
import { R } from '../../render/runtime.js'

export class Bank {
  static fqcn = 'App\\Support\\Bank'

  static async current($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return await R.call(
      R.call(
        R.call(BankAccount.query().where('business_id', $businessId), 'orderByDesc', [
          'is_primary',
        ]),
        'orderBy',
        ['id']
      ),
      'first',
      []
    )
  }

  static async leaf($businessId: any, $bankAccountId: any = null): Promise<any> {
    let $account: any, $leaf: any
    $businessId = R.int($businessId)
    $account =
      $bankAccountId != null && $bankAccountId !== ''
        ? await R.call(
            R.call(BankAccount.query().where('business_id', $businessId), 'whereKey', [
              $bankAccountId,
            ]),
            'first',
            []
          )
        : await Bank.current($businessId)
    $leaf = await R.prop($account, 'account')
    return R.t($leaf) && R.t(await R.call($leaf, 'isPostable', [])) ? $leaf : null
  }
}
R.register(Bank)
