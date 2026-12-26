// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'
import { BoutiqueAccess as Base } from '../../../invoices/generated/classes/BoutiqueAccess.js'
import { extend } from '../../render/extend.js'

export const BoutiqueAccess: any = extend(
  Base,
  class extends (Base as any) {
    static async pieces($pieces: any, $user: any): Promise<any> {
      return R.t(await BoutiqueAccess.read($user))
        ? $pieces
        : F.array_map(($p: any): any => F.array_diff_key($p, R.m(['unit_price', 1])), $pieces)
    }
  }
)
