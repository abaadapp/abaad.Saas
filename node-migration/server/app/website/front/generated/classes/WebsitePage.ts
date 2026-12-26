// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WebsitePage extends R.Model {
  static fqcn = "App\\Models\\WebsitePage"
  static meta = {"table":"website_pages","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","seo":"array","is_home":"boolean","removable":"boolean"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WebsitePage","foreign":"website_page_id","fillable":[],"with":[],"appends":[],"events":false}
  static get PUBLISHED(): any { return R.once(this, 'PUBLISHED', () => "published") }

  sections(): any {

return R.call(R.call(this, "hasMany", ["App\\Models\\WebsiteSection", "page_id"]), "orderBy", ["position"]);
  }
}
R.register(WebsitePage)
