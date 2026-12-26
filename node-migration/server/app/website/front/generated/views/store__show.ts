// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Storefront } from '../classes/Storefront.js'
import { R, F, Str } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.w("\n<!DOCTYPE html>\n<html lang=\"ar\" dir=\"rtl\">\n<head>\n    <meta charset=\"utf-8\">\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">\n\n    \n    <title>");
env.w(F.e(R.at(v.seo, "title")));
env.w("</title>\n    <meta name=\"description\" content=\"");
env.w(F.e(R.at(v.seo, "description")));
env.w("\">\n    ");
if (!R.t(R.at(v.seo, "index"))) {
env.w("        <meta name=\"robots\" content=\"noindex, nofollow\">\n    ");
}
env.w("\n    \n    ");
if (R.t(R.at(v.seo, "canonical"))) {
env.w("        <link rel=\"canonical\" href=\"");
env.w(F.e(R.at(v.seo, "canonical")));
env.w("\">\n    ");
}
env.w("\n    <meta property=\"og:type\" content=\"website\">\n    <meta property=\"og:title\" content=\"");
env.w(F.e(R.at(v.seo, "title")));
env.w("\">\n    <meta property=\"og:description\" content=\"");
env.w(F.e(R.at(v.seo, "description")));
env.w("\">\n    ");
if (R.t(v.logo)) {
env.w("        <meta property=\"og:image\" content=\"");
env.w(F.e(v.logo));
env.w("\">\n    ");
}
env.w("\n    <link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n    <link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\n    <link href=\"https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap\" rel=\"stylesheet\">\n\n    <style>\n        :root {\n            --accent: ");
env.w(F.e(R.at(v.theme, "accent")));
env.w(";\n            --soft: ");
env.w(F.e(R.at(v.theme, "soft")));
env.w(";\n            --ink: ");
env.w(F.e(R.at(v.theme, "ink")));
env.w(";\n            --line: #e9e9e9;\n        }\n        * { box-sizing: border-box; }\n        body {\n            margin: 0;\n            font-family: 'IBM Plex Sans Arabic', system-ui, sans-serif;\n            color: #111;\n            background: #fff;\n            -webkit-text-size-adjust: 100%;\n        }\n        a { color: inherit; }\n        .wrap { max-width: 1100px; margin: 0 auto; padding: 0 16px; }\n\n        /* الترويسة */\n        header.hero { background: var(--soft); border-bottom: 1px solid var(--line); }\n        .hero-in { display: flex; align-items: center; gap: 16px; padding: 28px 0; }\n        .logo { width: 72px; height: 72px; border-radius: 18px; object-fit: contain;\n                background: #fff; border: 1px solid var(--line); flex-shrink: 0; }\n        .hero h1 { margin: 0; font-size: 24px; line-height: 1.3; color: var(--ink); }\n        .hero p { margin: 6px 0 0; font-size: 14px; color: #555; max-width: 60ch; }\n        .meta .rating { display: inline-flex; align-items: center; gap: 6px; }\n        .meta .rating a { color: inherit; text-decoration: none; display: inline-flex; align-items: center; gap: 4px; }\n        .meta .rating a:hover { text-decoration: underline; }\n        .meta .rating .src { font-size: 11px; color: #888; }\n        .meta { margin-top: 10px; display: flex; flex-wrap: wrap; gap: 8px 16px; font-size: 13px; color: #666; }\n\n        /* الأقسام */\n        /* يُمرَّر بالإصبع ولا يُرسم شريطُه — كـ`.no-scrollbar` في app.css، وهي لا تُحمَّل هنا */\n        nav.cats { display: flex; gap: 8px; overflow-x: auto; padding: 14px 0; scrollbar-width: none; -ms-overflow-style: none; }\n        nav.cats::-webkit-scrollbar { display: none; }\n        nav.cats button {\n            font: inherit; font-size: 14px; white-space: nowrap; cursor: pointer;\n            border: 1px solid var(--line); background: #fff; color: #444;\n            border-radius: 999px; padding: 9px 16px; min-height: 44px;\n        }\n        nav.cats button[aria-pressed=\"true\"] { background: var(--accent); border-color: var(--accent); color: #fff; }\n\n        /* الشبكة */\n        .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; padding-bottom: 32px; }\n        @media (min-width: 700px) { .grid { grid-template-columns: repeat(3, 1fr); } }\n        @media (min-width: 1000px) { .grid { grid-template-columns: repeat(4, 1fr); } }\n\n        .card { border: 1px solid var(--line); border-radius: 16px; overflow: hidden; background: #fff; display: flex; flex-direction: column; }\n        .shot { aspect-ratio: 1 / 1; background: var(--soft); display: flex; align-items: center; justify-content: center; }\n        .shot img { width: 100%; height: 100%; object-fit: cover; display: block; }\n        .shot span { font-size: 34px; }\n        .body { padding: 12px; display: flex; flex-direction: column; gap: 6px; flex: 1; }\n        .body h3 { margin: 0; font-size: 15px; font-weight: 600; }\n        .body .desc { margin: 0; font-size: 12px; color: #777; line-height: 1.5; }\n        .price { font-size: 16px; font-weight: 700; color: var(--accent); }\n        .price .from { font-size: 12px; font-weight: 500; opacity: .7; }\n        .out { font-size: 12px; color: #b91c1c; font-weight: 600; }\n\n        .order {\n            margin-top: auto; display: block; text-align: center; text-decoration: none;\n            background: var(--accent); color: #fff; font-weight: 600; font-size: 14px;\n            border-radius: 999px; padding: 11px 12px; min-height: 44px; line-height: 22px;\n        }\n        .order[aria-disabled=\"true\"] { background: #e5e5e5; color: #999; pointer-events: none; }\n\n        /* الدفع والتواصل */\n        section.pay { background: var(--soft); border-top: 1px solid var(--line); padding: 28px 0; }\n        section.pay h2 { margin: 0 0 12px; font-size: 17px; color: var(--ink); }\n        .pill { display: inline-block; background: #fff; border: 1px solid var(--line);\n                border-radius: 999px; padding: 8px 14px; font-size: 13px; margin: 0 0 8px 8px; }\n        .bank { margin: 10px 0 0; font-size: 13px; color: #444; white-space: pre-line; line-height: 1.7; }\n\n        footer { padding: 22px 0 34px; font-size: 12px; color: #999; text-align: center; }\n        footer a { color: #666; }\n        .empty { padding: 60px 0; text-align: center; color: #888; }\n    </style>\n\n    \n    ");
if (!!R.t(v.analytics)) {
env.w("        ");
env.w(R.s(v.analytics));
env.w("\n    ");
}
env.w("</head>\n<body>\n\n");
if (R.t((v.preview ?? false))) {
env.w("    <div style=\"background:#111827;color:#fff;padding:8px 16px;text-align:center;font-size:13px\">\n        معاينة — هكذا يظهر متجرك، ولا يفتح هذه الصفحة أحد سواك.\n    </div>\n");
}
env.w("\n\n<header class=\"hero\">\n    <div class=\"wrap hero-in\">\n        ");
if (R.t(v.logo)) {
env.w("            <img class=\"logo\" src=\"");
env.w(F.e(v.logo));
env.w("\" alt=\"");
env.w(F.e(R.prop(v.business, "name")));
env.w("\">\n        ");
}
env.w("        <div>\n            <h1>");
env.w(F.e(v.headline));
env.w("</h1>\n            ");
if ((v.about !== "")) {
env.w("                <p>");
env.w(F.e(v.about));
env.w("</p>\n            ");
}
env.w("            <div class=\"meta\">\n                ");
if (R.t(v.address)) {
env.w("<span>📍 ");
env.w(F.e(v.address));
env.w("</span>");
}
env.w("                ");
if (R.t(v.phone)) {
env.w("<span dir=\"ltr\">📞 ");
env.w(F.e(v.phone));
env.w("</span>");
}
env.w("                \n                ");
if (R.t(v.google)) {
env.w("                    <span class=\"rating\">\n                        <a href=\"");
env.w(F.e(R.at(v.google, "url")));
env.w("\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">\n                            <span aria-hidden=\"true\">★</span>\n                            <span dir=\"ltr\">");
env.w(F.e(F.number_format(R.at(v.google, "rating"), 1)));
env.w("</span>\n                            <span>(");
env.w(F.e(R.at(v.google, "count")));
env.w(" تقييم)</span>\n                        </a>\n                        <span class=\"src\">المصدر: Google</span>\n                    </span>\n                ");
}
env.w("            </div>\n        </div>\n    </div>\n</header>\n\n<main class=\"wrap\">\n    ");
if ((F.count(v.products) === 0)) {
env.w("        \n        <p class=\"empty\">لا توجد منتجات معروضة حاليًا.</p>\n    ");
} else {
env.w("        ");
if (((F.count(v.categories) > 0) || (F.count((v.seasons ?? R.l())) > 0))) {
env.w("            <nav class=\"cats\" id=\"cats\">\n                <button type=\"button\" data-cat=\"all\" aria-pressed=\"true\">الكل</button>\n                \n                ");
v.__currentLoopData = (v.seasons ?? R.l());
env.addLoop(v.__currentLoopData);
L1: for (const [, v1] of R.each(v.__currentLoopData)) {
v.s = v1;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                    <button type=\"button\" data-cat=\"s");
env.w(F.e(R.at(v.s, "id")));
env.w("\" aria-pressed=\"false\">");
env.w(F.e(R.at(v.s, "name")));
env.w("</button>\n                ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("                ");
v.__currentLoopData = v.categories;
env.addLoop(v.__currentLoopData);
L2: for (const [, v2] of R.each(v.__currentLoopData)) {
v.c = v2;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                    <button type=\"button\" data-cat=\"");
env.w(F.e(R.at(v.c, "id")));
env.w("\" aria-pressed=\"false\">");
env.w(F.e(R.at(v.c, "name")));
env.w("</button>\n                ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("            </nav>\n        ");
}
env.w("\n        <div class=\"grid\" id=\"grid\">\n            ");
v.__currentLoopData = v.products;
env.addLoop(v.__currentLoopData);
L3: for (const [, v3] of R.each(v.__currentLoopData)) {
v.p = v3;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                ");
v.inSeasons = R.call(R.call(R.call(F.collect((v.seasons ?? R.l())), "filter", [(($s: any): any => F.in_array(R.int(R.at(v.p, "id")), R.at($s, "product_ids"), true))]), "map", [(($s: any): any => ("s" + R.s(R.at($s, "id"))))]), "implode", [" "]);
env.w("                <article class=\"card\" data-cat=\"");
env.w(F.e((R.at(v.p, "category_id") ?? "none")));
env.w("\" data-seasons=\"");
env.w(F.e(v.inSeasons));
env.w("\">\n                    <div class=\"shot\">\n                        ");
if (R.t(R.at(v.p, "image"))) {
env.w("                            \n                            <img src=\"");
env.w(F.e(R.at(v.p, "image")));
env.w("\" ");
if (R.t((R.at(v.p, "srcset") ?? null))) {
env.w(" srcset=\"");
env.w(F.e(R.at(v.p, "srcset")));
env.w("\" sizes=\"(min-width: 1100px) 257px, (min-width: 1000px) calc(25vw - 18px), (min-width: 700px) calc(33.34vw - 20px), calc(50vw - 23px)\" ");
}
env.w(" alt=\"");
env.w(F.e(R.at(v.p, "name")));
env.w("\" loading=\"lazy\">\n                        ");
} else {
env.w("                            <span>🌷</span>\n                        ");
}
env.w("                    </div>\n                    <div class=\"body\">\n                        <h3>");
env.w(F.e(R.at(v.p, "name")));
env.w("</h3>\n                        ");
if (R.t(R.at(v.p, "description"))) {
env.w("                            <p class=\"desc\">");
env.w(F.e(Str.limit(R.at(v.p, "description"), 80)));
env.w("</p>\n                        ");
}
env.w("                        \n                        ");
if ((R.t(v.showPrices) && (R.at(v.p, "price") != null))) {
env.w("                            <div class=\"price\">\n                                ");
if (R.t(R.at(v.p, "from"))) {
env.w("<span class=\"from\">من</span> ");
}
env.w("<span dir=\"ltr\">");
env.w(F.e(Storefront.amount(R.at(v.p, "price"), v.currency)));
env.w("</span>\n                            </div>\n                        ");
}
env.w("                        ");
if (!R.t(R.at(v.p, "available"))) {
env.w("                            <div class=\"out\">غير متوفّر حاليًا</div>\n                        ");
}
env.w("\n                        \n                        ");
if (R.t(R.at(v.p, "order_url"))) {
env.w("                            <a class=\"order\" href=\"");
env.w(F.e(R.at(v.p, "order_url")));
env.w("\" target=\"_blank\" rel=\"noopener\"\n                               ");
if (!R.t(R.at(v.p, "available"))) {
env.w(" aria-disabled=\"true\" ");
}
env.w(">\n                                اطلب عبر واتساب\n                            </a>\n                        ");
}
env.w("                    </div>\n                </article>\n            ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("        </div>\n    ");
}
env.w("</main>\n\n");
if ((R.t(v.cod) || R.t(v.transfer))) {
env.w("    <section class=\"pay\">\n        <div class=\"wrap\">\n            <h2>طريقة الدفع</h2>\n            ");
if (R.t(v.cod)) {
env.w("<span class=\"pill\">💵 الدفع عند الاستلام</span>");
}
env.w("            ");
if (R.t(v.transfer)) {
env.w("<span class=\"pill\">🏦 تحويل بنكي</span>");
}
env.w("            ");
if ((R.t(v.transfer) && (v.bank !== ""))) {
env.w("                <p class=\"bank\">");
env.w(F.e(v.bank));
env.w("</p>\n            ");
}
env.w("        </div>\n    </section>\n");
}
env.w("\n<footer>\n    <div class=\"wrap\">\n        ");
env.w(F.e(R.prop(v.business, "name")));
env.w("\n        ");
if (R.t(v.whatsapp)) {
env.w("            · <a href=\"https://wa.me/");
env.w(F.e(v.whatsapp));
env.w("\" target=\"_blank\" rel=\"noopener\">تواصل معنا</a>\n        ");
}
env.w("        \n        ");
v.__currentLoopData = (v.legalLinks ?? R.l());
env.addLoop(v.__currentLoopData);
L4: for (const [, v4] of R.each(v.__currentLoopData)) {
v.legal = v4;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("            · <a href=\"");
env.w(F.e(R.at(v.legal, "href")));
env.w("\" data-testid=\"store-legal-");
env.w(F.e(R.at(v.legal, "key")));
env.w("\">");
env.w(F.e(R.at(v.legal, "label")));
env.w("</a>\n        ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("    </div>\n</footer>\n\n");
if ((F.count(v.categories) > 0)) {
env.w("<script>\n    /* تصفيةٌ في المتصفّح: الصفحة وصلت كاملةً، فلا رحلةَ خادمٍ لتبديل قسم */\n    document.getElementById('cats').addEventListener('click', function (e) {\n        var btn = e.target.closest('button');\n        if (!btn) return;\n        var pick = btn.dataset.cat;\n        this.querySelectorAll('button').forEach(function (b) {\n            b.setAttribute('aria-pressed', String(b === btn));\n        });\n        document.querySelectorAll('#grid .card').forEach(function (card) {\n            var inSeason = pick.charAt(0) === 's' && (' ' + (card.dataset.seasons || '') + ' ').indexOf(' ' + pick + ' ') !== -1;\n            card.style.display = (pick === 'all' || card.dataset.cat === pick || inSeason) ? '' : 'none';\n        });\n    });\n</script>\n");
}
env.w("\n</body>\n</html>\n");
}
