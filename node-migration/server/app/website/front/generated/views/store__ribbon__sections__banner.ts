// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ImageVariants } from '../classes/ImageVariants.js'
import { StoreMedia } from '../classes/StoreMedia.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.w("\n    ");
if (R.t(v.shelf)) {
env.w("    <div class=\"rb-section\" data-testid=\"rb-sec-banner\">\n        <div style=\"background:var(--rb-olive);color:var(--rb-cream);border-radius:var(--rb-r-lg);padding:clamp(32px,4vw,56px) clamp(24px,4vw,56px);display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:32px;align-items:center\">\n            <div style=\"display:flex;flex-direction:column;gap:14px\">\n                <div class=\"rb-track\" style=\"font-size:12px;--rb-track:.22em;color:#d9d4c0\">");
env.w(F.e(R.at(v.t, "bannerKicker")));
env.w("</div>\n                <h2 style=\"margin:0;font-size:clamp(24px,3vw,40px);font-weight:500;line-height:1.2\">");
env.w(F.e(R.at(v.t, "bannerTitle")));
env.w("</h2>\n                <p style=\"margin:0;color:#d9d4c0;line-height:1.8;max-width:520px\">");
env.w(F.e(R.at(v.t, "bannerSub")));
env.w("</p>\n                <div><a href=\"");
env.w(F.e(v.base));
env.w("/shop\" style=\"display:inline-flex;align-items:center;height:48px;padding:0 24px;background:var(--rb-cream);color:var(--rb-olive);border-radius:var(--rb-r);font-size:14px\">");
env.w(F.e(R.at(v.t, "bannerBtn")));
env.w("</a></div>\n            </div>\n            \n            \n            <div style=\"aspect-ratio:4/3;border-radius:var(--rb-r-lg);overflow:hidden;background:");
env.w(F.e(((R.t(v.bannerImage) && (v.bannerFit === "contain")) ? "#5f5c43" : "repeating-linear-gradient(135deg,#6b694c 0 14px,#5f5c43 14px 28px)")));
env.w("\">\n                ");
if (R.t(v.bannerImage)) {
env.w("                    <img src=\"");
env.w(F.e(ImageVariants.link(v.bannerImage, ImageVariants.DISPLAY)));
env.w("\"");
env.w(F.e((await StoreMedia.sized(R.prop(v.business, "id"), v.bannerImage, StoreMedia.BANNER, v.bannerFit, R.div(4, 3)))));
env.w(" alt=\"\" loading=\"lazy\" decoding=\"async\" style=\"width:100%;height:100%;object-fit:");
env.w(F.e(v.bannerFit));
env.w(";display:block\" data-testid=\"rb-banner-image\" data-fit=\"");
env.w(F.e(v.bannerFit));
env.w("\">\n                ");
}
env.w("            </div>\n        </div>\n    </div>\n    ");
}
}
