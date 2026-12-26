// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { GiftCardProduct } from './GiftCardProduct.js'
import { MarketingSettings } from './MarketingSettings.js'
import { Product } from './Product.js'
import { R, F, LogicException } from '../../runtime/index.js'

export class GiftCard {
  static fqcn = "App\\Support\\Store\\GiftCard"
  static get PRODUCT_NAME(): any { return R.once(this, 'PRODUCT_NAME', () => "كرت هدية") }

  static async enabled($businessId: any): Promise<any> {
let $values: any; $businessId = R.int($businessId); 
if ((R.t(GiftCard.messageOnly($businessId)) || R.t(GiftCardProduct.on($businessId)))) {
return false;
}
$values = (await MarketingSettings.group($businessId, "website"));
return ((R.s((R.at($values, "store_gift_card") ?? "0")) === "1") && (GiftCard.readPrice($values) != null));
  }

  static async line($businessId: any): Promise<any> {
let $price: any, $product: any; $businessId = R.int($businessId); 
$price = (await GiftCard.price($businessId));
if (($price == null)) {
R.raise(new LogicException((("سطرُ كرت هدية بلا ثمن — " + R.s("App\\Support\\Store\\GiftCard")) + "::wanted هي البابُ الوحيد.")));
}
$product = (await GiftCard.product($businessId, $price));
return R.m(["product", $product], ["variant", null], ["name", R.prop($product, "name")], ["price", $price], ["qty", 1], ["cost", 0], ["addons", R.l()], ["addons_total", 0], ["has_recipe", false], ["recipe", null], ["components", R.l()], ["note", null], ["no_stock", true]);
  }

  static messageOnly($businessId: any): any {
let $list: any; $businessId = R.int($businessId); 
$list = F.array_map("intval", R.arr(F.config("storefront.ribbon_free_gift_card_message_businesses", R.l())));
return F.in_array($businessId, $list, true);
  }

  static async price($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return GiftCard.readPrice((await MarketingSettings.group($businessId, "website")));
  }

  static async product($businessId: any, $price: any): Promise<any> {
let $product: any; $businessId = R.int($businessId); $price = R.num($price); 
$product = (await R.call(R.call(Product.query().where("business_id", $businessId), "where", ["name", GiftCard.PRODUCT_NAME]), "first", []));
if (($product == null)) {
$product = (await Product.query().create(R.m(["business_id", $businessId], ["name", GiftCard.PRODUCT_NAME], ["name_en", "Gift card"], ["price", $price], ["cost", 0], ["quantity", 0], ["alert_qty", 0], ["active", false], ["published", false])));
}
return $product;
  }

  static readPrice($values: any): any {
let $raw: any, $price: any; 
$raw = F.trim(R.s((R.at($values, "store_gift_card_price") ?? "")));
if ((($raw === "") || !F.is_numeric($raw))) {
return null;
}
$price = F.round(R.num($raw), 3);
return ((R.cmp($price, 0) > 0) ? $price : null);
  }

  static async wanted($businessId: any, $payload: any): Promise<any> {
$businessId = R.int($businessId); 
return (R.t((await GiftCard.enabled($businessId))) && R.t(F.filter_var((R.at($payload, "gift_card") ?? false), 258)));
  }
}
R.register(GiftCard)
