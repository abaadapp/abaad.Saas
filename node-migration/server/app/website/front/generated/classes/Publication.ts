// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Blueprints } from './Blueprints.js'
import { MarketingSettings } from './MarketingSettings.js'
import { Templates } from './Templates.js'
import { Layout } from './Layout.js'
import { Theme } from './Theme.js'
import { WebsitePage } from './WebsitePage.js'
import { R, F } from '../../runtime/index.js'

export class Publication {
  static fqcn = "App\\Support\\Website\\Publication"
  static get SCHEMA(): any { return R.once(this, 'SCHEMA', () => 3) }

  static async commerceFor($goal: any, $businessId: any): Promise<any> {
let $marketing: any, $showPrices: any, _t1: any; $goal = R.s($goal); $businessId = R.int($businessId); 
$goal = Blueprints.goal($goal);
$marketing = (await MarketingSettings.group($businessId, "website"));
$showPrices = (R.t(Blueprints.hasCatalogue($goal)) && ((R.at($marketing, "store_show_prices") ?? "1") === "1"));
return R.m(["show_prices", $showPrices], ["allow_orders", (_t1 = $goal, (R.same(_t1, Blueprints.STORE)) ? (R.t($showPrices) && ((R.at($marketing, "store_allow_orders") ?? "1") === "1")) : (R.same(_t1, Blueprints.CATALOG)) ? $showPrices : false)]);
  }

  static rows($value: any): any {

if (!F.is_array($value)) {
return R.l();
}
return F.array_values(F.array_filter($value, "is_array"));
  }

  static seo($website: any): any {
let $seo: any; 
$seo = (F.is_array(R.prop($website, "seo")) ? R.prop($website, "seo") : R.l());
return R.m(["title", R.s((R.at($seo, "title") ?? ""))], ["description", R.s((R.at($seo, "description") ?? ""))], ["image", R.s((R.at($seo, "image") ?? ""))], ["index", R.t((R.at($seo, "index") ?? true))]);
  }

  static async sound($doc: any, $goal: any): Promise<any> {
$doc = R.cp($doc); $goal = R.s($goal); 
$doc = R.put($doc, ["schema_version"], R.cp(Publication.SCHEMA));
$doc = R.put($doc, ["version"], R.cp(Publication.SCHEMA));
$doc = R.put($doc, ["goal"], R.cp($goal));
$doc = R.put($doc, ["name"], R.s((R.at($doc, "name") ?? "")));
$doc = R.put($doc, ["template"], R.cp(Templates.key((F.is_string((R.at($doc, "template") ?? null)) ? R.at($doc, "template") : null))));
$doc = R.put($doc, ["theme"], R.cp((F.is_array((R.at($doc, "theme") ?? null)) ? R.at($doc, "theme") : R.l())));
$doc = R.put($doc, ["layout"], R.cp(Layout.normalize((F.is_array((R.at($doc, "layout") ?? null)) ? R.at($doc, "layout") : R.l()), Templates.layout(Templates.key((R.at($doc, "template") ?? null))))));
$doc = R.put($doc, ["tokens"], R.cp(R.add((F.is_array((R.at($doc, "tokens") ?? null)) ? R.at($doc, "tokens") : (await Theme.tokens(R.at($doc, "theme")))), R.at($doc, "layout"))));
$doc = R.put($doc, ["seo"], R.cp((F.is_array((R.at($doc, "seo") ?? null)) ? R.at($doc, "seo") : R.l())));
$doc = R.put($doc, ["seo"], R.add(R.at($doc, "seo"), R.m(["title", ""], ["description", ""], ["image", ""], ["index", true])));
$doc = R.put($doc, ["commerce"], R.cp((F.is_array((R.at($doc, "commerce") ?? null)) ? R.at($doc, "commerce") : R.l())));
$doc = R.put($doc, ["commerce"], R.add(R.at($doc, "commerce"), R.m(["show_prices", Blueprints.hasCatalogue($goal)], ["allow_orders", false])));
$doc = R.put($doc, ["maintenance"], R.t((R.at($doc, "maintenance") ?? false)));
$doc = R.put($doc, ["maintenance_message"], R.cp((R.at($doc, "maintenance_message") ?? null)));
$doc = R.put($doc, ["globals"], R.cp(Publication.rows((R.at($doc, "globals") ?? null))));
$doc = R.put($doc, ["pages"], R.cp(F.array_map((($page: any): any => { $page = R.cp($page); $page = R.cp((F.is_array(R.cp($page)) ? $page : R.l()));
$page = R.put($page, ["sections"], R.cp(Publication.rows((R.at($page, "sections") ?? null))));
$page = R.put($page, ["status"], R.s((R.at($page, "status") ?? WebsitePage.PUBLISHED)));
$page = R.put($page, ["slug"], R.s((R.at($page, "slug") ?? "/")));
$page = R.put($page, ["title"], R.s((R.at($page, "title") ?? "")));
$page = R.put($page, ["is_home"], R.t((R.at($page, "is_home") ?? false)));
return $page; }), Publication.rows((R.at($doc, "pages") ?? null)))));
return $doc;
  }

  static async upgrade($doc: any): Promise<any> {
let $from: any, $goal: any; $doc = R.cp($doc); 
$from = R.int((R.at($doc, "schema_version") ?? 1));
$goal = Blueprints.goal((F.is_string((R.at($doc, "goal") ?? null)) ? R.at($doc, "goal") : null));
if ((R.cmp($from, 2) < 0)) {
$doc = R.put($doc, ["commerce"], R.m(["show_prices", true], ["allow_orders", Blueprints.hasCatalogue($goal)]));
}
return (await Publication.sound(R.cp($doc), $goal));
  }
}
R.register(Publication)
