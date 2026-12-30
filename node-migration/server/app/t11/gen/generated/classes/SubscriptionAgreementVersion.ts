// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class SubscriptionAgreementVersion extends R.Model {
  static fqcn = "App\\Models\\SubscriptionAgreementVersion"
  static meta = {"table":"subscription_agreement_versions","key":"id","incrementing":true,"timestamps":false,"stamps":["created_at","updated_at"],"casts":{"id":"int","state":"array","changes":"array","created_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\SubscriptionAgreementVersion","foreign":"subscription_agreement_version_id","fillable":[],"with":[],"appends":[],"events":false}
}
R.register(SubscriptionAgreementVersion)
