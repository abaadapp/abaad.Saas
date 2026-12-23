// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { User } from './User.js'
import { ActivityLog } from './ActivityLog.js'
import { R, F } from '../../runtime/index.js'

export class Activity {
  static fqcn = 'App\\Support\\Activity'
  static get ICONS(): any {
    return R.once(this, 'ICONS', () =>
      R.m(
        ['created', 'plus-circle'],
        ['updated', 'pencil'],
        ['deleted', 'trash-2'],
        ['login', 'log-in'],
        ['logout', 'log-out'],
        ['checkout', 'shopping-cart'],
        ['status', 'refresh-cw'],
        ['settings', 'settings'],
        ['hold', 'pause-circle'],
        ['shift', 'clock'],
        ['report', 'file-text'],
        ['backup', 'database-backup'],
        ['restore', 'database'],
        ['return', 'undo-2'],
        ['support', 'shield-alert']
      )
    )
  }
  static get COLORS(): any {
    return R.once(this, 'COLORS', () =>
      R.m(
        ['created', 'success'],
        ['updated', 'info'],
        ['deleted', 'danger'],
        ['login', 'primary'],
        ['logout', 'gray'],
        ['checkout', 'success'],
        ['status', 'warning'],
        ['settings', 'primary'],
        ['hold', 'warning'],
        ['shift', 'info'],
        ['report', 'info'],
        ['backup', 'primary'],
        ['restore', 'warning'],
        ['return', 'danger'],
        ['support', 'warning']
      )
    )
  }

  static async log($action: any, $description: any, $opts: any = R.l()): Promise<any> {
    let $u: any, $impersonatorId: any, $impersonator: any
    $action = R.s($action)
    $description = R.s($description)
    $u = R.call(F.auth(), 'user', [])
    if (R.t(R.at($opts, 'self') ?? false) && R.t(R.call($u, 'isSuperAdmin', [], true))) {
      return null
    }
    $impersonatorId = F.session('impersonator_id')
    $impersonator = R.t($impersonatorId) ? await User.query().find($impersonatorId) : null
    await ActivityLog.query().create(
      R.m(
        ['business_id', R.at($opts, 'business_id') ?? R.prop($u, 'business_id')],
        ['user_id', R.at($opts, 'by') != null ? null : R.prop($u, 'id')],
        ['user_name', R.at($opts, 'by') ?? R.prop($u, 'name') ?? 'زائر'],
        ['impersonator_id', R.prop($impersonator, 'id')],
        ['impersonator_name', R.prop($impersonator, 'name')],
        ['action', $action],
        ['subject_type', R.at($opts, 'subject_type') ?? null],
        ['subject_id', R.at($opts, 'subject_id') ?? null],
        ['description', F.mb_substr($description, 0, 255)],
        ['icon', R.at($opts, 'icon') ?? R.at(Activity.ICONS, $action) ?? 'activity'],
        ['color', R.at($opts, 'color') ?? R.at(Activity.COLORS, $action) ?? 'primary'],
        ['ip', R.call(F.request(), 'ip', [])]
      )
    )
  }
}
R.register(Activity)
