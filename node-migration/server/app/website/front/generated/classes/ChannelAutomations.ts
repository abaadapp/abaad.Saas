// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ChannelAutomationsSwitch } from './ChannelAutomationsSwitch.js'
import { Sitemap } from './Sitemap.js'
import { R } from '../../runtime/index.js'

export class ChannelAutomations {
  static fqcn = "App\\Support\\ChannelAutomations"
  static get WHATSAPP(): any { return R.once(this, 'WHATSAPP', () => "whatsapp") }
  static get VARIABLES(): any { return R.once(this, 'VARIABLES', () => R.m(["name", R.l("{الاسم}", "{name}")], ["store", R.l("{المتجر}", "{store}")], ["store_link", R.l("{رابط_المتجر}", "{store_link}")], ["product", R.l("{المنتج}", "{product}")], ["price", R.l("{السعر}", "{price}")], ["product_link", R.l("{رابط_المنتج}", "{product_link}")], ["last_order", R.l("{آخر_طلب}", "{last_order}")])) }
  static get INSTAGRAM(): any { return R.once(this, 'INSTAGRAM', () => "instagram") }

  static async available($business: any): Promise<any> {

return (($business != null) && R.t((await ChannelAutomationsSwitch.allows(R.int(R.prop($business, "id"))))));
  }

  static async storeLink($business: any): Promise<any> {

return (await Sitemap.root($business));
  }
}
R.register(ChannelAutomations)
