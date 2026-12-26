// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { StoreLegal } from '../classes/StoreLegal.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.w("\n<!DOCTYPE html>\n<html lang=\"");
env.w(F.e(v.lang));
env.w("\" dir=\"");
env.w(F.e(((v.lang === "en") ? "ltr" : "rtl")));
env.w("\">\n<head>\n    <meta charset=\"utf-8\">\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n    <title>");
env.w(F.e(v.title));
env.w(" — ");
env.w(F.e(R.prop(v.business, "name")));
env.w("</title>\n    ");
if (R.t(v.canonical)) {
env.w("        <link rel=\"canonical\" href=\"");
env.w(F.e(v.canonical));
env.w("\">\n    ");
}
env.w("    <style>\n        * { box-sizing: border-box; }\n        body { margin: 0; background: #fafafa; color: #1f2933; font: 16px/1.85 system-ui, -apple-system, \"Segoe UI\", Tahoma, sans-serif; }\n        .wrap { max-width: 760px; margin: 0 auto; padding: 0 20px; }\n        header { background: #fff; border-bottom: 1px solid #e5e7eb; }\n        header .wrap { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 60px; flex-wrap: wrap; }\n        header a { color: inherit; text-decoration: none; font-weight: 600; min-height: 44px; display: flex; align-items: center; }\n        .lang { font-weight: 400; font-size: 14px; color: #4b5563; }\n        main { padding: 32px 0 48px; }\n        h1 { font-size: clamp(24px, 4vw, 32px); line-height: 1.35; margin: 0 0 6px; }\n        .updated { color: #6b7280; font-size: 13px; margin: 0 0 24px; }\n        h2 { font-size: 19px; margin: 28px 0 8px; }\n        p, ul { margin: 0 0 14px; } ul { padding-inline-start: 22px; } li { margin: 4px 0; }\n        article { overflow-wrap: anywhere; }\n        article a { color: #1d4ed8; }\n        footer { border-top: 1px solid #e5e7eb; padding: 20px 0 32px; font-size: 14px; color: #6b7280; }\n        footer nav { display: flex; flex-wrap: wrap; gap: 0 18px; }\n        footer a { color: #374151; min-height: 44px; display: inline-flex; align-items: center; }\n    </style>\n</head>\n<body>\n<header>\n    <div class=\"wrap\">\n        <a href=\"");
env.w(F.e(v.home));
env.w("\" data-testid=\"legal-home\">");
env.w(F.e(R.prop(v.business, "name")));
env.w("</a>\n        <a class=\"lang\" href=\"?lang=");
env.w(F.e(((v.lang === "en") ? "ar" : "en")));
env.w("\" data-testid=\"legal-lang\">");
env.w(F.e(((v.lang === "en") ? "العربية" : "English")));
env.w("</a>\n    </div>\n</header>\n<main class=\"wrap\" data-testid=\"legal-page\">\n    <h1 data-testid=\"legal-title\">");
env.w(F.e(v.title));
env.w("</h1>\n    ");
if (R.t(v.updated)) {
env.w("        <p class=\"updated\" data-testid=\"legal-updated\">");
env.w(F.e(((v.lang === "en") ? "Last updated" : "آخر تحديث")));
env.w(": <bdi dir=\"ltr\">");
env.w(F.e(v.updated));
env.w("</bdi></p>\n    ");
}
env.w("    <article data-testid=\"legal-body\">\n        ");
v.__currentLoopData = v.blocks;
env.addLoop(v.__currentLoopData);
L1: for (const [, v1] of R.each(v.__currentLoopData)) {
v.block = v1;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("            ");
if ((R.at(v.block, "type") === "h")) {
env.w("                <h2>");
env.w(F.e(R.at(v.block, "text")));
env.w("</h2>\n            ");
} else if ((R.at(v.block, "type") === "ul")) {
env.w("                <ul>\n                    ");
v.__currentLoopData = R.at(v.block, "items");
env.addLoop(v.__currentLoopData);
L2: for (const [, v2] of R.each(v.__currentLoopData)) {
v.item = v2;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                        <li>");
env.w(F.e(StoreLegal.inline(v.item)));
env.w("</li>\n                    ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("                </ul>\n            ");
} else {
env.w("                <p>");
env.w(F.e(StoreLegal.inline(R.at(v.block, "text"))));
env.w("</p>\n            ");
}
env.w("        ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("    </article>\n</main>\n<footer>\n    <div class=\"wrap\">\n        <nav aria-label=\"");
env.w(F.e(((v.lang === "en") ? "Legal" : "الصفحات القانونية")));
env.w("\" data-testid=\"legal-links\">\n            ");
v.__currentLoopData = v.links;
env.addLoop(v.__currentLoopData);
L3: for (const [, v3] of R.each(v.__currentLoopData)) {
v.link = v3;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                <a href=\"");
env.w(F.e(R.at(v.link, "href")));
env.w(F.e(((v.lang === "en") ? "?lang=en" : "")));
env.w("\" data-testid=\"legal-link-");
env.w(F.e(R.at(v.link, "key")));
env.w("\">");
env.w(F.e(R.at(v.link, "label")));
env.w("</a>\n            ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("        </nav>\n    </div>\n</footer>\n</body>\n</html>\n");
}
