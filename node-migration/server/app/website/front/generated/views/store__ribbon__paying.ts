// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.startSection("title", ((R.s(R.at(v.t, "payingTitle")) + " — ") + R.s(R.at(v.seo, "brand"))));
env.startSection("content");
env.w("\n<section class=\"rb-screen\" style=\"max-width:520px;margin:40px auto;padding:0 24px;text-align:center\" data-testid=\"rb-paying\">\n    <div style=\"width:64px;height:64px;border-radius:50%;background:var(--rb-soft);display:inline-flex;align-items:center;justify-content:center;font-size:26px\">⏳</div>\n    <h1 class=\"rb-h1\" style=\"margin-top:18px\">");
env.w(F.e(R.at(v.t, "payingTitle")));
env.w("</h1>\n    <p style=\"margin:10px 0 0;font-size:15px;line-height:1.9\">");
env.w(F.e((R.t(v.paid) ? R.at(v.t, "payingPaid") : R.at(v.t, "payingWait"))));
env.w("</p>\n    <p class=\"rb-note\" style=\"margin-top:18px\">");
env.w(F.e(R.at(v.t, "payingNote")));
env.w("</p>\n    <div style=\"margin-top:26px\"><a class=\"rb-btn-ghost\" href=\"");
env.w(F.e(v.base));
env.w("/\">");
env.w(F.e(R.at(v.t, "continueShopping")));
env.w("</a></div>\n</section>\n<script>\n    // ثمانِ ثوانٍ: تكفي لإشعارٍ متأخّر ولا تُثقل الخادم بتحديثٍ كلَّ لحظة\n    setTimeout(function () { window.location.reload(); }, 8000);\n</script>\n");
env.stopSection();
env.w("\n");
env.w(R.s((await env.render("store.ribbon.layout", null, { ...v }))));
}
