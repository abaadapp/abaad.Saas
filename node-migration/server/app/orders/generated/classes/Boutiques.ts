// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'
import { Boutiques as Base } from '../../../invoices/generated/classes/Boutiques.js'
import { extend } from '../../render/extend.js'

export const Boutiques: any = extend(
  Base,
  class extends (Base as any) {
    static itemColumns($at: any, $cost: any): any {
      $cost = R.num($cost)
      if ($at == null) {
        return R.m(
          ['boutique_id', null],
          ['boutique_name', null],
          ['boutique_rate', null],
          ['boutique_vat_rate', null],
          ['boutique_agreed_price', null],
          ['boutique_price_agreement_id', null],
          ['boutique_policy', null],
          ['cost', $cost]
        )
      }
      return R.m(
        ['boutique_id', R.at($at, 'id')],
        ['boutique_name', R.at($at, 'name')],
        ['boutique_rate', R.at($at, 'rate')],
        ['boutique_vat_rate', R.at($at, 'vat') ?? null],
        ['boutique_agreed_price', R.at($at, 'agreed') ?? null],
        ['boutique_price_agreement_id', R.at($at, 'agreement') ?? null],
        ['boutique_policy', R.at($at, 'policy') ?? null],
        ['cost', Boutiques.CONSIGNED_COST]
      )
    }
  }
)
