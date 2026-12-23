// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppTemplateMapping } from './WhatsAppTemplateMapping.js'
import { WhatsAppEvent } from './WhatsAppEvent.js'
import { R, F } from '../../render/runtime.js'

export class WhatsAppTemplates {
  static fqcn = 'App\\Support\\WhatsAppTemplates'
  static get APPROVED(): any {
    return R.once(this, 'APPROVED', () => 'APPROVED')
  }

  static async resolve(
    $business: any,
    $event: any,
    $mode: any,
    $wantedLanguage: any = null
  ): Promise<any> {
    let $mapping: any, $english: any
    $event = R.s($event)
    $mode = R.s($mode)
    if ($wantedLanguage != null) $wantedLanguage = R.s($wantedLanguage)
    $mapping = R.same($mode, WhatsAppMode.BUSINESS_OWN)
      ? await R.call(
          R.call(
            R.call(
              R.call(
                WhatsAppTemplateMapping.query().where('scope_type', WhatsAppMode.OWNER_BUSINESS),
                'where',
                ['business_id', R.prop($business, 'id')]
              ),
              'where',
              ['event_type', $event]
            ),
            'where',
            ['enabled', true]
          ),
          'first',
          []
        )
      : await R.call(
          R.call(
            R.call(R.call(WhatsAppTemplateMapping.query(), 'platform', []), 'where', [
              'event_type',
              $event,
            ]),
            'where',
            ['enabled', true]
          ),
          'first',
          []
        )
    if (
      $mapping != null &&
      F.filled(R.prop($mapping, 'meta_status')) &&
      !R.same(R.prop($mapping, 'meta_status'), WhatsAppTemplates.APPROVED)
    ) {
      return null
    }
    if (
      $mapping != null &&
      R.same($mode, WhatsAppMode.BUSINESS_OWN) &&
      R.t(WhatsAppEvent.isRibbonBusiness(R.int(R.prop($business, 'id')))) &&
      !R.same(R.prop($mapping, 'meta_status'), WhatsAppTemplates.APPROVED)
    ) {
      return null
    }
    if (
      $mapping != null &&
      R.same($mode, WhatsAppMode.BUSINESS_OWN) &&
      R.t(WhatsAppEvent.isRibbonBusiness(R.int(R.prop($business, 'id')))) &&
      R.same($event, WhatsAppEvent.ORDER_RECEIVED) &&
      F.str_starts_with(F.strtolower(R.s($wantedLanguage)), 'en') &&
      F.in_array('en', R.arr(R.prop($mapping, 'approved_languages') ?? R.l()), true)
    ) {
      $english = R.clone($mapping)
      R.setProp(
        $english,
        'template_name',
        WhatsAppEvent.templateNameForBusinessLanguage(R.int(R.prop($business, 'id')), $event, 'en')
      )
      R.setProp($english, 'language_code', 'en')
      R.setProp($english, 'approved_languages', R.l('en'))
      return $english
    }
    return $mapping
  }
}
R.register(WhatsAppTemplates)
