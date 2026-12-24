// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Loyalty } from './Loyalty.js'
import { Setting } from './Setting.js'
import { R, F } from '../../render/runtime.js'

export class MarketingSettings {
  static fqcn = 'App\\Support\\MarketingSettings'
  static get GROUPS(): any {
    return R.once(this, 'GROUPS', () =>
      R.m(
        [
          'website',
          R.m(
            ['site_on', '1'],
            ['site_domain', ''],
            ['site_domain_mode', ''],
            ['site_path', ''],
            ['store_on', '0'],
            ['store_theme', 'rose'],
            ['store_headline', ''],
            ['store_about', ''],
            ['store_about_en', ''],
            ['store_show_prices', '1'],
            ['store_whatsapp', ''],
            ['store_instagram', ''],
            ['store_allow_orders', '1'],
            ['store_order_schedule_on', '0'],
            ['store_order_schedule', ''],
            ['store_closed_message_on', '0'],
            ['store_closed_message', ''],
            ['store_closed_message_en', ''],
            ['store_terms_on', '0'],
            ['store_legal_name', ''],
            ['store_legal_email', ''],
            ['store_terms_public', '0'],
            ['store_pay_cod', '1'],
            ['store_pay_transfer', '0'],
            ['store_bank', ''],
            ['store_branch_id', ''],
            ['store_pickup_branch_choice', '0'],
            ['store_paid_receipt', '0'],
            ['store_thanks_title', ''],
            ['store_thanks_title_en', ''],
            ['store_thanks_message', ''],
            ['store_thanks_message_en', ''],
            ['store_thanks_receipt', ''],
            ['store_thanks_receipt_en', ''],
            ['store_thanks_continue', ''],
            ['store_thanks_continue_en', ''],
            ['store_delivery_fee', ''],
            ['store_free_delivery_over', ''],
            ['store_delivery_areas', ''],
            ['store_delivery_slots', ''],
            ['store_delivery_schedule_on', '0'],
            ['store_delivery_schedule', ''],
            ['store_delivery_unavailable', ''],
            ['store_delivery_unavailable_en', ''],
            ['store_hours', ''],
            ['store_hours_en', ''],
            ['store_delivery_note', ''],
            ['store_delivery_note_en', ''],
            ['store_image_note', ''],
            ['store_image_note_en', ''],
            ['store_gift_card', '0'],
            ['store_gift_card_price', ''],
            ['store_delivery_area_note', ''],
            ['store_delivery_area_note_en', ''],
            ['store_field_area', ''],
            ['store_field_address', ''],
            ['store_field_date', ''],
            ['store_field_slot', ''],
            ['store_field_recipient', ''],
            ['store_field_promo', ''],
            ['store_fulfil', ''],
            ['store_max_days', ''],
            ['store_hero_image', ''],
            ['store_hero_title', ''],
            ['store_hero_title_en', ''],
            ['store_hero_sub', ''],
            ['store_hero_sub_en', ''],
            ['store_featured', ''],
            ['store_new_arrivals_mode', 'auto'],
            ['store_new_arrivals', ''],
            ['store_shelf_order', ''],
            ['store_sections', ''],
            ['store_block_on', '0'],
            ['store_block_title', ''],
            ['store_block_text', ''],
            ['store_block_image', ''],
            ['store_block_cta', ''],
            ['store_block_href', ''],
            ['store_block_title_en', ''],
            ['store_block_text_en', ''],
            ['store_block_cta_en', ''],
            ['store_picks', ''],
            ['store_picks_title', ''],
            ['store_picks_title_en', ''],
            ['store_ribbon_upsells', ''],
            ['store_banner_image', ''],
            ['store_tagline', ''],
            ['store_tagline_en', ''],
            ['store_announcement_ar', ''],
            ['store_announcement_en', ''],
            ['store_announcement_align', ''],
            ['store_shop_nav_categories', ''],
            ['store_collections', ''],
            ['store_visual_bar', ''],
            ['store_shop_row', ''],
            ['store_menu', ''],
            ['store_custom_pages', ''],
            ['store_footer', ''],
            ['store_catalog_fit', ''],
            ['store_hero_image_fit', ''],
            ['store_banner_image_fit', ''],
            ['store_block_image_fit', ''],
            ['store_pages', ''],
            ['store_about_image', ''],
            ['store_seo_title', ''],
            ['store_seo_desc', ''],
            ['store_seo_title_en', ''],
            ['store_seo_desc_en', ''],
            ['store_seo_index', '1'],
            ['store_seo_saved_at', '']
          ),
        ],
        ['connect', R.m(['wa_setup_started', '0'], ['google_setup_started', '0'])],
        [
          'whatsapp',
          R.m(
            ['wa_on_received', '1'],
            ['wa_on_order', '1'],
            ['wa_on_ready', '1'],
            ['wa_on_out_for_delivery', '1'],
            ['wa_on_delivered', '0'],
            ['wa_on_invoice_due_soon', '0'],
            ['wa_on_invoice_overdue', '0'],
            ['wa_on_invoice_paid', '1']
          ),
        ],
        [
          'google',
          R.m(
            ['google_review_on_receipt', '0'],
            ['google_show_on_site', '0'],
            ['google_api_key', ''],
            ['google_enabled', ''],
            ['gbp_alerts_enabled', '1'],
            ['gbp_low_rating', '2']
          ),
        ],
        ['seo', R.m(['ga_measurement_id', ''])],
        ['loyalty', Loyalty.DEFAULTS]
      )
    )
  }
  static get _memo(): any {
    return R.sget(this, 'memo', () => R.l())
  }
  static set _memo(v: any) {
    R.sset(this, 'memo', v)
  }
  static get _overlay(): any {
    return R.sget(this, 'overlay', () => R.l())
  }
  static set _overlay(v: any) {
    R.sset(this, 'overlay', v)
  }

  static async group($businessId: any, $group: any): Promise<any> {
    let $defaults: any, $saved: any, $out: any, $key: any, $default: any, _t1: any
    $businessId = R.int($businessId)
    $group = R.s($group)
    if (R.at(MarketingSettings._memo, R.s($businessId) + ':' + R.s($group)) != null) {
      return R.at(MarketingSettings._memo, R.s($businessId) + ':' + R.s($group))
    }
    $defaults = R.at(MarketingSettings.GROUPS, $group) ?? R.l()
    $saved = R.call(
      await R.call(
        R.call(Setting.query().where('business_id', $businessId), 'whereIn', [
          'key',
          F.array_keys($defaults),
        ]),
        'pluck',
        ['value', 'key']
      ),
      'all',
      []
    )
    $out = R.l()
    L1: for (const [k1, v1] of R.each($defaults)) {
      $key = k1
      $default = v1
      $out = R.put(
        $out,
        [$key],
        R.cp(
          F.array_key_exists($key, $saved) && R.at($saved, $key) != null
            ? R.at($saved, $key)
            : $default
        )
      )
    }
    $out = R.cp(
      F.array_merge(
        R.cp($out),
        R.at(MarketingSettings._overlay, R.s($businessId) + ':' + R.s($group)) ?? R.l()
      )
    )
    return (
      (_t1 = R.cp($out)),
      (MarketingSettings._memo = R.put(
        MarketingSettings._memo,
        [R.s($businessId) + ':' + R.s($group)],
        _t1
      )),
      _t1
    )
  }
}
R.register(MarketingSettings)
