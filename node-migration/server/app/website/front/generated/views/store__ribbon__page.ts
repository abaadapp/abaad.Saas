// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ImageVariants } from '../classes/ImageVariants.js'
import { StoreMedia } from '../classes/StoreMedia.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
let _t1: any; 
env.startSection("title", ((R.s(R.at(v.customPage, "title")) + " — ") + R.s(R.at(v.seo, "brand"))));
env.startSection("content");
env.w("\n<style>\n    .rb-cp-figure { margin: 0; border-radius: var(--rb-r-lg); overflow: hidden; background: var(--rb-soft); display: flex; align-items: center; justify-content: center; }\n    .rb-cp-figure img { display: block; width: 100%; height: 100%; }\n    .rb-cp-figure.is-contain img { width: auto; height: auto; max-width: 100%; max-height: min(78vh, 720px); object-fit: contain; }\n    .rb-cp-figure.is-cover { aspect-ratio: 16 / 9; }\n    .rb-cp-figure.is-cover img { object-fit: cover; }\n    .rb-cp-text { margin: 0; font-size: 16px; line-height: 1.9; white-space: pre-line; text-wrap: pretty; overflow-wrap: anywhere; }\n    .rb-cp-sec { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); gap: clamp(20px, 4vw, 48px); align-items: center; }\n    .rb-cp-sec.is-text-only { grid-template-columns: minmax(0, 760px); justify-content: start; }\n    .rb-cp-sec.is-top { grid-template-columns: minmax(0, 1fr); gap: 20px; }\n    .rb-cp-sec.is-top > div { max-width: 760px; }\n    @media (min-width: 900px) { .rb-cp-sec.is-flip > .rb-cp-figure { order: 2; } }\n    .rb-cp-gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr)); gap: 16px; align-items: start; }\n    .rb-cp-gallery .rb-cp-figure.is-contain img { max-height: min(60vh, 520px); }\n    .rb-cp-gallery .rb-cp-figure.is-cover { aspect-ratio: 1 / 1; }\n    .rb-cp-promo { background: var(--rb-soft); border-radius: var(--rb-r-lg); padding: clamp(24px, 4vw, 48px); display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: clamp(20px, 4vw, 40px); align-items: center; }\n    .rb-cp-promo .rb-cp-figure { background: #fff; }\n    .rb-cp-promo .rb-cp-figure.is-contain img { max-height: min(56vh, 460px); }\n</style>\n<article class=\"rb-screen\" data-testid=\"rb-custom-page\" data-slug=\"");
env.w(F.e(R.at(v.customPage, "slug")));
env.w("\" data-kind=\"");
env.w(F.e(R.at(v.customPage, "kind")));
env.w("\">\n    ");
if (!R.t(R.at(v.customPage, "visible"))) {
env.w("        \n        <p class=\"rb-wrap\" style=\"margin:16px auto 0;padding:10px 24px;font-size:13px;color:#6b655c\" data-testid=\"rb-page-hidden\">");
env.w(F.e(R.at(v.t, "pageHidden")));
env.w("</p>\n    ");
}
env.w("    \n    <header class=\"rb-wrap\" style=\"padding:clamp(32px,5vw,64px) 24px 0;display:flex;flex-direction:column;gap:16px\">\n        <h1 class=\"rb-h1\" style=\"font-size:clamp(28px,3.6vw,44px);line-height:1.2\" data-testid=\"rb-page-title\">");
env.w(F.e(R.at(v.customPage, "title")));
env.w("</h1>\n        ");
if ((R.at(v.customPage, "intro") !== "")) {
env.w("            <p class=\"rb-cp-text\" style=\"font-size:17px;color:#3f3d2c;max-width:760px\" data-testid=\"rb-page-intro\">");
env.w(F.e(R.at(v.customPage, "intro")));
env.w("</p>\n        ");
}
env.w("    </header>\n    ");
v.__currentLoopData = R.at(v.customPage, "blocks");
env.addLoop(v.__currentLoopData);
L1: for (const [, v1] of R.each(v.__currentLoopData)) {
v.rbB = v1;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("        ");
_t1 = R.at(v.rbB, "type")
L2: switch (true) {
case R.eq(_t1, "heading"):
env.w("                <div class=\"rb-wrap\" style=\"padding-top:clamp(36px,5vw,56px)\" data-testid=\"rb-page-heading\">\n                    <h2 class=\"rb-h2\">");
env.w(F.e(R.at(v.rbB, "text")));
env.w("</h2>\n                </div>\n                ");
break L2;
env.w("            ");
case R.eq(_t1, "text"):
env.w("                <div class=\"rb-wrap\" style=\"padding-top:20px\" data-testid=\"rb-page-text\">\n                    <p class=\"rb-cp-text\" style=\"max-width:760px\">");
env.w(F.e(R.at(v.rbB, "body")));
env.w("</p>\n                </div>\n                ");
break L2;
env.w("            ");
case R.eq(_t1, "image"):
env.w("                <div class=\"rb-wrap\" style=\"padding-top:28px\">\n                    <figure class=\"rb-cp-figure is-");
env.w(F.e(R.at(R.at(v.rbB, "image"), "fit")));
env.w("\" data-testid=\"rb-page-image\" data-fit=\"");
env.w(F.e(R.at(R.at(v.rbB, "image"), "fit")));
env.w("\">\n                        <img src=\"");
env.w(F.e(ImageVariants.link(R.at(R.at(v.rbB, "image"), "url"), ImageVariants.DISPLAY)));
env.w("\"");
env.w(F.e((await StoreMedia.sized(R.prop(v.business, "id"), R.at(R.at(v.rbB, "image"), "url"), StoreMedia.WIDE, R.at(R.at(v.rbB, "image"), "fit"), ((R.at(R.at(v.rbB, "image"), "fit") === "cover") ? R.div(16, 9) : null)))));
env.w(" alt=\"\" decoding=\"async\" ");
if (R.t(R.prop(v.loop, "first"))) {
env.w(" fetchpriority=\"high\" ");
} else {
env.w(" loading=\"lazy\" ");
}
env.w("                             ");
if (R.t(R.at(R.at(v.rbB, "image"), "w"))) {
env.w(" width=\"");
env.w(F.e(R.at(R.at(v.rbB, "image"), "w")));
env.w("\" height=\"");
env.w(F.e(R.at(R.at(v.rbB, "image"), "h")));
env.w("\" ");
}
env.w(">\n                    </figure>\n                </div>\n                ");
break L2;
env.w("            ");
case R.eq(_t1, "gallery"):
env.w("                <div class=\"rb-wrap\" style=\"padding-top:28px\">\n                    <div class=\"rb-cp-gallery\" data-testid=\"rb-page-gallery\">\n                        ");
v.__currentLoopData = R.at(v.rbB, "images");
env.addLoop(v.__currentLoopData);
L3: for (const [, v3] of R.each(v.__currentLoopData)) {
v.rbImg = v3;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                            <figure class=\"rb-cp-figure is-");
env.w(F.e(R.at(v.rbImg, "fit")));
env.w("\" data-testid=\"rb-page-gallery-image\" data-fit=\"");
env.w(F.e(R.at(v.rbImg, "fit")));
env.w("\">\n                                <img src=\"");
env.w(F.e(ImageVariants.link(R.at(v.rbImg, "url"), ImageVariants.DISPLAY)));
env.w("\"");
env.w(F.e((await StoreMedia.sized(R.prop(v.business, "id"), R.at(v.rbImg, "url"), StoreMedia.GALLERY, R.at(v.rbImg, "fit"), ((R.at(v.rbImg, "fit") === "cover") ? 1 : null)))));
env.w(" alt=\"\" loading=\"lazy\" decoding=\"async\"\n                                     ");
if (R.t(R.at(v.rbImg, "w"))) {
env.w(" width=\"");
env.w(F.e(R.at(v.rbImg, "w")));
env.w("\" height=\"");
env.w(F.e(R.at(v.rbImg, "h")));
env.w("\" ");
}
env.w(">\n                            </figure>\n                        ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("                    </div>\n                </div>\n                ");
break L2;
env.w("            ");
case R.eq(_t1, "textimage"):
env.w("                <section class=\"rb-section\" data-testid=\"rb-page-section\" data-layout=\"");
env.w(F.e(R.at(v.rbB, "layout")));
env.w("\">\n                    <div class=\"rb-cp-sec ");
if (!R.t(R.at(v.rbB, "image"))) {
env.w(" is-text-only ");
} else if ((R.at(v.rbB, "layout") === "top")) {
env.w(" is-top ");
}
env.w(" ");
if (R.t(R.at(v.rbB, "flip"))) {
env.w(" is-flip ");
}
env.w("\">\n                        ");
if (R.t(R.at(v.rbB, "image"))) {
env.w("                            <figure class=\"rb-cp-figure is-");
env.w(F.e(R.at(R.at(v.rbB, "image"), "fit")));
env.w("\" data-testid=\"rb-page-section-image\" data-fit=\"");
env.w(F.e(R.at(R.at(v.rbB, "image"), "fit")));
env.w("\">\n                                <img src=\"");
env.w(F.e(ImageVariants.link(R.at(R.at(v.rbB, "image"), "url"), ImageVariants.DISPLAY)));
env.w("\"");
env.w(F.e((await StoreMedia.sized(R.prop(v.business, "id"), R.at(R.at(v.rbB, "image"), "url"), ((R.at(v.rbB, "layout") === "top") ? StoreMedia.WIDE : StoreMedia.SECTION), R.at(R.at(v.rbB, "image"), "fit"), ((R.at(R.at(v.rbB, "image"), "fit") === "cover") ? R.div(16, 9) : null)))));
env.w(" alt=\"\" loading=\"lazy\" decoding=\"async\"\n                                     ");
if (R.t(R.at(R.at(v.rbB, "image"), "w"))) {
env.w(" width=\"");
env.w(F.e(R.at(R.at(v.rbB, "image"), "w")));
env.w("\" height=\"");
env.w(F.e(R.at(R.at(v.rbB, "image"), "h")));
env.w("\" ");
}
env.w(">\n                            </figure>\n                        ");
}
env.w("                        ");
if (((R.at(v.rbB, "title") !== "") || (R.at(v.rbB, "body") !== ""))) {
env.w("                            <div style=\"display:flex;flex-direction:column;gap:12px\">\n                                ");
if ((R.at(v.rbB, "title") !== "")) {
env.w("                                    <h2 class=\"rb-h2\">");
env.w(F.e(R.at(v.rbB, "title")));
env.w("</h2>\n                                ");
}
env.w("                                ");
if ((R.at(v.rbB, "body") !== "")) {
env.w("                                    <p class=\"rb-cp-text\">");
env.w(F.e(R.at(v.rbB, "body")));
env.w("</p>\n                                ");
}
env.w("                            </div>\n                        ");
}
env.w("                    </div>\n                </section>\n                ");
break L2;
env.w("            ");
case R.eq(_t1, "products"):
env.w("            ");
case R.eq(_t1, "collection"):
env.w("                \n                <section class=\"rb-section\" data-testid=\"rb-page-");
env.w(F.e(R.at(v.rbB, "type")));
env.w("\">\n                    ");
if (((R.at(v.rbB, "title") !== "") || (R.at(v.rbB, "href") != null))) {
env.w("                        <div class=\"rb-section-head\">\n                            <h2 class=\"rb-h2\">");
env.w(F.e(R.at(v.rbB, "title")));
env.w("</h2>\n                            ");
if ((R.at(v.rbB, "href") != null)) {
env.w("                                <a class=\"rb-link\" href=\"");
env.w(F.e(R.at(v.rbB, "href")));
env.w("\" data-testid=\"rb-page-collection-all\">");
env.w(F.e(R.at(v.t, "viewAll")));
env.w("</a>\n                            ");
}
env.w("                        </div>\n                    ");
}
env.w("                    <div class=\"rb-grid\">\n                        ");
v.__currentLoopData = R.at(v.rbB, "cards");
env.addLoop(v.__currentLoopData);
L4: for (const [, v4] of R.each(v.__currentLoopData)) {
v.p = v4;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w(" ");
env.w(R.s((await env.render("store.ribbon._card", R.m(["p", v.p]), { ...v }))));
env.w(" ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("                    </div>\n                </section>\n                ");
break L2;
env.w("            ");
case R.eq(_t1, "button"):
env.w("                <div class=\"rb-wrap\" style=\"padding-top:clamp(36px,5vw,56px);display:flex;justify-content:center\">\n                    <a class=\"rb-btn\" href=\"");
env.w(F.e(R.at(v.rbB, "href")));
env.w("\" data-testid=\"rb-page-cta\"");
env.w(R.s((R.t(R.at(v.rbB, "external")) ? " target=\"_blank\" rel=\"noopener noreferrer\"" : "")));
env.w(">");
env.w(F.e(R.at(v.rbB, "label")));
env.w("</a>\n                </div>\n                ");
break L2;
env.w("            ");
case R.eq(_t1, "promo"):
env.w("                <section class=\"rb-section\" data-testid=\"rb-page-promo\">\n                    <div class=\"rb-cp-promo\">\n                        ");
if (R.t(R.at(v.rbB, "image"))) {
env.w("                            <figure class=\"rb-cp-figure is-");
env.w(F.e(R.at(R.at(v.rbB, "image"), "fit")));
env.w("\" data-fit=\"");
env.w(F.e(R.at(R.at(v.rbB, "image"), "fit")));
env.w("\">\n                                <img src=\"");
env.w(F.e(ImageVariants.link(R.at(R.at(v.rbB, "image"), "url"), ImageVariants.DISPLAY)));
env.w("\"");
env.w(F.e((await StoreMedia.sized(R.prop(v.business, "id"), R.at(R.at(v.rbB, "image"), "url"), StoreMedia.PROMO, R.at(R.at(v.rbB, "image"), "fit"), ((R.at(R.at(v.rbB, "image"), "fit") === "cover") ? R.div(16, 9) : null)))));
env.w(" alt=\"\" loading=\"lazy\" decoding=\"async\"\n                                     ");
if (R.t(R.at(R.at(v.rbB, "image"), "w"))) {
env.w(" width=\"");
env.w(F.e(R.at(R.at(v.rbB, "image"), "w")));
env.w("\" height=\"");
env.w(F.e(R.at(R.at(v.rbB, "image"), "h")));
env.w("\" ");
}
env.w(">\n                            </figure>\n                        ");
}
env.w("                        <div style=\"display:flex;flex-direction:column;gap:14px;align-items:flex-start\">\n                            ");
if ((R.at(v.rbB, "title") !== "")) {
env.w("                                <h2 class=\"rb-h2\">");
env.w(F.e(R.at(v.rbB, "title")));
env.w("</h2>\n                            ");
}
env.w("                            ");
if ((R.at(v.rbB, "body") !== "")) {
env.w("                                <p class=\"rb-cp-text\">");
env.w(F.e(R.at(v.rbB, "body")));
env.w("</p>\n                            ");
}
env.w("                            ");
if (R.t(R.at(v.rbB, "button"))) {
env.w("                                <a class=\"rb-btn\" href=\"");
env.w(F.e(R.at(R.at(v.rbB, "button"), "href")));
env.w("\" data-testid=\"rb-page-promo-cta\"");
env.w(R.s((R.t(R.at(R.at(v.rbB, "button"), "external")) ? " target=\"_blank\" rel=\"noopener noreferrer\"" : "")));
env.w(">");
env.w(F.e(R.at(R.at(v.rbB, "button"), "label")));
env.w("</a>\n                            ");
}
env.w("                        </div>\n                    </div>\n                </section>\n                ");
break L2;
env.w("        ");
}
env.w("    ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("</article>\n");
env.stopSection();
env.w("\n");
env.w(R.s((await env.render("store.ribbon.layout", null, { ...v }))));
}
