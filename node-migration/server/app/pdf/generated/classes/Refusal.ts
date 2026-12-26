// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, PhpWeakMap } from '../../runtime/index.js'

export class Refusal {
  static fqcn = 'App\\Support\\Refusal'
  static get _reported(): any {
    return R.sget(this, 'reported', () => null)
  }
  static set _reported(v: any) {
    R.sset(this, 'reported', v)
  }

  static isDatabase($e: any): any {
    let $at: any
    L1: for ($at = $e; $at != null; $at = R.call($at, 'getPrevious', [])) {
      if (
        R.isA($at, 'PDOException') &&
        (R.same($at, $e) ||
          F.str_contains(R.call($e, 'getMessage', []), R.call($at, 'getMessage', [])))
      ) {
        return true
      }
    }
    return false
  }

  static message($e: any): any {
    let _t1: any
    if (!R.t(Refusal.isDatabase($e))) {
      return R.call($e, 'getMessage', [])
    }
    Refusal._reported ?? ((_t1 = new PhpWeakMap()), (Refusal._reported = _t1), _t1)
    if (!(R.at(Refusal._reported, $e) != null)) {
      Refusal._reported = R.put(Refusal._reported, [$e], true)
      F.report($e)
    }
    return F.__('تعذّر إتمام العمليّة الآن — أعد المحاولة، وإن تكرّر ذلك فتواصل مع الدعم.')
  }
}
R.register(Refusal)
