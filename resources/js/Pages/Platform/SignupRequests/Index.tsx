import { router, usePage } from "@inertiajs/react";
import { Plus } from "lucide-react";
import PlatformLayout from "@/Layouts/PlatformLayout";
import PageHeader from "@/Components/PageHeader";
import SmartLink from "@/Components/SmartLink";
import Tabs from "@/Components/Tabs";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import { Input } from "@/Components/ui/input";
import { money } from "@/lib/format";
import { useTranslate } from "@/lib/i18n";
import type { Currency, PageProps } from "@/types";
import { sendLabel } from "./partials/Steps";
import { statusLabel } from "./Wizard";

interface Row {
    id: number;
    company_name: string | null;
    owner_name: string | null;
    phone: string | null;
    plan: string | null;
    total: string | null;
    status: string;
    approval_status: string;
    payment_status: string;
    document_status: string;
    send_status: string;
    assignee: string | null;
    updated_at: string;
    business_id: number | null;
    settlement_status?: "none" | "refund_due" | "refunded" | null;
    settlement_amount?: number | null;
}

interface Paged {
    data: Row[];
    links: { url: string | null; label: string; active: boolean }[];
    total: number;
}

interface Props {
    requests: Paged;
    filters: Record<string, string | undefined>;
    statuses: string[];
}

const DOC: Record<string, string> = {
    none: "لا مستند",
    issued: "صدر",
    outdated: "يحتاج مراجعة",
    cancelled: "ملغى",
};

/**
 * طلباتُ التسجيل — الاتفاقاتُ التي لم تُنشأ لها شركةٌ بعد.
 *
 * تبويبُ الحالة فوق جدولٍ يبحث ويصفّي ويرتّب في الخادم. والطلبُ غيرُ المكتمل لا يظهر في قائمة الشركات:
 * هنا وحدَه، ويُستكمل من صفّه.
 */
