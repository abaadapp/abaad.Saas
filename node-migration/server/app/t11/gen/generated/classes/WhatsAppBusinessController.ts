// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Demo } from './Demo.js'
import { Business } from './Business.js'
import { WhatsAppBusinessApp } from './WhatsAppBusinessApp.js'
import { Permissions } from './Permissions.js'
import { R, F, Inertia } from '../../runtime/index.js'

export class WhatsAppBusinessController extends Controller {
  static fqcn = "App\\Http\\Controllers\\Admin\\WhatsAppBusinessController"
  static sig: Record<string, string[]> = {"show":[]}

  async show(): Promise<any> {
let $business: any; 
$business = (await Business.query().findOrFail((R.prop(R.call(F.auth(), "user", []), "business_id") ?? (await Demo.bid()))));
F.abort_unless((await WhatsAppBusinessApp.visible($business)), 404);
return Inertia.render("Admin/Integrations/WhatsappBusiness", R.m(["business_app", (await WhatsAppBusinessApp.view($business, Permissions.isOwner(R.call(F.auth(), "user", []))))]));
  }
}
R.register(WhatsAppBusinessController)
