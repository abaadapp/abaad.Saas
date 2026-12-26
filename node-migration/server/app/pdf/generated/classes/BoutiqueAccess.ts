// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Boutiques } from './Boutiques.js'
import { Permissions } from './Permissions.js'
import { R, F } from '../../runtime/index.js'

export class BoutiqueAccess {
  static fqcn = 'App\\Support\\BoutiqueAccess'
  static get OPEN_TOTALS(): any {
    return R.once(this, 'OPEN_TOTALS', () =>
      R.l('gross', 'quantity', 'orders', 'lines', 'invoices')
    )
  }

  static async hidesSales($user: any, $business: any): Promise<any> {
    return R.t(await BoutiqueAccess.productsOnly($user)) && R.t(await Boutiques.holds($business))
  }

  static async productsOnly($user: any): Promise<any> {
    return (
      $user != null &&
      !R.t(
        await R.call(
          F.collect(R.l('orders', 'inventory', 'expenses', 'finance', 'reports')),
          'contains',
          [
            async ($section: any) => {
              $section = R.s($section)
              return await R.call($user, 'allows', [$section])
            },
          ]
        )
      )
    )
  }

  static async read($user: any): Promise<any> {
    return $user != null && R.t(await R.call($user, 'may', [Permissions.BOUTIQUE_DUES]))
  }

  static async totals($scope: any, $totals: any, $user: any): Promise<any> {
    return R.same($scope, Boutiques.OWN) || R.t(await BoutiqueAccess.read($user))
      ? $totals
      : F.array_intersect_key($totals, F.array_flip(BoutiqueAccess.OPEN_TOTALS))
  }
}
R.register(BoutiqueAccess)
