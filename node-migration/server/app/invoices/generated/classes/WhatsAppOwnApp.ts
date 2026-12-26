// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { R, F } from '../../render/runtime.js'

export class WhatsAppOwnApp {
  static fqcn = 'App\\Support\\WhatsAppOwnApp'
  static get AWAITS_BILLING(): any {
    return R.once(this, 'AWAITS_BILLING', () => 'billing_unproven')
  }
  static get TYPE(): any {
    return R.once(this, 'TYPE', () => 'own_app')
  }
  static get AMBIGUOUS_ACCOUNT(): any {
    return R.once(this, 'AMBIGUOUS_ACCOUNT', () => 'messaging_account_ambiguous')
  }
  static get BILLING_CONFIRMED(): any {
    return R.once(this, 'BILLING_CONFIRMED', () => 'confirmed')
  }

  static billed($connection: any): any {
    return (
      R.t(WhatsAppOwnApp.is($connection)) &&
      R.same(R.prop($connection, 'billing_state'), WhatsAppOwnApp.BILLING_CONFIRMED)
    )
  }

  static is($connection: any): any {
    return $connection != null && R.same(R.prop($connection, 'link_type'), WhatsAppOwnApp.TYPE)
  }

  static namesAccount(): any {
    let $version: any, $since: any
    $version = F.ltrim(R.s(F.config('whatsapp.api_version')), 'v')
    $since = F.ltrim(R.s(F.config('whatsapp.messaging_account_since', 'v22.0')), 'v')
    return (
      R.t(F.config('whatsapp.messaging_account_param', true)) &&
      F.preg_match('/^\\d+(\\.\\d+)?$/', $version) === 1 &&
      R.t(F.version_compare($version, $since, '>='))
    )
  }

  static async sendAccount($connection: any): Promise<any> {
    let $reviewed: any, $reach: any
    if (!R.t(WhatsAppOwnApp.is($connection))) {
      return await WhatsAppBillingLock.sendAccount($connection)
    }
    $reviewed = R.s(R.at(R.arr(R.prop($connection, 'billing_evidence')), 'waba_id') ?? '')
    if (
      !R.t(WhatsAppOwnApp.billed($connection)) ||
      F.blank(R.prop($connection, 'waba_id')) ||
      !R.same($reviewed, R.s(R.prop($connection, 'waba_id')))
    ) {
      return R.m(['account', null], ['problem', WhatsAppOwnApp.AWAITS_BILLING])
    }
    if (R.t(WhatsAppOwnApp.namesAccount())) {
      return R.m(['account', R.s(R.prop($connection, 'waba_id'))], ['problem', null])
    }
    $reach =
      R.at(
        R.arr(R.at(R.arr(R.prop($connection, 'metadata')), 'billing_facts') ?? R.l()),
        'reach'
      ) ?? null
    return $reach === 1
      ? R.m(['account', null], ['problem', null])
      : R.m(['account', null], ['problem', WhatsAppOwnApp.AMBIGUOUS_ACCOUNT])
  }
}
R.register(WhatsAppOwnApp)
