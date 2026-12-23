// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Published } from './Published.js'
import { Storefront } from './Storefront.js'
import { Seo } from './Seo.js'
import { StoreLegal } from './StoreLegal.js'
import { Domains } from './Domains.js'
import { Business } from './Business.js'
import { Demo } from './Demo.js'
import { StoreContent } from './StoreContent.js'
import { MarketingSettings } from './MarketingSettings.js'
import { StoreCustomPages } from './StoreCustomPages.js'
import { StoreCollections } from './StoreCollections.js'
import { R, F } from '../../runtime/index.js'

export class StorefrontController extends Controller {
  static fqcn = "App\\Http\\Controllers\\Store\\StorefrontController"
  static sig: Record<string, string[]> = {"show":["slug","path"],"byHost":["host","path"],"quote":["*request","slug"],"place":["*request","slug"],"giftCard":["*request","slug"],"giftCardByHost":["*request","host"],"quoteByHost":["*request","host"],"placeByHost":["*request","host"],"preview":["*request"]}
  static get PREVIEW(): any { return R.once(this, 'PREVIEW', () => "store_preview") }

  base($slug: any): any {
$slug = R.s($slug); 
return (F.str_starts_with(R.s(R.call(R.call(F.request(), "route", []), "getName", [], true)), "store.show") ? ("/s/" + R.s($slug)) : "");
  }

  async built($site: any, $business: any, $path: any = null, $base: any = ""): Promise<any> {
let $doc: any, $page: any; if ($path != null) $path = R.s($path); $base = R.s($base); 
if (R.same(R.at($site, "state"), Published.MAINTENANCE)) {
return (await R.call((await R.call(R.call(R.call(F.response(), "view", ["site.maintenance", R.m(["doc", $site])]), "setStatusCode", [503]), "header", ["Cache-Control", "no-store"])), "header", ["Retry-After", "3600"]));
}
$doc = R.at($site, "site");
$page = (await Published.pageAt($doc, $path));
F.abort_if(($page == null), 404);
$doc = Published.rebase($doc, $base);
return (await R.call(R.call(F.response(), "view", ["site.show", R.m(["doc", $doc], ["page", (R.at($page, "slug") ?? "/")], ["head", Published.head($doc, $page)], ["outline", Published.outline($doc, $page)], ["canonical", Published.canonicalFor((await Storefront.canonical(R.prop($business, "site_slug"), R.int(R.prop($business, "id")))), $page)], ["analytics", (await Seo.tagFor(R.int(R.prop($business, "id"))))], ["legalLinks", (await StoreLegal.links(R.int(R.prop($business, "id")), $base, "ar"))])]), "header", ["Cache-Control", "no-store, private"]));
  }

  async byHost($host: any, $path: any = null): Promise<any> {
let $businessId: any, $business: any, $legal: any, $site: any; $host = R.s($host); if ($path != null) $path = R.s($path); 
F.abort_if(!R.t(F.config("storefront.custom_domains")), 404);
$businessId = (await Domains.resolve($host));
F.abort_if(($businessId == null), 404);
$business = (await Business.query().find($businessId));
F.abort_if((($business == null) || !R.t((await Storefront.serving($business)))), 404);
if ((($legal = (await this.legal($business, $path, ""))) != null)) {
return $legal;
}
if (R.same((await Storefront.serves($business)), Storefront.SERVES_THEME)) {
return (await R.call(F.app("App\\Http\\Controllers\\Store\\RibbonController"), "page", [$business, $path, ""]));
}
$site = (await Published.forBusiness($businessId));
F.abort_if(R.same(R.at($site, "state"), Published.NOT_PUBLISHED), 404);
return (await this.built($site, $business, $path, ""));
  }

  draft($request: any): any {
let $draft: any; 
if (!R.t(R.call($request, "isMethod", ["post"]))) {
return R.l();
}
$draft = R.call($request, "input", ["draft"]);
if (F.is_string($draft)) {
$draft = F.json_decode($draft, true);
}
return (F.is_array($draft) ? $draft : R.l());
  }

