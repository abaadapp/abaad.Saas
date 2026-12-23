// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { StoreWhatsapp } from '../classes/StoreWhatsapp.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.w("\n\n");
v.rbAsk = ((v.waNumber ?? "") !== "");
if (R.t(v.rbAsk)) {
env.w("<div class=\"rb-card-wrap\">");
}
env.w("<a href=\"");
env.w(F.e(v.base));
env.w("/p/");
env.w(F.e(R.at(v.p, "id")));
env.w("\" class=\"rb-card\" data-testid=\"rb-product\">\n    <div class=\"rb-img\">\n        ");
if (R.t(R.at(v.p, "image"))) {
env.w("            <img src=\"");
env.w(F.e(R.at(v.p, "image")));
env.w("\" ");
if (R.t((R.at(v.p, "srcset") ?? null))) {
env.w(" srcset=\"");
env.w(F.e(R.at(v.p, "srcset")));
env.w("\" sizes=\"(min-width: 1280px) 290px, (min-width: 1040px) calc(25vw - 30px), (min-width: 786px) calc(33.34vw - 32px), (min-width: 532px) calc(50vw - 36px), calc(100vw - 48px)\" ");
}
env.w(" alt=\"");
env.w(F.e(R.at(v.p, "name")));
env.w("\" loading=\"lazy\">\n        ");
} else {
env.w("            <div class=\"rb-stripes\" style=\"--tint: ");
env.w(F.e(R.at(v.p, "tint")));
env.w("\"></div>\n        ");
}
env.w("        \n        ");
if (R.t((R.at(v.p, "sold_out") ?? false))) {
env.w("            <span class=\"rb-soldout-tag\" data-testid=\"rb-soldout-tag\">");
env.w(F.e(R.at(v.t, "soldOutTag")));
env.w("</span>\n        ");
}
env.w("    </div>\n    <div class=\"rb-name\">");
env.w(F.e(R.at(v.p, "name")));
env.w("</div>\n    <div class=\"rb-price\">");
if (R.t(R.at(v.p, "from"))) {
env.w("<span style=\"font-size:12px;font-weight:400\">");
env.w(F.e(R.at(v.t, "from")));
env.w("</span> ");
}
env.w(F.e(R.at(v.p, "price_text")));
env.w("</div>\n</a>\n");
if (R.t(v.rbAsk)) {
env.w("    <a class=\"rb-card-wa\" href=\"");
env.w(F.e(StoreWhatsapp.url(v.waNumber, StoreWhatsapp.product(v.t, R.at(v.p, "name"), StoreWhatsapp.productLink(v.base, R.int(R.at(v.p, "id")))))));
env.w("\" target=\"_blank\" rel=\"noopener\" aria-label=\"");
env.w(F.e(R.at(v.t, "waAskCard")));
env.w(": ");
env.w(F.e(R.at(v.p, "name")));
env.w("\" title=\"");
env.w(F.e(R.at(v.t, "waAskCard")));
env.w("\" data-testid=\"rb-card-wa\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\" focusable=\"false\"><use href=\"#rb-wa-icon\"/></svg></a>\n</div>\n");
}
}
