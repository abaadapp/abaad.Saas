// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Sections } from './Sections.js'
import { R } from '../../runtime/index.js'

export class Website extends R.Model {
  static fqcn = "App\\Models\\Website"
  static meta = {"table":"websites","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","theme":"array","layout":"array","seo":"array","maintenance":"boolean","published_at":"datetime","draft_saved_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\Website","foreign":"website_id","fillable":[],"with":[],"appends":[],"events":false}
  static get MAINTENANCE(): any { return R.once(this, 'MAINTENANCE', () => "maintenance") }
  static get DRAFT(): any { return R.once(this, 'DRAFT', () => "draft") }
  static get CHANGED(): any { return R.once(this, 'CHANGED', () => "changed") }
  static get PUBLISHED(): any { return R.once(this, 'PUBLISHED', () => "published") }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  hasUnpublishedChanges(): any {

return (!R.t(R.prop(this, "published_version_id")) || !R.same(R.int(R.prop(this, "draft_revision")), R.int(R.prop(this, "published_revision"))));
  }

  async header(): Promise<any> {

return (await R.call(this, "slot", [Sections.HEADER]));
  }

  sections(): any {

return R.call(this, "hasMany", ["App\\Models\\WebsiteSection"]);
  }

  async slot($slot: any): Promise<any> {
$slot = R.s($slot); 
return (await R.call(R.call(R.call(this, "sections", []), "where", ["slot", $slot]), "first", []));
  }

  state(): any {

if (R.t(R.prop(this, "maintenance"))) {
return Website.MAINTENANCE;
}
if (!R.t(R.prop(this, "published_version_id"))) {
return Website.DRAFT;
}
return (R.t(R.call(this, "hasUnpublishedChanges", [])) ? Website.CHANGED : Website.PUBLISHED);
  }
}
R.register(Website)