  async giftCard($request: any, $slug: any): Promise<any> {
$slug = R.s($slug); 
return (await R.call(F.app("App\\Http\\Controllers\\Store\\RibbonController"), "giftCard", [(await this.themed($slug)), $request]));
  }

  async giftCardByHost($request: any, $host: any): Promise<any> {
$host = R.s($host); 
return (await R.call(F.app("App\\Http\\Controllers\\Store\\RibbonController"), "giftCard", [(await this.themedHost($host)), $request]));
  }

  async legal($business: any, $path: any, $base: any): Promise<any> {
let $kind: any, $site: any, $published: any, $lang: any; if ($path != null) $path = R.s($path); $base = R.s($base); 
$kind = StoreLegal.kindAt($path);
if (($kind == null)) {
return null;
}
if (R.same((await Storefront.serves($business)), Storefront.SERVES_THEME)) {
return (await R.call(F.app("App\\Http\\Controllers\\Store\\RibbonController"), "legal", [$business, $kind, $base]));
}
if (R.same((await Storefront.serves($business)), Storefront.SERVES_BUILT)) {
$site = (await Published.forBusiness(R.int(R.prop($business, "id"))));
if ((R.same(R.at($site, "state"), Published.OK) && ((await Published.pageAt(R.at($site, "site"), $path)) != null))) {
return null;
}
}
$published = (await StoreLegal.published(R.int(R.prop($business, "id")), $kind));
F.abort_if(($published == null), 404);
$lang = ((R.call(F.request(), "query", ["lang"]) === "en") ? "en" : "ar");
return (await StorefrontController.legalView($business, $kind, $lang, $published, $base));
  }

  static async legalView($business: any, $kind: any, $lang: any, $published: any, $base: any, $preview: any = false): Promise<any> {
let $bid: any, $site: any, $res: any; $kind = R.s($kind); $lang = R.s($lang); $base = R.s($base); $preview = R.t($preview); 
$bid = R.int(R.prop($business, "id"));
$site = F.rtrim(R.s(((await Domains.canonical($bid)) ?? "")), "/");
$res = (await R.call(R.call(F.response(), "view", ["store.legal", R.m(["business", $business], ["lang", $lang], ["title", StoreLegal.title($kind, $lang)], ["blocks", StoreLegal.blocks(StoreLegal.bodyFor($published, $lang))], ["updated", R.call(R.call(R.at($published, "at"), "timezone", [F.config("app.timezone")], true), "format", ["Y/m/d"], true)], ["home", (($base !== "") ? $base : "/")], ["canonical", ((R.t($preview) || ($site === "")) ? null : ((R.s($site) + "/") + R.s(R.at(StoreLegal.PATHS, $kind))))], ["links", F.array_values(F.array_filter((await StoreLegal.links($bid, $base, $lang)), (($l: any): any => !R.same(R.at($l, "key"), $kind))))])]), "header", ["Cache-Control", "no-store, private"]));
return (R.t($preview) ? (await R.call($res, "header", ["X-Robots-Tag", "noindex, nofollow"])) : $res);
  }

  async place($request: any, $slug: any): Promise<any> {
$slug = R.s($slug); 
return (await R.call(F.app("App\\Http\\Controllers\\Store\\RibbonController"), "place", [(await this.themed($slug)), $request, this.base($slug)]));
  }

  async placeByHost($request: any, $host: any): Promise<any> {
$host = R.s($host); 
return (await R.call(F.app("App\\Http\\Controllers\\Store\\RibbonController"), "place", [(await this.themedHost($host)), $request, ""]));
  }

  async preview($request: any): Promise<any> {
let $business: any; 
$business = (await Business.query().findOrFail((R.prop(R.call(F.auth(), "user", []), "business_id") ?? (await Demo.bid()))));
return (await MarketingSettings.withOverlay(R.int(R.prop($business, "id")), "website", F.array_merge((await StoreContent.draft(R.int(R.prop($business, "id")))), this.draft($request)), (async () => { R.call(R.prop($request, "attributes"), "set", [StorefrontController.PREVIEW, true]);
return (await this.render($business, this.previewPath($request))); })));
  }

