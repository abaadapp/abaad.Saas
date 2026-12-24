// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { FlowerOrder } from '../classes/FlowerOrder.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.startSection("title", ((R.s(R.at(v.t, "checkoutTitle")) + " — ") + R.s(R.at(v.seo, "brand"))));
env.startSection("content");
env.w("<section class=\"rb-screen rb-wrap\" style=\"padding:40px 24px\" data-testid=\"rb-checkout-page\">\n    <h1 class=\"rb-h1\" style=\"margin-bottom:28px\">");
env.w(F.e(R.at(v.t, "checkoutTitle")));
env.w("</h1>\n    ");
if (!R.t(v.accepts)) {
env.w("        \n        <div class=\"rb-box\" data-testid=\"rb-closed\" role=\"status\" style=\"white-space:pre-line\">");
env.w(F.e(v.closedSays));
env.w("</div>\n    ");
} else {
env.w("    \n    ");
v.en = (R.t((v.englishOnly ?? false)) ? "dir=\"ltr\" lang=\"en\"" : "");
v.rbFulfil = (F.in_array(FlowerOrder.DELIVERY, v.fulfilments, true) ? FlowerOrder.DELIVERY : (R.at(v.fulfilments, 0) ?? FlowerOrder.DELIVERY));
env.w("    <form data-rb-form novalidate style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:48px;align-items:start\">\n        <div style=\"display:flex;flex-direction:column;gap:36px;min-width:0\">\n            ");
v.shows = (($f: any): any => ((R.at(v.fields, $f) ?? "optional") !== "off"));
v.req = (($f: any): any => ((R.at(v.fields, $f) ?? "optional") === "required"));
v.star = (($f: any): any => (R.t(v.req($f)) ? " *" : ""));
v.need = (($f: any): any => (R.t(v.req($f)) ? "aria-required=\"true\"" : ""));
env.w("            ");
v.step = (($n: any, $title: any): any => (((("<h2 style=\"margin:0 0 14px;font-size:17px;font-weight:500;display:flex;align-items:center;gap:10px\"><span style=\"width:24px;height:24px;border-radius:50%;background:var(--rb-olive);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:12px\">" + R.s($n)) + "</span>") + F.e($title)) + "</h2>"));
env.w("            <div>\n                ");
env.w(R.s(v.step(1, R.at(v.t, "s1"))));
env.w("\n                <div style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px\">\n                    \n                    <div><input class=\"rb-input\" name=\"name\" ");
env.w(R.s(v.en));
env.w(" placeholder=\"");
env.w(F.e(R.at(v.t, "fName")));
env.w(" *\" aria-label=\"");
env.w(F.e(R.at(v.t, "fName")));
env.w("\" aria-required=\"true\"><div class=\"rb-error\" data-err=\"name\"></div></div>\n                    <div><input class=\"rb-input\" name=\"phone\" dir=\"ltr\" placeholder=\"");
env.w(F.e(R.at(v.t, "fPhone")));
env.w(" *\" aria-label=\"");
env.w(F.e(R.at(v.t, "fPhone")));
env.w("\" aria-required=\"true\"><div class=\"rb-error\" data-err=\"phone\"></div></div>\n                </div>\n            </div>\n            <div>\n                ");
env.w(R.s(v.step(2, R.at(v.t, "s2"))));
env.w("\n                \n                ");
if ((F.count(v.fulfilments) > 1)) {
env.w("                    <div style=\"display:flex;gap:8px;margin-bottom:14px\" data-rb-fulfil>\n                        <button type=\"button\" class=\"rb-pill");
env.w(F.e(((v.rbFulfil === "delivery") ? " on" : "")));
env.w("\" data-v=\"delivery\" aria-pressed=\"");
env.w(F.e(((v.rbFulfil === "delivery") ? "true" : "false")));
env.w("\" style=\"flex:1;height:46px\" data-testid=\"rb-fulfil-delivery\">");
env.w(F.e(R.at(v.t, "delivery")));
env.w("</button>\n                        <button type=\"button\" class=\"rb-pill");
env.w(F.e(((v.rbFulfil === "pickup") ? " on" : "")));
env.w("\" data-v=\"pickup\" aria-pressed=\"");
env.w(F.e(((v.rbFulfil === "pickup") ? "true" : "false")));
env.w("\" style=\"flex:1;height:46px\" data-testid=\"rb-fulfil-pickup\">");
env.w(F.e(R.at(v.t, "pickup")));
env.w("</button>\n                    </div>\n                ");
}
env.w("                <div data-rb-delivery style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px\">\n                    \n                    ");
if (((v.deliveryAreaNote ?? "") !== "")) {
env.w("                        <p class=\"rb-note\" data-testid=\"rb-delivery-area-note\" style=\"grid-column:1/-1;margin:0\">");
env.w(F.e(v.deliveryAreaNote));
env.w("</p>\n                    ");
}
env.w("                    ");
if (R.t(v.shows("area"))) {
env.w("                        <div>\n                            ");
if (R.t(F.count(R.at(v.delivery, "areas")))) {
env.w("                                <select class=\"rb-input\" name=\"area\" aria-label=\"");
env.w(F.e(R.at(v.t, "fArea")));
env.w("\" ");
env.w(R.s(v.need("area")));
env.w(">\n                                    <option value=\"\">");
env.w(F.e(R.at(v.t, "fArea")));
env.w(F.e(v.star("area")));
env.w("</option>\n                                    ");
v.__currentLoopData = R.at(v.delivery, "areas");
env.addLoop(v.__currentLoopData);
L1: for (const [, v1] of R.each(v.__currentLoopData)) {
v.a = v1;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("<option value=\"");
env.w((await F.e(v.a)));
env.w("\">");
env.w((await F.e(v.a)));
env.w("</option>");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("                                </select>\n                            ");
} else {
env.w("                                <input class=\"rb-input\" name=\"area\" placeholder=\"");
env.w(F.e(R.at(v.t, "fArea")));
env.w(F.e(v.star("area")));
env.w("\" aria-label=\"");
env.w(F.e(R.at(v.t, "fArea")));
env.w("\" ");
env.w(R.s(v.need("area")));
env.w(">\n                            ");
}
env.w("                            <div class=\"rb-error\" data-err=\"area\"></div>\n                        </div>\n                    ");
}
env.w("                    ");
if (R.t(v.shows("address"))) {
env.w("                        <div><input class=\"rb-input\" name=\"address\" ");
env.w(R.s(v.en));
env.w(" placeholder=\"");
env.w(F.e(R.at(v.t, "fAddress")));
env.w(F.e(v.star("address")));
env.w("\" aria-label=\"");
env.w(F.e(R.at(v.t, "fAddress")));
env.w("\" ");
env.w(R.s(v.need("address")));
env.w("><div class=\"rb-error\" data-err=\"address\"></div></div>\n                    ");
}
env.w("                </div>\n                <div data-rb-pickup style=\"display:none;border:1px solid var(--rb-line);border-radius:var(--rb-r);background:#fff;padding:14px;font-size:14px;line-height:1.7\">");
env.w(F.e(R.at(v.t, "pickupAddr")));
if ((R.at(v.identity, "address") !== "")) {
env.w(" — ");
env.w(F.e(R.at(v.identity, "address")));
}
env.w(" ");
if ((v.hours !== "")) {
env.w(" · ");
env.w(F.e(v.hours));
}
env.w("</div>\n                \n                ");
if (!!R.t(v.pickupBranches)) {
env.w("                    <div data-rb-pickup-branch style=\"display:none;margin-top:10px\">\n                        <select class=\"rb-input\" name=\"pickup_branch\" aria-label=\"");
env.w(F.e(R.at(v.t, "pickupBranch")));
env.w("\" data-testid=\"rb-pickup-branch\" required>\n                            <option value=\"\">");
env.w(F.e(R.at(v.t, "pickupBranchChoose")));
env.w("</option>\n                            ");
v.__currentLoopData = v.pickupBranches;
env.addLoop(v.__currentLoopData);
L2: for (const [, v2] of R.each(v.__currentLoopData)) {
v.b = v2;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                                <option value=\"");
env.w(F.e(R.at(v.b, "id")));
env.w("\">");
env.w(F.e(R.at(v.b, "name")));
if (R.t(R.at(v.b, "address"))) {
env.w(" — ");
env.w(F.e(R.at(v.b, "address")));
}
env.w("</option>\n                            ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("                        </select>\n                        <div class=\"rb-error\" data-err=\"pickup_branch\"></div>\n                    </div>\n                ");
}
env.w("                ");
if ((v.schedule != null)) {
env.w("                    \n                    <div style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-top:12px\" data-testid=\"rb-schedule\">\n                        <div>\n                            <label for=\"rb-day\" style=\"font-size:13px\">");
env.w(F.e(R.at(v.t, "date")));
env.w(" *</label>\n                            <select id=\"rb-day\" class=\"rb-input\" name=\"date\" data-rb-day aria-required=\"true\" style=\"margin-top:6px\"><option value=\"\">");
env.w(F.e(R.at(v.t, "pickDay")));
env.w("</option></select>\n                            <div class=\"rb-error\" data-err=\"date\"></div>\n                        </div>\n                        <div>\n                            <label for=\"rb-slot\" style=\"font-size:13px\">");
env.w(F.e(R.at(v.t, "slot")));
env.w(" *</label>\n                            <select id=\"rb-slot\" class=\"rb-input\" name=\"slot\" data-rb-slot aria-required=\"true\" disabled style=\"margin-top:6px\"><option value=\"\">");
env.w(F.e(R.at(v.t, "pickSlot")));
env.w("</option></select>\n                            <div class=\"rb-error\" data-err=\"slot\"></div>\n                        </div>\n                        \n                        <p class=\"rb-note\" data-rb-no-days hidden data-testid=\"rb-no-days\" ");
if (F.filled((v.noDeliverySays ?? null))) {
env.w(" data-delivery=\"");
env.w(F.e(v.noDeliverySays));
env.w("\" ");
}
env.w(" style=\"grid-column:1/-1;margin:0;white-space:pre-line\">");
env.w(F.e(R.at(v.t, "noDays")));
env.w("</p>\n                    </div>\n                ");
} else if ((R.t(v.shows("date")) || (R.t(v.shows("slot")) && R.t(F.count(R.at(v.delivery, "slots")))))) {
env.w("                    <div style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-top:12px\">\n                        ");
if (R.t(v.shows("date"))) {
env.w("                            <div>\n                                <label for=\"rb-date\" style=\"font-size:13px\">");
env.w(F.e(R.at(v.t, "date")));
env.w(F.e(v.star("date")));
env.w("</label>\n                                <input id=\"rb-date\" class=\"rb-input\" type=\"date\" name=\"date\" min=\"");
env.w(F.e(v.minDate));
env.w("\" max=\"");
env.w(F.e(v.maxDate));
env.w("\" aria-label=\"");
env.w(F.e(R.at(v.t, "date")));
env.w("\" ");
env.w(R.s(v.need("date")));
env.w(" style=\"margin-top:6px\">\n                                <div class=\"rb-error\" data-err=\"date\"></div>\n                            </div>\n                        ");
}
env.w("                        ");
if ((R.t(v.shows("slot")) && R.t(F.count(R.at(v.delivery, "slots"))))) {
env.w("                            <div>\n                                <label for=\"rb-slot\" style=\"font-size:13px\">");
env.w(F.e(R.at(v.t, "slot")));
env.w(F.e(v.star("slot")));
env.w("</label>\n                                <select id=\"rb-slot\" class=\"rb-input\" name=\"slot\" aria-label=\"");
env.w(F.e(R.at(v.t, "slot")));
env.w("\" ");
env.w(R.s(v.need("slot")));
env.w(" style=\"margin-top:6px\">\n                                    ");
if (!R.t(v.req("slot"))) {
env.w("<option value=\"\">—</option>");
}
env.w("                                    ");
v.__currentLoopData = R.at(v.delivery, "slots");
env.addLoop(v.__currentLoopData);
L3: for (const [, v3] of R.each(v.__currentLoopData)) {
v.s = v3;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("<option value=\"");
env.w(F.e(v.s));
env.w("\">");
env.w(F.e(v.s));
env.w("</option>");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("                                </select>\n                                <div class=\"rb-error\" data-err=\"slot\"></div>\n                            </div>\n                        ");
}
env.w("                    </div>\n                ");
}
env.w("            </div>\n            \n            ");
v.giftOn = R.t((R.at(v.giftOrder, "on") ?? false));
v.recipInGift = (R.t(v.giftOn) && !R.t(v.req("recipient")));
v.hasRecipient = (R.t(v.shows("recipient")) || R.t(v.giftOn));
v.hasCard = !R.t(R.at(v.giftCard, "as_product"));
v.payStep = R.add(R.add(3, (R.t(v.hasRecipient) ? 1 : 0)), (R.t(v.hasCard) ? 1 : 0));
env.w("            ");
if (R.t(v.hasRecipient)) {
env.w("            <div data-testid=\"rb-recipient-section\">\n                ");
env.w(R.s(v.step(3, R.at(v.t, "s3"))));
env.w("\n\n                \n                ");
if ((R.t(v.shows("recipient")) && !R.t(v.recipInGift))) {
env.w("                    \n                    ");
if (!R.t(v.req("recipient"))) {
env.w("                        <label style=\"display:flex;align-items:center;gap:10px;cursor:pointer;font-size:14px;margin-bottom:12px\">\n                            <input type=\"checkbox\" data-rb-forother style=\"width:18px;height:18px;accent-color:var(--rb-olive)\">\n                            <span>");
env.w(F.e(R.at(v.t, "forOther")));
env.w("</span>\n                        </label>\n                    ");
}
env.w("                    <div data-rb-recipient style=\"display:");
env.w(F.e((R.t(v.req("recipient")) ? "grid" : "none")));
env.w(";grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:16px\">\n                        <div><input class=\"rb-input\" name=\"recipient_name\" ");
env.w(R.s(v.en));
env.w(" placeholder=\"");
env.w(F.e(R.at(v.t, "fRecipient")));
env.w(F.e(v.star("recipient")));
env.w("\" aria-label=\"");
env.w(F.e(R.at(v.t, "fRecipient")));
env.w("\" ");
env.w(R.s(v.need("recipient")));
env.w("><div class=\"rb-error\" data-err=\"recipient_name\"></div></div>\n                        <div><input class=\"rb-input\" name=\"recipient_phone\" dir=\"ltr\" placeholder=\"");
env.w(F.e(R.at(v.t, "fRecipientPhone")));
env.w(F.e(v.star("recipient")));
env.w("\" aria-label=\"");
env.w(F.e(R.at(v.t, "fRecipientPhone")));
env.w("\" ");
env.w(R.s(v.need("recipient")));
env.w("><div class=\"rb-error\" data-err=\"recipient_phone\"></div></div>\n                    </div>\n                ");
}
env.w("\n                ");
if (R.t(v.giftOn)) {
env.w("                    \n                    <style>[data-rb-giftbox][hidden], [data-rb-gift-address-hint][hidden], [data-rb-occasion-other][hidden] { display: none !important; }</style>\n                    <label style=\"display:flex;align-items:center;gap:10px;cursor:pointer;font-size:14px;min-height:44px;margin-bottom:8px\" data-testid=\"rb-gift-toggle\">\n                        <input type=\"checkbox\" data-rb-gift style=\"width:18px;height:18px;accent-color:var(--rb-olive)\">\n                        <span>");
env.w(F.e(R.at(v.t, "giftOrder")));
env.w("</span>\n                    </label>\n                    <div data-rb-giftbox hidden data-testid=\"rb-gift-box\" style=\"border:1px solid var(--rb-line);border-radius:var(--rb-r);background:#fff;padding:14px;margin-bottom:16px;display:flex;flex-direction:column;gap:14px\">\n                        ");
if (R.t(v.recipInGift)) {
env.w("                            <div style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px\">\n                                <div><input class=\"rb-input\" name=\"recipient_name\" ");
env.w(R.s(v.en));
env.w(" placeholder=\"");
env.w(F.e(R.at(v.t, "fRecipient")));
env.w(" *\" aria-label=\"");
env.w(F.e(R.at(v.t, "fRecipient")));
env.w("\" aria-required=\"true\"><div class=\"rb-error\" data-err=\"recipient_name\"></div></div>\n                                <div><input class=\"rb-input\" name=\"recipient_phone\" dir=\"ltr\" placeholder=\"");
env.w(F.e(R.at(v.t, "fRecipientPhone")));
env.w(" *\" aria-label=\"");
env.w(F.e(R.at(v.t, "fRecipientPhone")));
env.w("\" aria-required=\"true\"><div class=\"rb-error\" data-err=\"recipient_phone\"></div></div>\n                            </div>\n                        ");
}
env.w("                        <div>\n                            <label for=\"rb-occasion\" style=\"font-size:13px\">");
env.w(F.e(R.at(v.t, "occasionOptional")));
env.w("</label>\n                            <select id=\"rb-occasion\" class=\"rb-input\" name=\"occasion\" data-rb-occasion style=\"margin-top:6px\">\n                                <option value=\"\">—</option>\n                                ");
v.__currentLoopData = R.at(v.giftOrder, "occasions");
env.addLoop(v.__currentLoopData);
L4: for (const [, v4] of R.each(v.__currentLoopData)) {
v.o = v4;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("<option value=\"");
env.w(F.e(R.at(v.o, "value")));
env.w("\">");
env.w(F.e(R.at(v.o, "label")));
env.w("</option>");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("                            </select>\n                            <div data-rb-occasion-other hidden style=\"margin-top:8px\">\n                                <input class=\"rb-input\" name=\"occasion_text\" maxlength=\"");
env.w(F.e(R.at(v.giftOrder, "occasion_max")));
env.w("\" placeholder=\"");
env.w(F.e(R.at(v.t, "enterOccasion")));
env.w("\" aria-label=\"");
env.w(F.e(R.at(v.t, "enterOccasion")));
env.w("\">\n                            </div>\n                            <div class=\"rb-error\" data-err=\"occasion\"></div><div class=\"rb-error\" data-err=\"occasion_text\"></div>\n                        </div>\n                        <label style=\"display:flex;align-items:center;gap:10px;cursor:pointer;font-size:14px;min-height:44px\">\n                            <input type=\"checkbox\" name=\"hide_sender\" data-rb-hide-sender style=\"width:18px;height:18px;accent-color:var(--rb-olive)\">\n                            <span>");
env.w(F.e(R.at(v.t, "hideSender")));
env.w("</span>\n                        </label>\n                        <p style=\"margin:0;font-size:12px;line-height:1.7\" data-rb-gift-address-hint>");
env.w(F.e(R.at(v.t, "giftAddressHint")));
env.w("</p>\n                    </div>\n                ");
}
env.w("\n            </div>\n            ");
}
env.w("            ");
if (R.t(v.hasCard)) {
env.w("            <div data-testid=\"rb-card-section\">\n                ");
env.w(R.s(v.step((R.t(v.hasRecipient) ? 4 : 3), R.at(v.t, "s3card"))));
env.w("\n                ");
if (R.t(R.at(v.giftCard, "on"))) {
env.w("                    \n                    <label style=\"display:flex;align-items:center;gap:10px;cursor:pointer;font-size:14px\" data-testid=\"rb-giftcard-toggle\">\n                        <input type=\"checkbox\" data-rb-giftcard style=\"width:18px;height:18px;accent-color:var(--rb-olive)\">\n                        <span>");
env.w(F.e(R.at(v.t, "addCard")));
env.w("</span>\n                        <span style=\"margin-inline-start:auto;font-weight:500;color:var(--rb-olive)\" data-rb-cardprice>");
env.w(F.e(R.at(v.giftCard, "price_text")));
env.w("</span>\n                    </label>\n                    <div class=\"rb-error\" data-err=\"gift_card\"></div>\n\n                    <div data-rb-cardbox style=\"display:none;margin-top:14px;border:1px solid var(--rb-line);border-radius:var(--rb-r);background:#fff;padding:14px\">\n                        \n                        <div style=\"font-size:13px\">");
env.w(F.e(R.at(v.t, "cardWay")));
env.w("</div>\n                        <div style=\"display:flex;gap:8px;margin-top:8px\" data-rb-cardway>\n                            <button type=\"button\" class=\"rb-pill on\" data-v=\"text\" data-testid=\"rb-card-way-text\" style=\"flex:1;height:40px;font-size:13px\">");
env.w(F.e(R.at(v.t, "cardWayText")));
env.w("</button>\n                            <button type=\"button\" class=\"rb-pill\" data-v=\"file\" data-testid=\"rb-card-way-file\" style=\"flex:1;height:40px;font-size:13px\">");
env.w(F.e(R.at(v.t, "cardWayFile")));
env.w("</button>\n                        </div>\n                        <div class=\"rb-error\" data-err=\"card\"></div>\n\n                        <div data-rb-cardtext style=\"margin-top:14px\">\n                        <textarea class=\"rb-input\" name=\"card\" rows=\"4\" maxlength=\"500\" placeholder=\"");
env.w(F.e(R.at(v.t, "fCard")));
env.w("\" aria-label=\"");
env.w(F.e(R.at(v.t, "fCard")));
env.w("\"></textarea>\n                        <div style=\"font-size:12px;margin-top:6px\">");
env.w(F.e(R.at(v.t, "cardHint")));
env.w("</div>\n\n                        <div style=\"margin-top:14px;font-size:13px\">");
env.w(F.e(R.at(v.t, "cardAlign")));
env.w("</div>\n                        <div style=\"display:flex;gap:8px;margin-top:8px\" data-rb-align>\n                            ");
v.__currentLoopData = R.m(["right", "alignRight"], ["center", "alignCenter"], ["left", "alignLeft"]);
env.addLoop(v.__currentLoopData);
L5: for (const [k5, v5] of R.each(v.__currentLoopData)) {
v.v = k5;
v.k = v5;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                                <button type=\"button\" class=\"rb-pill");
env.w(F.e(((v.v === "right") ? " on" : "")));
env.w("\" data-v=\"");
env.w(F.e(v.v));
env.w("\" style=\"flex:1;height:40px;font-size:13px\">");
env.w(F.e(R.at(v.t, v.k)));
env.w("</button>\n                            ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("                        </div>\n\n                        \n                        <div style=\"margin-top:14px;font-size:12px\">");
env.w(F.e(R.at(v.t, "cardPreview")));
env.w("</div>\n                        <div data-rb-cardpreview style=\"margin-top:8px;min-height:92px;white-space:pre-wrap;word-break:break-word;border:1px dashed var(--rb-line);border-radius:var(--rb-r);background:var(--rb-soft);padding:14px;font-size:14px;line-height:1.9;text-align:right\"></div>\n                        </div>\n\n                        <div data-rb-cardfilebox style=\"display:none;margin-top:14px\">\n                        <div style=\"font-size:13px\">");
env.w(F.e(R.at(v.t, "cardFile")));
env.w("</div>\n                        <input type=\"file\" data-rb-cardfile accept=\"");
env.w(F.e(R.at(v.giftCard, "accept")));
env.w("\" aria-label=\"");
env.w(F.e(R.at(v.t, "cardFile")));
env.w("\" style=\"margin-top:8px;font-size:13px;max-width:100%\">\n                        <div style=\"font-size:12px;margin-top:6px\">");
env.w(F.e(R.at(v.t, "cardFileHint")));
env.w("</div>\n                        ");
if (R.t((R.at(v.cardConsent, "on") ?? false))) {
env.w("                            \n                            <p class=\"rb-note\" data-rb-card-file-privacy hidden data-testid=\"rb-card-file-privacy\" style=\"margin:8px 0 0\">");
env.w(F.e(R.at(v.t, "cardFilePrivacy")));
env.w("</p>\n                        ");
}
env.w("                        <div data-rb-cardfilemsg style=\"font-size:12px;margin-top:6px\"></div>\n                        <div class=\"rb-error\" data-err=\"card_file\"></div>\n                        </div>\n                    </div>\n                ");
} else if (R.t(R.at(v.giftCard, "message_only"))) {
env.w("                    \n                    <label style=\"display:flex;align-items:center;gap:10px;cursor:pointer;font-size:14px;min-height:44px\" data-testid=\"rb-cardmsg-toggle\">\n                        <input type=\"checkbox\" data-rb-cardmsg style=\"width:18px;height:18px;accent-color:var(--rb-olive)\">\n                        <span>");
env.w(F.e(R.at(v.t, "addCardMessage")));
env.w("</span>\n                    </label>\n                    <div data-rb-cardmsgbox hidden data-testid=\"rb-cardmsg-box\" style=\"margin-top:10px;border:1px solid var(--rb-line);border-radius:var(--rb-r);background:#fff;padding:14px\">\n                        <div style=\"font-size:13px;margin-bottom:8px\">");
env.w(F.e(R.at(v.t, "cardMessageHint")));
env.w("</div>\n                        <textarea class=\"rb-input\" name=\"card\" rows=\"4\" maxlength=\"500\" placeholder=\"");
env.w(F.e(R.at(v.t, "fCard")));
env.w("\" aria-label=\"");
env.w(F.e(R.at(v.t, "fCard")));
env.w("\"></textarea>\n                        <div style=\"font-size:12px;margin-top:6px\">");
env.w(F.e(R.at(v.t, "cardHint")));
env.w("</div>\n                        <div class=\"rb-error\" data-err=\"card\"></div>\n                        <div style=\"margin-top:14px;font-size:12px\">");
env.w(F.e(R.at(v.t, "cardPreview")));
env.w("</div>\n                        <div data-rb-cardmsgpreview style=\"margin-top:8px;min-height:72px;white-space:pre-wrap;word-break:break-word;border:1px dashed var(--rb-line);border-radius:var(--rb-r);background:var(--rb-soft);padding:14px;font-size:14px;line-height:1.9;text-align:start\"></div>\n                    </div>\n                ");
} else {
env.w("                    <textarea class=\"rb-input\" name=\"card\" rows=\"3\" maxlength=\"500\" placeholder=\"");
env.w(F.e(R.at(v.t, "fCard")));
env.w("\" aria-label=\"");
env.w(F.e(R.at(v.t, "fCard")));
env.w("\"></textarea>\n                    <div style=\"font-size:12px;margin-top:6px\">");
env.w(F.e(R.at(v.t, "cardHint")));
env.w("</div>\n                ");
}
env.w("                \n            </div>\n            ");
}
env.w("            ");
if (R.t((R.at(v.orderNotes, "on") ?? false))) {
env.w("                \n                <div data-testid=\"rb-order-notes-box\">\n                    <label for=\"rb-order-notes\" style=\"display:block;font-size:13px;margin-bottom:8px\">");
env.w(F.e(R.at(v.t, "orderNotes")));
env.w("</label>\n                    <textarea id=\"rb-order-notes\" class=\"rb-input\" name=\"notes\" rows=\"3\" dir=\"ltr\" lang=\"en\" maxlength=\"");
env.w(F.e(R.int(R.at(v.orderNotes, "max"))));
env.w("\" placeholder=\"");
env.w(F.e(R.at(v.t, "orderNotesPh")));
env.w("\" data-testid=\"rb-order-notes\"></textarea>\n                    <div class=\"rb-error\" data-err=\"notes\" data-testid=\"rb-order-notes-error\"></div>\n                </div>\n            ");
}
env.w("            <div>\n                ");
env.w(R.s(v.step(v.payStep, R.at(v.t, "s4"))));
env.w("\n                <div style=\"display:flex;flex-direction:column;gap:8px\" data-rb-pay>\n                    \n                    ");
v.payLabel = R.m(["cod", "payCod"], ["transfer", "payBank"], ["card", "payCard"]);
env.w("                    ");
v.__currentLoopData = v.payments;
env.addLoop(v.__currentLoopData);
L6: for (const [k6, v6] of R.each(v.__currentLoopData)) {
v.i = k6;
v.p = v6;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                        <button type=\"button\" class=\"rb-payopt ");
env.w(F.e(((v.i === 0) ? "on" : "")));
env.w("\" data-v=\"");
env.w(F.e(v.p));
env.w("\" style=\"display:flex;align-items:center;gap:12px;height:52px;border:1px solid var(--rb-border);border-radius:var(--rb-r);background:#fff;padding:0 16px;font-size:14px;cursor:pointer;text-align:start\">\n                            <span style=\"width:18px;height:18px;border-radius:50%;border:1.5px solid var(--rb-olive);display:inline-flex;align-items:center;justify-content:center;flex:none\"><span class=\"dot\" style=\"width:10px;height:10px;border-radius:50%\"></span></span>\n                            <span style=\"flex:1\">");
env.w(F.e(((R.at(v.payLabel, v.p) != null) ? R.at(v.t, R.at(v.payLabel, v.p)) : v.p)));
env.w("</span>\n                            <span style=\"font-size:12px\">");
env.w(F.e(((R.at(v.payLabel, v.p) != null) ? R.at(v.t, (R.s(R.at(v.payLabel, v.p)) + "Note")) : "")));
env.w("</span>\n                        </button>\n                    ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("                </div>\n                <div class=\"rb-error\" data-err=\"pay\"></div>\n                <div data-rb-banknote style=\"display:none;border:1px solid var(--rb-line);border-radius:var(--rb-r);background:#fff;padding:14px;font-size:14px;line-height:1.8;margin-top:12px\">");
env.w(F.e(R.at(v.t, "bankNote")));
env.w("</div>\n            </div>\n        </div>\n        <aside class=\"rb-box\">\n            <h2 style=\"margin:0 0 16px;font-size:17px;font-weight:500\">");
env.w(F.e(R.at(v.t, "summary")));
env.w("</h2>\n            <div data-rb-summary aria-live=\"polite\" style=\"display:flex;flex-direction:column;gap:12px;border-bottom:1px solid var(--rb-line);padding-bottom:16px;font-size:14px\"></div>\n            ");
if (R.t(v.shows("promo"))) {
env.w("                <div style=\"display:flex;gap:8px;margin:16px 0\">\n                    <input class=\"rb-input\" name=\"promo\" placeholder=\"");
env.w(F.e(R.at(v.t, "promo")));
env.w("\" aria-label=\"");
env.w(F.e(R.at(v.t, "promo")));
env.w("\" style=\"flex:1\">\n                    <button type=\"button\" class=\"rb-btn-ghost\" data-rb-apply style=\"height:46px;padding:0 16px\">");
env.w(F.e(R.at(v.t, "apply")));
env.w("</button>\n                </div>\n            ");
}
env.w("            <div class=\"rb-error\" data-rb-promo-msg></div>\n            <div style=\"display:flex;flex-direction:column;gap:10px;font-size:14px;margin-top:8px\">\n                <div style=\"display:flex;justify-content:space-between\"><span>");
env.w(F.e(R.at(v.t, "subtotal")));
env.w("</span><span data-rb-subtotal></span></div>\n                <div style=\"display:none;justify-content:space-between\" data-rb-discount-row><span>");
env.w(F.e(R.at(v.t, "discount")));
env.w("</span><span data-rb-discount></span></div>\n                <div style=\"display:none;justify-content:space-between\" data-rb-tax-row><span>");
env.w(F.e(R.at(v.t, "tax")));
env.w("</span><span data-rb-tax></span></div>\n                \n                <div style=\"display:none;justify-content:space-between\" data-rb-ship-row data-testid=\"rb-ship-row\"><span>");
env.w(F.e(R.at(v.t, "shipping")));
env.w("</span><span data-rb-ship></span></div>\n                \n                <div style=\"display:none;justify-content:space-between;gap:12px\" data-rb-when-row data-testid=\"rb-when-row\"><span>");
env.w(F.e(R.at(v.t, "when")));
env.w("</span><span data-rb-when style=\"text-align:end\"></span></div>\n                <div style=\"display:flex;justify-content:space-between;border-top:1px solid var(--rb-line);padding-top:12px;font-size:16px\"><span>");
env.w(F.e(R.at(v.t, "total")));
env.w("</span><strong data-rb-total></strong></div>\n            </div>\n            \n            ");
if ((v.imageNote !== "")) {
env.w("                <p class=\"rb-note\" data-testid=\"rb-image-note\">");
env.w(F.e(v.imageNote));
env.w("</p>\n            ");
}
env.w("            \n            ");
if (R.t(v.terms)) {
env.w("                <div data-rb-terms data-version=\"");
env.w(F.e(R.at(v.terms, "id")));
env.w("\" data-testid=\"rb-terms\" style=\"margin-top:16px;border:1px solid var(--rb-line);border-radius:var(--rb-r);background:#fff;padding:14px\">\n                    <p style=\"margin:0 0 8px;font-weight:500;font-size:15px\">");
env.w(F.e(R.at(v.t, "termsTitle")));
env.w("</p>\n                    <div data-rb-terms-text data-testid=\"rb-terms-text\" tabindex=\"0\" role=\"region\" aria-label=\"");
env.w(F.e(R.at(v.t, "termsTitle")));
env.w("\" style=\"max-height:180px;overflow:auto;white-space:pre-line;font-size:13px;line-height:1.8;color:var(--rb-ink-soft,#4b4b4b);overscroll-behavior:contain\">");
env.w(F.e(R.at(v.terms, "text")));
env.w("</div>\n                    <button type=\"button\" data-rb-terms-toggle aria-expanded=\"false\" style=\"margin-top:8px;background:none;border:0;padding:0;font-size:13px;text-decoration:underline;cursor:pointer;color:inherit\">");
env.w(F.e(R.at(v.t, "termsMore")));
env.w("</button>\n                    <label style=\"display:flex;gap:10px;align-items:flex-start;margin-top:12px;font-size:14px;line-height:1.6;cursor:pointer\">\n                        <input type=\"checkbox\" data-rb-terms-accept data-testid=\"rb-terms-accept\" style=\"margin-top:4px;width:18px;height:18px;flex:none;accent-color:var(--rb-olive)\">\n                        <span>");
env.w(F.e(R.at(v.t, "termsAgree")));
env.w("</span>\n                    </label>\n                    <div class=\"rb-error\" data-err=\"terms\"></div>\n                </div>\n            ");
}
env.w("            <div class=\"rb-error\" data-rb-form-error style=\"margin-top:12px\"></div>\n\n            \n            <div data-rb-agree-box style=\"display:none;margin-top:14px;border:1px solid var(--rb-line);border-radius:var(--rb-r);padding:14px;background:var(--rb-sand,#faf8f5)\">\n                <p style=\"margin:0 0 6px;font-weight:500\">");
env.w(F.e(R.at(v.t, "priceChanged")));
env.w("</p>\n                <p data-rb-agree-why style=\"margin:0 0 12px;font-size:14px;color:var(--rb-ink-soft,#6b6b6b)\"></p>\n                <div style=\"display:flex;gap:8px;flex-wrap:wrap\">\n                    <button type=\"button\" class=\"rb-btn\" data-rb-agree style=\"flex:1;min-width:160px\">");
env.w(F.e(R.at(v.t, "agreeNew")));
env.w("</button>\n                    <button type=\"button\" class=\"rb-btn-ghost\" data-rb-agree-no style=\"flex:1;min-width:120px\">");
env.w(F.e(R.at(v.t, "keepBrowsing")));
env.w("</button>\n                </div>\n            </div>\n\n            \n            ");
if (R.t((R.at(v.cardConsent, "on") ?? false))) {
env.w("                <style>[data-rb-consent-box][hidden], [data-rb-cardlines][hidden], [data-rb-consent-save][hidden], [data-rb-card-file-privacy][hidden] { display: none !important; }</style>\n                <div data-rb-consent-box hidden role=\"alert\" data-testid=\"rb-card-identity\" style=\"margin-top:14px;border:1px solid var(--rb-line);border-radius:var(--rb-r);padding:14px;background:var(--rb-sand,#faf8f5)\">\n                    <p style=\"margin:0 0 6px;font-weight:500\">");
env.w(F.e(R.at(v.t, "cardIdentityTitle")));
env.w("</p>\n                    <p style=\"margin:0 0 4px;font-size:14px;color:var(--rb-ink-soft,#6b6b6b)\">");
env.w(F.e(R.at(v.t, "cardIdentityBody")));
env.w("</p>\n                    <p style=\"margin:0 0 12px;font-size:14px;color:var(--rb-ink-soft,#6b6b6b)\">");
env.w(F.e(R.at(v.t, "cardIdentityAsk")));
env.w("</p>\n                    <div data-rb-cardlines hidden style=\"display:flex;flex-direction:column;gap:8px;margin-bottom:12px\"></div>\n                    <div style=\"display:flex;gap:8px;flex-wrap:wrap\">\n                        <button type=\"button\" class=\"rb-btn\" data-rb-consent-save hidden style=\"flex:1;min-width:160px\">");
env.w(F.e(R.at(v.t, "cardIdentitySave")));
env.w("</button>\n                        <button type=\"button\" class=\"rb-btn-ghost\" data-rb-consent-edit data-testid=\"rb-card-identity-edit\" style=\"flex:1;min-width:140px\">");
env.w(F.e(R.at(v.t, "cardIdentityEdit")));
env.w("</button>\n                        <button type=\"button\" class=\"rb-btn\" data-rb-consent-send data-testid=\"rb-card-identity-send\" style=\"flex:1;min-width:160px\">");
env.w(F.e(R.at(v.t, "cardIdentitySend")));
env.w("</button>\n                    </div>\n                </div>\n            ");
}
env.w("\n            <button type=\"submit\" class=\"rb-btn\" style=\"width:100%;margin-top:16px\" data-testid=\"rb-place\"><span data-rb-place-label>");
env.w(F.e(R.at(v.t, "place")));
env.w("</span></button>\n        </aside>\n    </form>\n    ");
}
env.w("</section>\n");
env.stopSection();
env.startSection("scripts");
if (R.t(v.accepts)) {
env.w("<script>");
env.w(R.s(F.file_get_contents(F.resource_path("js/store/ribbon-quote.js"))));
env.w("</script>\n");
if (R.t(R.at(v.giftCard, "message_only"))) {
env.w("<script>");
env.w(R.s(F.file_get_contents(F.resource_path("js/store/ribbon-card-message.js"))));
env.w("</script>\n");
}
if (R.t((R.at(v.giftOrder, "on") ?? false))) {
env.w("<script>");
env.w(R.s(F.file_get_contents(F.resource_path("js/store/ribbon-gift-order.js"))));
env.w("</script>\n");
}
if (R.t((R.at(v.orderNotes, "on") ?? false))) {
env.w("<script>");
env.w(R.s(F.file_get_contents(F.resource_path("js/store/ribbon-notes.js"))));
env.w("</script>\n");
}
if (R.t((R.at(v.cardConsent, "on") ?? false))) {
env.w("<script>");
env.w(R.s(F.file_get_contents(F.resource_path("js/store/ribbon-card-consent.js"))));
env.w("</script>\n");
}
if ((v.schedule != null)) {
env.w("<script>");
env.w(R.s(F.file_get_contents(F.resource_path("js/store/ribbon-schedule.js"))));
env.w("</script>\n");
}
if (R.t(v.terms)) {
env.w("<script>");
env.w(R.s(F.file_get_contents(F.resource_path("js/store/ribbon-terms.js"))));
env.w("</script>\n");
}
env.w("<script>\n(function () {\n    // والطريقةُ الابتدائيّة من المفتوح لا من ظنٍّ في الشاشة\n    var T = ");
env.w(R.s(F.json_encode(v.t, 15, 512)));
env.w(", fulfil = ");
env.w(R.s(F.json_encode(v.rbFulfil, 15, 512)));
env.w(", pay = ");
env.w(R.s(F.json_encode((R.at(v.payments, 0) ?? null), 15, 512)));
env.w(", promo = '';\n    /*\n     * الإجماليُّ الذي عُرض للزبون آخرَ مرّة — يُرسَل مع الطلب.\n     *\n     * لا يُحسب منه شيء: التسعيرُ في الخادم وحده. وإنّما يقول «هذا ما رآه\n     * ووافق عليه»، فإن سقط الخصمُ بين التسعيرة والإتمام عُلم أنّه لم يوافق\n     * على الجديد، فيُردّ ويُقال له — لا يمضي بسعرٍ لم يره.\n     */\n    var shownTotal = null;\n    var form = document.querySelector('[data-rb-form]');\n    // ورمزُ الحماية يُقرأ هنا كذلك: `RB.post` يحمله، ورفعُ الملفّ يخرج عنه\n    var CSRF = document.querySelector('meta[name=csrf-token]').content;\n    function esc(s) { return String(s == null ? '' : s).replace(/[&<>\"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;' }[c]; }); }\n    function $(sel) { return form.querySelector(sel); }\n    function paintPay() {\n        form.querySelectorAll('.rb-payopt').forEach(function (b) {\n            var on = b.dataset.v === pay; b.classList.toggle('on', on);\n            b.style.borderColor = on ? 'var(--rb-olive)' : 'var(--rb-border)'; b.style.background = on ? 'var(--rb-soft)' : '#fff';\n            b.querySelector('.dot').style.background = on ? 'var(--rb-olive)' : 'transparent';\n        });\n        $('[data-rb-banknote]').style.display = pay === 'transfer' ? 'block' : 'none';\n    }\n    /*\n     * والتسعيرةُ الأخيرة وحدها تُرسم — وما سبقها يُطرح (`RBQuote.latest`).\n     *\n     * والزرُّ مقفلٌ ما دامت في الطريق، و`shownTotal` فارغٌ حتّى تُرسم: لا\n     * يُرسَل طلبٌ بإجماليٍّ لطريقةِ استلامٍ تُركت، ولا يُقال «وافق على كذا»\n     * عن رقمٍ لم يُرسم بعد. والخادمُ يحرس الشيءَ نفسَه (`WebCheckout::assertAgreed`).\n     */\n    var quoting = RBQuote.latest(function (extra) { return RB.quote(extra); });\n    function busy(on) {\n        $('[data-rb-summary]').setAttribute('aria-busy', on ? 'true' : 'false');\n        $('[data-testid=rb-place]').disabled = on;\n        if (on) $('[data-rb-place-label]').textContent = T.quoting;\n    }\n    function refresh() {\n        if (!RB.read().length) { location.href = RB.base + '/cart'; return; }\n        shownTotal = null;\n        busy(true);\n        quoting.run({ fulfil: fulfil, promo: promo, gift_card: gift }).then(function (q) {\n            if (q === null) return;\n            busy(false);\n            var msg = $('[data-rb-promo-msg]'); msg.textContent = '';\n            if (!q.ok) { $('[data-rb-place-label]').textContent = T.place; $('[data-rb-form-error]').textContent = Object.values(q.errors || {}).flat().join(' · '); return; }\n            $('[data-rb-summary]').innerHTML = q.lines.map(function (l) {\n                // وإضافاتُ البند تحته بأسمائها وكمّيّاتها — والمبلغُ إلى جانبه يحملها (`WebCheckout::quote`)\n                return '<div style=\"display:flex;justify-content:space-between;gap:12px\"><span>' + esc(l.name) + (l.variant ? ' · ' + esc(l.variant) : '') + ' × ' + l.qty + '</span><span>' + esc(l.line_text) + '</span></div>'\n                    + ((l.addons || []).length ? '<div style=\"font-size:12px;margin-top:-4px;color:#555\" data-testid=\"rb-summary-addons\">+ ' + l.addons.map(function (a) { return esc(a.name) + (a.qty > 1 ? ' × ' + a.qty : ''); }).join('، ') + '</div>' : '');\n            }).join('');\n            $('[data-rb-subtotal]').textContent = q.subtotal_text;\n            $('[data-rb-discount-row]').style.display = q.discount > 0 ? 'flex' : 'none'; $('[data-rb-discount]').textContent = '− ' + q.discount_text;\n            $('[data-rb-tax-row]').style.display = q.tax > 0 ? 'flex' : 'none'; $('[data-rb-tax]').textContent = q.tax_text;\n            var ship = RBQuote.shipping(q, T);\n            $('[data-rb-ship-row]').style.display = ship.show ? 'flex' : 'none';\n            $('[data-rb-ship]').textContent = ship.text;\n            $('[data-rb-total]').textContent = q.total_text;\n            shownTotal = q.total;\n            if (consent) consent.lines(q.lines);\n            $('[data-rb-place-label]').textContent = T.place + ' · ' + q.total_text;\n            if (q.promo_error) { msg.textContent = q.promo_error; } else if (q.coupon) { msg.style.color = 'var(--rb-olive)'; msg.textContent = '✓ ' + q.coupon; }\n        });\n    }\n    /*\n     * ═══ والكرتُ يُسعَّر في الخادم ═══\n     *\n     * ثمنُه يُقرأ من إعداد المحلّ، فلا يُجمع هنا على المجموع. وتبديلُ\n     * الخانة يُعيد التسعير كما يُعيده تبديلُ التوصيل — فما يُرى في الزرّ\n     * هو ما يُكتب في الفاتورة، لا ما حسبه المتصفّح.\n     */\n    var gift = false, align = 'right', cardFile = null, cardFileName = null, cardWay = 'text';\n\n    var forOther = form.querySelector('[data-rb-forother]');\n    if (forOther) {\n        forOther.addEventListener('change', function () {\n            form.querySelector('[data-rb-recipient]').style.display = forOther.checked ? 'grid' : 'none';\n            if (!forOther.checked) {\n                form.querySelectorAll('[name=recipient_name],[name=recipient_phone]').forEach(function (i) { i.value = ''; });\n            }\n        });\n    }\n\n    /*\n     * والرسالةُ المجّانيّة لا تمسّ `gift` ولا تُعيد التسعير — انظر\n     * `js/store/ribbon-card-message.js`. وحيث لا خانةَ لها يبقى `null`.\n     */\n    var msgToggle = form.querySelector('[data-rb-cardmsg]');\n    var cardMsg = msgToggle ? RBCardMessage.mount(msgToggle, form.querySelector('[data-rb-cardmsgbox]'), form.querySelector('[name=card]'), form.querySelector('[data-rb-cardmsgpreview]')) : null;\n\n    var giftBox = form.querySelector('[data-rb-cardbox]');\n    var giftToggle = form.querySelector('[data-rb-giftcard]');\n    var preview = form.querySelector('[data-rb-cardpreview]');\n    var cardText = form.querySelector('[name=card]');\n\n    function paintPreview() {\n        if (!preview) return;\n        preview.style.textAlign = align;\n        preview.textContent = cardText ? cardText.value : '';\n    }\n\n    if (giftToggle) {\n        giftToggle.addEventListener('change', function () {\n            gift = giftToggle.checked;\n            giftBox.style.display = gift ? 'block' : 'none';\n            refresh();\n        });\n        /*\n            الطريقةُ اختيارٌ واحد — وتبديلُها يمحو ما كُتب بالأخرى.\n\n            ولا يُترك نصٌّ خفيٌّ خلف زرّ: من بدّل إلى الملفّ ثمّ أرسل، لا\n            يُرسل معه رسالةً كتبها ونسيها — فيطبعها المحلُّ ولا يدري أنّه\n            تراجع عنها.\n        */\n        var wayBox = form.querySelector('[data-rb-cardway]');\n        var textBox = form.querySelector('[data-rb-cardtext]');\n        var fileBox = form.querySelector('[data-rb-cardfilebox]');\n\n        if (wayBox) {\n            wayBox.addEventListener('click', function (e) {\n                var b = e.target.closest('button'); if (!b) return;\n                cardWay = b.dataset.v;\n                form.querySelectorAll('[data-rb-cardway] button').forEach(function (x) { x.classList.toggle('on', x === b); });\n                textBox.style.display = cardWay === 'text' ? 'block' : 'none';\n                fileBox.style.display = cardWay === 'file' ? 'block' : 'none';\n                form.querySelector('[data-err=\"card\"]').textContent = '';\n\n                if (cardWay === 'file') {\n                    if (cardText) { cardText.value = ''; paintPreview(); }\n                } else {\n                    cardFile = null; cardFileName = null;\n                    var fi = form.querySelector('[data-rb-cardfile]');\n                    if (fi) fi.value = '';\n                    var fm = form.querySelector('[data-rb-cardfilemsg]');\n                    if (fm) fm.textContent = '';\n                }\n            });\n        }\n\n        form.querySelector('[data-rb-align]').addEventListener('click', function (e) {\n            var b = e.target.closest('button'); if (!b) return;\n            align = b.dataset.v;\n            form.querySelectorAll('[data-rb-align] button').forEach(function (x) { x.classList.toggle('on', x === b); });\n            paintPreview();\n        });\n        if (cardText) cardText.addEventListener('input', paintPreview);\n\n        /*\n         * والملفُّ يُرفع وحدَه قبل الطلب.\n         *\n         * فالطلبُ يُرسَل JSON ويُعاد تسعيرُه مرارًا، ورفعُ الملفّ معه في\n         * كلّ مرّةٍ يرفعه مرارًا. ويعود عنه رمزٌ يُرسَل مع الطلب — انظر\n         * `Store\\GiftCard::hold`.\n         */\n        var fileInput = form.querySelector('[data-rb-cardfile]');\n        var fileMsg = form.querySelector('[data-rb-cardfilemsg]');\n        fileInput.addEventListener('change', function () {\n            var f = fileInput.files && fileInput.files[0];\n            cardFile = null; cardFileName = null;\n            form.querySelector('[data-err=\"card_file\"]').textContent = '';\n            if (!f) { fileMsg.textContent = ''; return; }\n\n            fileMsg.textContent = T.cardFileWait;\n            var body = new FormData(); body.append('file', f);\n            fetch(RB.base + '/gift-card', { method: 'POST', headers: { 'Accept': 'application/json', 'X-CSRF-TOKEN': CSRF }, body: body })\n                .then(function (r) { return r.json(); })\n                .then(function (j) {\n                    if (!j.ok) {\n                        fileMsg.textContent = '';\n                        fileInput.value = '';\n                        form.querySelector('[data-err=\"card_file\"]').textContent =\n                            Object.values(j.errors || {}).flat().join(' ') || T.cardFileErr;\n                        return;\n                    }\n                    cardFile = j.token; cardFileName = j.name; fileMsg.textContent = '✓ ' + j.name;\n                })\n                .catch(function () { fileMsg.textContent = ''; fileInput.value = ''; form.querySelector('[data-err=\"card_file\"]').textContent = T.cardFileErr; });\n        });\n    }\n\n    /*\n     * وأزرارُ الاستلام قد لا تكون: من فتح طريقةً واحدةً لا يُسأل عنها،\n     * فتُقرأ من الخادم ولا تُعرض. وقارئٌ يفترض وجودَها يسقط الصفحةَ كلَّها.\n     */\n    var fulfilPills = form.querySelector('[data-rb-fulfil]');\n    /*\n        والهديّةُ — انظر `js/store/ribbon-gift-order.js`. وحيث لا ميزةَ يبقى\n        `null` ولا يُرسَل منها شيء.\n    */\n    var giftOrderToggle = form.querySelector('[data-rb-gift]');\n    var giftOrder = giftOrderToggle ? RBGiftOrder.mount(form, giftOrderToggle) : null;\n    /*\n        و«لا تذكر اسمي» ورسالةُ البطاقة — انظر `js/store/ribbon-card-consent.js`.\n        وحيث لم يُفتح الطرحُ لا صندوقَ ولا رمز.\n    */\n    var consentBox = form.querySelector('[data-rb-consent-box]');\n    var consent = consentBox ? RBCardConsent.mount(form, consentBox, RB, {\n        max: ");
env.w(F.e(R.int((R.at(v.cardConsent, "max") ?? 0))));
env.w(",\n        onSend: function () { form.dispatchEvent(new Event('submit', { cancelable: true })); },\n        onSaved: function () { refresh(); },\n    }) : null;\n    var filePrivacy = form.querySelector('[data-rb-card-file-privacy]');\n    function paintFilePrivacy() {\n        if (!filePrivacy) return;\n        var hideBox = form.querySelector('[data-rb-hide-sender]');\n        filePrivacy.hidden = !RBCardConsent.fileReminder({\n            gift: !!(giftOrderToggle && giftOrderToggle.checked), hidden: !!(hideBox && hideBox.checked), card: gift, way: cardWay,\n        });\n    }\n    form.addEventListener('change', paintFilePrivacy);\n    form.addEventListener('click', paintFilePrivacy);\n    /*\n        وأيّامُ التسليم وفتراتُه من جدول المتجر — انظر `js/store/ribbon-schedule.js`.\n        والشروطُ والأحكام — انظر `js/store/ribbon-terms.js`. وحيث لا جدولَ ولا\n        شروطَ يبقيان `null` ولا يُرسَل منهما شيء.\n    */\n    var scheduleBox = form.querySelector('[data-rb-day]');\n    var schedule = scheduleBox ? RBSchedule.mount(form, ");
env.w(R.s(F.json_encode(v.schedule, 15, 512)));
env.w(", T) : null;\n    var termsBox = form.querySelector('[data-rb-terms]');\n    var terms = termsBox ? RBTerms.mount(termsBox, T) : null;\n    function paintFulfil() {\n        var d = form.querySelector('[data-rb-delivery]');\n        var p = form.querySelector('[data-rb-pickup]');\n        // والهديّةُ تُوصَّل كأيّ طلب: العنوانُ هنا عنوانُ المستلِم\n        if (d) d.style.display = fulfil === 'delivery' ? 'grid' : 'none';\n        if (p) p.style.display = fulfil === 'pickup' ? 'block' : 'none';\n        var pb = form.querySelector('[data-rb-pickup-branch]');\n        if (pb) pb.style.display = fulfil === 'pickup' ? 'block' : 'none';\n        if (giftOrder) giftOrder.fulfil(fulfil);\n        // والاستلامُ قد يكون له جدولُه — فتُبدَّل الأيّامُ مع الطريقة\n        if (schedule) schedule.fulfil(fulfil);\n    }\n    if (giftOrder) giftOrder.onChange(paintFulfil);\n    if (fulfilPills) {\n        fulfilPills.addEventListener('click', function (e) {\n            var b = e.target.closest('button'); if (!b) return;\n            fulfil = b.dataset.v;\n            form.querySelectorAll('[data-rb-fulfil] button').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });\n            paintFulfil();\n            refresh();\n        });\n    }\n    paintFulfil();\n    $('[data-rb-pay]').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; pay = b.dataset.v; paintPay(); });\n    var applyBtn = form.querySelector('[data-rb-apply]');\n    if (applyBtn) applyBtn.addEventListener('click', function () { promo = $('[name=promo]').value.trim(); refresh(); });\n    /*\n     * والموافقةُ تُرسل الطلبَ بالإجماليّ الذي صار إليه — وهو ما في `shownTotal`\n     * بعد إعادةِ التسعير. و«تراجَع» تُغلق الصندوق ولا تُنشئ شيئًا.\n     */\n    var agreeBtn = $('[data-rb-agree]'), agreeNo = $('[data-rb-agree-no]');\n    if (agreeBtn) agreeBtn.addEventListener('click', function () {\n        // والإقرارُ على الإجماليّ الجديد بعد أن يُرسم — لا قبله\n        if (quoting.pending()) return;\n        $('[data-rb-agree-box]').style.display = 'none';\n        form.dispatchEvent(new Event('submit', { cancelable: true }));\n    });\n    if (agreeNo) agreeNo.addEventListener('click', function () { $('[data-rb-agree-box]').style.display = 'none'; });\n    form.addEventListener('submit', function (e) {\n        e.preventDefault();\n        // وتسعيرةٌ في الطريق تُنتظر — `Enter` في حقلٍ يُرسل النموذجَ ولو أُقفل الزرّ\n        if (quoting.pending()) return;\n        form.querySelectorAll('[data-err]').forEach(function (d) { d.textContent = ''; });\n        form.querySelectorAll('.rb-input').forEach(function (i) { i.classList.remove('err'); });\n        $('[data-rb-form-error]').textContent = '';\n        /*\n            وملاحظاتُ الطلب بالإنجليزيّة — تُردّ هنا قبل الإرسال، والخادمُ\n            يحرسها ولو تُجووزت (`NotesAndEdits::checkoutRules`).\n        */\n        var notesField = $('[name=notes]'), notes = '';\n        if (notesField) {\n            notes = RBNotes.mount(notesField, form.querySelector('[data-err=\"notes\"]'), T.noteEnglishOnly, ");
env.w(F.e(R.int((R.at(v.orderNotes, "max") ?? 0))));
env.w(").take();\n            if (notes === null) { notesField.classList.add('err'); return; }\n        }\n        // ولا يُرسَل طلبٌ بلا موافقةٍ على الشروط — والخادمُ يحرسها ولو تُجووز هذا\n        if (terms && !terms.ready()) { $('[data-rb-form-error]').textContent = T.errReq; return; }\n        var btn = $('[data-testid=rb-place]'); btn.disabled = true;\n        var payload = {\n            items: RB.read(), fulfil: fulfil, pay: pay, promo: promo,\n            name: $('[name=name]').value, phone: $('[name=phone]').value,\n            area: $('[name=area]') ? $('[name=area]').value : '',\n            address: $('[name=address]') ? $('[name=address]').value : '',\n            date: $('[name=date]') ? $('[name=date]').value : '',\n            slot: $('[name=slot]') ? $('[name=slot]').value : '',\n            // وفرعُ الاستلام لمن اختار الاستلام وحده — والتوصيلُ من فرع طلبات الموقع\n            pickup_branch: (fulfil === 'pickup' && $('[name=pickup_branch]')) ? $('[name=pickup_branch]').value : '',\n            card: cardMsg ? cardMsg.card() : ((cardWay === 'text' && $('[name=card]')) ? $('[name=card]').value : ''),\n            recipient_name: $('[name=recipient_name]') ? $('[name=recipient_name]').value : '',\n            recipient_phone: $('[name=recipient_phone]') ? $('[name=recipient_phone]').value : '',\n            gift_card: gift, card_align: align,\n            // ما رآه ووافق عليه — انظر `shownTotal` أعلاه\n            agreed_total: shownTotal,\n            card_file: cardWay === 'file' ? cardFile : null,\n            card_file_name: cardWay === 'file' ? cardFileName : null,\n        };\n        if (notesField) payload.notes = notes;\n        // والإقرارُ برسالة البطاقة — رمزٌ من الخادم، يُنسى متى تبدّل ما أُقرّ عليه\n        if (consent) payload.card_identity_ack = consent.ack();\n        // وحقولُ الهديّة إن كانت هديّة — وإلّا `is_gift: false` وحدها\n        if (giftOrder) Object.assign(payload, giftOrder.payload());\n        // واليومُ والفترةُ من جدول المتجر بمعرّفها — والموافقةُ ورقمُ النسخة التي رآها\n        if (schedule) Object.assign(payload, schedule.payload());\n        if (terms) Object.assign(payload, terms.payload());\n        RB.post('/checkout', payload).then(function (r) {\n            btn.disabled = false;\n            // ورسالةٌ تقول اسمَ من أخفاه — يُسأل، ولا طلبَ ولا دفعة قبل جوابه\n            if (r && r.card_identity && consent) { consent.warn(r.card_identity); return; }\n            // وشروطٌ حُدّثت والصفحةُ مفتوحة — يُعرض نصُّها الجديد وتُفرغ الموافقة (`TermsChanged`)\n            if (r && r.terms && terms) { terms.replace(r.terms, [].concat((r.errors || {}).terms || []).join(' ')); return; }\n            // وفترةٌ مضى وقتُها والصفحةُ مفتوحة — تُطرح فلا تُختار ثانية، ويُقال لماذا تحتها\n            if (r && r.errors && r.errors.slot && schedule && payload.slot) schedule.drop(payload);\n            /*\n             * وخطأُ الكود يُقرأ تحت حقله، ويُفتح صندوقُ الموافقة بالسبب\n             * والإجماليّ الجديد. ولا يُرسَل الطلبُ من نفسه: الإقرارُ ضغطةٌ.\n             */\n            /*\n                وإجماليٌّ تبدّل لغير الخصم — رسمُ توصيلٍ أو سعرُ صنف — يُقال\n                بالصندوق نفسِه (`WebCheckout::assertAgreed`): السببُ والإجماليُّ\n                الجديد، والإقرارُ ضغطة.\n            */\n            if (r && r.errors && (r.errors.promo || r.errors.total)) {\n                var why = [].concat(r.errors.promo || r.errors.total).join(' · ');\n                var pm = $('[data-rb-promo-msg]');\n                if (pm && r.errors.promo) { pm.style.color = 'var(--rb-clay, #b91c1c)'; pm.textContent = why; }\n                var box = $('[data-rb-agree-box]');\n                if (box) { $('[data-rb-agree-why]').textContent = why; box.style.display = 'block'; }\n                // وتُعاد التسعيرةُ ليقرأ في الملخّص ما سيدفعه فعلًا\n                refresh();\n            }\n            if (r.ok) { RB.clear(); location.href = r.redirect; return; }\n            var errs = r.errors || {}; var any = false;\n            Object.keys(errs).forEach(function (k) {\n                var d = form.querySelector('[data-err=\"' + k + '\"]'); var i = form.querySelector('[name=\"' + k + '\"]');\n                if (d) { d.textContent = errs[k].join(' '); any = true; } if (i) i.classList.add('err');\n            });\n            $('[data-rb-form-error]').textContent = any ? T.errReq : Object.values(errs).flat().join(' · ');\n        }).catch(function () { btn.disabled = false; $('[data-rb-form-error]').textContent = T.errReq; });\n    });\n    paintPay(); refresh();\n})();\n</script>\n");
}
env.stopSection();
env.w("\n");
env.w(R.s((await env.render("store.ribbon.layout", null, { ...v }))));
}
