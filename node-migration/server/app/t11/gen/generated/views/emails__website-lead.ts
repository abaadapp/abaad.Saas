// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.w("<!DOCTYPE html>\n<html lang=\"ar\" dir=\"rtl\">\n<head><meta charset=\"utf-8\"></head>\n<body style=\"font-family: Tahoma, Arial, sans-serif; background:#f3f4f6; margin:0; padding:24px; color:#1f2937;\">\n    <div style=\"max-width:560px; margin:0 auto; background:#fff; border-radius:16px; overflow:hidden; border:1px solid #eee;\">\n        <div style=\"background:#111827; color:#fff; padding:20px 24px;\">\n            <h1 style=\"margin:0; font-size:18px;\">");
env.w(F.e(F.__("طلب تواصل جديد من موقع أبعاد")));
env.w("</h1>\n            <p style=\"margin:6px 0 0; font-size:13px; opacity:.9;\">");
env.w(F.e(R.at(v.inquiry, "business_name")));
env.w("</p>\n        </div>\n        <div style=\"padding:24px; font-size:14px; line-height:1.9;\">\n            <table style=\"width:100%; border-collapse:collapse; font-size:14px;\">\n                <tr><td style=\"padding:6px 0; color:#6b7280; width:120px;\">");
env.w(F.e(F.__("الاسم")));
env.w("</td><td style=\"padding:6px 0;\">");
env.w(F.e(R.at(v.inquiry, "name")));
env.w("</td></tr>\n                <tr><td style=\"padding:6px 0; color:#6b7280;\">");
env.w(F.e(F.__("اسم النشاط")));
env.w("</td><td style=\"padding:6px 0;\">");
env.w(F.e(R.at(v.inquiry, "business_name")));
env.w("</td></tr>\n                <tr><td style=\"padding:6px 0; color:#6b7280;\">");
env.w(F.e(F.__("الهاتف")));
env.w("</td><td style=\"padding:6px 0;\" dir=\"ltr\">");
env.w(F.e(R.at(v.inquiry, "phone")));
env.w("</td></tr>\n                <tr><td style=\"padding:6px 0; color:#6b7280;\">");
env.w(F.e(F.__("البريد")));
env.w("</td><td style=\"padding:6px 0;\" dir=\"ltr\">");
env.w(F.e(R.at(v.inquiry, "email")));
env.w("</td></tr>\n                <tr><td style=\"padding:6px 0; color:#6b7280;\">");
env.w(F.e(F.__("نوع النشاط")));
env.w("</td><td style=\"padding:6px 0;\">");
env.w(F.e(R.at(v.inquiry, "activity")));
env.w("</td></tr>\n                <tr><td style=\"padding:6px 0; color:#6b7280;\">");
env.w(F.e(F.__("لغة الصفحة")));
env.w("</td><td style=\"padding:6px 0;\">");
env.w(F.e(R.at(v.inquiry, "locale")));
env.w("</td></tr>\n                <tr><td style=\"padding:6px 0; color:#6b7280;\">");
env.w(F.e(F.__("تاريخ الاستلام")));
env.w("</td><td style=\"padding:6px 0;\" dir=\"ltr\">");
env.w(F.e(R.at(v.inquiry, "received_at")));
env.w("</td></tr>\n                <tr><td style=\"padding:6px 0; color:#6b7280;\">");
env.w(F.e(F.__("المصدر")));
env.w("</td><td style=\"padding:6px 0;\">");
env.w(F.e(R.at(v.inquiry, "source")));
env.w("</td></tr>\n            </table>\n            <p style=\"margin:16px 0 6px; color:#6b7280;\">");
env.w(F.e(F.__("الرسالة")));
env.w("</p>\n            <div style=\"background:#f9fafb; border:1px solid #f3f4f6; border-radius:8px; padding:12px; white-space:pre-wrap;\">");
env.w(F.e(R.at(v.inquiry, "message")));
env.w("</div>\n            <p style=\"margin:20px 0 0;\">\n                <a href=\"");
env.w(F.e(R.at(v.inquiry, "lead_url")));
env.w("\" style=\"display:inline-block; background:#111827; color:#fff; text-decoration:none; border-radius:10px; padding:10px 18px; font-weight:bold;\">");
env.w(F.e(F.__("فتح ملف العميل في CRM")));
env.w("</a>\n            </p>\n            <p style=\"margin:12px 0 0; font-size:12px; color:#6b7280;\">");
env.w(F.e(F.__("اضغط «رد» ليصل ردّك إلى بريد صاحب الطلب مباشرة.")));
env.w("</p>\n        </div>\n        <div style=\"padding:16px 24px; background:#f9fafb; font-size:12px; color:#9ca3af; text-align:center;\">\n            ");
env.w(F.e(F.__("رسالة آلية من نظام أبعاد — الطلب محفوظ في CRM المنصة")));
env.w("\n        </div>\n    </div>\n</body>\n</html>\n");
}
