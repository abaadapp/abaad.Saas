// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { WhatsAppBillingTrial } from './WhatsAppBillingTrial.js'
import { R, F } from '../../render/runtime.js'

export class WhatsAppBillingTrials {
  static fqcn = 'App\\Support\\WhatsAppBillingTrials'

  static async matching($businessId: any, $waba: any, $phone: any): Promise<any> {
    $businessId = R.int($businessId)
    $waba = R.s($waba)
    $phone = R.s($phone)
    return await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              WhatsAppBillingTrial.query().where('state', WhatsAppBillingTrial.OPEN),
              'where',
              ['expires_at', '>', F.now()]
            ),
            'where',
            ['business_id', $businessId]
          ),
          'where',
          ['waba_id', $waba]
        ),
        'where',
        ['phone_number_id', $phone]
      ),
      'first',
      []
    )
  }

  static async of($c: any): Promise<any> {
    return F.blank(R.prop($c, 'waba_id')) ||
      F.blank(R.prop($c, 'phone_number_id')) ||
      F.blank(R.prop($c, 'business_id'))
      ? null
      : await WhatsAppBillingTrials.matching(
          R.int(R.prop($c, 'business_id')),
          R.s(R.prop($c, 'waba_id')),
          R.s(R.prop($c, 'phone_number_id'))
        )
  }
}
R.register(WhatsAppBillingTrials)
