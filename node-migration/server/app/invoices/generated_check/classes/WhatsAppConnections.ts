// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppNumberChoice } from './WhatsAppNumberChoice.js'
import { WhatsAppBillingTrials } from './WhatsAppBillingTrials.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { R } from '../../render/runtime.js'

export class WhatsAppConnections {
  static fqcn = 'App\\Support\\WhatsAppConnections'

  static async allForBusiness($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return await R.call(
      R.call(R.call(WhatsAppConnection.query(), 'forBusiness', [$businessId]), 'orderByDesc', [
        'id',
      ]),
      'get',
      []
    )
  }

  static async forBusiness($businessId: any): Promise<any> {
    let $chosen: any, $all: any, $usable: any
    $businessId = R.int($businessId)
    if (
      R.t(
        ($chosen = await WhatsAppNumberChoice.connection(
          $businessId,
          WhatsAppNumberChoice.NOTIFICATIONS
        ))
      )
    ) {
      return $chosen
    }
    $all = await WhatsAppConnections.allForBusiness($businessId)
    if (R.cmp(await R.call($all, 'count', []), 1) <= 0) {
      return await R.call($all, 'first', [])
    }
    $usable = await R.call($all, 'filter', [async ($c: any) => await R.call($c, 'isUsable', [])])
    return (
      (await R.call($usable, 'first', [
        async ($c: any) => (await WhatsAppBillingTrials.of($c)) == null,
      ])) ??
      (await R.call($usable, 'first', [])) ??
      (await R.call($all, 'first', [($c: any): any => R.call($c, 'isConnected', [])])) ??
      (await R.call($all, 'first', []))
    )
  }

  static async forBusinessKind($businessId: any, $kind: any): Promise<any> {
    $businessId = R.int($businessId)
    $kind = R.s($kind)
    return await R.call(
      R.call(
        R.call(R.call(WhatsAppConnection.query(), 'forBusiness', [$businessId]), 'ofKind', [$kind]),
        'orderByDesc',
        ['id']
      ),
      'first',
      []
    )
  }

  static async platform(): Promise<any> {
    return await R.call(
      R.call(
        R.call(
          R.call(R.call(WhatsAppConnection.query(), 'platform', []), 'where', [
            'purpose',
            WhatsAppMode.PURPOSE_NOTIFICATIONS,
          ]),
          'where',
          ['status', WhatsAppConnection.ACTIVE]
        ),
        'orderByDesc',
        ['id']
      ),
      'first',
      []
    )
  }

  static async resolve($business: any): Promise<any> {
    let $connection: any
    $connection = R.same(await WhatsAppFeature.effectiveMode($business), WhatsAppMode.BUSINESS_OWN)
      ? await WhatsAppConnections.forBusiness(R.prop($business, 'id'))
      : await WhatsAppConnections.platform()
    return await WhatsAppConnections.validated($business, $connection)
  }

  static async validated($business: any, $connection: any): Promise<any> {
    let $platform: any
    if (!R.t($connection) || !R.t(await R.call($connection, 'isUsable', []))) {
      return null
    }
    $platform = R.same(R.prop($connection, 'owner_type'), WhatsAppMode.OWNER_PLATFORM)
    if (R.t($platform) && !R.t(WhatsAppFeature.canUseShared($business))) {
      return null
    }
    if (
      !R.t($platform) &&
      !R.same(R.int(R.prop($connection, 'business_id')), R.int(R.prop($business, 'id')))
    ) {
      return null
    }
    return $connection
  }

  static async whyNone($business: any): Promise<any> {
    return R.same(await WhatsAppFeature.effectiveMode($business), WhatsAppMode.BUSINESS_OWN) &&
      (await WhatsAppBillingLock.stop(
        await WhatsAppConnections.forBusiness(R.prop($business, 'id'))
      )) != null
      ? WhatsAppStatus.SKIP_BILLING
      : WhatsAppStatus.SKIP_NO_CONNECTION
  }
}
R.register(WhatsAppConnections)
