// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.w("<!doctype html>\n<html>\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"robots\" content=\"noindex, nofollow\">\n<title></title>\n</head>\n<body>\n\n<script>\n(function () {\n    if (window.parent === window) return;\n    var items = [];\n    try { items = JSON.parse(localStorage.getItem(");
env.w(R.s(F.json_encode(v.key, 15, 512)));
env.w(") || '[]'); } catch (e) { items = []; }\n    window.parent.postMessage({ type: 'abaad-old-cart', items: Array.isArray(items) ? items : [] }, ");
env.w(R.s(F.json_encode(v.to, 15, 512)));
env.w(");\n})();\n</script>\n</body>\n</html>\n");
}
