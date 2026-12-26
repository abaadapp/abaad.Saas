// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.w("\n    ");
if ((R.at(v.identity, "about") !== "")) {
env.w("    <div class=\"rb-section\" data-testid=\"rb-sec-about\">\n        <div style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:40px;align-items:center\">\n            <div style=\"display:flex;flex-direction:column;gap:14px\">\n                <div class=\"rb-track\" style=\"font-size:12px;--rb-track:.22em\">");
env.w(F.e(R.at(v.t, "aboutKicker")));
env.w("</div>\n                <h2 class=\"rb-h2\">");
env.w(F.e(R.prop(v.business, "name")));
env.w("</h2>\n                <p style=\"margin:0;font-size:15px;line-height:1.8;text-wrap:pretty\">");
env.w(F.e(R.at(v.identity, "about")));
env.w("</p>\n            </div>\n            \n            ");
if (R.t(v.logo)) {
env.w("                <div style=\"border-radius:var(--rb-r-lg);overflow:hidden;background:var(--rb-soft)\" data-testid=\"rb-sec-about-frame\">\n                    <img src=\"");
env.w(F.e(v.logo));
env.w("\" alt=\"\" loading=\"lazy\" decoding=\"async\" style=\"width:100%;height:auto;display:block\" data-testid=\"rb-sec-about-image\">\n                </div>\n            ");
} else {
env.w("                <div style=\"aspect-ratio:4/3;border-radius:var(--rb-r-lg);overflow:hidden;background:var(--rb-soft)\"></div>\n            ");
}
env.w("        </div>\n    </div>\n    ");
}
}
