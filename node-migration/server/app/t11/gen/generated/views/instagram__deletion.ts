// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { InstagramDataDeletion } from '../classes/InstagramDataDeletion.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.w("<!doctype html>\n<html lang=\"ar\" dir=\"rtl\">\n<head>\n    <meta charset=\"utf-8\">\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n    <meta name=\"robots\" content=\"noindex\">\n    <title>");
env.w(F.e(F.__("حال طلب حذف البيانات")));
env.w("</title>\n    <style>\n        body { margin: 0; background: #f7f7f5; color: #111; font-family: system-ui, -apple-system, \"Segoe UI\", Tahoma, sans-serif; }\n        main { max-width: 520px; margin: 48px auto; padding: 24px 16px; }\n        .card { background: #fff; border: 1px solid #e8e8e8; border-radius: 14px; padding: 24px; }\n        h1 { font-size: 18px; margin: 0 0 12px; }\n        p { font-size: 14px; line-height: 1.7; color: #4b4b4b; margin: 0 0 8px; }\n        code { direction: ltr; display: inline-block; background: #f3f4f6; padding: 2px 8px; border-radius: 6px; }\n    </style>\n</head>\n<body>\n<main>\n    <div class=\"card\">\n        <h1>");
env.w(F.e(F.__("حال طلب حذف البيانات")));
env.w("</h1>\n        <p>");
env.w(F.e(F.__("رمز التأكيد")));
env.w(": <code>");
env.w(F.e(R.prop(v.row, "confirmation_code")));
env.w("</code></p>\n        ");
if (R.same(R.prop(v.row, "status"), InstagramDataDeletion.COMPLETED)) {
env.w("            <p>");
env.w(F.e(F.__("اكتمل الحذف: لم تعد أبعاد تحتفظ برمز دخول حسابك في إنستقرام ولا بإشعاراته.")));
env.w("</p>\n            <p>");
env.w(F.e(F.__("تاريخ الإتمام")));
env.w(": ");
env.w(F.e(R.call(R.prop(v.row, "completed_at"), "format", ["Y-m-d H:i"], true)));
env.w("</p>\n        ");
} else {
env.w("            <p>");
env.w(F.e(F.__("وصل طلبك ويُعالج الآن.")));
env.w("</p>\n        ");
}
env.w("    </div>\n</main>\n</body>\n</html>\n");
}
