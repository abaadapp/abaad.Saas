// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Agreement } from './Agreement.js'
import { Catalog } from './Catalog.js'
import { Entitlements } from './Entitlements.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { PricingPolicy } from './PricingPolicy.js'
import { Setting } from './Setting.js'
import { PlanFeatures } from './PlanFeatures.js'
import { R } from '../../render/runtime.js'

export class WhatsAppFeature {
  static fqcn = 'App\\Support\\WhatsAppFeature'
  static get GLOBAL_KEY(): any {
    return R.once(this, 'GLOBAL_KEY', () => 'whatsapp_enabled')
  }
  static get SHARED_KEY(): any {
    return R.once(this, 'SHARED_KEY', () => 'whatsapp_shared_enabled')
  }

  static async apiPurchased($business: any): Promise<any> {
    if (!R.t(await Agreement.strictIntegrations($business))) {
      return await WhatsAppFeature.canUseOwnNumber($business)
    }
    return (
      R.t(R.prop($business, 'whatsapp_own_allowed')) &&
      (R.t(await Entitlements.active($business, Catalog.WA_API)) ||
        R.t(await Entitlements.active($business, Catalog.OWN_NUMBER)))
    )
  }

  static async blockReason($business: any): Promise<any> {
    let $mode: any
    if (!R.t(await WhatsAppFeature.globallyEnabled())) {
      return WhatsAppStatus.SKIP_AUTOMATION_OFF
    }
    if (!R.t(R.prop($business, 'whatsapp_enabled'))) {
      return WhatsAppStatus.SKIP_AUTOMATION_OFF
    }
    if (!R.t(await WhatsAppFeature.servicePurchased($business))) {
      return WhatsAppStatus.SKIP_PLAN
    }
    $mode = await WhatsAppFeature.effectiveMode($business)
    if (R.t(R.prop($business, 'is_demo')) && !R.same($mode, WhatsAppMode.BUSINESS_OWN)) {
      return WhatsAppStatus.SKIP_DEMO
    }
    if (
      R.same($mode, WhatsAppMode.BUSINESS_OWN) &&
      !R.t(await WhatsAppFeature.canUseOwnNumber($business))
    ) {
      return WhatsAppStatus.SKIP_OWN_NOT_ALLOWED
    }
    if (R.same($mode, WhatsAppMode.ABAAD_SHARED) && !R.t(await WhatsAppFeature.sharedEnabled())) {
      return WhatsAppStatus.SKIP_AUTOMATION_OFF
    }
    return null
  }

  static async businessAppPurchased($business: any): Promise<any> {
    if (!R.t(await Agreement.strictIntegrations($business))) {
      return await WhatsAppFeature.canUseOwnNumber($business)
    }
    return (
      R.t(R.prop($business, 'whatsapp_own_allowed')) &&
      (R.t(await Entitlements.active($business, Catalog.WA_BUSINESS_APP)) ||
        R.t(await Entitlements.active($business, Catalog.OWN_NUMBER)))
    )
  }

  static async canUseOwnNumber($business: any): Promise<any> {
    if (!R.t(R.prop($business, 'whatsapp_own_allowed'))) {
      return false
    }
    if (R.t(await Agreement.strictIntegrations($business))) {
      return (
        R.t(await WhatsAppFeature.apiPurchased($business)) ||
        R.t(await WhatsAppFeature.businessAppPurchased($business))
      )
    }
    return (
      !R.t(PricingPolicy.isAddons($business)) ||
      R.t(await WhatsAppFeature.servicePurchased($business))
    )
  }

  static canUseShared($business: any): any {
    return (
      R.prop($business, 'whatsapp_shared_allowed') == null ||
      R.t(R.prop($business, 'whatsapp_shared_allowed'))
    )
  }

  static async effectiveMode($business: any): Promise<any> {
    if (!R.t(WhatsAppFeature.canUseShared($business))) {
      return WhatsAppMode.BUSINESS_OWN
    }
    if (
      R.same(R.prop($business, 'whatsapp_mode'), WhatsAppMode.BUSINESS_OWN) &&
      R.t(await WhatsAppFeature.canUseOwnNumber($business))
    ) {
      return WhatsAppMode.BUSINESS_OWN
    }
    return R.same(R.prop($business, 'whatsapp_mode'), WhatsAppMode.BUSINESS_OWN)
      ? WhatsAppMode.BUSINESS_OWN
      : WhatsAppMode.ABAAD_SHARED
  }

  static async globallyEnabled(): Promise<any> {
    return await WhatsAppFeature.platformFlag(WhatsAppFeature.GLOBAL_KEY, false)
  }

  static async platformFlag($key: any, $default: any): Promise<any> {
    let $raw: any
    $key = R.s($key)
    $default = R.t($default)
    $raw = await R.call(
      R.call(Setting.query().whereNull('business_id'), 'where', ['key', $key]),
      'value',
      ['value']
    )
    return $raw == null || $raw === '' ? $default : $raw !== '0'
  }

  static async servicePurchased($business: any): Promise<any> {
    if (R.t(await Agreement.strictIntegrations($business))) {
      return (
        R.t(await WhatsAppFeature.apiPurchased($business)) ||
        R.t(await WhatsAppFeature.businessAppPurchased($business))
      )
    }
    return (
      R.t(await PlanFeatures.allows($business, 'whatsapp')) ||
      (R.t(PricingPolicy.isAddons($business)) &&
        R.t(await Entitlements.has($business, Catalog.OWN_NUMBER)))
    )
  }

  static async sharedEnabled(): Promise<any> {
    return await WhatsAppFeature.platformFlag(WhatsAppFeature.SHARED_KEY, true)
  }
}
R.register(WhatsAppFeature)
