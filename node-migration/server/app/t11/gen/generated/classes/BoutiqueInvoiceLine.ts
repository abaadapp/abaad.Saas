// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, LogicException } from '../../runtime/index.js'

export class BoutiqueInvoiceLine extends R.Model {
  static fqcn = "App\\Models\\BoutiqueInvoiceLine"
  static meta = {"table":"boutique_invoice_lines","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","tax_inclusive":"boolean","issued_at":"datetime","accrued_on":"date","collected_at":"datetime","voided_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\BoutiqueInvoiceLine","foreign":"boutique_invoice_line_id","fillable":[],"with":[],"appends":[],"events":true}
  static get PIECE(): any { return R.once(this, 'PIECE', () => "piece") }
  static get RULE_PIECE(): any { return R.once(this, 'RULE_PIECE', () => "piece") }
  static get SNAPSHOT(): any { return R.once(this, 'SNAPSHOT', () => R.l("business_id", "boutique_id", "boutique_name", "customer_invoice_id", "customer_invoice_item_id", "product_id", "name", "quantity", "unit_price", "list_price", "gross", "discount", "tax_rate", "tax_inclusive", "tax_amount", "rule", "base", "rate", "commission", "net", "issued_at", "agreed_price", "price_agreement_id", "kind", "piece_key", "source", "recipe_item_id", "addon_id", "parent_name", "unit_quantity")) }

  static boot$() {

R.on(this, 'updating', (($line: any): any => { if ((!R.same(F.array_intersect(F.array_keys(R.call($line, "getDirty", [])), BoutiqueInvoiceLine.SNAPSHOT), R.l()) || (R.t(R.call($line, "isDirty", ["accrued_on"])) && (R.call($line, "getRawOriginal", ["accrued_on"]) != null)))) {
R.raise(new LogicException("لقطةُ مستحقّ البوتيك لا تُعدَّل بعد الإصدار."));
} }));
  }

  invoice(): any {

return R.call(this, "belongsTo", ["App\\Models\\CustomerInvoice", "customer_invoice_id"]);
  }
}
R.register(BoutiqueInvoiceLine)
