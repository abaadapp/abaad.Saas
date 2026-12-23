// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, Str } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
let _t1: any; 
env.w("\n");
v.dir = (R.at(v.doc, "dir") ?? "rtl");
v.locale = (R.at(v.doc, "locale") ?? "ar");
v.desc = Str.limit((R.t(_t1 = R.at(v.head, "description")) ? _t1 : R.at(v.head, "title")), 155);
env.w("<!DOCTYPE html>\n<html lang=\"");
env.w(F.e(v.locale));
env.w("\" dir=\"");
env.w(F.e(v.dir));
env.w("\">\n<head>\n    <meta charset=\"utf-8\">\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">\n\n    <title>");
env.w(F.e(R.at(v.head, "title")));
env.w("</title>\n    <meta name=\"description\" content=\"");
env.w(F.e(v.desc));
env.w("\">\n\n    \n    <meta name=\"robots\" content=\"");
env.w(F.e(R.at(v.head, "robots")));
env.w("\">\n\n    \n    ");
if (R.t(v.canonical)) {
env.w("        <link rel=\"canonical\" href=\"");
env.w(F.e(v.canonical));
env.w("\">\n    ");
}
env.w("\n    <meta property=\"og:type\" content=\"website\">\n    <meta property=\"og:title\" content=\"");
env.w(F.e(R.at(v.head, "title")));
env.w("\">\n    <meta property=\"og:description\" content=\"");
env.w(F.e(v.desc));
env.w("\">\n    ");
if (R.t(R.at(v.head, "image"))) {
env.w("        <meta property=\"og:image\" content=\"");
env.w(F.e(R.at(v.head, "image")));
env.w("\">\n        <meta name=\"twitter:card\" content=\"summary_large_image\">\n    ");
} else {
env.w("        <meta name=\"twitter:card\" content=\"summary\">\n    ");
}
env.w("\n    \n    ");
if (!!R.t(R.at(R.at(v.doc, "theme"), "primary"))) {
env.w("        <meta name=\"theme-color\" content=\"");
env.w(F.e(R.at(R.at(v.doc, "theme"), "primary")));
env.w("\">\n    ");
}
env.w("\n    \n    <link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n    <link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\n\n    \n    ");
if (!!R.t(v.analytics)) {
env.w("        ");
env.w(R.s(v.analytics));
env.w("\n    ");
}
env.w("\n    ");
env.w(R.s((await R.fn(F.app("Illuminate\\Foundation\\Vite"))(R.l("resources/js/site.tsx")))));
env.w("</head>\n<body>\n    \n    \n    <div id=\"site\" data-page=\"");
env.w(F.e((v.page ?? "/")));
env.w("\">\n        <main style=\"max-width:42rem;margin:0 auto;padding:2rem 1.25rem;font:16px/1.7 system-ui,sans-serif\">\n            <h1>");
env.w(F.e(R.at(v.head, "title")));
env.w("</h1>\n            ");
if ((v.desc !== "")) {
env.w("                <p>");
env.w(F.e(v.desc));
env.w("</p>\n            ");
}
env.w("            \n            ");
v.__currentLoopData = v.outline;
env.addLoop(v.__currentLoopData);
L1: for (const [, v1] of R.each(v.__currentLoopData)) {
v.line = v1;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                ");
if ((!R.same(v.line, R.at(v.head, "title")) && !R.same(v.line, R.at(v.head, "description")))) {
env.w("                    <p>");
env.w(F.e(v.line));
env.w("</p>\n                ");
}
env.w("            ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("        </main>\n    </div>\n\n    \n    \n    ");
if (!R.same((v.legalLinks ?? R.l()), R.l())) {
env.w("        <nav aria-label=\"الصفحات القانونية\" data-testid=\"site-legal\" style=\"display:flex;flex-wrap:wrap;justify-content:center;gap:0 18px;padding:12px 16px 20px;font:13px/1.6 system-ui,sans-serif\">\n            ");
v.__currentLoopData = v.legalLinks;
env.addLoop(v.__currentLoopData);
L2: for (const [, v2] of R.each(v.__currentLoopData)) {
v.legal = v2;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                <a href=\"");
env.w(F.e(R.at(v.legal, "href")));
env.w("\" style=\"color:inherit;min-height:44px;display:inline-flex;align-items:center\" data-testid=\"site-legal-");
env.w(F.e(R.at(v.legal, "key")));
env.w("\">");
env.w(F.e(R.at(v.legal, "label")));
env.w("</a>\n            ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("        </nav>\n    ");
}
env.w("\n    <script id=\"site-doc\" type=\"application/json\">");
env.w(R.s(F.json_encode(v.doc, (R.int((R.int((R.int((R.int(1) | R.int(2))) | R.int(4))) | R.int(8))) | R.int(256)), 512)));
env.w("</script>\n</body>\n</html>\n");
}
