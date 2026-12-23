// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class StoreSite extends R.Model {
  static fqcn = "App\\Models\\StoreSite"
  static meta = {"table":"store_sites","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","draft":"array","draft_saved_at":"datetime","published_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\StoreSite","foreign":"store_site_id","fillable":[],"with":[],"appends":[],"events":false}

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  publishedVersion(): any {

return R.call(this, "belongsTo", ["App\\Models\\WebsiteVersion", "published_version_id"]);
  }
}
R.register(StoreSite)
