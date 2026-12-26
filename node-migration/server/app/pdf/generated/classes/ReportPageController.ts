// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Permissions } from './Permissions.js'
import { R, F } from '../../runtime/index.js'

export class ReportPageController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Admin\\ReportPageController'

  static async seesAllTransfers(): Promise<any> {
    let $user: any
    $user = R.call(F.auth(), 'user', [])
    F.abort_unless(
      R.t(Permissions.isOwner($user)) ||
        R.t(await R.call($user, 'may', [Permissions.TRANSFER_VIEW_ALL], true)),
      403,
      F.__('سجل نقل المخزون لمن يشاهد جميع تحويلات النشاط.')
    )
  }
}
R.register(ReportPageController)
