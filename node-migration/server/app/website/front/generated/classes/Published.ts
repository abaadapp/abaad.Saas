// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Website } from './Website.js'
import { Preview } from './Preview.js'
import { Publication } from './Publication.js'
import { Domains } from './Domains.js'
import { Sections } from './Sections.js'
import { R, F } from '../../runtime/index.js'

export class Published {
  static fqcn = "App\\Support\\Website\\Published"
  static get NOT_FOUND(): any { return R.once(this, 'NOT_FOUND', () => "not_found") }
  static get NOT_PUBLISHED(): any { return R.once(this, 'NOT_PUBLISHED', () => "not_published") }
  static get MAINTENANCE(): any { return R.once(this, 'MAINTENANCE', () => "maintenance") }
  static get OK(): any { return R.once(this, 'OK', () => "ok") }

  static canonicalFor($root: any, $page: any): any {
let $slug: any; if ($root != null) $root = R.s($root); 
if (($root == null)) {
return null;
}
$slug = ("/" + F.trim(R.s((R.at($page, "slug") ?? "/")), "/"));
return (($slug === "/") ? $root : (F.rtrim($root, "/") + R.s($slug)));
  }

  static async forBusiness($businessId: any): Promise<any> {
let $website: any, _t1: any, $version: any, $payload: any; $businessId = R.int($businessId); 
$website = (await R.call(R.call(Website.query().where("business_id", $businessId), "with", ["publishedVersion"]), "first", []));
if ((!R.t($website) || !R.t((await R.prop($website, "publishedVersion"))))) {
return R.m(["state", Published.NOT_PUBLISHED]);
}
if (R.t(R.prop($website, "maintenance"))) {
return R.m(["state", Published.MAINTENANCE], ["business_id", $businessId], ["maintenance", true], ["name", R.prop($website, "name")], ["message", (R.t(_t1 = R.prop($website, "maintenance_message")) ? _t1 : "نعود قريبًا")], ["tokens", (await R.call($website, "tokens", []))], ["brand", (await Preview.brand($businessId, R.m(["name", R.prop($website, "name")])))], ["locale", "ar"], ["dir", "rtl"]);
}
$version = (await R.prop($website, "publishedVersion"));
$payload = R.cp(R.arr(R.prop($version, "payload")));
if (R.t(R.call($website, "seoIsLive", []))) {
$payload = R.put($payload, ["seo"], R.cp(Publication.seo($website)));
}
return R.m(["state", Published.OK], ["business_id", $businessId], ["published_at", R.call(F.optional(R.prop($version, "published_at")), "toIso8601String", [])], ["version", R.prop($version, "number")], ["site", Published.visible((await Preview.resolve(R.cp($payload), $businessId)))]);
  }

  static async forHost($host: any): Promise<any> {
let $businessId: any; $host = R.s($host); 
$businessId = (await Domains.resolve($host));
return (R.t($businessId) ? (await Published.forBusiness($businessId)) : R.m(["state", Published.NOT_FOUND]));
  }

