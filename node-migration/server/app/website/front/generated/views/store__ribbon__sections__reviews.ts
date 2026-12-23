// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.w("\n    ");
if (R.t(F.count(v.reviews))) {
env.w("    <div class=\"rb-section\" data-testid=\"rb-sec-reviews\">\n        <div class=\"rb-section-head\"><h2 class=\"rb-h2\">");
env.w(F.e(R.at(v.t, "reviewsTitle")));
env.w("</h2></div>\n        <div style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:16px\">\n            ");
v.__currentLoopData = v.reviews;
env.addLoop(v.__currentLoopData);
L1: for (const [, v1] of R.each(v.__currentLoopData)) {
v.r = v1;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                <div class=\"rb-box\">\n                    <div style=\"color:#b8860b;letter-spacing:2px;font-size:13px\">");
env.w(F.e(F.str_repeat("★", F.max(1, F.min(5, R.at(v.r, "rating"))))));
env.w("</div>\n                    <p style=\"margin:10px 0;font-size:15px;line-height:1.7\">");
env.w(F.e(R.at(v.r, "text")));
env.w("</p>\n                    <div style=\"font-size:13px;color:#555\">");
env.w(F.e(R.at(v.r, "name")));
env.w("</div>\n                </div>\n            ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("        </div>\n    </div>\n    ");
}
}
