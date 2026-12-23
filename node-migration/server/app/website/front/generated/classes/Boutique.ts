// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { BoutiqueHistory } from './BoutiqueHistory.js'
import { BoutiqueKeepsItsHistory } from './BoutiqueKeepsItsHistory.js'
import { Activity } from './Activity.js'
import { BoutiqueClassification } from './BoutiqueClassification.js'
import { R, F } from '../../runtime/index.js'

export class Boutique extends R.Model {
  static fqcn = "App\\Models\\Boutique"
  static meta = {"table":"boutiques","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","commission_rate":"decimal:2","active":"boolean"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\Boutique","foreign":"boutique_id","fillable":[],"with":[],"appends":[],"events":true}
  static get CLASSIFICATION_FIELDS(): any { return R.once(this, 'CLASSIFICATION_FIELDS', () => R.l("contract_ref", "accrual_q1", "accrual_q2", "accrual_q3", "accrual_q4", "accrual_q5", "accrual_q6", "accrual_q7", "accrual_q8", "tax_registration_no", "tax_registered_on", "accrual_signoff_ref")) }
  static get CLASS_UNCLASSIFIED(): any { return R.once(this, 'CLASS_UNCLASSIFIED', () => "unclassified") }
  static get CLASS_AGENT(): any { return R.once(this, 'CLASS_AGENT', () => "agent") }
  static get CLASS_PRINCIPAL(): any { return R.once(this, 'CLASS_PRINCIPAL', () => "principal") }
  static get YES(): any { return R.once(this, 'YES', () => "yes") }
  static get NO(): any { return R.once(this, 'NO', () => "no") }

  static boot$() {

R.on(this, 'saving', (async ($boutique: any) => (await R.call($boutique, "refreshClassification", []))));
R.on(this, 'created', (async ($boutique: any) => (await R.call($boutique, "appendClassification", []))));
R.on(this, 'updated', (async ($boutique: any) => { if (!R.same(F.array_intersect(F.array_merge(Boutique.CLASSIFICATION_FIELDS, R.l("accrual_class")), F.array_keys(R.call($boutique, "getChanges", []))), R.l())) {
(await R.call($boutique, "appendClassification", []));
} }));
R.on(this, 'deleting', (async ($boutique: any) => { let $why: any; if (R.t(($why = (await BoutiqueHistory.refusal($boutique))))) {
R.raise(new BoutiqueKeepsItsHistory($why));
} }));
R.on(this, 'updated', (async ($boutique: any) => { if (R.t(R.call($boutique, "wasChanged", ["active"]))) {
(await Activity.log("updated", ((R.s((R.t(R.prop($boutique, "active")) ? "أُعيد تفعيل البوتيك " : "أُرشف البوتيك (أُوقف) ")) + R.s(R.prop($boutique, "name"))) + " — سجلُّه وماله كما هما"), R.m(["business_id", R.prop($boutique, "business_id")], ["subject_id", R.prop($boutique, "id")], ["subject_type", "boutique"])));
} }));
  }

  async appendClassification(): Promise<any> {
let $answers: any; 
$answers = R.call(this, "only", [Boutique.CLASSIFICATION_FIELDS]);
if (((R.same(R.prop(this, "accrual_class"), Boutique.CLASS_UNCLASSIFIED) && R.same(F.array_filter($answers, (($v: any): any => (($v != null) && ($v !== "")))), R.l())) && !R.t((await R.call(BoutiqueClassification.query().where("boutique_id", R.prop(this, "id")), "exists", []))))) {
return null;
}
(await BoutiqueClassification.query().create(R.m(["business_id", R.prop(this, "business_id")], ["boutique_id", R.prop(this, "id")], ["accrual_class", R.prop(this, "accrual_class")], ["answers", $answers], ["contract_reference", R.prop(this, "contract_ref")], ["effective_from", (R.prop(this, "classificationEffectiveFrom") ?? R.call(F.now(), "toDateString", []))], ["reason", R.prop(this, "classificationReason")], ["created_by", R.call(F.auth(), "id", [])])));
  }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  async classAt($at: any = null): Promise<any> {
let $row: any; 
$row = (await R.call(R.call(R.call(R.call(BoutiqueClassification.query().where("boutique_id", R.prop(this, "id")), "where", ["effective_from", "<=", R.call(($at ?? F.now()), "toDateString", [])]), "orderByDesc", ["effective_from"]), "orderByDesc", ["id"]), "first", [R.l("accrual_class")]));
return (R.prop($row, "accrual_class") ?? Boutique.CLASS_UNCLASSIFIED);
  }

  async deriveClassification(): Promise<any> {
let $a: any, $q: any; 
$a = (async ($q: any) => { $q = R.s($q); return (F.in_array((await R.propd(this, $q)), R.l(Boutique.YES, Boutique.NO), true) ? (await R.propd(this, $q)) : null) });
if ((F.trim(R.s(R.prop(this, "contract_ref"))) === "")) {
return Boutique.CLASS_UNCLASSIFIED;
}
L1: for (const [, v1] of R.each(R.l("accrual_q1", "accrual_q2", "accrual_q3", "accrual_q4", "accrual_q5", "accrual_q6"))) {
$q = v1;
if (((await $a($q)) == null)) {
return Boutique.CLASS_UNCLASSIFIED;
}
}
if ((((!R.same((await $a("accrual_q1")), Boutique.YES) || !R.same((await $a("accrual_q2")), Boutique.YES)) || !R.same((await $a("accrual_q3")), Boutique.YES)) || !R.same((await $a("accrual_q6")), Boutique.YES))) {
return Boutique.CLASS_UNCLASSIFIED;
}
if ((R.same((await $a("accrual_q4")), Boutique.YES) && R.same((await $a("accrual_q5")), Boutique.YES))) {
return Boutique.CLASS_AGENT;
}
if (((R.same((await $a("accrual_q4")), Boutique.NO) && R.same((await $a("accrual_q5")), Boutique.NO)) && (F.trim(R.s(R.prop(this, "accrual_signoff_ref"))) !== ""))) {
return Boutique.CLASS_PRINCIPAL;
}
return Boutique.CLASS_UNCLASSIFIED;
  }

  label($locale: any = null): any {
let _t1: any; if ($locale != null) $locale = R.s($locale); 
return ((($locale ?? R.call(F.app(), "getLocale", [])) === "en") ? (R.t(_t1 = R.prop(this, "name_en")) ? _t1 : R.prop(this, "name")) : R.prop(this, "name"));
  }

  products(): any {

return R.call(this, "hasMany", ["App\\Models\\Product"]);
  }

  async refreshClassification(): Promise<any> {

R.setProp(this, "accrual_class", (await R.call(this, "deriveClassification", [])));
  }
}
R.register(Boutique)
