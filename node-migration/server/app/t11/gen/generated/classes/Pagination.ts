// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Pagination {
  static fqcn = "App\\Support\\Pagination"

  static meta($p: any): any {

return R.m(["current_page", R.call($p, "currentPage", [])], ["last_page", R.call($p, "lastPage", [])], ["from", R.call($p, "firstItem", [])], ["to", R.call($p, "lastItem", [])], ["total", R.call($p, "total", [])], ["prev_page_url", R.call($p, "previousPageUrl", [])], ["next_page_url", R.call($p, "nextPageUrl", [])]);
  }
}
R.register(Pagination)
