// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Portal } from './Portal.js'
import { Domains } from './Domains.js'
import { R, F, Str } from '../../runtime/index.js'

export class RibbonPortalGate {
  static fqcn = "App\\Http\\Middleware\\RibbonPortalGate"

  async handle($request: any, $next: any): Promise<any> {
let $business: any, $host: any, $nonce: any, $response: any; 
$business = Portal.businessId();
$host = F.strtolower(R.call($request, "getHost", []));
F.abort_unless((((($business != null) && R.same($host, Portal.host())) && R.same((await Domains.pinnedBusiness(R.at(F.explode(".", $host), 0))), $business)) && R.t((await Portal.on($business)))), 404);
R.call(R.prop($request, "attributes"), "set", ["portal_business", $business]);
R.call(R.prop($request, "attributes"), "set", ["portal_nonce", ($nonce = Str.random(24))]);
$response = (await R.fn($next)($request));
R.call(R.prop($response, "headers"), "set", ["X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet"]);
if (!R.t(R.call(R.prop($response, "headers"), "has", ["X-Portal-Public"]))) {
R.call(R.prop($response, "headers"), "set", ["Cache-Control", "no-store, private, max-age=0"]);
R.call(R.prop($response, "headers"), "set", ["Pragma", "no-cache"]);
}
R.call(R.prop($response, "headers"), "remove", ["X-Portal-Public"]);
if (!R.t(R.call(R.prop($response, "headers"), "has", ["Content-Security-Policy"]))) {
R.call(R.prop($response, "headers"), "set", ["Content-Security-Policy", F.implode("; ", R.l("default-src 'none'", ("" + "script-src 'nonce-" + R.s($nonce) + "'"), "style-src 'self' 'unsafe-inline'", "font-src 'self'", "img-src 'self' data:", "connect-src 'self'", "frame-src 'self'", "form-action 'self'", "base-uri 'none'", "frame-ancestors 'self'"))]);
}
return $response;
  }
}
R.register(RibbonPortalGate)
