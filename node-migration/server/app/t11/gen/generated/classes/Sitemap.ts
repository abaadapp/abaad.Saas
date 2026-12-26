// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Storefront } from './Storefront.js'
import { StoreSeo } from './StoreSeo.js'
import { R, F } from '../../runtime/index.js'

export class Sitemap {
  static fqcn = "App\\Support\\Website\\Sitemap"

  static async root($business: any): Promise<any> {
let $root: any; 
$root = (R.same((await Storefront.serves($business)), Storefront.SERVES_SIMPLE) ? R.at((await StoreSeo.simple($business)), "canonical") : (await Storefront.canonical(R.prop($business, "site_slug"), R.int(R.prop($business, "id")))));
return (($root == null) ? null : F.rtrim($root, "/"));
  }
}
R.register(Sitemap)