export default function SignupRequestsIndex() {
    const { requests, filters } = usePage<PageProps<Props>>().props;
    const { currency } = usePage<PageProps>().props as unknown as {
        currency: Currency;
    };
    const t = useTranslate();
    const current = filters.status ?? "";

    const go = (patch: Record<string, string | undefined>) =>
        router.get(
            route("super-admin.signup-requests.index"),
            { ...filters, ...patch, page: undefined },
            { preserveState: true, replace: true },
        );

    const tabs = [
        { key: "", label: "الكل" },
        ...[
            "draft",
            "awaiting_approval",
            "awaiting_payment",
            "ready",
            "completed",
            "cancelled",
        ].map((s) => ({ key: s, label: statusLabel(s) })),
    ];

    return (
        <PlatformLayout title="طلبات التسجيل">
            <PageHeader
                title="طلبات التسجيل"
                subtitle={t(
                    "اتفاقاتٌ قبل إنشاء الشركة — مسوّدات ومستندات مبدئية وسداد",
                )}
                actions={
                    <Button asChild>
                        <SmartLink
                            routeName="super-admin.signup-requests.new"
                            href={route("super-admin.signup-requests.new")}
                        >
                            <Plus />
                            {t("طلب تسجيل جديد")}
                        </SmartLink>
                    </Button>
                }
            />

            <Tabs
                className="mb-4"
                tabs={tabs}
                current={current}
                onChange={(k) => go({ status: k || undefined })}
            />

            <div className="mb-4 flex flex-wrap gap-2">
                <Input
                    className="max-w-xs"
                    placeholder={t("بحث بالاسم أو الهاتف")}
                    defaultValue={filters.q ?? ""}
                    onKeyDown={(e) =>
                        e.key === "Enter" &&
                        go({
                            q:
                                (e.target as HTMLInputElement).value ||
                                undefined,
                        })
                    }
                />
                <select
                    className="h-10 rounded-lg border border-[var(--border-strong,#dcdcdc)] bg-white px-3 text-sm"
                    value={filters.payment_status ?? ""}
                    onChange={(e) =>
                        go({ payment_status: e.target.value || undefined })
                    }
                    aria-label={t("حالة السداد")}
                >
                    <option value="">{t("كل حالات السداد")}</option>
                    <option value="unpaid">{t("غير مسدّد")}</option>
                    <option value="paid">{t("مسدّد")}</option>
                    <option value="waived">{t("بلا مقابل")}</option>
                </select>
                <select
                    className="h-10 rounded-lg border border-[var(--border-strong,#dcdcdc)] bg-white px-3 text-sm"
                    value={`${filters.sort ?? "updated_at"}:${filters.dir ?? "desc"}`}
                    onChange={(e) => {
                        const [sort, dir] = e.target.value.split(":");
                        go({ sort, dir });
                    }}
                    aria-label={t("الترتيب")}
                >
                    <option value="updated_at:desc">
                        {t("الأحدث تحديثًا")}
                    </option>
                    <option value="company_name:asc">{t("الاسم")}</option>
                    <option value="total:desc">{t("الإجمالي الأعلى")}</option>
                </select>
            </div>

            <div className="no-scrollbar overflow-x-auto rounded-xl border border-[var(--ui-border,#e8e8e8)] bg-white">
                <table className="w-full min-w-[860px] text-sm">
                    <thead>
                        <tr className="border-b text-[12px] text-[#6b7280]">
                            {[
                                "العميل",
                                "الهاتف",
                                "الباقة",
                                "الإجمالي",
                                "الحالة",
                                "الفاتورة",
                                "السداد",
                                "آخر تحديث",
                                "المسؤول",
                                "",
                            ].map((h) => (
                                <th
                                    key={h}
                                    className="px-3 py-2.5 text-start font-medium"
                                >
                                    {t(h)}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {requests.data.length === 0 && (
                            <tr>
                                <td
                                    colSpan={10}
                                    className="px-3 py-10 text-center text-[#6b7280]"
                                >
                                    {t("لا طلبات تسجيل.")}
                                </td>
                            </tr>
                        )}
                        {requests.data.map((r) => (
                            <tr
                                key={r.id}
                                className="border-b border-[var(--ui-border,#f0f0f0)] last:border-0"
                            >
                                <td className="px-3 py-2.5">
                                    <div className="font-medium">
                                        {r.company_name ?? "—"}
                                    </div>
                                    <div className="text-[12px] text-[#6b7280]">
                                        {r.owner_name}
                                    </div>
                                </td>
                                <td className="px-3 py-2.5" dir="ltr">
                                    {r.phone ?? "—"}
                                </td>
                                <td className="px-3 py-2.5">{r.plan ?? "—"}</td>
                                <td className="px-3 py-2.5" dir="ltr">
                                    {r.total != null
                                        ? money(r.total, currency)
                                        : "—"}
                                </td>
                                <td className="px-3 py-2.5">
                                    <Badge variant="outline">
                                        {t(statusLabel(r.status))}
                                    </Badge>
                                </td>
                                <td className="px-3 py-2.5 text-[12px]">
                                    {t(
                                        DOC[r.document_status] ??
                                            r.document_status,
                                    )}
                                    {r.send_status !== "none" && (
                                        <div className="text-[#6b7280]">
                                            {t(sendLabel(r.send_status))}
                                        </div>
                                    )}
                                </td>
                                <td className="px-3 py-2.5 text-[12px]">
                                    {r.payment_status === "paid"
                                        ? t("مسدّد")
                                        : r.payment_status === "waived"
                                          ? t("بلا مقابل")
                                          : t("غير مسدّد")}
                                    {r.settlement_status === "refund_due" && (
                                        <div>
                                            <Badge
                                                variant="outline"
                                                className="border-[#fde68a] bg-[#fffbeb] text-[#92400e]"
                                                data-testid="refund-badge"
                                            >
                                                {t("مستحقّ الردّ")}
                                                {r.settlement_amount != null &&
                                                    ` · ${money(r.settlement_amount, currency)}`}
                                            </Badge>
                                        </div>
                                    )}
                                    {r.settlement_status === "refunded" && (
                                        <div className="text-[#6b7280]">
                                            {t("رُدّ المبلغ")}
                                        </div>
                                    )}
                                </td>
                                <td
                                    className="px-3 py-2.5 text-[12px] text-[#6b7280]"
                                    dir="ltr"
                                >
                                    {r.updated_at
                                        .slice(0, 16)
                                        .replace("T", " ")}
                                </td>
                                <td className="px-3 py-2.5 text-[12px]">
                                    {r.assignee ?? "—"}
                                </td>
                                <td className="px-3 py-2.5 text-end">
                                    {r.business_id ? (
                                        <SmartLink
                                            routeName="super-admin.businesses.show"
                                            href={route(
                                                "super-admin.businesses.show",
                                                r.business_id,
                                            )}
                                            className="underline"
                                        >
                                            {t("فتح الشركة")}
                                        </SmartLink>
                                    ) : r.status === "cancelled" ? null : (
                                        <SmartLink
                                            routeName="super-admin.signup-requests.edit"
                                            href={route(
                                                "super-admin.signup-requests.edit",
                                                r.id,
                                            )}
                                            className="underline"
                                        >
                                            {t("استكمال")}
                                        </SmartLink>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <nav
                className="mt-4 flex flex-wrap gap-1"
                aria-label={t("الصفحات")}
            >
                {requests.links
                    .filter((l) => l.url)
                    .map((l, i) => (
                        <SmartLink
                            key={i}
                            routeName="super-admin.signup-requests.index"
                            href={l.url!}
                            className={`rounded px-3 py-1 text-sm ${l.active ? "bg-[#111] text-white" : "border"}`}
                        >
                            <span
                                dangerouslySetInnerHTML={{ __html: l.label }}
                            />
                        </SmartLink>
                    ))}
            </nav>
        </PlatformLayout>
    );
}
