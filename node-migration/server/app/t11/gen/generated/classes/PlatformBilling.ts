// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { R, F, Storage } from '../../runtime/index.js'

export class PlatformBilling {
  static fqcn = "App\\Support\\PlatformBilling"
  static get LOGO(): any { return R.once(this, 'LOGO', () => "billing_logo") }
  static get RULES(): any { return R.once(this, 'RULES', () => R.m(["platform_vat_rate", R.l("nullable", "numeric", "min:0", "max:100")], ["billing_vat_number", R.l("nullable", "string", "max:40")], ["invoice_payment_methods", R.l("nullable", "string", "max:1000")], ["billing_bank_name", R.l("nullable", "string", "max:120")], ["billing_bank_account_name", R.l("nullable", "string", "max:150")], ["billing_bank_account_number", R.l("nullable", "string", "max:40")], ["billing_bank_iban", R.l("nullable", "string", "max:40")], ["signup_quote_valid_days", R.l("nullable", "integer", "min:1", "max:90")], ["signup_quote_language", R.l("nullable", "in:ar,en")], ["signup_quote_footer", R.l("nullable", "string", "max:500")], ["signup_agreement_required", R.l("nullable", "in:0,1")])) }

  static async logoUrl(): Promise<any> {
let $path: any; 
$path = R.at((await PlatformBilling.settings()), PlatformBilling.LOGO);
return (R.t($path) ? R.call(Storage.disk("public"), "url", [$path]) : null);
  }

  static async settings(): Promise<any> {
let $rows: any, $out: any, $key: any, $value: any; 
$rows = (await R.call(R.call(Setting.query().whereNull("business_id"), "whereIn", ["key", R.m(R.spread(F.array_keys(PlatformBilling.RULES)), [R.NEXT, PlatformBilling.LOGO], [R.NEXT, "app_name"])]), "pluck", ["value", "key"]));
$out = R.l();
L1: for (const [, v1] of R.each(R.m(R.spread(F.array_keys(PlatformBilling.RULES)), [R.NEXT, PlatformBilling.LOGO], [R.NEXT, "app_name"]))) {
$key = v1;
$value = F.trim(R.s((await R.call($rows, "get", [$key]))));
$out = R.put($out, [$key], R.cp((($value === "") ? null : $value)));
}
return $out;
  }
}
R.register(PlatformBilling)
