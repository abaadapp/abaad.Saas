// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { GiftCardProduct } from './GiftCardProduct.js'
import { MarketingSettings } from './MarketingSettings.js'
import { Product } from './Product.js'
import { R, F, Str, Storage, LogicException } from '../../runtime/index.js'

export class GiftCard {
  static fqcn = "App\\Support\\Store\\GiftCard"
  static get MIMES(): any { return R.once(this, 'MIMES', () => R.l("jpg", "jpeg", "png", "webp", "heic", "pdf")) }
  static get MAX_KB(): any { return R.once(this, 'MAX_KB', () => 5120) }
  static get ALIGNS(): any { return R.once(this, 'ALIGNS', () => R.l("right", "center", "left")) }
  static get PENDING(): any { return R.once(this, 'PENDING', () => "gift-cards/pending") }
  static get KEPT(): any { return R.once(this, 'KEPT', () => "gift-cards/kept") }
  static get PRODUCT_NAME(): any { return R.once(this, 'PRODUCT_NAME', () => "كرت هدية") }
  static get PENDING_HOURS(): any { return R.once(this, 'PENDING_HOURS', () => 24) }

  static align($raw: any): any {
if ($raw != null) $raw = R.s($raw); 
return (F.in_array($raw, GiftCard.ALIGNS, true) ? $raw : R.at(GiftCard.ALIGNS, 0));
  }

  static cleanName($raw: any, $ext: any): any {
let $name: any; $raw = R.s($raw); $ext = R.s($ext); 
$name = F.trim((F.preg_replace("/[\\x00-\\x1F\\/\\\\\"]+/u", " ", $raw) ?? ""));
$name = F.trim((F.preg_replace("/\\s+/u", " ", $name) ?? ""));
if ((($name === "") || ($name === "."))) {
return ("gift-card." + R.s($ext));
}
return F.mb_substr($name, 0, 120);
  }

  static columns($wanted: any, $align: any, $file: any): any {
$wanted = R.t($wanted); if ($align != null) $align = R.s($align); 
if (!R.t($wanted)) {
return R.m(["card_align", null], ["card_file", null], ["card_file_name", null]);
}
return R.m(["card_align", GiftCard.align($align)], ["card_file", (R.at($file, "path") ?? null)], ["card_file_name", (R.at($file, "name") ?? null)]);
  }

  static async enabled($businessId: any): Promise<any> {
let $values: any; $businessId = R.int($businessId); 
if ((R.t(GiftCard.messageOnly($businessId)) || R.t(GiftCardProduct.on($businessId)))) {
return false;
}
$values = (await MarketingSettings.group($businessId, "website"));
return ((R.s((R.at($values, "store_gift_card") ?? "0")) === "1") && (GiftCard.readPrice($values) != null));
  }

  static async hold($file: any): Promise<any> {
let _t1: any, $ext: any, $token: any; 
(await GiftCard.sweep());
$ext = F.strtolower((R.t(_t1 = R.call($file, "getClientOriginalExtension", [])) ? _t1 : "bin"));
$token = ((R.s(Str.random(40)) + ".") + R.s($ext));
R.call($file, "storeAs", [GiftCard.PENDING, $token, "local"]);
return R.m(["token", $token], ["name", GiftCard.cleanName(R.call($file, "getClientOriginalName", []), $ext)]);
  }

  static async keep($businessId: any, $token: any, $name: any): Promise<any> {
let $from: any, $to: any, $ext: any; $businessId = R.int($businessId); if ($token != null) $token = R.s($token); if ($name != null) $name = R.s($name); 
if ((!F.is_string($token) || !R.t(F.preg_match("/^[A-Za-z0-9]{40}\\.[A-Za-z0-9]{1,8}$/", $token)))) {
return null;
}
$from = ((R.s(GiftCard.PENDING) + "/") + R.s($token));
if (!R.t((await R.call(Storage.disk("local"), "exists", [$from])))) {
return null;
}
$to = ((((R.s(GiftCard.KEPT) + "/") + R.s($businessId)) + "/") + R.s($token));
R.call(Storage.disk("local"), "move", [$from, $to]);
$ext = F.pathinfo($token, 4);
return R.m(["path", $to], ["name", GiftCard.cleanName(R.s($name), $ext)]);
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

  static async sweep(): Promise<any> {
let $disk: any, $deadline: any, $file: any; 
$disk = Storage.disk("local");
$deadline = R.call(R.call(F.now(), "subHours", [GiftCard.PENDING_HOURS]), "getTimestamp", []);
L1: for (const [, v1] of R.each(R.call($disk, "files", [GiftCard.PENDING]))) {
$file = v1;
if ((R.cmp(R.call($disk, "lastModified", [$file]), $deadline) < 0)) {
(await R.call($disk, "delete", [$file]));
}
}
  }

  static async wanted($businessId: any, $payload: any): Promise<any> {
$businessId = R.int($businessId); 
return (R.t((await GiftCard.enabled($businessId))) && R.t(F.filter_var((R.at($payload, "gift_card") ?? false), 258)));
  }
}
R.register(GiftCard)
