// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { PosDevice } from './PosDevice.js'
import { R, F, RequestFacade } from '../../render/runtime.js'

export class PosTerminal {
  static fqcn = 'App\\Support\\PosTerminal'
  static get COOKIE(): any {
    return R.once(this, 'COOKIE', () => 'pos_device')
  }

  static async current(): Promise<any> {
    let $raw: any, _t1: any, $id: any, $token: any, $device: any
    if (R.t(await PosTerminal.supporting())) {
      return null
    }
    $raw = R.s(RequestFacade.cookie(PosTerminal.COOKIE))
    if (!F.str_contains($raw, '|')) {
      return null
    }
    ;((_t1 = F.explode('|', $raw, 2)), ($id = R.at(_t1, 0)), ($token = R.at(_t1, 1)), _t1)
    $device = await PosDevice.query().find(R.int($id))
    if (!R.t($device) || !R.t(R.call($device, 'isActive', []))) {
      return null
    }
    return R.t(F.hash_equals(R.prop($device, 'token_hash'), F.hash('sha256', $token)))
      ? $device
      : null
  }

  static async supporting(): Promise<any> {
    let $request: any
    $request = F.request()
    return (
      R.t(R.call($request, 'hasSession', [])) &&
      R.t(R.call(await R.call($request, 'session', []), 'has', ['impersonator_id']))
    )
  }
}
R.register(PosTerminal)
