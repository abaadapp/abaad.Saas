// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.w("<div class=\"stats\" data-testid=\"portal-summary\">\n    <div class=\"stat hero\"><span>");
env.w(F.e(v.t("points")));
env.w("</span><strong><span class=\"num\" data-testid=\"portal-points\">");
env.w(F.e(F.number_format(R.at(v.summary, "points"))));
env.w("</span> <small>");
env.w(F.e(v.t("pointsUnit")));
env.w("</small></strong></div>\n    <div class=\"stat\"><span>");
env.w(F.e(v.t("totalSpent")));
env.w("</span><strong data-testid=\"portal-total\">");
env.w(F.e(R.at(v.summary, "total")));
env.w("</strong></div>\n    <div class=\"stat\"><span>");
env.w(F.e(v.t("purchasesCount")));
env.w("</span><strong class=\"num\" data-testid=\"portal-count\">");
env.w(F.e(F.number_format(R.at(v.summary, "count"))));
env.w("</strong></div>\n    <div class=\"stat\"><span>");
env.w(F.e(v.t("lastPurchase")));
env.w("</span><strong class=\"num\" data-testid=\"portal-last\">");
env.w(F.e((R.at(v.summary, "last") ?? v.t("none"))));
env.w("</strong></div>\n</div>\n");
}
