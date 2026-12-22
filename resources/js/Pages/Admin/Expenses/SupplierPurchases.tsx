import { CalendarCheck, ChevronDown, ChevronLeft, ShoppingCart } from "lucide-react";
import { Fragment, useState } from "react";
import SmartLink from "@/Components/SmartLink";
import { Badge } from "@/Components/ui/badge";
import { Card } from "@/Components/ui/card";
import { money, number } from "@/lib/format";
import { useTranslate } from "@/lib/i18n";
import { monthLabel, settlementVariant, stateLabel, stateVariant } from "@/lib/supplier-bills";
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

/** ما يزيده متجرٌ اختار طريقةَ سندات الموردين على الصفّ — لا يصل غيرَه */
export interface ChosenRowExtras {
    state: string | null;
    nature: string | null;
    nature_label: string;
    enters_profit: boolean;
    branch: string | null;
    account: string | null;
    remaining: number;
    settlement: { id: number; month: string; sequence: number; supplementary: boolean } | null;
}

type Bucket = { count: number; total: number; paid: number; outstanding: number };

export interface SettlementHeader {
    id: number;
    month: string;
    sequence: number;
    supplementary: boolean;
    status: string;
    count: number;
    total: number;
    paid: number;
    due: number;
    needs_approval: boolean;
    url: string;
}

export interface SupplierPurchasesData {
    category: string;
    rows: (SupplierPurchaseRow & Partial<ChosenRowExtras>)[];
    totals: Bucket & { profit?: Bucket; stock?: Bucket };
    /** موجودةٌ لمتجرٍ اختار طريقتَه وحده: «direct» أو «monthly» */
    mode?: "direct" | "monthly";
    settlements?: SettlementHeader[];
    /** الصفوف المعروضة أقلُّ من السندات: المجاميعُ لكلّها */
    truncated?: { shown: number; total: number } | null;
    banner?: {
        id: number;
        month: string;
        supplementary: boolean;
        due: number;
        count: number;
        needs_approval: boolean;
        url: string;
    } | null;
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
    locale = "ar",
}: {
    data: SupplierPurchasesData;
    currency: Currency;
    locale?: string;
}) {
    if (data.mode) {
        return <ChosenPurchases data={data} currency={currency} locale={locale} />;
    }

    return <SaudPurchasesCard data={data} currency={currency} />;
}

/**
 * متجرٌ اختار طريقةَ سندات الموردين: صفوفٌ مشتقّةٌ بطبيعتها وحالتها وفرعها وحسابها ومدفوعها ومتبقّيها، وسنداتُ التسوية
 * الشهرية تحت رأسِ تسويتها قابلةً للطيّ، والمجاميعُ مفصولةٌ بالطبيعة (ما يدخل الربح وما لا يدخله حتى البيع).
 */
