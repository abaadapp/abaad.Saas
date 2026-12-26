// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ImageVariants } from '../classes/ImageVariants.js'
import { StoreMedia } from '../classes/StoreMedia.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
let _t1: any; 
env.startSection("title", R.at(v.seo, "title"));
env.startSection("content");
env.w("<section class=\"rb-screen\" data-testid=\"rb-landing\">\n    \n    <div style=\"background:var(--rb-soft)\">\n        <div class=\"rb-wrap\" style=\"padding:clamp(32px,5vw,72px) 24px;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:clamp(28px,4vw,56px);align-items:center\">\n            <div style=\"display:flex;flex-direction:column;gap:20px\">\n                <div class=\"rb-track\" style=\"font-size:12px;--rb-track:.22em\">");
env.w(F.e(R.at(v.t, "heroKicker")));
if ((R.at(v.identity, "city") !== "")) {
env.w(" · ");
env.w(F.e(R.at(v.identity, "city")));
}
env.w("</div>\n                <h1 style=\"margin:0;font-size:clamp(32px,4.4vw,58px);line-height:1.15;font-weight:500;text-wrap:balance\" data-testid=\"rb-hero-title\">");
env.w(F.e(v.heroTitle));
env.w("</h1>\n                \n                <p style=\"margin:0;font-size:clamp(15px,1.3vw,18px);line-height:1.7;max-width:520px;text-wrap:pretty\" data-testid=\"rb-hero-sub\">");
env.w(F.e(v.heroSub));
env.w("</p>\n                \n                \n                <div style=\"display:flex;gap:12px;flex-wrap:wrap;margin-top:6px\">\n                    ");
if (R.t(v.shelf)) {
env.w("                        <a class=\"rb-btn\" href=\"");
env.w(F.e(v.base));
env.w("/shop\">");
env.w(F.e(R.at(v.t, "shopNow")));
env.w("</a>\n                        ");
if ((R.t(F.count(v.categories)) && F.in_array("cats", v.sections, true))) {
env.w("                            <a class=\"rb-btn-ghost\" href=\"#rb-cats\">");
env.w(F.e(R.at(v.t, "explore")));
env.w("</a>\n                        ");
}
env.w("                    ");
} else {
env.w("                        <p style=\"margin:0;font-size:15px\" data-testid=\"rb-empty-shelf\">");
env.w(F.e(R.at(v.t, "noProducts")));
env.w("</p>\n                    ");
}
env.w("                </div>\n            </div>\n            \n            ");
v.heroImage = (R.t(_t1 = v.hero) ? _t1 : (R.at(R.at(v.best, 0), "image") ?? null));
v.rbHeroFit = (R.t(v.hero) ? v.heroFit : v.catalogFit);
env.w("            <div style=\"aspect-ratio:5/4;border-radius:var(--rb-r-lg);overflow:hidden;background:");
env.w(F.e(((R.t(v.heroImage) && (v.rbHeroFit === "contain")) ? "var(--rb-cream)" : "repeating-linear-gradient(135deg,#e6dcc8 0 14px,#f3efe9 14px 28px)")));
env.w(";min-height:240px\">\n                ");
if (R.t(v.heroImage)) {
env.w("                    \n                    <img src=\"");
env.w(F.e(ImageVariants.link(v.heroImage, ImageVariants.DISPLAY)));
env.w("\"");
env.w(F.e((R.t(v.hero) ? (await StoreMedia.sized(R.prop(v.business, "id"), v.hero, StoreMedia.HERO, v.heroFit, R.div(5, 4))) : "")));
if ((!R.t(v.hero) && R.t((R.at(R.at(v.best, 0), "srcset") ?? null)))) {
env.w(" srcset=\"");
env.w(F.e(R.at(R.at(v.best, 0), "srcset")));
env.w("\" sizes=\"");
env.w(F.e(StoreMedia.sizes(StoreMedia.HERO)));
env.w("\"");
}
env.w(" alt=\"\" fetchpriority=\"high\" decoding=\"async\" style=\"width:100%;height:100%;object-fit:");
env.w(F.e(v.rbHeroFit));
env.w(";display:block\" data-testid=\"rb-hero-image\" data-fit=\"");
env.w(F.e(v.rbHeroFit));
env.w("\">\n                ");
}
env.w("            </div>\n        </div>\n    </div>\n\n    \n");
v.__currentLoopData = v.sections;
env.addLoop(v.__currentLoopData);
L1: for (const [, v1] of R.each(v.__currentLoopData)) {
v.rbSection = v1;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("    ");
env.w(R.s((await env.render(("store.ribbon.sections." + R.s(v.rbSection)), null, { ...v }))));
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("</section>\n");
env.stopSection();
env.w("\n");
env.w(R.s((await env.render("store.ribbon.layout", null, { ...v }))));
}
