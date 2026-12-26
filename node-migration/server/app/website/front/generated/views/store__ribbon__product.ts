// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ImageVariants } from '../classes/ImageVariants.js'
import { WebCheckout } from '../classes/WebCheckout.js'
import { StoreWhatsapp } from '../classes/StoreWhatsapp.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.startSection("title", ((R.s(R.at(v.product, "name")) + " — ") + R.s(R.at(v.seo, "brand"))));
env.startSection("content");
v.offers = (R.t(R.at(v.product, "available")) && (F.count((v.upsells ?? R.l())) > 0));
v.gallery = (R.at(v.product, "gallery") ?? R.l());
env.w("<section class=\"rb-screen rb-wrap\" style=\"padding:40px 24px\" data-testid=\"rb-product-page\">\n    <a href=\"");
env.w(F.e(v.base));
env.w("/shop\" style=\"font-size:13px;display:inline-flex;align-items:center;min-height:44px\">");
env.w(F.e(R.at(v.t, "back")));
env.w("</a>\n    <div style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:48px;margin-top:20px;align-items:start\">\n        \n        <div data-testid=\"rb-gallery\">\n            <div style=\"aspect-ratio:1/1;border-radius:var(--rb-r-lg);overflow:hidden;background:var(--rb-soft)\">\n                ");
if (R.t(F.count(v.gallery))) {
env.w("                    ");
v.rbSet = (await ImageVariants.srcset(R.at(v.gallery, 0)));
env.w("                    <img src=\"");
env.w(F.e(R.at(v.gallery, 0)));
env.w("\" ");
if (R.t(v.rbSet)) {
env.w(" srcset=\"");
env.w(F.e(v.rbSet));
env.w("\" sizes=\"(min-width: 1024px) 50vw, 100vw\" ");
}
env.w(" alt=\"");
env.w(F.e(R.at(v.product, "name")));
env.w("\" fetchpriority=\"high\" decoding=\"async\" class=\"rb-pfit\" style=\"width:100%;height:100%;display:block\" data-rb-main data-testid=\"rb-main-image\">\n                ");
} else {
env.w("                    <div class=\"rb-stripes\" style=\"--tint: ");
env.w(F.e(R.at(v.product, "tint")));
env.w("\"></div>\n                ");
}
env.w("            </div>\n            ");
if ((F.count(v.gallery) > 1)) {
env.w("                <div class=\"rb-thumbs\" role=\"group\" aria-label=\"");
env.w(F.e(R.at(v.t, "photos")));
env.w("\" data-rb-thumbs data-testid=\"rb-thumbs\">\n                    ");
v.__currentLoopData = v.gallery;
env.addLoop(v.__currentLoopData);
L1: for (const [k1, v1] of R.each(v.__currentLoopData)) {
v.i = k1;
v.src = v1;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                        <button type=\"button\" class=\"rb-thumb");
env.w(F.e(((v.i === 0) ? " is-on" : "")));
env.w("\" data-src=\"");
env.w(F.e(v.src));
env.w("\" aria-pressed=\"");
env.w(F.e(((v.i === 0) ? "true" : "false")));
env.w("\" aria-label=\"");
env.w(F.e(F.strtr(R.at(v.t, "showPhoto"), R.m([":n", R.add(v.i, 1)], [":total", F.count(v.gallery)]))));
env.w("\" data-testid=\"rb-thumb\" ");
if (R.t((v.rbThumbSet = (await ImageVariants.srcset(v.src))))) {
env.w(" data-srcset=\"");
env.w(F.e(v.rbThumbSet));
env.w("\" ");
}
env.w(">\n                            \n                            <img src=\"");
env.w(F.e(ImageVariants.link(v.src, ImageVariants.THUMB)));
env.w("\" alt=\"\" loading=\"lazy\" decoding=\"async\">\n                        </button>\n                    ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("                </div>\n            ");
}
env.w("        </div>\n        <div style=\"display:flex;flex-direction:column;gap:20px\">\n            <div>\n                ");
if (R.t(R.at(v.product, "category"))) {
env.w("<div class=\"rb-track\" style=\"font-size:12px;--rb-track:.15em\">");
env.w(F.e(R.at(v.product, "category")));
env.w("</div>");
}
env.w("                <h1 style=\"margin:6px 0 0;font-size:30px;font-weight:500\">");
env.w(F.e(R.at(v.product, "name")));
env.w("</h1>\n                <div style=\"font-size:22px;margin-top:8px;font-weight:600\" data-rb-price>");
env.w(F.e(R.at(v.product, "price_text")));
env.w("</div>\n                \n                ");
if ((R.cmp(R.at(v.reviews, "count"), 0) > 0)) {
env.w("                    ");
v.avgText = F.number_format(R.at(v.reviews, "average"), 1);
env.w("                    <a href=\"#rb-reviews\" style=\"display:inline-flex;align-items:center;gap:6px;margin-top:8px;font-size:14px;min-height:32px\" aria-label=\"");
env.w(F.e(F.strtr(R.at(v.t, "ratingOutOf"), R.m([":avg", v.avgText]))));
env.w(" — ");
env.w(F.e(F.strtr(R.at(v.t, "reviewsCount"), R.m([":n", R.at(v.reviews, "count")]))));
env.w("\" data-testid=\"rb-rating-summary\">\n                        <span style=\"color:#b8860b;letter-spacing:2px\" aria-hidden=\"true\">");
env.w(F.e(F.str_repeat("★", R.int(F.round(R.at(v.reviews, "average"))))));
env.w(F.e(F.str_repeat("☆", (5 - R.int(F.round(R.at(v.reviews, "average")))))));
env.w("</span>\n                        <strong dir=\"ltr\">");
env.w(F.e(v.avgText));
env.w("</strong>\n                        <span style=\"color:#555\" dir=\"ltr\">(");
env.w(F.e(R.at(v.reviews, "count")));
env.w(")</span>\n                    </a>\n                ");
}
env.w("            </div>\n            ");
if ((R.at(v.product, "description") !== "")) {
env.w("                <p style=\"margin:0;font-size:15px;line-height:1.7;text-wrap:pretty\">");
env.w(F.e(R.at(v.product, "description")));
env.w("</p>\n            ");
}
env.w("            ");
if (R.t(F.count(R.at(v.product, "sizes")))) {
env.w("                <div>\n                    <div style=\"font-size:13px;margin-bottom:8px\">");
env.w(F.e(R.at(v.t, "size")));
env.w("</div>\n                    <div style=\"display:flex;gap:8px;flex-wrap:wrap\" data-rb-sizes>\n                        ");
v.__currentLoopData = R.at(v.product, "sizes");
env.addLoop(v.__currentLoopData);
L2: for (const [k2, v2] of R.each(v.__currentLoopData)) {
v.i = k2;
v.s = v2;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                            <button type=\"button\" class=\"rb-pill ");
env.w(F.e(((v.i === 0) ? "on" : "")));
env.w("\" data-variant=\"");
env.w(F.e(R.at(v.s, "id")));
env.w("\" data-name=\"");
env.w(F.e(R.at(v.s, "name")));
env.w("\" data-price=\"");
env.w(F.e(R.at(v.s, "price_text")));
env.w("\" data-amount=\"");
env.w(F.e(R.at(v.s, "price")));
env.w("\" style=\"min-width:80px\">");
env.w(F.e(R.at(v.s, "name")));
env.w(" · ");
env.w(F.e(R.at(v.s, "price_text")));
env.w("</button>\n                        ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("                    </div>\n                </div>\n            ");
}
env.w("            ");
if (R.t(v.offers)) {
env.w("                \n                ");
if (R.t((R.at(v.product, "note_on") ?? false))) {
env.w("                    \n                    <div data-testid=\"rb-product-note-box\">\n                        <label for=\"rb-product-note\" style=\"display:block;font-size:13px;margin-bottom:8px\">");
env.w(F.e(R.at(v.t, "productNote")));
env.w("</label>\n                        <textarea id=\"rb-product-note\" class=\"rb-input\" rows=\"3\" dir=\"ltr\" lang=\"en\" maxlength=\"");
env.w(F.e(R.at(v.product, "note_max")));
env.w("\" placeholder=\"");
env.w(F.e(R.at(v.t, "productNotePh")));
env.w("\" data-rb-product-note data-testid=\"rb-product-note\"></textarea>\n                        <p class=\"rb-field-error\" style=\"color:#b91c1c;font-size:12px;margin:6px 0 0\" data-rb-product-note-error data-testid=\"rb-product-note-error\" hidden></p>\n                    </div>\n                ");
}
env.w("                <div class=\"rb-qty\" style=\"align-self:flex-start\">\n                    <button type=\"button\" data-rb-dec aria-label=\"−\">−</button>\n                    <span data-rb-qty>1</span>\n                    <button type=\"button\" data-rb-inc aria-label=\"+\">+</button>\n                </div>\n                ");
env.w(R.s((await env.render("store.ribbon._addons", R.m(["withMoney", false]), { ...v }))));
env.w("                <div data-rb-upsells data-testid=\"rb-upsells\">\n                    <h2 style=\"margin:0 0 8px;font-size:15px;font-weight:500\">");
env.w(F.e(R.at(v.t, "upsellTitle")));
env.w("</h2>\n                    <div class=\"rb-ups\">\n                        ");
v.__currentLoopData = v.upsells;
env.addLoop(v.__currentLoopData);
L3: for (const [, v3] of R.each(v.__currentLoopData)) {
v.u = v3;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                            <div class=\"rb-up\" data-rb-up=\"");
env.w(F.e(R.at(v.u, "id")));
env.w("\" data-qty=\"0\" ");
if (R.t(F.count(R.at(v.u, "sizes")))) {
env.w(" data-needs-variant ");
} else {
env.w(" data-amount=\"");
env.w(F.e(R.at(v.u, "price")));
env.w("\" ");
}
env.w(" ");
if (R.t((R.at(v.u, "gift_card") ?? false))) {
env.w(" data-gift-card ");
}
env.w(" data-testid=\"rb-upsell\">\n                                <button type=\"button\" class=\"rb-up-pick\" data-rb-up-pick aria-pressed=\"false\">\n                                    <span class=\"rb-up-img\">\n                                        ");
if (R.t(R.at(v.u, "image"))) {
env.w("                                            <img src=\"");
env.w(F.e(R.at(v.u, "image")));
env.w("\" alt=\"\" loading=\"lazy\">\n                                        ");
} else {
env.w("                                            <span class=\"rb-stripes\" style=\"display:block;--tint: ");
env.w(F.e(R.at(v.u, "tint")));
env.w("\"></span>\n                                        ");
}
env.w("                                    </span>\n                                    <span style=\"flex:1;min-width:0\">\n                                        <span class=\"rb-up-name\">");
env.w(F.e(R.at(v.u, "name")));
env.w("</span>\n                                        <span class=\"rb-up-price\">");
if (R.t(R.at(v.u, "from"))) {
env.w(F.e(R.at(v.t, "from")));
env.w(" ");
}
env.w(F.e(R.at(v.u, "price_text")));
env.w("</span>\n                                    </span>\n                                    <span class=\"rb-up-tick\" aria-hidden=\"true\"></span>\n                                </button>\n                                ");
if (R.t(F.count(R.at(v.u, "sizes")))) {
env.w("                                    <div class=\"rb-up-sizes\" data-rb-up-sizes hidden>\n                                        ");
v.__currentLoopData = R.at(v.u, "sizes");
env.addLoop(v.__currentLoopData);
L4: for (const [, v4] of R.each(v.__currentLoopData)) {
v.s = v4;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                                            <button type=\"button\" class=\"rb-pill\" data-rb-up-size=\"");
env.w(F.e(R.at(v.s, "id")));
env.w("\" data-amount=\"");
env.w(F.e(R.at(v.s, "price")));
env.w("\" aria-pressed=\"false\">");
env.w(F.e(R.at(v.s, "name")));
env.w(" · ");
env.w(F.e(R.at(v.s, "price_text")));
env.w("</button>\n                                        ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("                                    </div>\n                                    <p class=\"rb-error\" style=\"margin:0 12px 12px\" data-rb-up-need hidden>");
env.w(F.e(R.at(v.t, "upsellChoose")));
env.w("</p>\n                                ");
}
env.w("                                \n                                <div class=\"rb-up-qty\" data-rb-up-qtybox hidden data-testid=\"rb-upsell-qty\">\n                                    <div class=\"rb-qty\" role=\"group\" aria-label=\"");
env.w(F.e(F.strtr(R.at(v.t, "upQty"), R.m([":name", R.at(v.u, "name")]))));
env.w("\">\n                                        <button type=\"button\" data-rb-up-dec aria-label=\"");
env.w(F.e(F.strtr(R.at(v.t, "upDec"), R.m([":name", R.at(v.u, "name")]))));
env.w("\" data-testid=\"rb-upsell-dec\">−</button>\n                                        <span data-rb-up-count aria-live=\"polite\" data-testid=\"rb-upsell-count\">0</span>\n                                        <button type=\"button\" data-rb-up-inc aria-label=\"");
env.w(F.e(F.strtr(R.at(v.t, "upInc"), R.m([":name", R.at(v.u, "name")]))));
env.w("\" data-testid=\"rb-upsell-inc\">+</button>\n                                    </div>\n                                    <span class=\"rb-up-line\" data-rb-up-line data-testid=\"rb-upsell-line\"></span>\n                                </div>\n                                ");
if (R.t((R.at(v.u, "gift_card") ?? false))) {
env.w("                                    \n                                    <div class=\"rb-up-note\" data-rb-up-note-box hidden data-testid=\"rb-upsell-card-note-box\">\n                                        <label for=\"rb-up-note-");
env.w(F.e(R.at(v.u, "id")));
env.w("\" style=\"display:block;font-size:13px;margin-bottom:8px\">");
env.w(F.e(R.at(v.t, "giftCardMessage")));
env.w("</label>\n                                        <textarea id=\"rb-up-note-");
env.w(F.e(R.at(v.u, "id")));
env.w("\" class=\"rb-input\" rows=\"3\" maxlength=\"");
env.w(F.e(R.at(v.product, "card_max")));
env.w("\" data-rb-up-note data-testid=\"rb-upsell-card-note\"></textarea>\n                                    </div>\n                                ");
}
env.w("                            </div>\n                        ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("                    </div>\n                </div>\n                \n                <p class=\"rb-up-total\" data-rb-up-total hidden data-testid=\"rb-upsell-total\"><span>");
env.w(F.e(R.at(v.t, "upTotal")));
env.w("</span> <strong data-rb-up-total-text></strong></p>\n                <p class=\"rb-error\" data-rb-add-refused role=\"alert\" hidden data-testid=\"rb-add-refused\" style=\"margin:0\"></p>\n                <button type=\"button\" class=\"rb-btn\" style=\"width:100%;height:48px\" data-rb-add data-testid=\"rb-add\">");
env.w(F.e(R.at(v.t, "add")));
env.w("</button>\n            ");
} else if (R.t(R.at(v.product, "available"))) {
env.w("                ");
if (R.t(R.at(v.product, "gift_card"))) {
env.w("                    \n                    <div data-testid=\"rb-card-note-box\">\n                        <label for=\"rb-card-note\" style=\"display:block;font-size:13px;margin-bottom:8px\">");
env.w(F.e(R.at(v.t, "giftCardMessage")));
env.w("</label>\n                        <textarea id=\"rb-card-note\" class=\"rb-input\" rows=\"4\" maxlength=\"");
env.w(F.e(R.at(v.product, "card_max")));
env.w("\" data-rb-card-note data-testid=\"rb-card-note\"></textarea>\n                    </div>\n                ");
}
env.w("                ");
if (R.t((R.at(v.product, "note_on") ?? false))) {
env.w("                    \n                    <div data-testid=\"rb-product-note-box\">\n                        <label for=\"rb-product-note\" style=\"display:block;font-size:13px;margin-bottom:8px\">");
env.w(F.e(R.at(v.t, "productNote")));
env.w("</label>\n                        <textarea id=\"rb-product-note\" class=\"rb-input\" rows=\"3\" dir=\"ltr\" lang=\"en\" maxlength=\"");
env.w(F.e(R.at(v.product, "note_max")));
env.w("\" placeholder=\"");
env.w(F.e(R.at(v.t, "productNotePh")));
env.w("\" data-rb-product-note data-testid=\"rb-product-note\"></textarea>\n                        <p class=\"rb-field-error\" style=\"color:#b91c1c;font-size:12px;margin:6px 0 0\" data-rb-product-note-error data-testid=\"rb-product-note-error\" hidden></p>\n                    </div>\n                ");
}
env.w("                ");
env.w(R.s((await env.render("store.ribbon._addons", R.m(["withMoney", true]), { ...v }))));
env.w("                <div style=\"display:flex;gap:12px;align-items:center;flex-wrap:wrap\">\n                    <div class=\"rb-qty\">\n                        <button type=\"button\" data-rb-dec aria-label=\"−\">−</button>\n                        <span data-rb-qty>1</span>\n                        <button type=\"button\" data-rb-inc aria-label=\"+\">+</button>\n                    </div>\n                    <button type=\"button\" class=\"rb-btn\" style=\"flex:1;min-width:200px;height:48px\" data-rb-add data-testid=\"rb-add\">");
env.w(F.e(R.at(v.t, "add")));
env.w("</button>\n                </div>\n            ");
} else {
env.w("                <div style=\"border:1px solid var(--rb-line);border-radius:var(--rb-r);background:#fff;padding:14px;font-size:14px\" data-testid=\"rb-soldout\">");
if (R.t((R.at(v.product, "sold_out") ?? false))) {
env.w("<strong data-testid=\"rb-soldout-manual\">");
env.w(F.e(R.at(v.t, "soldOutTag")));
env.w("</strong> — ");
env.w(F.e(R.at(v.t, "notOrderable")));
} else {
env.w(F.e(R.at(v.t, "soldOut")));
}
env.w("</div>\n            ");
}
env.w("            \n            ");
if ((v.imageNote !== "")) {
env.w("                <p class=\"rb-note\" data-testid=\"rb-image-note\">");
env.w(F.e(v.imageNote));
env.w("</p>\n            ");
}
env.w("            ");
if ((R.t((v.showDeliveryNote ?? true)) && (v.deliveryNote !== ""))) {
env.w("                <div style=\"font-size:13px;line-height:1.8\" data-testid=\"rb-delivery-note\">");
env.w(F.e(v.deliveryNote));
env.w("</div>\n            ");
}
env.w("        </div>\n    </div>\n    \n    ");
if ((R.cmp(R.at(v.reviews, "count"), 0) > 0)) {
env.w("        <div id=\"rb-reviews\" style=\"margin-top:56px;scroll-margin-top:96px\" data-testid=\"rb-product-reviews\">\n            <div class=\"rb-section-head\"><h2 class=\"rb-h2\">");
env.w(F.e(R.at(v.t, "productReviews")));
env.w("</h2></div>\n            <div style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:24px;align-items:start\">\n                <div class=\"rb-box\" data-testid=\"rb-reviews-summary\">\n                    <div style=\"display:flex;align-items:baseline;gap:8px\">\n                        <strong style=\"font-size:34px;font-weight:600\" dir=\"ltr\" data-testid=\"rb-reviews-average\">");
env.w(F.e(F.number_format(R.at(v.reviews, "average"), 1)));
env.w("</strong>\n                        <span style=\"color:#b8860b;letter-spacing:2px\" aria-hidden=\"true\">");
env.w(F.e(F.str_repeat("★", R.int(F.round(R.at(v.reviews, "average"))))));
env.w(F.e(F.str_repeat("☆", (5 - R.int(F.round(R.at(v.reviews, "average")))))));
env.w("</span>\n                    </div>\n                    <div style=\"font-size:13px;color:#555;margin-top:4px\" data-testid=\"rb-reviews-count\">");
env.w(F.e(F.strtr(R.at(v.t, "reviewsCount"), R.m([":n", R.at(v.reviews, "count")]))));
env.w("</div>\n                    <div style=\"margin-top:14px;display:flex;flex-direction:column;gap:6px\">\n                        ");
v.__currentLoopData = R.at(v.reviews, "distribution");
env.addLoop(v.__currentLoopData);
L5: for (const [k5, v5] of R.each(v.__currentLoopData)) {
v.stars = k5;
v.n = v5;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                            <div style=\"display:flex;align-items:center;gap:8px;font-size:13px\" aria-label=\"");
env.w(F.e(F.strtr(R.at(v.t, "starsLabel"), R.m([":n", v.stars]))));
env.w(": ");
env.w(F.e(v.n));
env.w("\" data-testid=\"rb-reviews-bar-");
env.w(F.e(v.stars));
env.w("\">\n                                <span style=\"width:28px\" dir=\"ltr\">");
env.w(F.e(v.stars));
env.w(" ★</span>\n                                <span style=\"flex:1;height:8px;border-radius:999px;background:var(--rb-soft);overflow:hidden\">\n                                    <span style=\"display:block;height:100%;width:");
env.w(F.e((R.t(R.at(v.reviews, "count")) ? F.round(R.div((R.num(v.n) * 100), R.num(R.at(v.reviews, "count")))) : 0)));
env.w("%;background:var(--rb-olive)\"></span>\n                                </span>\n                                <span style=\"width:28px;text-align:end\" dir=\"ltr\">");
env.w(F.e(v.n));
env.w("</span>\n                            </div>\n                        ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("                    </div>\n                </div>\n                <div style=\"display:flex;flex-direction:column;gap:16px\">\n                    ");
v.__currentLoopData = R.at(v.reviews, "list");
env.addLoop(v.__currentLoopData);
L6: for (const [, v6] of R.each(v.__currentLoopData)) {
v.r = v6;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                        <div class=\"rb-box\" data-testid=\"rb-review\">\n                            <div style=\"display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap\">\n                                <span style=\"color:#b8860b;letter-spacing:2px;font-size:13px\" aria-label=\"");
env.w(F.e(F.strtr(R.at(v.t, "starsLabel"), R.m([":n", R.at(v.r, "rating")]))));
env.w("\">");
env.w(F.e(F.str_repeat("★", R.at(v.r, "rating"))));
env.w(F.e(F.str_repeat("☆", (5 - R.num(R.at(v.r, "rating"))))));
env.w("</span>\n                                ");
if (R.t(R.at(v.r, "date"))) {
env.w("<span style=\"font-size:12px;color:#777\" dir=\"ltr\">");
env.w(F.e(R.at(v.r, "date")));
env.w("</span>");
}
env.w("                            </div>\n                            <p style=\"margin:10px 0;font-size:15px;line-height:1.7;white-space:pre-line\">");
env.w(F.e(R.at(v.r, "comment")));
env.w("</p>\n                            <div style=\"font-size:13px;color:#555;display:flex;gap:8px;align-items:center;flex-wrap:wrap\">\n                                <span>");
env.w(F.e(R.at(v.r, "name")));
env.w("</span>\n                                ");
if (R.t(R.at(v.r, "verified"))) {
env.w("                                    <span style=\"color:var(--rb-olive);font-weight:600\" data-testid=\"rb-review-verified\">✓ ");
env.w(F.e(R.at(v.t, "verifiedPurchase")));
env.w("</span>\n                                ");
}
env.w("                            </div>\n                            ");
if (R.t(R.at(v.r, "reply"))) {
env.w("                                <div style=\"margin-top:12px;padding:12px 14px;border-radius:var(--rb-r);background:var(--rb-soft);font-size:14px;line-height:1.7\" data-testid=\"rb-review-reply\">\n                                    <div style=\"font-size:12px;font-weight:600;margin-bottom:4px\">");
env.w(F.e(R.at(v.t, "storeReply")));
if (R.t(R.at(R.at(v.r, "reply"), "date"))) {
env.w(" <span style=\"font-weight:400;color:#777\" dir=\"ltr\">· ");
env.w(F.e(R.at(R.at(v.r, "reply"), "date")));
env.w("</span>");
}
env.w("</div>\n                                    <div style=\"white-space:pre-line\">");
env.w(F.e(R.at(R.at(v.r, "reply"), "text")));
env.w("</div>\n                                </div>\n                            ");
}
env.w("                        </div>\n                    ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("                </div>\n            </div>\n        </div>\n    ");
}
env.w("</section>\n");
env.stopSection();
env.startSection("scripts");
if ((F.count(v.gallery) > 1)) {
env.w("<style>\n    .rb-thumbs { display: flex; gap: 10px; margin-top: 12px; overflow-x: auto; padding: 2px; -webkit-overflow-scrolling: touch; scrollbar-width: none; }\n    .rb-thumbs::-webkit-scrollbar { display: none; }\n    .rb-thumb { flex: none; width: 72px; height: 72px; padding: 0; border: 1px solid var(--rb-border); border-radius: var(--rb-r-sm); overflow: hidden; background: var(--rb-soft); cursor: pointer; opacity: .75; }\n    .rb-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }\n    .rb-thumb.is-on { border-color: var(--rb-olive); box-shadow: inset 0 0 0 1px var(--rb-olive); opacity: 1; }\n    .rb-thumb:focus-visible { outline: 2px solid var(--rb-olive); outline-offset: 2px; }\n    @media (max-width: 1023px) { .rb-thumb { width: 60px; height: 60px; } }\n</style>\n<script>");
env.w(R.s(F.file_get_contents(F.resource_path("js/store/ribbon-gallery.js"))));
env.w("</script>\n<script>RBGallery.mount(document.querySelector('[data-rb-thumbs]'), document.querySelector('[data-rb-main]'));</script>\n");
}
if (R.t(R.at(v.product, "gift_card"))) {
env.w("<script>");
env.w(R.s(F.file_get_contents(F.resource_path("js/store/ribbon-card-note.js"))));
env.w("</script>\n");
}
if (R.t((R.at(v.product, "note_on") ?? false))) {
env.w("<script>");
env.w(R.s(F.file_get_contents(F.resource_path("js/store/ribbon-notes.js"))));
env.w("</script>\n");
}
if (R.t(v.offers)) {
env.w("<style>\n    .rb-ups { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; }\n    .rb-up { border: 1px solid var(--rb-border); border-radius: var(--rb-r); background: #fff; }\n    .rb-up.on { border-color: var(--rb-olive); box-shadow: inset 0 0 0 1px var(--rb-olive); }\n    .rb-up-pick { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 72px; padding: 8px 12px; border: 0; background: transparent; color: #000; cursor: pointer; text-align: start; font: inherit; }\n    .rb-up-img { width: 56px; height: 56px; flex: none; border-radius: var(--rb-r-sm); overflow: hidden; background: var(--rb-soft); }\n    .rb-up-img img, .rb-up-img .rb-stripes { width: 100%; height: 100%; object-fit: cover; display: block; }\n    .rb-up-name { display: block; font-size: 14px; line-height: 1.4; overflow-wrap: anywhere; }\n    .rb-up-price { display: block; font-size: 13px; font-weight: 600; margin-top: 2px; }\n    .rb-up-tick { width: 22px; height: 22px; flex: none; border: 1.5px solid var(--rb-border); border-radius: 50%; }\n    .rb-up.on .rb-up-tick { border-color: var(--rb-olive); background: var(--rb-olive) radial-gradient(circle, #fff 0 3px, transparent 4px); }\n    .rb-up-sizes { display: flex; gap: 8px; flex-wrap: wrap; padding: 0 12px 12px; }\n    .rb-up-sizes .rb-pill { min-height: 44px; }\n    /* و`display` أعلاه يغلب `hidden` لولا هذا — فتظهر المقاساتُ قبل الاختيار */\n    .rb-up-sizes[hidden], .rb-up [data-rb-up-need][hidden], .rb-up-note[hidden] { display: none; }\n    .rb-up-note { padding: 0 12px 12px; }\n    /* عدّادُ الإضافة — أزرارٌ تُلمس بالإصبع (٤٤ بكسل)، وسطرُ مجموعها إلى جانبه */\n    .rb-up-qty { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 0 12px 12px; }\n    .rb-up-qty .rb-qty button { width: 44px; height: 44px; }\n    .rb-up-qty .rb-qty button[disabled] { opacity: .35; cursor: not-allowed; }\n    .rb-up-line { font-size: 13px; color: #4b4a3a; overflow-wrap: anywhere; }\n    .rb-up-qty[hidden], .rb-up-total[hidden], [data-rb-add-refused][hidden] { display: none; }\n    .rb-up-total { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin: 0; font-size: 15px; border-top: 1px solid var(--rb-line); padding-top: 12px; }\n    .rb-up-total strong { font-size: 18px; font-weight: 600; }\n</style>\n<script>");
env.w(R.s(F.file_get_contents(F.resource_path("js/store/ribbon-upsells.js"))));
env.w("</script>\n");
}
env.w("<script>\n(function () {\n    var id = ");
env.w(F.e(R.int(R.at(v.product, "id"))));
env.w(", variant = null, qty = 1, amount = ");
env.w(F.e(R.num(R.at(v.product, "price"))));
env.w(";\n    // والمجموعُ يُعاد رسمُه مع كمّيّة الصنف ومقاسه — يملؤه عدّادُ «أضف مع طلبك» إن كان\n    var ups = null;\n    /*\n        و«إضافات اختيارية» — إضافاتُ الصنف نفسِه تُحمل على بنده (`ribbon-addons.js`).\n        و«إجمالي البند» يُعاد رسمُه مع كمّيّة الصنف ومقاسه كذلك، ومجموعُ «أضف مع\n        طلبك» يحملها فوقه (`extra`).\n    */\n");
if (R.t(F.count((v.addons ?? R.l())))) {
env.w("    var addons = RBAddons.mount(document.querySelector('[data-rb-addons]'), {\n        mainAmount: function () { return amount; },\n        mainQty: function () { return qty; },\n        format: RBUpsells.money(");
env.w(R.s(F.json_encode(v.money, 15, 512)));
env.w("),\n        total: document.querySelector('[data-rb-line-total]'),\n        max: ");
env.w(F.e(WebCheckout.MAX_ADDON_QTY));
env.w(",\n        changed: function () { if (ups) ups.repaint(); },\n    });\n");
} else {
env.w("    // صنفٌ بلا إضافاتٍ مفتوحةٍ للموقع — صفحتُه كما كانت، ولا سكربتَ يُحمَّل له\n    var addons = null;\n");
}
env.w("    function chosenAddons() { return addons ? addons.chosen() : []; }\n    var sizes = document.querySelector('[data-rb-sizes]');\n    if (sizes) {\n        var first = sizes.querySelector('button'); variant = first ? +first.dataset.variant : null;\n        if (first) amount = +first.dataset.amount;\n        sizes.addEventListener('click', function (e) {\n            var b = e.target.closest('button'); if (!b) return;\n            sizes.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });\n            b.classList.add('on'); variant = +b.dataset.variant; amount = +b.dataset.amount;\n            document.querySelector('[data-rb-price]').textContent = b.dataset.price;\n            if (addons) addons.repaint();\n            if (ups) ups.repaint();\n            // ورسالةُ واتساب تحمل الخيارَ الذي اختاره — لا الأوّلَ المختارَ سلفًا (`StoreWhatsapp::product`)\n            var wa = document.querySelector('[data-rb-wa-sized]');\n            if (wa) wa.href = wa.dataset.rbWaSized.replace(");
env.w(R.s(F.json_encode(StoreWhatsapp.OPTION, 15, 512)));
env.w(", encodeURIComponent(b.dataset.name));\n        });\n    }\n    var q = document.querySelector('[data-rb-qty]');\n    var dec = document.querySelector('[data-rb-dec]'), inc = document.querySelector('[data-rb-inc]'), add = document.querySelector('[data-rb-add]');\n    if (dec) dec.addEventListener('click', function () { qty = Math.max(1, qty - 1); q.textContent = qty; if (addons) addons.repaint(); if (ups) ups.repaint(); });\n    if (inc) inc.addEventListener('click', function () { qty = Math.min(RB.limits.qty, qty + 1); q.textContent = qty; if (addons) addons.repaint(); if (ups) ups.repaint(); });\n    // وإضافةٌ رُدّت كلُّها يُقال سببُها في الشريط — والسلّةُ كما كانت (`RB.addMany`)\n    function refused(r) { RB.toast(r.message || ''); }\n");
if (R.t((R.at(v.product, "note_on") ?? false))) {
env.w("    // ملاحظةُ المنتج: `''` بلا ملاحظة، و`null` نصٌّ مردودٌ لا يدخل السلّة (`ribbon-notes.js`)\n    var pnote = RBNotes.mount(document.querySelector('[data-rb-product-note]'), document.querySelector('[data-rb-product-note-error]'), ");
env.w(R.s(F.json_encode(R.at(v.t, "noteEnglishOnly"), 15, 512)));
env.w(", ");
env.w(F.e(R.int(R.at(v.product, "note_max"))));
env.w(");\n");
} else {
env.w("    var pnote = null;\n");
}
if (R.t(v.offers)) {
env.w("    // الصنفُ بمقاسه وكمّيّته، ومعه ما اختير من الإضافات بكمّيّاتها — في ضغطةٍ واحدة\n    var refusedBox = document.querySelector('[data-rb-add-refused]');\n    if (add) ups = RBUpsells.mount(document.querySelector('[data-rb-upsells]'), {\n        button: add,\n        main: function () {\n            var text = pnote ? pnote.take() : '';\n            if (text === null) return null;\n            var line = { id: id, variant_id: variant, qty: qty };\n            if (text) line.note = text;\n            // وإضافاتُه على بنده هو — لا بنودٌ مستقلّة\n            var picked = chosenAddons();\n            if (picked.length) line.addons = picked;\n\n            return line;\n        },\n        // وما اختير من إضافات الصنف داخل المجموع — مرّةً للبند كلِّه\n        extra: function () { return addons ? addons.total() : 0; },\n        mainQty: function () { return qty; },\n        mainAmount: function () { return amount; },\n        format: RBUpsells.money(");
env.w(R.s(F.json_encode(v.money, 15, 512)));
env.w("),\n        total: document.querySelector('[data-rb-up-total]'),\n        max: RB.limits.qty,\n        // كلُّها أو لا شيء — والسببُ تحت الزرّ إن رُدّت\n        addAll: function (lines) {\n            var r = RB.addMany(lines);\n            if (refusedBox) { refusedBox.hidden = r.ok; refusedBox.textContent = r.ok ? '' : r.message; }\n\n            return r;\n        },\n        refused: function () {},\n        done: function () {\n            if (pnote) pnote.clear();\n            if (addons) addons.clear();\n            add.textContent = ");
env.w(R.s(F.json_encode(R.at(v.t, "added"), 15, 512)));
env.w("; RB.toast(");
env.w(R.s(F.json_encode(R.at(v.t, "added"), 15, 512)));
env.w(");\n            setTimeout(function () { add.textContent = ");
env.w(R.s(F.json_encode(R.at(v.t, "add"), 15, 512)));
env.w("; }, 1500);\n        },\n        /*\n            والتنبيهُ عند البطاقة لا في الشريط العائم: الشريطُ سطرٌ قصير،\n            وجملةٌ بطولها تنقصّ فيه على الجوّال. فتُقال حيث يُختار المقاس،\n            وتُساق الصفحةُ إليها.\n        */\n        missing: function (cards) { cards[0].scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },\n    });\n");
} else if (R.t(R.at(v.product, "gift_card"))) {
env.w("    // والنصُّ اختياريّ يُحفظ مع بنده — وكرتٌ بلا رسالةٍ يدخل السلّة كما هو\n    var note = RBCardNote.mount(document.querySelector('[data-rb-card-note]'));\n    if (add) add.addEventListener('click', function () {\n        var text = note.take();\n        var r = text ? RB.add(id, variant, qty, text) : RB.add(id, variant, qty);\n        if (!r.ok) { refused(r); return; }\n        add.textContent = ");
env.w(R.s(F.json_encode(R.at(v.t, "added"), 15, 512)));
env.w("; RB.toast(");
env.w(R.s(F.json_encode(R.at(v.t, "added"), 15, 512)));
env.w(");\n        setTimeout(function () { add.textContent = ");
env.w(R.s(F.json_encode(R.at(v.t, "add"), 15, 512)));
env.w("; }, 1500);\n    });\n");
} else {
env.w("    if (add) add.addEventListener('click', function () {\n        var text = pnote ? pnote.take() : '';\n        if (text === null) return;\n        var r = RB.add(id, variant, qty, text || null, chosenAddons());\n        if (!r.ok) { refused(r); return; }\n        if (pnote) pnote.clear();\n        if (addons) addons.clear();\n        add.textContent = ");
env.w(R.s(F.json_encode(R.at(v.t, "added"), 15, 512)));
env.w("; RB.toast(");
env.w(R.s(F.json_encode(R.at(v.t, "added"), 15, 512)));
env.w(");\n        setTimeout(function () { add.textContent = ");
env.w(R.s(F.json_encode(R.at(v.t, "add"), 15, 512)));
env.w("; }, 1500);\n    });\n");
}
env.w("})();\n</script>\n");
env.stopSection();
env.w("\n");
env.w(R.s((await env.render("store.ribbon.layout", null, { ...v }))));
}
