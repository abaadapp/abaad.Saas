// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.w("<li class=\"pt\" data-key=\"");
env.w(F.e(R.at(v.p, "key")));
env.w("\" data-testid=\"portal-point\">\n    <div><strong>");
env.w(F.e(v.t(R.at(v.p, "move"))));
env.w("</strong><span class=\"muted sm num\">");
env.w(F.e(R.at(v.p, "at")));
env.w("</span></div>\n    <div class=\"amt\"><strong class=\"num ");
env.w(F.e(((R.cmp(R.at(v.p, "points"), 0) >= 0) ? "plus" : "minus")));
env.w("\">");
env.w(F.e(((R.cmp(R.at(v.p, "points"), 0) > 0) ? "+" : "")));
env.w(F.e(F.number_format(R.at(v.p, "points"))));
env.w("</strong><span class=\"muted sm\">");
env.w(F.e(v.t("balanceAfter")));
env.w(" <span class=\"num\">");
env.w(F.e(F.number_format(R.at(v.p, "after"))));
env.w("</span></span></div>\n</li>\n");
}
