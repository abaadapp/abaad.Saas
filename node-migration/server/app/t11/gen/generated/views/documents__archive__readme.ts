// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Paper } from '../classes/Paper.js'
import { Sheets } from '../classes/Sheets.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
let _t1: any, _t2: any, _t3: any, _t4: any, _t5: any, _t6: any; 
env.w("\n");
v.labels = R.m(["المتجر", Paper.pair("المتجر")], ["فترة الأرشيف", Paper.pair("فترة الأرشيف")], ["تاريخ الإنشاء", Paper.pair("تاريخ الإنشاء")], ["المنطقة الزمنية", Paper.pair("المنطقة الزمنية")], ["العملة", Paper.pair("العملة")], ["إصدار الأرشيف", Paper.pair("إصدار الأرشيف")]);
v.rows = R.m(["المتجر", R.prop(v.business, "name")], ["فترة الأرشيف", ((R.s(R.call((await R.call(v.period, "start", [])), "format", ["Y-m-d"])) + " — ") + R.s(R.call((await R.call(v.period, "end", [])), "format", ["Y-m-d"])))], ["تاريخ الإنشاء", R.call(v.generatedAt, "format", ["Y-m-d H:i"])], ["المنطقة الزمنية", v.timezone], ["العملة", R.s((R.at(v.currency, "code") ?? ""))], ["إصدار الأرشيف", R.s(v.version)]);
(_t1 = Paper.pair("الأرشيف الشهري للبيانات"), v.titleAr = R.at(_t1, 0), v.titleEn = R.at(_t1, 1), _t1);
(_t2 = Paper.pair("محتويات الأرشيف"), v.contentsAr = R.at(_t2, 0), v.contentsEn = R.at(_t2, 1), _t2);
(_t3 = Paper.pair("القسم"), v.sectionAr = R.at(_t3, 0), v.sectionEn = R.at(_t3, 1), _t3);
(_t4 = Paper.pair("عدد السجلات"), v.countAr = R.at(_t4, 0), v.countEn = R.at(_t4, 1), _t4);
env.w("<!DOCTYPE html>\n<html>\n<head>\n    <meta charset=\"utf-8\">\n    <style>\n        body { font-family: sans-serif; font-size: 10pt; color: #111; }\n        h1 { font-size: 16pt; margin: 0 0 2pt; }\n        h2 { font-size: 11pt; margin: 18pt 0 6pt; }\n        .sub { font-size: 10pt; color: #555; margin: 0 0 14pt; }\n        table { width: 100%; border-collapse: collapse; }\n        td, th { padding: 4pt 6pt; border-bottom: 1px solid #e5e5e5; vertical-align: top; }\n        th { background: #111; color: #fff; text-align: start; font-size: 9pt; }\n        .lbl { width: 38%; color: #555; }\n        .lbl2 { font-size: 8pt; color: #999; }\n        .warn { border: 1px solid #111; padding: 8pt 10pt; margin-top: 18pt; font-size: 9pt; line-height: 1.6; }\n    </style>\n</head>\n<body>\n\n<h1>");
env.w(F.e(v.titleAr));
env.w("</h1>\n");
if ((v.titleEn !== "")) {
env.w("    <p class=\"sub\">");
env.w(F.e(v.titleEn));
env.w("</p>\n");
}
env.w("\n<table>\n    ");
v.__currentLoopData = v.rows;
env.addLoop(v.__currentLoopData);
L1: for (const [k1, v1] of R.each(v.__currentLoopData)) {
v.key = k1;
v.value = v1;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("        ");
(_t5 = R.at(v.labels, v.key), v.first = R.at(_t5, 0), v.second = R.at(_t5, 1), _t5);
env.w("        <tr>\n            <td class=\"lbl\">\n                ");
env.w(F.e(v.first));
env.w("\n                ");
if ((v.second !== "")) {
env.w("<br><span class=\"lbl2\">");
env.w(F.e(v.second));
env.w("</span>");
}
env.w("            </td>\n            <td>");
env.w(F.e(v.value));
env.w("</td>\n        </tr>\n    ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("</table>\n\n<h2>");
env.w(F.e(v.contentsAr));
if ((v.contentsEn !== "")) {
env.w(" <span class=\"lbl2\">— ");
env.w(F.e(v.contentsEn));
env.w("</span>");
}
env.w("</h2>\n\n<table>\n    <tr>\n        <th>");
env.w(F.e(v.sectionAr));
if ((v.sectionEn !== "")) {
env.w(" <span style=\"font-size:8pt\">/ ");
env.w(F.e(v.sectionEn));
env.w("</span>");
}
env.w("</th>\n        <th>");
env.w(F.e(v.countAr));
if ((v.countEn !== "")) {
env.w(" <span style=\"font-size:8pt\">/ ");
env.w(F.e(v.countEn));
env.w("</span>");
}
env.w("</th>\n    </tr>\n    ");
v.__currentLoopData = v.sections;
env.addLoop(v.__currentLoopData);
L2: for (const [k2, v2] of R.each(v.__currentLoopData)) {
v.name = k2;
v.count = v2;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("        ");
(_t6 = Paper.pair((R.at(Sheets.FILES, v.name) ?? v.name)), v.secAr = R.at(_t6, 0), v.secEn = R.at(_t6, 1), _t6);
env.w("        <tr>\n            <td>\n                ");
env.w(F.e(v.secAr));
env.w("\n                ");
if ((v.secEn !== "")) {
env.w("<br><span class=\"lbl2\">");
env.w(F.e(v.secEn));
env.w("</span>");
}
env.w("            </td>\n            <td>");
env.w(F.e(v.count));
env.w("</td>\n        </tr>\n    ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("</table>\n\n\n<div class=\"warn\">\n    <strong>تنبيه:</strong>\n    هذا الأرشيف الشهري تصديرٌ مقروء لبيانات النشاط، وليس نسخةً احتياطيةً تقنيةً\n    كاملةً تُستعاد بها قاعدة البيانات. يمثّل ما كان متاحًا من بيانات هذه الفترة\n    لحظةَ إنشائه.\n    <br><br>\n    <strong>Notice:</strong>\n    This monthly archive is a readable business data export and is not a complete\n    technical database restore backup. It reflects the data available for this\n    period at the time it was generated.\n</div>\n\n</body>\n</html>\n");
}
