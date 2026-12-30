import { router, usePage } from "@inertiajs/react";
import { SelectBox } from "@/Components/ui/device-free";
import { Plus } from "lucide-react";
import PlatformLayout from "@/Layouts/PlatformLayout";
import PageHeader from "@/Components/PageHeader";
import DataTable, {
    type Column,
    type ServerPagination,
} from "@/Components/DataTable";
import SmartLink from "@/Components/SmartLink";
import Tabs from "@/Components/Tabs";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import { Input } from "@/Components/ui/input";
import { money } from "@/lib/format";
import { useTranslate } from "@/lib/i18n";
import type { Currency, PageProps } from "@/types";
import { sendLabel } from "./partials/Steps";
import { convertTrial } from "../Trials/Index";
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
    created_at?: string | null;
    email?: string | null;
    mode?: "trial" | "paid" | "grant" | null;
    source?: "platform" | "crm" | "conversion";
    type?: string | null;
    sectors?: string[];
    /** إضافاتٌ وتطبيقاتٌ مطلوبةٌ أو محلُّ اهتمام */
    wanted?: string[];
    converts_business_id?: number | null;
    business_id: number | null;
    settlement_status?: "none" | "refund_due" | "refunded" | null;
    settlement_amount?: number | null;
}

interface Paged {
    data: Row[];
    links: { url: string | null; label: string; active: boolean }[];
    total: number;
}

interface SelfRow {
    id: number;
    name: string;
    owner: string | null;
    type: string | null;
    phone: string | null;
    contactEmail: string | null;
    sector: string | null;
    plan: string | null;
    registeredAt: string | null;
    trialEnds: string | null;
    status: string;
    state: string | null;
    missing: string[];
    conversionId: number | null;
}

interface InquiryRow {
    id: number;
    name: string | null;
    company: string | null;
    phone: string;
    city: string | null;
    created_at: string;
    url: string;
}

interface Props {
    tab?: "requests" | "self" | "inquiries";
    counts?: { requests: number; self: number; inquiries: number };
    selfSignups?: { rows: SelfRow[]; pagination: ServerPagination } | null;
    inquiries?: { rows: InquiryRow[]; pagination: ServerPagination } | null;
    requests: Paged;
    filters: Record<string, string | undefined>;
    statuses: string[];
}

const SOURCE: Record<string, string> = {
    platform: "من المنصة",
    crm: "عميل محتمل",
    conversion: "ترقية تجربة",
};
const MODE: Record<string, string> = {
    trial: "تجربة",
    paid: "مدفوع",
    grant: "منحة",
};
const LACKS: Record<string, string> = {
    owner: "اسم المالك",
    phone: "الهاتف",
    type: "نوع النشاط",
    city: "المدينة",
};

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
    const {
        requests,
        filters,
        tab = "requests",
        counts,
        selfSignups,
        inquiries,
    } = usePage<PageProps<Props>>().props;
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
                    "كل من طلب أبعاد: طلبات المنصة، ومن سجّل بنفسه، واستفسارات الموقع",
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
                current={tab}
                onChange={(k) =>
                    router.get(
                        route("super-admin.signup-requests.index"),
                        k === "requests" ? {} : { tab: k },
                    )
                }
                tabs={[
                    {
                        key: "requests",
                        label: "طلبات المنصة",
                        count: counts?.requests,
                    },
                    {
                        key: "self",
                        label: "التسجيل الذاتي",
                        count: counts?.self,
                    },
                    {
                        key: "inquiries",
                        label: "استفسارات الموقع",
                        count: counts?.inquiries,
                    },
                ]}
            />

            {tab === "self" && selfSignups && (
                <SelfSignupsTable {...selfSignups} q={filters.q} />
            )}
            {tab === "inquiries" && inquiries && (
                <InquiriesTable {...inquiries} q={filters.q} />
            )}

            {tab === "requests" && (
                <>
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
                <SelectBox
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
                </SelectBox>
                <SelectBox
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
                </SelectBox>
            </div>

            <div className="no-scrollbar overflow-x-auto rounded-xl border border-[var(--ui-border,#e8e8e8)] bg-white">
                <table className="w-full min-w-[860px] text-sm">
                    <thead>
                        <tr className="border-b text-[12px] text-[#6b7280]">
                            {[
                                "العميل",
                                "الهاتف",
                                "القطاع والنشاط",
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
                                    colSpan={11}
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
                                    {r.email && (
                                        <div className="text-[12px] text-[#6b7280]">
                                            {r.email}
                                        </div>
                                    )}
                                </td>
                                <td className="px-3 py-2.5 text-[13px]">
                                    {(r.sectors ?? [])
                                        .map((s) => t(s))
                                        .join(" + ") || "—"}
                                    {r.type && (
                                        <div className="text-[12px] text-[#6b7280]">
                                            {t(r.type)}
                                        </div>
                                    )}
                                </td>
                                <td className="px-3 py-2.5">
                                    {r.plan ??
                                        (r.mode === "trial"
                                            ? t("تجربة")
                                            : "—")}
                                    <div className="text-[12px] text-[#6b7280]">
                                        {[
                                            r.mode && r.plan && t(MODE[r.mode]),
                                            r.source &&
                                                r.source !== "platform" &&
                                                t(SOURCE[r.source]),
                                        ]
                                            .filter(Boolean)
                                            .join(" · ")}
                                    </div>
                                    {(r.wanted?.length ?? 0) > 0 && (
                                        <div className="max-w-[220px] text-[12px] text-[#6b7280]">
                                            {r.wanted!
                                                .map((w) => t(w))
                                                .join("، ")}
                                        </div>
                                    )}
                                </td>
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
                </>
            )}
        </PlatformLayout>
    );
}

