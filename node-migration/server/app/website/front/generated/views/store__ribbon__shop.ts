// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ImageVariants } from '../classes/ImageVariants.js'
import { StoreMedia } from '../classes/StoreMedia.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.startSection("title", R.at(v.seo, "title"));
env.startSection("content");
env.w("<section class=\"rb-screen rb-wrap\" style=\"padding:40px 24px\" data-testid=\"rb-shop\">\n    \n    ");
if (R.t((R.at(v.collection, "hidden") ?? false))) {
env.w("        \n        <p style=\"margin:0 0 16px;font-size:13px;color:#6b655c\" data-testid=\"rb-collection-hidden\">");
env.w(F.e(R.at(v.t, "collectionHidden")));
env.w("</p>\n    ");
}
env.w("    ");
if (((R.at(v.collection, "image") ?? null) != null)) {
env.w("        \n        <figure data-testid=\"rb-collection-image\" data-fit=\"");
env.w(F.e(R.at(v.collection, "fit")));
env.w("\"\n                style=\"margin:0 0 24px;border-radius:var(--rb-r-lg);overflow:hidden;background:var(--rb-soft);display:flex;align-items:center;justify-content:center;");
env.w(F.e(((R.at(v.collection, "fit") === "cover") ? "aspect-ratio:21/8" : "")));
env.w("\">\n            <img src=\"");
env.w(F.e(ImageVariants.link(R.at(v.collection, "image"), ImageVariants.DISPLAY)));
env.w("\"");
env.w(F.e((await StoreMedia.sized(R.prop(v.business, "id"), R.at(v.collection, "image"), StoreMedia.WIDE, R.at(v.collection, "fit"), ((R.at(v.collection, "fit") === "cover") ? R.div(21, 8) : null)))));
env.w(" alt=\"\" decoding=\"async\"\n                 ");
if (R.t(R.at(v.collection, "size"))) {
env.w(" width=\"");
env.w(F.e(R.at(R.at(v.collection, "size"), "w")));
env.w("\" height=\"");
env.w(F.e(R.at(R.at(v.collection, "size"), "h")));
env.w("\" ");
}
env.w("                 style=\"display:block;");
env.w(F.e(((R.at(v.collection, "fit") === "cover") ? "width:100%;height:100%;object-fit:cover" : "width:auto;height:auto;max-width:100%;max-height:min(42vh,340px);object-fit:contain")));
env.w("\">\n        </figure>\n    ");
}
env.w("    <div style=\"margin-bottom:28px\">\n        \n        <h1 class=\"rb-h1\" data-testid=\"rb-shop-title\">");
env.w(F.e(((v.q !== "") ? v.q : (R.t(v.best) ? R.at(v.t, "bestSellers") : (R.at(v.collection, "title") ?? (v.catName ?? R.at(v.t, "shopTitle")))))));
env.w("</h1>\n        ");
if (((R.at(v.collection, "description") ?? "") !== "")) {
env.w("            <p style=\"margin:6px 0 0;font-size:15px;line-height:1.7;white-space:pre-line\" data-testid=\"rb-collection-description\">");
env.w(F.e(R.at(v.collection, "description")));
env.w("</p>\n        ");
} else {
env.w("            <p style=\"margin:6px 0 0;font-size:15px\">");
env.w(F.e(R.at(v.t, "shopSub")));
env.w("</p>\n        ");
}
env.w("    </div>\n    ");
if ((F.count(v.products) === 0)) {
env.w("        \n        <p style=\"padding:60px 0;text-align:center\" data-testid=\"rb-empty\">");
env.w(F.e((!R.t(v.hasAny) ? R.at(v.t, "noProducts") : ((v.q !== "") ? R.at(v.t, "noMatch") : (R.t(v.best) ? R.at(v.t, "noBest") : (((v.collection ?? null) != null) ? R.at(v.t, "noInCollection") : R.at(v.t, "noInCategory")))))));
env.w("</p>\n    ");
} else {
env.w("        <div class=\"rb-grid\">\n            ");
v.__currentLoopData = v.products;
env.addLoop(v.__currentLoopData);
L1: for (const [, v1] of R.each(v.__currentLoopData)) {
v.p = v1;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w(" ");
env.w(R.s((await env.render("store.ribbon._card", R.m(["p", v.p]), { ...v }))));
env.w(" ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("        </div>\n    ");
}
env.w("</section>\n");
env.stopSection();
env.w("\n");
env.w(R.s((await env.render("store.ribbon.layout", null, { ...v }))));
}
