// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Storefront } from './Storefront.js'
import { Sitemap } from './Sitemap.js'
import { Domains } from './Domains.js'
import { Business } from './Business.js'
import { R, F } from '../../runtime/index.js'

export class SitemapController extends Controller {
  static fqcn = "App\\Http\\Controllers\\Store\\SitemapController"
  static sig: Record<string, string[]> = {"show":["slug"],"part":["slug","part"],"byHost":["host"],"byHostPart":["host","part"],"platform":["*request"]}

  async byHost($host: any): Promise<any> {
$host = R.s($host); 
return (await this.respond((await this.resolve($host)), null, true));
  }

  async byHostPart($host: any, $part: any): Promise<any> {
$host = R.s($host); $part = R.s($part); 
return (await this.respond((await this.resolve($host)), R.int($part), true));
  }

  async open($slug: any): Promise<any> {
let $clean: any; $slug = R.s($slug); 
$clean = Storefront.slug($slug);
return (R.t($clean) ? (await Storefront.open($clean)) : null);
  }

  async part($slug: any, $part: any): Promise<any> {
$slug = R.s($slug); $part = R.s($part); 
return (await this.respond((await this.open($slug)), R.int($part)));
  }

  async platform($request: any): Promise<any> {

return this.xml(Sitemap.index((await Sitemap.platform(R.call($request, "getHost", [])))));
  }

  async resolve($host: any): Promise<any> {
let $id: any; $host = R.s($host); 
F.abort_if(!R.t(F.config("storefront.custom_domains")), 404);
$id = (await Domains.resolve($host));
return (($id == null) ? null : (await Business.query().find($id)));
  }

  async respond($business: any, $part: any, $customHost: any = false): Promise<any> {
let $parts: any, $urls: any; if ($part != null) $part = R.int($part); $customHost = R.t($customHost); 
$parts = (($business == null) ? null : (await Sitemap.parts($business, $customHost)));
F.abort_if(($parts == null), 404);
if ((($part == null) && (R.cmp($parts, 1) > 0))) {
return this.xml(Sitemap.index(((await Sitemap.files($business)) ?? R.l())));
}
$urls = (await Sitemap.urls($business, $customHost, ($part ?? 1)));
F.abort_if(($urls == null), 404);
return this.xml(Sitemap.xml($urls));
  }

  async show($slug: any): Promise<any> {
$slug = R.s($slug); 
return (await this.respond((await this.open($slug)), null));
  }

  xml($body: any): any {
$body = R.s($body); 
return F.response($body, 200, R.m(["Content-Type", "application/xml; charset=UTF-8"], ["Cache-Control", "no-store, private"]));
  }
}
R.register(SitemapController)
