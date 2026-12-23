// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.w("\n    ");
if (R.t(F.count(v.best))) {
env.w("    <div class=\"rb-section\" data-testid=\"rb-sec-best\">\n        <div class=\"rb-section-head\">\n            <h2 class=\"rb-h2\">");
env.w(F.e((R.t(v.bestPicked) ? R.at(v.t, "pickedTitle") : R.at(v.t, "bestTitle"))));
env.w("</h2>\n            <a class=\"rb-link\" href=\"");
env.w(F.e(v.base));
env.w("/shop\">");
env.w(F.e(R.at(v.t, "viewAll")));
env.w("</a>\n        </div>\n        <div class=\"rb-grid\" data-testid=\"rb-best\">\n            ");
v.__currentLoopData = v.best;
env.addLoop(v.__currentLoopData);
L1: for (const [, v1] of R.each(v.__currentLoopData)) {
v.p = v1;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w(" ");
env.w(R.s((await env.render("store.ribbon._card", R.m(["p", v.p]), { ...v }))));
env.w(" ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("        </div>\n    </div>\n    ");
}
}
