// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { SupplierBillMode } from './SupplierBillMode.js'
import { Product } from './Product.js'
import { R, F, RuntimeException } from '../../runtime/index.js'

export class SupplierBillNature {
  static fqcn = "App\\Support\\SupplierBillNature"
  static get OPERATING(): any { return R.once(this, 'OPERATING', () => "operating") }
  static get DIRECT_NONSTOCK(): any { return R.once(this, 'DIRECT_NONSTOCK', () => "direct_nonstock") }
  static get BOUTIQUE(): any { return R.once(this, 'BOUTIQUE', () => "boutique") }
  static get FIXED_ASSET(): any { return R.once(this, 'FIXED_ASSET', () => "fixed_asset") }
  static get SUPPORTED(): any { return R.once(this, 'SUPPORTED', () => R.l(SupplierBillNature.STOCK, SupplierBillNature.OPERATING, SupplierBillNature.DIRECT_NONSTOCK)) }
  static get STOCK(): any { return R.once(this, 'STOCK', () => "stock") }

  static async assertValid($businessId: any, $d: any): Promise<any> {
let $nature: any, $product: any; $businessId = R.int($businessId); 
$nature = (R.at($d, "purchase_nature") ?? null);
if ((($nature == null) || ($nature === ""))) {
return null;
}
if (((await SupplierBillMode.chosen($businessId)) == null)) {
R.raise(new RuntimeException(F.__("اختر طريقة سندات الموردين من «إعدادات المشتريات» أوّلًا قبل تحديد طبيعة الشراء.")));
}
if (R.same($nature, SupplierBillNature.BOUTIQUE)) {
R.raise(new RuntimeException(F.__("بضاعة البوتيك لا تُسجَّل بسند مورّد: تكلفتها تُستحقّ عند البيع وتُسدَّد بورقة تسوية البوتيك.")));
}
if (R.same($nature, SupplierBillNature.FIXED_ASSET)) {
R.raise(new RuntimeException(F.__("الأصول الثابتة لا تُسجَّل بسند مورّد بعد — سجّلها من «الأصول الثابتة».")));
}
if (!F.in_array($nature, SupplierBillNature.SUPPORTED, true)) {
R.raise(new RuntimeException(F.__("طبيعة الشراء غير معروفة.")));
}
if ((R.same($nature, SupplierBillNature.OPERATING) && (F.trim(R.s((R.at($d, "expense_type") ?? ""))) === ""))) {
R.raise(new RuntimeException(F.__("اختر نوع المصروف للمشتريات التشغيلية.")));
}
if ((R.same($nature, SupplierBillNature.STOCK) && !R.t(R.at($d, "branch_id")))) {
R.raise(new RuntimeException(F.__("اختر الفرع للمشتريات المخزونية.")));
}
if ((!R.same($nature, SupplierBillNature.STOCK) && !!R.t(R.at($d, "purchase_order_id")))) {
R.raise(new RuntimeException(F.__("السند المرتبط بأمر شراء يُسجَّل «مخزونيًّا» — الاستلام قيّد المخزون بالفعل.")));
}
if ((!R.same($nature, SupplierBillNature.STOCK) && !!R.t(R.at($d, "product_id")))) {
$product = (await R.call(Product.query().where("business_id", $businessId), "find", [R.at($d, "product_id")]));
if ((R.t($product) && (R.num(R.prop($product, "cost")) > 0))) {
R.raise(new RuntimeException(F.__("الصنف «:p» له تكلفة في بطاقته — سجّل شراءه «مخزونيًّا» لئلّا تُحتسب تكلفته مرّتين.", R.m(["p", R.prop($product, "name")]))));
}
}
  }
}
R.register(SupplierBillNature)