  static async hasPublished($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await R.call(R.call(Website.query().where("business_id", $businessId), "whereNotNull", ["published_version_id"]), "exists", []));
  }

  static head($site: any, $page: any = null): any {
let $seo: any, $pageSeo: any, $field: any, $name: any, $image: any, _t1: any, _t2: any; 
$seo = R.cp((F.is_array((R.at($site, "seo") ?? null)) ? R.at($site, "seo") : R.l()));
$pageSeo = (F.is_array((R.at($page, "seo") ?? null)) ? R.at($page, "seo") : R.l());
L1: for (const [, v1] of R.each(R.l("title", "description", "image"))) {
$field = v1;
if ((F.trim(R.s((R.at($pageSeo, $field) ?? ""))) !== "")) {
$seo = R.put($seo, [$field], R.cp(R.at($pageSeo, $field)));
}
}
if (F.array_key_exists("index", $pageSeo)) {
$seo = R.put($seo, ["index"], R.cp(R.at($pageSeo, "index")));
}
$name = F.trim(R.s((R.at($site, "name") ?? "")));
$image = F.trim(R.s((R.at($seo, "image") ?? "")));
return R.m(["title", (R.t(_t1 = F.trim(R.s((R.at($seo, "title") ?? "")))) ? _t1 : (R.t(_t2 = $name) ? _t2 : F.__("متجر")))], ["description", F.trim(R.s((R.at($seo, "description") ?? "")))], ["image", (($image !== "") ? $image : null)], ["robots", (R.t((R.at($seo, "index") ?? true)) ? "index, follow" : "noindex, nofollow")]);
  }

  static outline($site: any, $only: any = null): any {
let $out: any, $pages: any, $page: any, $section: any, $line: any, $slot: any; 
$out = R.l();
$pages = (($only != null) ? R.l($only) : Published.pagesOf($site));
L2: for (const [, v2] of R.each($pages)) {
$page = v2;
if ((R.s((R.at($page, "status") ?? "published")) !== "published")) {
continue L2;
}
L3: for (const [, v3] of R.each(R.arr((R.at($page, "sections") ?? R.l())))) {
$section = v3;
L4: for (const [, v4] of R.each(Published.textOf($section))) {
$line = v4;
$out = R.put($out, [R.NEXT], R.cp($line));
}
}
}
L5: for (const [, v5] of R.each(R.arr((R.at($site, "globals") ?? R.l())))) {
$slot = v5;
if (F.is_array($slot)) {
L6: for (const [, v6] of R.each(Published.textOf($slot))) {
$line = v6;
$out = R.put($out, [R.NEXT], R.cp($line));
}
}
}
return F.array_values(F.array_unique(F.array_filter(R.cp($out), (($s: any): any => ($s !== "")))));
  }

  static async pageAt($site: any, $path: any): Promise<any> {
let $pages: any, $wanted: any; if ($path != null) $path = R.s($path); 
$pages = F.array_values(Published.pagesOf($site));
if (((($path == null) || ($path === "")) || ($path === "/"))) {
return ((await R.call(F.collect($pages), "first", [(($p: any): any => ((R.at($p, "is_home") ?? false) === true))])) ?? (R.at($pages, 0) ?? null));
}
$wanted = ("/" + F.trim($path, "/"));
return (await R.call(F.collect($pages), "first", [(($p: any): any => R.same(("/" + F.trim(R.s((R.at($p, "slug") ?? "")), "/")), $wanted))]));
  }

  static pagesOf($site: any): any {
let $pages: any; 
$pages = (R.at($site, "pages") ?? null);
return (F.is_array($pages) ? $pages : R.l());
  }

  static rebase($site: any, $base: any): any {
let $walk: any; $base = R.s($base); 
if (($base === "")) {
return $site;
}
$walk = (($node: any): any => { let $key: any, $value: any; $node = R.cp($node); if (!F.is_array(R.cp($node))) {
return $node;
}
L7: for (const [k7, v7] of R.each($node)) {
$key = k7;
$value = v7;
if (((F.is_string($value) && F.is_string($key)) && (($key === "href") || F.str_ends_with($key, "_href")))) {
$node = R.put($node, [$key], R.cp(Published.rebased($value, $base)));
continue L7;
}
$node = R.put($node, [$key], R.cp($walk($value)));
}
return $node; });
return $walk($site);
  }

  static rebased($href: any, $base: any): any {
$href = R.s($href); $base = R.s($base); 
if (((($href === "") || !F.str_starts_with($href, "/")) || F.str_starts_with($href, "//"))) {
return $href;
}
return (($href === "/") ? $base : (R.s($base) + R.s($href)));
  }

  static textOf($section: any): any {
let $type: any, $fields: any, $data: any, $out: any, $key: any, $spec: any, $value: any; 
if (((R.at($section, "visible") ?? true) === false)) {
return R.l();
}
$type = R.s((R.at($section, "type") ?? ""));
$fields = (R.at(R.at(Sections.CATALOGUE, $type), "fields") ?? null);
if (!F.is_array($fields)) {
return R.l();
}
$data = R.arr((R.at($section, "data") ?? R.l()));
$out = R.l();
L8: for (const [k8, v8] of R.each($fields)) {
$key = k8;
$spec = v8;
if (!F.in_array((R.at($spec, "type") ?? ""), R.l("text", "textarea"), true)) {
continue L8;
}
$value = F.trim(R.s((R.at($data, $key) ?? "")));
if (($value !== "")) {
$out = R.put($out, [R.NEXT], R.cp($value));
}
}
return $out;
  }

  static visible($doc: any): any {
$doc = R.cp($doc); 
$doc = R.put($doc, ["globals"], R.cp(F.array_values(F.array_filter(R.arr((R.at($doc, "globals") ?? R.l())), (($slot: any): any => (F.is_array($slot) && ((R.at($slot, "visible") ?? true) !== false)))))));
$doc = R.put($doc, ["pages"], R.cp(F.array_values(F.array_map((($page: any): any => { $page = R.cp($page); $page = R.put($page, ["sections"], R.cp(F.array_values(F.array_filter(R.arr((R.at($page, "sections") ?? R.l())), (($section: any): any => (F.is_array($section) && ((R.at($section, "visible") ?? true) !== false)))))));
return $page; }), F.array_filter(R.arr((R.at($doc, "pages") ?? R.l())), (($page: any): any => (F.is_array(R.cp($page)) && (R.s((R.at($page, "status") ?? "published")) === "published"))))))));
return $doc;
  }
}
R.register(Published)