function ChosenPurchases({
    data,
    currency,
    locale,
}: {
    data: SupplierPurchasesData;
    currency: Currency;
    locale: string;
}) {
    const t = useTranslate();
    const m = (v: number) => money(v, currency);
    const [open, setOpen] = useState<Record<number, boolean>>({});
    const headers = new Map((data.settlements ?? []).map((h) => [h.id, h]));

    // السندات تحت تسوياتها بترتيب ظهورها، وما بلا تسويةٍ صفوفٌ منفردة
    const order: (number | null)[] = [];
    const groups = new Map<number | null, typeof data.rows>();
    for (const r of data.rows) {
        const key = r.settlement && headers.has(r.settlement.id) ? r.settlement.id : null;
        if (key !== null && !groups.has(key)) order.push(key);
        const list = groups.get(key) ?? [];
        list.push(r);
        groups.set(key, list);
    }
    const loose = groups.get(null) ?? [];

    const line = (r: (typeof data.rows)[number]) => (
        <tr
            key={r.id}
            data-testid={`supplier-row-${r.id}`}
            className={`border-t border-[var(--ui-border,#e8e8e8)] ${r.cancelled ? "text-[#9ca3af]" : ""}`}
        >
            <td className="hidden p-2 whitespace-nowrap sm:table-cell" dir="ltr">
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
            </td>
            <td className="hidden p-2 sm:table-cell">
                {t(r.nature_label ?? "")}
                {!r.enters_profit && (
                    <div className="text-[11px] text-[#9ca3af]">
                        {t("لا تدخل الربح حتى البيع")}
                    </div>
                )}
            </td>
            <td className="hidden p-2 sm:table-cell">{r.branch ?? "—"}</td>
            <td className="hidden p-2 sm:table-cell">{r.account ?? "—"}</td>
            <td className={`p-2 text-end tabular-nums ${r.cancelled ? "line-through" : "font-semibold"}`}>
                {m(r.total)}
            </td>
            <td className="hidden p-2 text-end tabular-nums sm:table-cell">{m(r.paid)}</td>
            <td className="p-2 text-end tabular-nums">
                {(r.remaining ?? 0) > 0 ? (
                    <span className={r.overdue ? "text-[#b91c1c]" : "text-[#b45309]"}>{m(r.remaining ?? 0)}</span>
                ) : (
                    "—"
                )}
            </td>
            <td className="p-2">
                {r.state && (
                    <Badge variant={stateVariant(r.state)} className="whitespace-normal sm:whitespace-nowrap">
                        {t(stateLabel(r.state))}
                    </Badge>
                )}
            </td>
        </tr>
    );

    const bucket = (label: string, b: Bucket | undefined, testid: string) =>
        b && (
            <div data-testid={testid} className="py-0.5">
                {t(label)}:{" "}
                <span className="font-semibold text-[#111]">{m(b.total)}</span>
                {" — "}
                {t("المدفوع")}: <span className="font-semibold text-[#047857]">{m(b.paid)}</span>
                {" — "}
                {t("المتبقّي")}: <span className="font-semibold text-[#b45309]">{m(b.outstanding)}</span>
                <span className="text-[#9ca3af]"> ({number(b.count)})</span>
            </div>
        );

    return (
        <Card className="mt-4 overflow-hidden" data-testid="supplier-purchases">
            {data.banner && (
                <div
                    role="status"
                    data-testid="settlement-banner"
                    className="flex flex-wrap items-center gap-3 border-b border-[#ddd6fe] bg-[#f5f3ff] px-4 py-3"
                >
                    <CalendarCheck className="size-5 text-[#6d28d9]" />
                    <div className="min-w-0 text-[13px]">
                        <p className="font-semibold text-[#4c1d95]">
                            {data.banner.needs_approval
                                ? t("تسوية :month جاهزة للاعتماد", { month: monthLabel(data.banner.month, locale) })
                                : t("على تسوية :month مستحق للموردين", { month: monthLabel(data.banner.month, locale) })}
                        </p>
                        <p className="text-[12px] text-[#6d28d9]">
                            {t(":n سند", { n: data.banner.count })} — {t("المستحق")} {m(data.banner.due)}
                        </p>
                    </div>
                    <SmartLink
                        routeName="admin.purchases.settlements.show"
                        href={data.banner.url}
                        className="ms-auto text-[13px] font-medium text-[#6d28d9] hover:underline"
                    >
                        {data.banner.needs_approval ? t("اعتماد التسوية وسدادها") : t("سداد المستحق")}
                    </SmartLink>
                </div>
            )}

            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--ui-border,#e8e8e8)] px-4 py-3">
                <ShoppingCart className="size-4 text-[#6b7280]" />
                <h2 className="font-bold text-[#111]">{t(data.category)}</h2>
                <span className="text-[12px] text-[#9ca3af]">
                    {t("من سندات الموردين المعتمدة — تُفتح من سندها ولا تُعدَّل هنا")}
                </span>
            </div>

            {data.rows.length === 0 ? (
                <p className="px-4 py-6 text-center text-[13px] text-[#9ca3af]">
                    {t("لا مشتريات معتمدة في هذه الفترة")}
                </p>
            ) : (
                <div className="no-scrollbar overflow-x-auto">
                    <table className="w-full text-[13px] sm:min-w-[980px]">
                        <thead className="bg-[#fafafa] text-[12px] text-[#71717a]">
                            <tr>
                                <th className="hidden p-2 text-start sm:table-cell">{t("التاريخ")}</th>
                                <th className="p-2 text-start">{t("المورد")}</th>
                                <th className="p-2 text-start">{t("المستند")}</th>
                                <th className="hidden p-2 text-start sm:table-cell">{t("طبيعة الشراء")}</th>
                                <th className="hidden p-2 text-start sm:table-cell">{t("الفرع")}</th>
                                <th className="hidden p-2 text-start sm:table-cell">{t("الحساب المالي")}</th>
                                <th className="p-2 text-end">{t("المبلغ")}</th>
                                <th className="hidden p-2 text-end sm:table-cell">{t("المدفوع")}</th>
                                <th className="p-2 text-end">{t("المتبقّي")}</th>
                                <th className="p-2 text-start">{t("الحالة")}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {order.map((id) => {
                                const h = headers.get(id as number)!;
                                const isOpen = open[h.id] ?? false;

                                return (
                                    <Fragment key={`g${h.id}`}>
                                        <tr
                                            data-testid={`settlement-group-${h.id}`}
                                            className="border-t border-[var(--ui-border,#e8e8e8)] bg-[#faf5ff]"
                                        >
                                            <td colSpan={6} className="p-2">
                                                <button
                                                    type="button"
                                                    aria-expanded={isOpen}
                                                    onClick={() => setOpen({ ...open, [h.id]: !isOpen })}
                                                    className="inline-flex items-center gap-1 font-semibold text-[#4c1d95]"
                                                >
                                                    {isOpen ? (
                                                        <ChevronDown className="size-4" />
                                                    ) : (
                                                        <ChevronLeft className="size-4 rtl:rotate-0 ltr:rotate-180" />
                                                    )}
                                                    {h.supplementary
                                                        ? t("تسوية :month — تكميلية :n", {
                                                              month: monthLabel(h.month, locale),
                                                              n: h.sequence,
                                                          })
                                                        : t("تسوية :month", { month: monthLabel(h.month, locale) })}
                                                </button>
                                                <span className="ms-2 text-[11px] text-[#9ca3af]">
                                                    {t(":n سند", { n: h.count })}
                                                </span>
                                                <Badge variant={settlementVariant(h.status)} className="ms-2">
                                                    {t(h.status)}
                                                </Badge>
                                                <SmartLink
                                                    routeName="admin.purchases.settlements.show"
                                                    href={h.url}
                                                    className="ms-3 text-[12px] text-[#2563eb] hover:underline"
                                                >
                                                    {t("عرض التسوية")}
                                                </SmartLink>
                                                {/* وفي الجوّال تُخفى خلايا المبالغ فيُقال المتبقّي هنا */}
                                                <span className="mt-1 block text-[12px] font-semibold text-[#b45309] sm:hidden">
                                                    {t("المتبقّي")}: {h.due > 0 ? m(h.due) : "—"}
                                                </span>
                                            </td>
                                            <td className="hidden p-2 text-end font-semibold tabular-nums sm:table-cell">{m(h.total)}</td>
                                            <td className="hidden p-2 text-end tabular-nums sm:table-cell">{m(h.paid)}</td>
                                            <td className="hidden p-2 text-end tabular-nums text-[#b45309] sm:table-cell">
                                                {h.due > 0 ? m(h.due) : "—"}
                                            </td>
                                            <td className="hidden sm:table-cell" />
                                        </tr>
                                        {isOpen && (groups.get(h.id) ?? []).map(line)}
                                    </Fragment>
                                );
                            })}
                            {loose.map(line)}
                        </tbody>
                    </table>
                </div>
            )}

            {data.truncated && (
                <p
                    role="status"
                    data-testid="rows-truncated"
                    className="border-t border-[#fde68a] bg-[#fffbeb] px-4 py-2 text-[12px] text-[#92400e]"
                >
                    {t("المعروض :shown من :total سندًا (الأحدث) — المجاميع أدناه تشمل كل السندات في الفترة", {
                        shown: data.truncated.shown,
                        total: data.truncated.total,
                    })}
                </p>
            )}
            <div className="border-t border-[var(--ui-border,#e8e8e8)] bg-[#fafafa] px-4 py-3 text-sm text-[#374151]">
                {bucket("تدخل الربح (تشغيلية ومباشرة)", data.totals.profit, "totals-profit")}
                {bucket("مخزونية — لا تدخل الربح حتى البيع", data.totals.stock, "totals-stock")}
            </div>
            <p className="border-t border-[var(--ui-border,#e8e8e8)] px-4 py-2.5 text-[12px] text-[#9ca3af]">
                {t(
                    "المدفوع والمستحق في إجماليات المصروفات أعلاه يعدّان ما يدخل الربح وحده؛ والمشتريات المخزونية ثمنها في المخزون ويُحسب تكلفةً عند البيع مرة واحدة.",
                )}
            </p>
        </Card>
    );
}

function SaudPurchasesCard({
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
