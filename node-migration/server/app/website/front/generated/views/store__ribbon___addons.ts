// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.w("\n");
if (R.t(F.count((v.addons ?? R.l())))) {
env.w("    <div data-rb-addons data-testid=\"rb-addons\">\n        <h2 style=\"margin:0 0 4px;font-size:15px;font-weight:500\">");
env.w(F.e(R.at(v.t, "addonsTitle")));
env.w("</h2>\n        <p style=\"margin:0 0 10px;font-size:12px;color:#555\" data-testid=\"rb-addons-hint\">");
env.w(F.e(R.at(v.t, "addonsHint")));
env.w("</p>\n        <div class=\"rb-addons\">\n            ");
v.__currentLoopData = v.addons;
env.addLoop(v.__currentLoopData);
L1: for (const [, v1] of R.each(v.__currentLoopData)) {
v.a = v1;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                <div class=\"rb-addon\" data-rb-addon=\"");
env.w(F.e(R.at(v.a, "id")));
env.w("\" data-qty=\"0\" data-amount=\"");
env.w(F.e(R.at(v.a, "price")));
env.w("\" ");
if (!R.t(R.at(v.a, "available"))) {
env.w(" data-soldout ");
}
env.w(" data-testid=\"rb-addon\">\n                    <span class=\"rb-addon-name\">");
env.w(F.e(R.at(v.a, "name")));
env.w("</span>\n                    <span class=\"rb-addon-price\">+ ");
env.w(F.e(R.at(v.a, "price_text")));
env.w("</span>\n                    ");
if (R.t(R.at(v.a, "available"))) {
env.w("                        <div class=\"rb-qty\" role=\"group\" aria-label=\"");
env.w(F.e(F.strtr(R.at(v.t, "upQty"), R.m([":name", R.at(v.a, "name")]))));
env.w("\">\n                            <button type=\"button\" data-rb-addon-dec aria-label=\"");
env.w(F.e(F.strtr(R.at(v.t, "upDec"), R.m([":name", R.at(v.a, "name")]))));
env.w("\" data-testid=\"rb-addon-dec\">−</button>\n                            <span data-rb-addon-count aria-live=\"polite\" data-testid=\"rb-addon-count\">0</span>\n                            <button type=\"button\" data-rb-addon-inc aria-label=\"");
env.w(F.e(F.strtr(R.at(v.t, "upInc"), R.m([":name", R.at(v.a, "name")]))));
env.w("\" data-testid=\"rb-addon-inc\">+</button>\n                        </div>\n                    ");
} else {
env.w("                        <span class=\"rb-addon-out\" data-testid=\"rb-addon-soldout\">");
env.w(F.e(R.at(v.t, "addonSoldOut")));
env.w("</span>\n                    ");
}
env.w("                </div>\n            ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("        </div>\n        \n        <p class=\"rb-up-total\" data-rb-line-total hidden data-testid=\"rb-line-total\" style=\"margin-top:10px\"><span>");
env.w(F.e(R.at(v.t, "lineTotal")));
env.w("</span> <strong data-rb-line-total-text></strong></p>\n    </div>\n    <style>\n        .rb-addons { display: grid; gap: 8px; }\n        .rb-addon { display: grid; grid-template-columns: 1fr auto auto; gap: 12px; align-items: center; border: 1px solid var(--rb-line); border-radius: var(--rb-r); background: #fff; padding: 8px 12px; }\n        .rb-addon.is-on { border-color: var(--rb-ink, #111); }\n        .rb-addon[data-soldout] { opacity: .55; }\n        .rb-addon-name { font-size: 14px; min-width: 0; overflow-wrap: anywhere; }\n        .rb-addon-price { font-size: 13px; white-space: nowrap; }\n        .rb-addon .rb-qty button { width: 44px; height: 44px; }\n        .rb-addon .rb-qty button[disabled] { opacity: .35; cursor: not-allowed; }\n        .rb-addon-out { font-size: 12px; }\n        [data-rb-line-total] { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; font-size: 15px; border-top: 1px solid var(--rb-line); padding-top: 12px; }\n        [data-rb-line-total] strong { font-size: 18px; font-weight: 600; }\n        [data-rb-line-total][hidden] { display: none; }\n    </style>\n    \n    ");
if (R.t((v.withMoney ?? false))) {
env.w("        <script>");
env.w(R.s(F.file_get_contents(F.resource_path("js/store/ribbon-upsells.js"))));
env.w("</script>\n    ");
}
env.w("    <script>");
env.w(R.s(F.file_get_contents(F.resource_path("js/store/ribbon-addons.js"))));
env.w("</script>\n");
}
}
