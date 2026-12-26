// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Agreement } from './Agreement.js'
import { R } from '../../runtime/index.js'

export class SubscriptionAgreement extends R.Model {
  static fqcn = "App\\Models\\SubscriptionAgreement"
  static meta = {"table":"subscription_agreements","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","features":"array","limits":"array","terms":"array","version":"integer","strict_integrations":"boolean","plan_price":"decimal:3","discount_value":"decimal:3","setup_fee":"decimal:3","agreed_total":"decimal:3","renewal_price":"decimal:3"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\SubscriptionAgreement","foreign":"subscription_agreement_id","fillable":[],"with":[],"appends":[],"events":true}

  static boot$() {
let $flush: any; 
$flush = ((): any => Agreement.flush());
R.on(this, 'saved', $flush);
R.on(this, 'deleted', $flush);
  }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }
}
R.register(SubscriptionAgreement)
