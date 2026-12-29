// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Category } from './Category.js'
import { R, F } from '../../runtime/index.js'

export class BusinessTypes {
  static fqcn = "App\\Support\\BusinessTypes"
  static get TYPES(): any { return R.once(this, 'TYPES', () => R.l("محل ورود", "مطعم", "كافيه", "بقالة", "صيدلية", "متجر ملابس", BusinessTypes.CHEMICALS)) }
  static get CHEMICALS(): any { return R.once(this, 'CHEMICALS', () => "مواد كيميائية") }
  static get B2B(): any { return R.once(this, 'B2B', () => R.l(BusinessTypes.CHEMICALS)) }
  static get STARTER(): any { return R.once(this, 'STARTER', () => R.m(["محل ورود", R.l(R.l("باقات ورد", "🌹", "#db2777"), R.l("مناسبات", "🎉", "#7c3aed"), R.l("هدايا", "🎁", "#2563eb"), R.l("نباتات", "🌱", "#059669"), R.l("إضافات", "➕", "#7c3aed"))], ["مطعم", R.l(R.l("المقبلات", "🥗", "#059669"), R.l("الأطباق الرئيسية", "🍽️", "#7c3aed"), R.l("المشاوي", "🍖", "#dc2626"), R.l("الحلويات", "🍰", "#db2777"), R.l("المشروبات", "🥤", "#2563eb"))], ["كافيه", R.l(R.l("قهوة ساخنة", "☕", "#d97706"), R.l("قهوة باردة", "🧊", "#2563eb"), R.l("عصائر", "🍹", "#059669"), R.l("حلويات", "🍰", "#db2777"), R.l("سندويتشات", "🥪", "#7c3aed"))], ["بقالة", R.l(R.l("مواد غذائية", "🥫", "#7c3aed"), R.l("خضار وفواكه", "🥬", "#059669"), R.l("ألبان وأجبان", "🥛", "#2563eb"), R.l("مشروبات", "🧃", "#db2777"), R.l("منظفات", "🧼", "#d97706"))], ["صيدلية", R.l(R.l("أدوية", "💊", "#7c3aed"), R.l("مستلزمات طبية", "🩺", "#2563eb"), R.l("عناية بالبشرة", "🧴", "#db2777"), R.l("أم وطفل", "🍼", "#059669"), R.l("فيتامينات", "💚", "#d97706"))], [BusinessTypes.CHEMICALS, R.l(R.l("معالجة المياه", "💧", "#2563eb"), R.l("أحماض", "⚗️", "#dc2626"), R.l("قلويات", "🧪", "#7c3aed"), R.l("مذيبات", "🛢️", "#d97706"), R.l("منظفات صناعية", "🧴", "#059669"), R.l("معدات السلامة", "🦺", "#db2777"))], ["متجر ملابس", R.l(R.l("رجالي", "👔", "#7c3aed"), R.l("نسائي", "👗", "#db2777"), R.l("أطفال", "🧸", "#059669"), R.l("أحذية", "👟", "#2563eb"), R.l("إكسسوارات", "👜", "#d97706"))])) }
  static get GENERIC(): any { return R.once(this, 'GENERIC', () => R.l(R.l("منتجات", "📦", "#7c3aed"), R.l("عروض", "🏷️", "#d97706"), R.l("خدمات", "🛠️", "#2563eb"))) }

  static async provision($business: any): Promise<any> {
let $name: any, $icon: any, $color: any; 
if (R.t((await R.call(Category.query().where("business_id", R.prop($business, "id")), "exists", [])))) {
return 0;
}
L1: for (const [, v1] of R.each(BusinessTypes.starterCategories(R.prop($business, "type")))) {
$name = R.at(v1, 0); $icon = R.at(v1, 1); $color = R.at(v1, 2);
(await Category.query().create(R.m(["business_id", R.prop($business, "id")], ["name", $name], ["icon", $icon], ["color", $color])));
}
return F.count(BusinessTypes.starterCategories(R.prop($business, "type")));
  }

  static starterCategories($type: any): any {
$type = R.s($type); 
return (R.at(BusinessTypes.STARTER, $type) ?? BusinessTypes.GENERIC);
  }
}
R.register(BusinessTypes)
