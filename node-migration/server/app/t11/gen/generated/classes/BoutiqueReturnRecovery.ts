// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class BoutiqueReturnRecovery extends R.Model {
  static fqcn = "App\\Models\\BoutiqueReturnRecovery"
  static meta = {"table":"boutique_return_recoveries","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","amount":"decimal:3"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\BoutiqueReturnRecovery","foreign":"boutique_return_recovery_id","fillable":[],"with":[],"appends":[],"events":false}
  static get OFFSET(): any { return R.once(this, 'OFFSET', () => "offset") }

  note(): any {

return R.call(this, "belongsTo", ["App\\Models\\BoutiqueReturn", "boutique_return_id"]);
  }
}
R.register(BoutiqueReturnRecovery)
