// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ImageVariants } from '../classes/ImageVariants.js'
import { StoreMedia } from '../classes/StoreMedia.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
let _t1: any; 
env.startSection("title", R.at(v.seo, "title"));
env.startSection("content");
env.w("<section class=\"rb-screen\" data-testid=\"rb-about\">\n    <div style=\"background:var(--rb-soft)\">\n        <div class=\"rb-wrap\" style=\"padding:clamp(32px,4.5vw,64px) 24px;display:flex;flex-direction:column;gap:14px\">\n            <div class=\"rb-track\" style=\"font-size:12px;--rb-track:.22em\">");
env.w(F.e(R.at(v.t, "aboutKicker")));
env.w("</div>\n            <h1 class=\"rb-h1\" style=\"margin:0\">");
env.w(F.e(R.at(v.t, "aboutTitle")));
env.w("</h1>\n        </div>\n    </div>\n\n    <div class=\"rb-wrap\" style=\"padding:clamp(32px,4.5vw,64px) 24px\">\n        <div style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:clamp(28px,4vw,52px);align-items:center\">\n            <div style=\"display:flex;flex-direction:column;gap:20px\">\n                \n                <p style=\"margin:0;font-size:16px;line-height:1.9;text-wrap:pretty;white-space:pre-line\">");
env.w(F.e(v.aboutText));
env.w("</p>\n                \n                ");
if (R.t(v.shelf)) {
env.w("                    <div>\n                        <a class=\"rb-btn\" href=\"");
env.w(F.e(v.base));
env.w("/shop\" data-testid=\"rb-about-shop\">");
env.w(F.e(R.at(v.t, "shopNow")));
env.w("</a>\n                    </div>\n                ");
}
env.w("            </div>\n            \n            ");
v.rbAbout = (R.t(_t1 = v.aboutImage) ? _t1 : v.logo);
env.w("            ");
if (R.t(v.rbAbout)) {
env.w("                \n                <div style=\"border-radius:var(--rb-r-lg);overflow:hidden;background:var(--rb-soft)\" data-testid=\"rb-about-frame\">\n                    <img src=\"");
env.w(F.e(ImageVariants.link(v.rbAbout, ImageVariants.DISPLAY)));
env.w("\"");
env.w(F.e((await StoreMedia.sized(R.prop(v.business, "id"), v.rbAbout, StoreMedia.ABOUT))));
env.w(" alt=\"\" decoding=\"async\" style=\"width:100%;height:auto;display:block\" data-testid=\"rb-about-image\">\n                </div>\n            ");
}
env.w("        </div>\n    </div>\n</section>\n");
env.stopSection();
env.w("\n");
env.w(R.s((await env.render("store.ribbon.layout", null, { ...v }))));
}
