// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Money } from '../classes/Money.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {

env.w("<!DOCTYPE html>\n<html lang=\"ar\" dir=\"rtl\">\n<head><meta charset=\"utf-8\"></head>\n<body style=\"font-family: Tahoma, Arial, sans-serif; background:#f3f4f6; margin:0; padding:24px; color:#1f2937;\">\n    <div style=\"max-width:560px; margin:0 auto; background:#fff; border-radius:16px; overflow:hidden; border:1px solid #eee;\">\n        <div style=\"background:#7c3aed; color:#fff; padding:20px 24px;\">\n            <h1 style=\"margin:0; font-size:18px;\">🌹 ");
env.w(F.e(F.__("طلب جديد في متجرك")));
env.w("</h1>\n            <p style=\"margin:6px 0 0; font-size:13px; opacity:.9;\">Abad POS</p>\n        </div>\n        <div style=\"padding:24px;\">\n            <p style=\"font-size:15px;\">");
env.w(F.e(F.__("تم تسجيل طلب جديد رقم")));
env.w(" <strong>");
env.w(F.e(R.prop(v.order, "number")));
env.w("</strong>.</p>\n            <table style=\"width:100%; border-collapse:collapse; font-size:14px; margin-top:12px;\">\n                <tr><td style=\"padding:6px 0; color:#6b7280;\">");
env.w(F.e(F.__("العميل")));
env.w("</td><td style=\"padding:6px 0; text-align:left; font-weight:bold;\">");
env.w(F.e((R.prop(v.order, "customer_name") ?? F.__("عميل نقدي"))));
env.w("</td></tr>\n                <tr><td style=\"padding:6px 0; color:#6b7280;\">");
env.w(F.e(F.__("الموظف")));
env.w("</td><td style=\"padding:6px 0; text-align:left;\">");
env.w(F.e((R.prop(v.order, "employee_name") ?? "—")));
env.w("</td></tr>\n                <tr><td style=\"padding:6px 0; color:#6b7280;\">");
env.w(F.e(F.__("وسيلة الدفع")));
env.w("</td><td style=\"padding:6px 0; text-align:left;\">");
env.w(F.e(F.__(R.prop(v.order, "payment_method"))));
env.w("</td></tr>\n                <tr><td style=\"padding:6px 0; color:#6b7280;\">");
env.w(F.e(F.__("الإجمالي")));
env.w("</td><td style=\"padding:6px 0; text-align:left; font-weight:bold; color:#7c3aed;\">");
env.w(F.e(Money.format(R.num(R.prop(v.order, "total")), v.currency)));
env.w("</td></tr>\n                <tr><td style=\"padding:6px 0; color:#6b7280;\">");
env.w(F.e(F.__("الوقت")));
env.w("</td><td style=\"padding:6px 0; text-align:left;\">");
env.w(F.e(R.call(F.optional(R.prop(v.order, "ordered_at")), "format", ["Y-m-d H:i"])));
env.w("</td></tr>\n            </table>\n        </div>\n        <div style=\"padding:16px 24px; background:#f9fafb; font-size:12px; color:#9ca3af; text-align:center;\">\n            ");
env.w(F.e(F.__("رسالة آلية من نظام Abad POS")));
env.w("\n        </div>\n    </div>\n</body>\n</html>\n");
}
