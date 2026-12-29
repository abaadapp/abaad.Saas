// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Permissions } from './Permissions.js'
import { BoutiqueAccess } from './BoutiqueAccess.js'
import { Modules } from './Modules.js'
import { Roles } from './Roles.js'
import { Branch } from './Branch.js'
import { R, F, Storage } from '../../runtime/index.js'

export class User extends R.Model {
  static fqcn = "App\\Models\\User"
  static meta = {"table":"users","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","email_verified_at":"datetime","hired_on":"date","left_on":"date","covered_by_art61":"boolean","social_protection_covered":"boolean","recovery_email_verified_at":"datetime","last_login_at":"datetime","password":"hashed","permissions":"App\\Casts\\PermissionList","dashboard_money":"boolean","deleted_at":"datetime"},"defaults":{},"softDeletes":true,"morph":"App\\Models\\User","foreign":"user_id","fillable":[],"with":[],"appends":[],"events":false}

  async allows($section: any): Promise<any> {
let $manual: any, $allowed: any; $section = R.s($section); 
if (R.t(R.call(this, "isSuperAdmin", []))) {
return true;
}
$manual = R.prop(this, "permissions");
$allowed = (F.is_array($manual) ? F.in_array($section, $manual, true) : Permissions.allows(R.prop(this, "role"), $section));
if (((R.t($allowed) && ($section === "dashboard")) && R.t((await BoutiqueAccess.hidesSales(this, (await R.prop(this, "business"))))))) {
return false;
}
if ((R.t($allowed) && R.t((await Modules.closes((await R.prop(this, "business")), $section))))) {
return false;
}
return $allowed;
  }

  branches(): any {

return R.call(this, "belongsToMany", ["App\\Models\\Branch"]);
  }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  getAvatarAttribute($value: any): any {

if (!R.t($value)) {
return "";
}
if (F.str_starts_with($value, "http")) {
return $value;
}
return Storage.url($value);
  }

  hasManualPermissions(): any {

return F.is_array(R.prop(this, "permissions"));
  }

  isAdmin(): any {

return F.in_array(R.prop(this, "role"), R.l("admin", "manager"));
  }

  isEmployee(): any {

return ((R.prop(this, "business_id") != null) && (R.prop(this, "role") !== "admin"));
  }

  isPlatformSales(): any {

return (R.prop(this, "role") === "platform_sales");
  }

  isSuperAdmin(): any {

return (R.prop(this, "role") === "super_admin");
  }

  async may($action: any): Promise<any> {
let $manual: any, $granted: any; $action = R.s($action); 
if (R.t(R.call(this, "isSuperAdmin", []))) {
return true;
}
if (F.in_array($action, Permissions.INBOX_ACTIONS, true)) {
return Permissions.inboxMay(this, $action);
}
$manual = R.prop(this, "permissions");
$granted = (F.is_array($manual) ? F.in_array($action, $manual, true) : Permissions.allowsAction(R.prop(this, "role"), $action));
return (R.t($granted) || R.t((await Permissions.inheritsFromSections(this, $action))));
  }

  roleLabel(): any {

return Roles.label(R.prop(this, "role"));
  }

  usesCrm(): any {

return (R.t(R.call(this, "isSuperAdmin", [])) || R.t(R.call(this, "isPlatformSales", [])));
  }

  async worksAt($branchId: any): Promise<any> {
let $allowed: any; if ($branchId != null) $branchId = R.int($branchId); 
if (!R.t($branchId)) {
return false;
}
if (!R.t((await R.call(R.call(Branch.query().where("id", $branchId), "where", ["business_id", R.prop(this, "business_id")]), "exists", [])))) {
return false;
}
$allowed = (await R.call((await R.call(this, "branches", [])), "pluck", ["branches.id"]));
if (R.t(R.call($allowed, "contains", [$branchId]))) {
return true;
}
return ((await R.call(R.call((await R.call(this, "branches", [])), "withTrashed", []), "count", [])) === 0);
  }
}
R.register(User)
