// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { Setting } from './Setting.js'
import { R, F } from '../../render/runtime.js'

export class WhatsAppNumberChoice {
  static fqcn = 'App\\Support\\WhatsAppNumberChoice'
  static get NOTIFICATIONS(): any {
    return R.once(this, 'NOTIFICATIONS', () => 'notifications')
  }
  static get PURPOSES(): any {
    return R.once(this, 'PURPOSES', () =>
      R.l(WhatsAppNumberChoice.NOTIFICATIONS, WhatsAppNumberChoice.CAMPAIGNS)
    )
  }
  static get KINDS(): any {
    return R.once(this, 'KINDS', () =>
      R.l(WhatsAppConnection.KIND_API, WhatsAppConnection.KIND_BUSINESS_APP)
    )
  }
  static get CAMPAIGNS(): any {
    return R.once(this, 'CAMPAIGNS', () => 'campaigns')
  }

  static async connection($businessId: any, $purpose: any): Promise<any> {
    let $kind: any, $c: any
    $businessId = R.int($businessId)
    $purpose = R.s($purpose)
    $kind = await WhatsAppNumberChoice.kind($businessId, $purpose)
    if ($kind == null) {
      return null
    }
    $c = await WhatsAppConnections.forBusinessKind($businessId, $kind)
    return $c != null && !R.same(R.prop($c, 'status'), WhatsAppConnection.INACTIVE) ? $c : null
  }

  static key($purpose: any): any {
    $purpose = R.s($purpose)
    return 'whatsapp_number_' + R.s($purpose)
  }

  static async kind($businessId: any, $purpose: any): Promise<any> {
    let $value: any
    $businessId = R.int($businessId)
    $purpose = R.s($purpose)
    if (!F.in_array($purpose, WhatsAppNumberChoice.PURPOSES, true)) {
      return null
    }
    $value = await R.call(
      R.call(Setting.query().where('business_id', $businessId), 'where', [
        'key',
        WhatsAppNumberChoice.key($purpose),
      ]),
      'value',
      ['value']
    )
    return F.in_array($value, WhatsAppNumberChoice.KINDS, true) ? $value : null
  }
}
R.register(WhatsAppNumberChoice)