/** من سجّل بنفسه — ما نقصه يُستكمل من ملفّ شركته، وترقيتُه في حسابه */
function SelfSignupsTable({
    rows,
    pagination,
    q,
}: {
    rows: SelfRow[];
    pagination: ServerPagination;
    q?: string;
}) {
    const t = useTranslate();
    const columns: Column<SelfRow>[] = [
        {
            key: "name",
            header: "الشركة",
            cell: (r) => (
                <div>
                    <SmartLink
                        routeName="super-admin.businesses.show"
                        href={route("super-admin.businesses.show", r.id)}
                        className="font-medium hover:underline"
                    >
                        {r.name}
                    </SmartLink>
                    <div className="text-[12px] text-[#6b7280]">{r.owner}</div>
                </div>
            ),
        },
        {
            key: "contact",
            header: "التواصل",
            cell: (r) => (
                <div dir="ltr" className="text-start">
                    {r.phone ?? "—"}
                    <div className="text-[12px] text-[#6b7280]">
                        {r.contactEmail}
                    </div>
                </div>
            ),
        },
        {
            key: "sector",
            header: "القطاع والنشاط",
            cell: (r) => (
                <div>
                    {r.sector ? t(r.sector) : "—"}
                    <div className="text-[12px] text-[#6b7280]">
                        {r.type && t(r.type)}
                    </div>
                </div>
            ),
        },
        {
            key: "registeredAt",
            header: "التسجيل",
            cell: (r) => <span dir="ltr">{r.registeredAt}</span>,
        },
        {
            key: "missing",
            header: "بيانات ناقصة",
            cell: (r) =>
                r.missing.length === 0 ? (
                    <Badge variant="success">{t("مكتملة")}</Badge>
                ) : (
                    <span className="text-[12.5px] text-[#b45309]">
                        {r.missing.map((m) => t(LACKS[m] ?? m)).join("، ")}
                    </span>
                ),
        },
        {
            key: "status",
            header: "الحالة",
            cell: (r) => <Badge status={r.status} />,
        },
        {
            key: "actions",
            header: "",
            align: "end",
            cell: (r) => (
                <div className="flex flex-wrap justify-end gap-1.5">
                    <Button variant="outline" size="sm" asChild>
                        <SmartLink
                            routeName="super-admin.businesses.edit"
                            href={route("super-admin.businesses.edit", r.id)}
                        >
                            {t("استكمال البيانات")}
                        </SmartLink>
                    </Button>
                    {r.state !== "subscribed" && (
                        <Button
                            size="sm"
                            onClick={() =>
                                convertTrial({
                                    id: r.id,
                                    conversion_id: r.conversionId,
                                })
                            }
                        >
                            {t(
                                r.conversionId
                                    ? "استكمال الترقية"
                                    : "ترقية إلى مدفوع",
                            )}
                        </Button>
                    )}
                </div>
            ),
        },
    ];

    return (
        <DataTable
            rows={rows}
            columns={columns}
            rowKey={(r) => r.id}
            searchable={() => ""}
            searchPlaceholder="ابحث بالاسم أو المالك أو البريد أو الهاتف…"
            empty={t("لا توجد تسجيلات ذاتية بعد")}
            server={{ pagination, params: { tab: "self", q } }}
        />
    );
}

/** استفساراتُ الموقع التي لم يُفتح لها طلب — تُحوَّل إلى تجربةٍ أو اشتراكٍ ببياناتها */
function InquiriesTable({
    rows,
    pagination,
    q,
}: {
    rows: InquiryRow[];
    pagination: ServerPagination;
    q?: string;
}) {
    const t = useTranslate();
    const start = (r: InquiryRow, mode: "trial" | "paid") => (
        <Button
            key={mode}
            size="sm"
            variant={mode === "trial" ? "outline" : undefined}
            asChild
        >
            <SmartLink
                routeName="super-admin.signup-requests.new"
                href={route("super-admin.signup-requests.new", {
                    lead: r.id,
                    mode,
                })}
            >
                {t(mode === "trial" ? "بدء تجربة" : "اشتراك مدفوع")}
            </SmartLink>
        </Button>
    );
    const columns: Column<InquiryRow>[] = [
        {
            key: "name",
            header: "العميل",
            cell: (r) => (
                <SmartLink
                    routeName="super-admin.crm.leads.show"
                    href={r.url}
                    className="font-medium hover:underline"
                >
                    {r.company || r.name || r.phone}
                    {r.company && r.name && (
                        <div className="text-[12px] font-normal text-[#6b7280]">
                            {r.name}
                        </div>
                    )}
                </SmartLink>
            ),
        },
        {
            key: "phone",
            header: "الهاتف",
            cell: (r) => <span dir="ltr">{r.phone}</span>,
        },
        { key: "city", header: "المدينة", cell: (r) => r.city ?? "—" },
        {
            key: "created",
            header: "التاريخ",
            cell: (r) => <span dir="ltr">{r.created_at}</span>,
        },
        {
            key: "actions",
            header: "",
            align: "end",
            cell: (r) => (
                <div className="flex flex-wrap justify-end gap-1.5">
                    {start(r, "trial")}
                    {start(r, "paid")}
                </div>
            ),
        },
    ];

    return (
        <DataTable
            rows={rows}
            columns={columns}
            rowKey={(r) => r.id}
            searchable={() => ""}
            searchPlaceholder="ابحث بالاسم أو الهاتف…"
            empty={t("لا استفسارات تنتظر.")}
            server={{ pagination, params: { tab: "inquiries", q } }}
        />
    );
}
