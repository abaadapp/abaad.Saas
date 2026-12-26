// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.startSection("title", R.at(v.seo, "title"));
env.startSection("content");
env.w("<section class=\"rb-screen\" data-testid=\"rb-contact\">\n    <div style=\"background:var(--rb-soft)\">\n        <div class=\"rb-wrap\" style=\"padding:clamp(32px,4.5vw,64px) 24px;display:flex;flex-direction:column;gap:12px\">\n            \n            <h1 class=\"rb-h1\" style=\"margin:0\">");
env.w(F.e(R.at(v.t, "contactTitle")));
env.w("</h1>\n            <p style=\"margin:0;font-size:15px;line-height:1.7;max-width:520px\">");
env.w(F.e(R.at(v.t, "contactSub")));
env.w("</p>\n        </div>\n    </div>\n\n    <div class=\"rb-wrap\" style=\"padding:clamp(32px,4.5vw,64px) 24px;display:flex;flex-direction:column;gap:32px\">\n        <div style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:20px\">\n            ");
if ((R.at(v.lines, "phone") != null)) {
env.w("                <div class=\"rb-cbox\" data-testid=\"rb-c-phone\">\n                    <span class=\"rb-clabel\">");
env.w(F.e(R.at(v.t, "cPhone")));
env.w("</span>\n                    <a dir=\"ltr\" href=\"tel:");
env.w(F.e(F.preg_replace("/[^\\d+]/", "", R.at(v.lines, "phone"))));
env.w("\">");
env.w(F.e(R.at(v.lines, "phone")));
env.w("</a>\n                </div>\n            ");
}
env.w("            ");
if ((R.at(v.lines, "whatsapp") != null)) {
env.w("                <div class=\"rb-cbox\" data-testid=\"rb-c-whatsapp\">\n                    <span class=\"rb-clabel\">");
env.w(F.e(R.at(v.t, "cWhatsapp")));
env.w("</span>\n                    <a dir=\"ltr\" href=\"https://wa.me/");
env.w(F.e(F.preg_replace("/\\D/", "", R.at(v.lines, "whatsapp"))));
env.w("\" target=\"_blank\" rel=\"noopener\">");
env.w(F.e(R.at(v.lines, "whatsapp")));
env.w("</a>\n                </div>\n            ");
}
env.w("            ");
if ((R.at(v.lines, "email") != null)) {
env.w("                <div class=\"rb-cbox\" data-testid=\"rb-c-email\">\n                    <span class=\"rb-clabel\">");
env.w(F.e(R.at(v.t, "cEmail")));
env.w("</span>\n                    <a dir=\"ltr\" href=\"mailto:");
env.w(F.e(R.at(v.lines, "email")));
env.w("\">");
env.w(F.e(R.at(v.lines, "email")));
env.w("</a>\n                </div>\n            ");
}
env.w("            ");
if ((R.at(v.lines, "address") != null)) {
env.w("                <div class=\"rb-cbox\" data-testid=\"rb-c-address\">\n                    <span class=\"rb-clabel\">");
env.w(F.e(R.at(v.t, "cAddress")));
env.w("</span>\n                    <span>");
env.w(F.e(R.at(v.lines, "address")));
env.w("</span>\n                    ");
if (R.t(v.mapUrl)) {
env.w("                        <a href=\"");
env.w(F.e(v.mapUrl));
env.w("\" target=\"_blank\" rel=\"noopener\" data-testid=\"rb-c-map\">");
env.w(F.e(R.at(v.t, "openMap")));
env.w("</a>\n                    ");
}
env.w("                </div>\n            ");
}
env.w("            ");
if ((R.at(v.lines, "hours") != null)) {
env.w("                <div class=\"rb-cbox\" data-testid=\"rb-c-hours\">\n                    <span class=\"rb-clabel\">");
env.w(F.e(R.at(v.t, "cHours")));
env.w("</span>\n                    <span style=\"white-space:pre-line\">");
env.w(F.e(R.at(v.lines, "hours")));
env.w("</span>\n                </div>\n            ");
}
env.w("        </div>\n\n        \n        ");
if (((R.at(v.lines, "phone") != null) || (R.at(v.lines, "whatsapp") != null))) {
env.w("            <div style=\"display:flex;gap:12px;flex-wrap:wrap\">\n                ");
if ((R.at(v.lines, "phone") != null)) {
env.w("                    <a class=\"rb-btn\" href=\"tel:");
env.w(F.e(F.preg_replace("/[^\\d+]/", "", R.at(v.lines, "phone"))));
env.w("\">");
env.w(F.e(R.at(v.t, "callNow")));
env.w("</a>\n                ");
}
env.w("                ");
if ((R.at(v.lines, "whatsapp") != null)) {
env.w("                    <a class=\"rb-btn-ghost\" href=\"https://wa.me/");
env.w(F.e(F.preg_replace("/\\D/", "", R.at(v.lines, "whatsapp"))));
env.w("\" target=\"_blank\" rel=\"noopener\">");
env.w(F.e(R.at(v.t, "waNow")));
env.w("</a>\n                ");
}
env.w("            </div>\n        ");
}
env.w("    </div>\n</section>\n");
env.stopSection();
env.w("\n");
env.w(R.s((await env.render("store.ribbon.layout", null, { ...v }))));
}
