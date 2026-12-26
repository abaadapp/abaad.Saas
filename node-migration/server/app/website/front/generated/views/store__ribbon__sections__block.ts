// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ImageVariants } from '../classes/ImageVariants.js'
import { StoreMedia } from '../classes/StoreMedia.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.w("\n");
if (R.t(v.block)) {
env.w("<div class=\"rb-section\" data-testid=\"rb-sec-block\">\n    <div style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:40px;align-items:center\">\n        <div style=\"display:flex;flex-direction:column;gap:14px\">\n            <h2 class=\"rb-h2\">");
env.w(F.e(R.at(v.block, "title")));
env.w("</h2>\n            <p style=\"margin:0;font-size:15px;line-height:1.8;text-wrap:pretty;white-space:pre-line\">");
env.w(F.e(R.at(v.block, "text")));
env.w("</p>\n            ");
if (R.t(R.at(v.block, "cta"))) {
env.w("                <div><a class=\"rb-btn\" href=\"");
env.w(F.e(R.at(v.block, "href")));
env.w("\">");
env.w(F.e(R.at(v.block, "cta")));
env.w("</a></div>\n            ");
}
env.w("        </div>\n        ");
if (R.t(R.at(v.block, "image"))) {
env.w("            <div style=\"aspect-ratio:4/3;border-radius:var(--rb-r-lg);overflow:hidden;background:var(--rb-soft)\">\n                <img src=\"");
env.w(F.e(ImageVariants.link(R.at(v.block, "image"), ImageVariants.DISPLAY)));
env.w("\"");
env.w(F.e((await StoreMedia.sized(R.prop(v.business, "id"), R.at(v.block, "image"), StoreMedia.BLOCK, v.blockFit, R.div(4, 3)))));
env.w(" alt=\"\" loading=\"lazy\" decoding=\"async\" style=\"width:100%;height:100%;object-fit:");
env.w(F.e(v.blockFit));
env.w(";display:block\" data-testid=\"rb-block-image\" data-fit=\"");
env.w(F.e(v.blockFit));
env.w("\">\n            </div>\n        ");
}
env.w("    </div>\n</div>\n");
}
}
