// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Sections } from './Sections.js'
import { R } from '../../runtime/index.js'

export class WebsiteSection extends R.Model {
  static fqcn = "App\\Models\\WebsiteSection"
  static meta = {"table":"website_sections","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","data":"array","visible":"boolean"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WebsiteSection","foreign":"website_section_id","fillable":[],"with":[],"appends":[],"events":false}

  label(): any {

return Sections.label(R.prop(this, "type"));
  }

  page(): any {

return R.call(this, "belongsTo", ["App\\Models\\WebsitePage", "page_id"]);
  }

  source(): any {

return Sections.source(R.prop(this, "type"));
  }
}
R.register(WebsiteSection)
