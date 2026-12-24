// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.startSection("title", ((R.s(R.at(v.thanks, "title")) + " — ") + R.s(R.at(v.seo, "brand"))));
env.startSection("content");
env.w("<section class=\"rb-screen\" style=\"max-width:560px;margin:40px auto;padding:0 24px;text-align:center\" data-testid=\"rb-done\">\n    <div style=\"width:64px;height:64px;border-radius:50%;background:var(--rb-olive);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:28px\">✓</div>\n    \n    <h1 class=\"rb-h1\" style=\"margin-top:18px\" data-testid=\"rb-thanks-title\">");
env.w(F.e(R.at(v.thanks, "title")));
env.w("</h1>\n    ");
if ((R.at(v.thanks, "message") !== "")) {
env.w("        <p style=\"margin:8px 0 0;font-size:15px\" data-testid=\"rb-thanks-message\">");
env.w(F.e(R.at(v.thanks, "message")));
env.w("</p>\n    ");
}
env.w("    <p style=\"margin:8px 0 0;font-size:15px\">");
env.w(F.e(R.at(v.t, "orderNo")));
env.w(": <strong dir=\"ltr\" data-testid=\"rb-order-number\">");
env.w(F.e(R.at(v.order, "number")));
env.w("</strong></p>\n    <div class=\"rb-box\" style=\"margin:28px 0;text-align:start;font-size:14px;line-height:1.9;padding:20px\">\n        ");
v.__currentLoopData = R.at(v.order, "lines");
env.addLoop(v.__currentLoopData);
L1: for (const [, v1] of R.each(v.__currentLoopData)) {
v.l = v1;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("            <div style=\"display:flex;justify-content:space-between;gap:12px\"><span><bdi>");
env.w(F.e(R.at(v.l, "name")));
env.w("</bdi> <span dir=\"ltr\">× ");
env.w(F.e(R.at(v.l, "qty")));
env.w("</span></span><span>");
env.w(F.e(R.at(v.l, "line")));
env.w("</span></div>\n        ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("        <div style=\"border-top:1px solid var(--rb-line);margin-top:10px;padding-top:10px\">\n            <div><span>");
env.w(F.e(R.at(v.t, "s2")));
env.w(":</span> ");
env.w(F.e(R.at(v.order, "fulfil")));
env.w("</div>\n            <div><span>");
env.w(F.e(R.at(v.t, "date")));
env.w(":</span> ");
env.w(F.e(R.at(v.order, "date")));
env.w("</div>\n            <div><span>");
env.w(F.e(R.at(v.t, "pay")));
env.w(":</span> ");
env.w(F.e(R.at(v.order, "pay")));
env.w("</div>\n        </div>\n        <div style=\"border-top:1px solid var(--rb-line);margin-top:10px;padding-top:10px;display:flex;justify-content:space-between\"><span>");
env.w(F.e(R.at(v.t, "total")));
env.w("</span><strong>");
env.w(F.e(R.at(v.order, "total")));
env.w("</strong></div>\n        \n        ");
if ((v.imageNote !== "")) {
env.w("            <p class=\"rb-note\" data-testid=\"rb-image-note\">");
env.w(F.e(v.imageNote));
env.w("</p>\n        ");
}
env.w("    </div>\n    ");
if ((R.t(R.at(v.order, "transfer")) && (v.bank !== ""))) {
env.w("        <div class=\"rb-box\" style=\"text-align:start;font-size:14px;line-height:1.9;margin-bottom:28px\" data-testid=\"rb-bank\">\n            <strong>");
env.w(F.e(R.at(v.t, "bankDetails")));
env.w("</strong>\n            <div style=\"white-space:pre-line;margin-top:6px\">");
env.w(F.e(v.bank));
env.w("</div>\n        </div>\n    ");
}
env.w("    \n    ");
if (R.t(R.at(v.order, "receipt"))) {
env.w("        <p style=\"margin:0 0 16px\">\n            <a class=\"rb-btn\" href=\"");
env.w(F.e(v.base));
env.w(F.e(R.at(v.order, "receipt")));
env.w("\" target=\"_blank\" rel=\"noopener\" data-testid=\"rb-receipt\">");
env.w(F.e(R.at(v.thanks, "receipt")));
env.w("</a>\n        </p>\n    ");
}
env.w("    <a class=\"rb-btn-ghost\" href=\"");
env.w(F.e(v.base));
env.w("/\" data-testid=\"rb-continue\">");
env.w(F.e(R.at(v.thanks, "continue")));
env.w("</a>\n</section>\n");
env.stopSection();
env.w("\n");
env.w(R.s((await env.render("store.ribbon.layout", null, { ...v }))));
}