  previewPath($request: any): any {
let $slug: any, _t1: any; 
$slug = R.call($request, "query", ["slug"]);
return (_t1 = R.call($request, "query", ["page"]), (_t1 === "shop") ? "shop" : (R.same(_t1, StoreCustomPages.PATH)) ? ((F.is_string($slug) && (F.preg_match(StoreCollections.SLUG, $slug) === 1)) ? ((R.s(StoreCustomPages.PATH) + "/") + R.s($slug)) : null) : null);
  }

  async quote($request: any, $slug: any): Promise<any> {
$slug = R.s($slug); 
return (await R.call(F.app("App\\Http\\Controllers\\Store\\RibbonController"), "quote", [(await this.themed($slug)), $request]));
  }

  async quoteByHost($request: any, $host: any): Promise<any> {
$host = R.s($host); 
return (await R.call(F.app("App\\Http\\Controllers\\Store\\RibbonController"), "quote", [(await this.themedHost($host)), $request]));
  }

  async render($business: any, $path: any = null): Promise<any> {
if ($path != null) $path = R.s($path); 
if ((R.call($business, "storefrontTheme", []) != null)) {
return (await R.call((await R.call((await R.call(F.app("App\\Http\\Controllers\\Store\\RibbonController"), "page", [$business, $path, (R.t(R.prop($business, "site_slug")) ? ("/s/" + R.s(R.prop($business, "site_slug"))) : "")])), "header", ["Cache-Control", "no-store"])), "header", ["X-Robots-Tag", "noindex, nofollow"]));
}
return (await R.call((await R.call(R.call(F.response(), "view", ["store.show", R.add((await Storefront.page($business)), R.m(["preview", true]))]), "header", ["Cache-Control", "no-store"])), "header", ["X-Robots-Tag", "noindex, nofollow"]));
  }

  async show($slug: any, $path: any = null): Promise<any> {
let $clean: any, $business: any, $legal: any, $site: any; $slug = R.s($slug); if ($path != null) $path = R.s($path); 
$clean = Storefront.slug($slug);
$business = (R.t($clean) ? (await Storefront.open($clean)) : null);
F.abort_if(($business == null), 404);
if ((($legal = (await this.legal($business, $path, this.base($slug)))) != null)) {
return $legal;
}
if (R.same((await Storefront.serves($business)), Storefront.SERVES_THEME)) {
return (await R.call(F.app("App\\Http\\Controllers\\Store\\RibbonController"), "page", [$business, $path, this.base($slug)]));
}
$site = (R.same((await Storefront.serves($business)), Storefront.SERVES_BUILT) ? (await Published.forBusiness(R.int(R.prop($business, "id")))) : R.m(["state", Published.NOT_PUBLISHED]));
if (!R.same(R.at($site, "state"), Published.NOT_PUBLISHED)) {
return (await this.built($site, $business, $path, this.base($slug)));
}
F.abort_if(($path != null), 404);
F.abort_if(!R.t((await Storefront.published($business))), 404);
return (await R.call(R.call(F.response(), "view", ["store.show", R.add((await Storefront.page($business)), R.m(["analytics", (await Seo.tagFor(R.int(R.prop($business, "id"))))], ["legalLinks", (await StoreLegal.links(R.int(R.prop($business, "id")), this.base($slug), "ar"))]))]), "header", ["Cache-Control", "no-store, private"]));
  }

  async themed($slug: any): Promise<any> {
let $clean: any, $business: any; $slug = R.s($slug); 
$clean = Storefront.slug($slug);
$business = (R.t($clean) ? (await Storefront.open($clean)) : null);
F.abort_if((($business == null) || !R.same((await Storefront.serves($business)), Storefront.SERVES_THEME)), 404);
return $business;
  }

  async themedHost($host: any): Promise<any> {
let $businessId: any, $business: any; $host = R.s($host); 
F.abort_if(!R.t(F.config("storefront.custom_domains")), 404);
$businessId = (await Domains.resolve($host));
$business = (R.t($businessId) ? (await Business.query().find($businessId)) : null);
F.abort_if((($business == null) || !R.same((await Storefront.serves($business)), Storefront.SERVES_THEME)), 404);
return $business;
  }
}
R.register(StorefrontController)
