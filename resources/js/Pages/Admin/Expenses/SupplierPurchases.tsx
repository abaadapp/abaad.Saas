import { ShoppingCart } from "lucide-react";
import SmartLink from "@/Components/SmartLink";
import { Badge } from "@/Components/ui/badge";
import { Card } from "@/Components/ui/card";
import { money, number } from "@/lib/format";
import { useTranslate } from "@/lib/i18n";
import type { Currency } from "@/types";

export interface SupplierPurchaseRow {
    id: number;
    reference: string;
    entry: string | null;
    order: string | null;
    supplier: string | null;
    issued_at: string | null;
    due_at: string | null;
    total: number;
    paid: number;
    outstanding: number;
    status: string;
    cancelled: boolean;
    overdue: boolean;
    bank: string | null;
    paid_from: string[];
    url: string;
}

export interface SupplierPurchasesData {
    category: string;
    rows: SupplierPurchaseRow[];
    totals: { count: number; total: number; paid: number; outstanding: number };
}

const TONE: Record<string, "success" | "warning" | "danger" | "neutral"> = {
    مدفوع: "success",
    جزئي: "warning",
    "غير مدفوع": "danger",
};

/**
 * مشترياتُ الموردين في المصروفات الشهرية — لمتجر سعود وحده (`SaudPurchases::forExpenses`).
 *
 * صفوفٌ تُقرأ من سندات الموردين المعتمَدة لا تُكتب هنا: لا تُعدَّل ولا تُحذف من هذه الشاشة، وكلُّ
 * صفٍّ يفتح سندَه. ومجموعُها داخل إجماليات المصروفات المعروضة للعرض وحده (قرارُ المالك 2026-12-07) — ثمنُ البضاعة
 * مخزونٌ يخرج تكلفةً للمباع، لا مصروفُ تشغيلٍ يُخصم من الربح ثانيةً.
 */
export default function SupplierPurchases({
    data,
    currency,
}: {
    data: SupplierPurchasesData;
    currency: Currency;
}) {
    const t = useTranslate();
    const m = (v: number) => money(v, currency);

    return (
        <Card className="mt-4 overflow-hidden" data-testid="supplier-purchases">
            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--ui-border,#e8e8e8)] px-4 py-3">
                <ShoppingCart className="size-4 text-[#6b7280]" />
                <h2 className="font-bold text-[#111]">{t(data.category)}</h2>
                <span className="text-[12px] text-[#9ca3af]">
                    {t(
                        "من سندات الموردين المعتمدة — تُفتح من سندها ولا تُعدَّل هنا",
                    )}
                </span>
            </div>

            {data.rows.length === 0 ? (
                <p className="px-4 py-6 text-center text-[13px] text-[#9ca3af]">
                    {t("لا مشتريات معتمدة في هذه الفترة")}
                </p>
            ) : (
                <div className="no-scrollbar overflow-x-auto">
                    <table className="w-full min-w-[760px] text-[13px]">
                        <thead className="bg-[#fafafa] text-[12px] text-[#71717a]">
                            <tr>
                                <th className="p-2 text-start">
                                    {t("التاريخ")}
                                </th>
                                <th className="p-2 text-start">
                                    {t("المورد")}
                                </th>
                                <th className="p-2 text-start">
                                    {t("المستند")}
                                </th>
                                <th className="p-2 text-start">
                                    {t("الحساب البنكي")}
                                </th>
                                <th className="p-2 text-end">{t("المبلغ")}</th>
                                <th className="p-2 text-end">{t("المتبقّي")}</th>
                                <th className="p-2 text-start">
                                    {t("الحالة")}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.rows.map((r) => (
                                <tr
                                    key={r.id}
                                    className={`border-t border-[var(--ui-border,#e8e8e8)] ${r.cancelled ? "text-[#9ca3af]" : ""}`}
                                >
                                    <td
                                        className="p-2 whitespace-nowrap"
                                        dir="ltr"
                                    >
                                        {r.issued_at ?? "—"}
                                    </td>
                                    <td className="p-2">{r.supplier ?? "—"}</td>
                                    <td className="p-2">
                                        <SmartLink
                                            routeName="admin.purchases.invoices.show"
                                            href={r.url}
                                            className="font-mono text-[12px] text-[#2563eb] hover:underline"
                                        >
                                            {r.reference}
                                        </SmartLink>
                                        <div className="text-[11px] text-[#9ca3af]">
                                            {r.entry &&
                                                `${t("قيد")} ${r.entry}`}
                                            {r.order && ` · ${r.order}`}
                                        </div>
                                    </td>
                                    <td className="p-2">
                                        {r.paid_from.length > 0
                                            ? r.paid_from.join("، ")
                                            : (r.bank ?? "—")}
                                    </td>
                                    <td
                                        className={`p-2 text-end tabular-nums ${r.cancelled ? "line-through" : "font-semibold"}`}
                                    >
                                        {m(r.total)}
                                    </td>
                                    <td className="p-2 text-end tabular-nums">
                                        {r.outstanding > 0 ? (
                                            <span
                                                className={
                                                    r.overdue
                                                        ? "text-[#b91c1c]"
                                                        : "text-[#b45309]"
                                                }
                                            >
                                                {m(r.outstanding)}
                                            </span>
                                        ) : (
                                            "—"
                                        )}
                                    </td>
                                    <td className="p-2">
                                        <Badge
                                            variant={
                                                r.cancelled
                                                    ? "neutral"
                                                    : (TONE[r.status] ??
                                                      "neutral")
                                            }
                                        >
                                            {t(r.status)}
                                        </Badge>
                                        {r.due_at && r.outstanding > 0 && (
                                            <div
                                                className="mt-0.5 text-[11px] text-[#9ca3af]"
                                                dir="ltr"
                                            >
                                                {r.due_at}
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            <div className="border-t border-[var(--ui-border,#e8e8e8)] bg-[#fafafa] px-4 py-3 text-sm text-[#374151]">
                {t("إجمالي المشتريات")}:{" "}
                <span className="font-semibold text-[#111]">
                    {m(data.totals.total)}
                </span>
                {" — "}
                {t("المدفوع")}:{" "}
                <span className="font-semibold text-[#047857]">
                    {m(data.totals.paid)}
                </span>
                {data.totals.outstanding > 0 && (
                    <>
                        {" — "}
                        {t("مستحقّ للموردين")}:{" "}
                        <span className="font-semibold text-[#b45309]">
                            {m(data.totals.outstanding)}
                        </span>
                    </>
                )}
                <span className="text-[#9ca3af]">
                    {" "}
                    ({number(data.totals.count)})
                </span>
            </div>
            <p className="border-t border-[var(--ui-border,#e8e8e8)] px-4 py-2.5 text-[12px] text-[#9ca3af]">
                {t(
                    "داخل إجماليات المصروفات المعروضة أعلاه (المدفوع والمستحق) للعرض فقط، ولا تدخل الربح: ثمن البضاعة في المخزون ويُحسب تكلفةً عند البيع مرة واحدة.",
                )}
            </p>
        </Card>
    );
}
