// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class ShopIdentity {
  static fqcn = 'App\\Support\\ShopIdentity'
  static get PLACEHOLDERS(): any {
    return R.once(this, 'PLACEHOLDERS', () =>
      R.l('متجري', 'My store', 'نظام Abad POS', 'Abad POS system')
    )
  }

  static confirmed($business: any): any {
    let $name: any
    if ($business == null) {
      return false
    }
    if (R.prop($business, 'identity_confirmed_at') != null) {
      return true
    }
    $name = F.trim(R.s(R.prop($business, 'name')))
    return $name !== '' && !F.in_array($name, ShopIdentity.PLACEHOLDERS, true)
  }
}
R.register(ShopIdentity)
