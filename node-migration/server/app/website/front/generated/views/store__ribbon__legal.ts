// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { StoreLegal } from '../classes/StoreLegal.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.startSection("title", ((R.s(v.legalTitle) + " — ") + R.s(R.prop(v.business, "name"))));
env.startSection("content");
env.w("<section class=\"rb-screen\" data-testid=\"rb-legal\">\n    <div style=\"background:var(--rb-soft)\">\n        <div class=\"rb-wrap\" style=\"padding:clamp(32px,4.5vw,64px) 24px;display:flex;flex-direction:column;gap:14px\">\n            <h1 class=\"rb-h1\" style=\"margin:0\" data-testid=\"rb-legal-title\">");
env.w(F.e(v.legalTitle));
env.w("</h1>\n            ");
if (R.t(v.legalUpdated)) {
env.w("                <div style=\"font-size:13px;color:var(--rb-muted, #6b6b5a)\" data-testid=\"rb-legal-updated\">");
env.w(F.e(((v.lang === "en") ? "Last updated" : "آخر تحديث")));
env.w(": <bdi dir=\"ltr\">");
env.w(F.e(v.legalUpdated));
env.w("</bdi></div>\n            ");
}
env.w("        </div>\n    </div>\n\n    <div class=\"rb-wrap\" style=\"padding:clamp(32px,4.5vw,64px) 24px\">\n        <article style=\"max-width:760px;font-size:16px;line-height:1.9;overflow-wrap:anywhere\" data-testid=\"rb-legal-body\">\n            ");
v.__currentLoopData = v.legalBlocks;
env.addLoop(v.__currentLoopData);
L1: for (const [, v1] of R.each(v.__currentLoopData)) {
v.block = v1;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                ");
if ((R.at(v.block, "type") === "h")) {
env.w("                    <h2 style=\"font-size:20px;font-weight:500;margin:28px 0 10px\">");
env.w(F.e(R.at(v.block, "text")));
env.w("</h2>\n                ");
} else if ((R.at(v.block, "type") === "ul")) {
env.w("                    <ul style=\"margin:0 0 14px;padding-inline-start:22px\">\n                        ");
v.__currentLoopData = R.at(v.block, "items");
env.addLoop(v.__currentLoopData);
L2: for (const [, v2] of R.each(v.__currentLoopData)) {
v.item = v2;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                            <li style=\"margin:4px 0\">");
env.w(F.e(StoreLegal.inline(v.item)));
env.w("</li>\n                        ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("                    </ul>\n                ");
} else {
env.w("                    <p style=\"margin:0 0 14px\">");
env.w(F.e(StoreLegal.inline(R.at(v.block, "text"))));
env.w("</p>\n                ");
}
env.w("            ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("        </article>\n    </div>\n</section>\n");
env.stopSection();
env.w("\n");
env.w(R.s((await env.render("store.ribbon.layout", null, { ...v }))));
}
