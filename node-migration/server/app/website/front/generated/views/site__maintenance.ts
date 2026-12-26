// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.w("\n");
v.tokens = (R.at(v.doc, "tokens") ?? R.l());
v.primary = (R.at(v.tokens, "primary") ?? "#111111");
env.w("<!DOCTYPE html>\n<html lang=\"");
env.w(F.e((R.at(v.doc, "locale") ?? "ar")));
env.w("\" dir=\"");
env.w(F.e((R.at(v.doc, "dir") ?? "rtl")));
env.w("\">\n<head>\n    <meta charset=\"utf-8\">\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n    <title>");
env.w(F.e(R.at(v.doc, "name")));
env.w("</title>\n    <meta name=\"theme-color\" content=\"");
env.w(F.e(v.primary));
env.w("\">\n    \n    <meta name=\"robots\" content=\"noindex\">\n</head>\n<body style=\"margin:0;min-height:100vh;display:grid;place-items:center;background:#fafafa;font:16px/1.7 system-ui,sans-serif;color:#111\">\n    <main style=\"max-width:26rem;padding:2rem 1.5rem;text-align:center\">\n        ");
if (!!R.t(R.at(R.at(v.doc, "brand"), "logo"))) {
env.w("            <img src=\"");
env.w(F.e(R.at(R.at(v.doc, "brand"), "logo")));
env.w("\" alt=\"");
env.w(F.e(R.at(v.doc, "name")));
env.w("\" style=\"max-width:120px;height:auto;margin:0 auto 1.5rem\">\n        ");
}
env.w("\n        <h1 style=\"margin:0 0 .5rem;font-size:1.375rem;color:");
env.w(F.e(v.primary));
env.w("\">");
env.w(F.e(R.at(v.doc, "name")));
env.w("</h1>\n        <p style=\"margin:0;color:#6b7280\">");
env.w(F.e(R.at(v.doc, "message")));
env.w("</p>\n\n        \n        ");
if (!!R.t(R.at(R.at(v.doc, "brand"), "whatsapp"))) {
env.w("            <p style=\"margin:1.5rem 0 0\">\n                <a href=\"https://wa.me/");
env.w(F.e(F.preg_replace("/\\D+/", "", R.at(R.at(v.doc, "brand"), "whatsapp"))));
env.w("\"\n                   style=\"color:");
env.w(F.e(v.primary));
env.w("\" dir=\"ltr\">");
env.w(F.e(R.at(R.at(v.doc, "brand"), "whatsapp")));
env.w("</a>\n            </p>\n        ");
} else if (!!R.t(R.at(R.at(v.doc, "brand"), "phone"))) {
env.w("            <p style=\"margin:1.5rem 0 0\">\n                <a href=\"tel:");
env.w(F.e(R.at(R.at(v.doc, "brand"), "phone")));
env.w("\" style=\"color:");
env.w(F.e(v.primary));
env.w("\" dir=\"ltr\">");
env.w(F.e(R.at(R.at(v.doc, "brand"), "phone")));
env.w("</a>\n            </p>\n        ");
}
env.w("    </main>\n</body>\n</html>\n");
}
