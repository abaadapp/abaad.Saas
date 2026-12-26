// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WebsiteVersion extends R.Model {
  static fqcn = "App\\Models\\WebsiteVersion"
  static meta = {"table":"website_versions","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","payload":"array","published_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WebsiteVersion","foreign":"website_version_id","fillable":[],"with":[],"appends":[],"events":false}
}
R.register(WebsiteVersion)
