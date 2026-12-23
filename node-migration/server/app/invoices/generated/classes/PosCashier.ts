// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { User } from './User.js'
import { R, F } from '../../render/runtime.js'

export class PosCashier {
  static fqcn = 'App\\Support\\PosCashier'
  static get KEY(): any {
    return R.once(this, 'KEY', () => 'pos_cashier_id')
  }
  static get _as(): any {
    return R.sget(this, 'as', () => null)
  }
  static set _as(v: any) {
    R.sset(this, 'as', v)
  }

  static async current(): Promise<any> {
    let $id: any, $user: any
    if (PosCashier._as != null) {
      return R.at(PosCashier._as, 'user')
    }
    $id = F.session(PosCashier.KEY)
    if (R.t($id)) {
      $user = R.call(await PosCashier.selectable(), 'firstWhere', ['id', R.int($id)])
      if (R.t($user)) {
        return $user
      }
      R.call(F.session(), 'forget', [PosCashier.KEY])
    }
    return await PosCashier.loggedIn()
  }

  static async id(): Promise<any> {
    if (R.t(PosCashier.unknown())) {
      return null
    }
    return R.prop(await PosCashier.current(), 'id') ?? R.call(F.auth(), 'id', [])
  }

  static async loggedIn(): Promise<any> {
    let $user: any
    $user = R.call(F.auth(), 'user', [])
    return R.t($user) && R.same(R.int(R.prop($user, 'business_id')), await Demo.bid())
      ? $user
      : null
  }

  static async name(): Promise<any> {
    if (R.t(PosCashier.unknown())) {
      return '—'
    }
    return (
      R.prop(await PosCashier.current(), 'name') ??
      R.prop(R.call(F.auth(), 'user', []), 'name') ??
      F.__('غير معروف')
    )
  }

  static async selectable(): Promise<any> {
    return await R.call(
      R.call(
        R.call(
          R.call(User.query().where('business_id', await Demo.bid()), 'whereNotIn', [
            'role',
            R.l('super_admin', 'admin'),
          ]),
          'where',
          ['status', 'نشط']
        ),
        'orderBy',
        ['name']
      ),
      'get',
      []
    )
  }

  static unknown(): any {
    return PosCashier._as != null && R.at(PosCashier._as, 'user') == null
  }
}
R.register(PosCashier)
