// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R } from '../../runtime.js'
import { SalesChannel as Base } from '../../../../website/front/generated/classes/SalesChannel.js'
import { extend } from '../../../render/extend.js'

export const SalesChannel: any = extend(
  Base,
  class extends (Base as any) {
    static get POS(): any {
      return R.once(this, 'POS', () => 'pos')
    }
    static get UNKNOWN(): any {
      return R.once(this, 'UNKNOWN', () => 'unknown')
    }
  }
)
