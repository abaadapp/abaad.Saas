// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ImageVariants } from '../classes/ImageVariants.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.w("\n    ");
if (R.t(F.count(v.categories))) {
env.w("    <div id=\"rb-cats\" class=\"rb-section\" data-testid=\"rb-sec-cats\">\n        <div class=\"rb-section-head\"><h2 class=\"rb-h2\">");
env.w(F.e(R.at(v.t, "catsTitle")));
env.w("</h2></div>\n        <div style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr));gap:16px\">\n            ");
v.__currentLoopData = v.categories;
env.addLoop(v.__currentLoopData);
L1: for (const [k1, v1] of R.each(v.__currentLoopData)) {
v.i = k1;
v.c = v1;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                <a href=\"");
env.w(F.e(v.base));
env.w("/shop?cat=");
env.w(F.e(R.at(v.c, "id")));
env.w("\" style=\"display:block;background:#fff;border:1px solid var(--rb-line);border-radius:var(--rb-r-lg);overflow:hidden;color:inherit\" data-testid=\"rb-cat\">\n                    \n                    ");
if (!!R.t(R.at(v.c, "image"))) {
env.w("                        <img src=\"");
env.w(F.e(ImageVariants.link(R.at(v.c, "image"), ImageVariants.THUMB)));
env.w("\"");
if (R.t((R.at(v.c, "srcset") ?? null))) {
env.w(" srcset=\"");
env.w(F.e(R.at(v.c, "srcset")));
env.w("\" sizes=\"");
env.w(F.e(R.at(v.c, "sizes")));
env.w("\"");
}
env.w(" alt=\"\" loading=\"lazy\" decoding=\"async\" class=\"rb-pfit\" style=\"display:block;width:100%;aspect-ratio:4/3\" data-testid=\"rb-cat-image\">\n                    ");
} else {
env.w("                        <div style=\"aspect-ratio:4/3;background:repeating-linear-gradient(135deg,");
env.w(F.e(R.at(R.l("#f2d6dc", "#d9e3e0", "#e6dcc8", "#e3d5e4"), (R.int(v.i) % R.int(4)))));
env.w(" 0 12px,#f3efe9 12px 24px)\"></div>\n                    ");
}
env.w("                    <div style=\"padding:14px 16px;display:flex;justify-content:space-between;align-items:center;min-height:44px\">\n                        <span style=\"font-size:15px\">");
env.w(F.e(R.at(v.c, "name")));
env.w("</span>\n                        <span style=\"font-size:16px\">");
env.w(F.e(((v.dir === "rtl") ? "←" : "→")));
env.w("</span>\n                    </div>\n                </a>\n            ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("        </div>\n    </div>\n    ");
}
}
