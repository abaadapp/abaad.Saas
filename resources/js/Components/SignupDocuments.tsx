import { useState } from "react";
import { router, usePage } from "@inertiajs/react";
import {
    AlertTriangle,
    Download,
    Eye,
    FileText,
    MessageCircle,
    Printer,
    RefreshCw,
} from "lucide-react";
import CopyButton from "@/Components/CopyButton";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import { api } from "@/Pages/Platform/SignupRequests/partials/wizard";
import { money, number } from "@/lib/format";
import { useTranslate } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { Currency } from "@/types";

export interface SignupSend {
    id: number;
    kind: "link" | "pdf";
    status: "queued" | "sent" | "delivered" | "read" | "failed" | "unavailable";
    phone: string | null;
    error: string | null;
    at: string | null;
    sent_at: string | null;
    delivered_at: string | null;
    read_at: string | null;
}

export interface SignupLine {
    type: "plan" | "addon" | "addon_setup" | "setup" | "discount";
    name: string;
    quantity: number;
    unit: number | null;
    total: number;
}

export interface SignupDocument {
    id: number;
    number: string;
    revision: number;
    status: "issued" | "superseded";
    is_current: boolean;
    total: number;
    reason: string | null;
    issued_at: string | null;
    valid_until: string | null;
    url: string | null;
    link_open: boolean;
    pdf_status: "pending" | "archived" | "failed";
    pdf_error: string | null;
    pdf_archived_at: string | null;
    matches: boolean | null;
    approved: boolean;
    invoice: {
        id: number;
        number: string;
        status: string;
        amount: number;
    } | null;
    lines: SignupLine[];
    sends: SignupSend[];
    pdf: string;
    send: string | null;
    archive: string | null;
    edit: string | null;
}

export interface SignupRequest {
    id: number;
    ref: string;
    company_name: string | null;
    owner_name: string | null;
    phone: string | null;
    status: string;
    approval_status: string;
    payment_status: string;
    document_status: string;
    send_status?: string;
    total: number | null;
    business_id: number | null;
    crm_lead_id: number | null;
    cancel_reason: string | null;
    payment: {
        amount: number;
        method: string | null;
        reference: string | null;
        at: string | null;
        overpaid: number | null;
    } | null;
    settlement: {
        status: "refund_due" | "refunded";
        amount: number;
        method: string | null;
        reference: string | null;
        note: string | null;
        at: string | null;
    } | null;
    documents: SignupDocument[];
}

const STATUS: Record<string, string> = {
    draft: "مسوّدة",
    awaiting_approval: "بانتظار الاعتماد",
    awaiting_payment: "بانتظار السداد",
    ready: "جاهز للإنشاء",
    completed: "مكتمل",
    cancelled: "ملغى",
};
const STATUS_TONE: Record<
    string,
    "neutral" | "warning" | "success" | "danger" | "info"
> = {
    draft: "neutral",
    awaiting_approval: "warning",
    awaiting_payment: "warning",
    ready: "info",
    completed: "success",
    cancelled: "danger",
};
const PAYMENT: Record<string, string> = {
    unpaid: "غير مسدّد",
    paid: "مسدّد",
    waived: "بلا مقابل",
};
const DOCUMENT: Record<string, string> = {
    none: "بلا وثيقة",
    issued: "وثيقة صادرة",
    outdated: "وثيقة قديمة",
    cancelled: "وثيقة ملغاة",
};

/** حالُ الإرسال كما يقولها الخادم — و«بانتظار» لا تُقرأ نجاحًا */
const SEND_LABEL: Record<SignupSend["status"], string> = {
    queued: "بانتظار تأكيد واتساب",
    sent: "أُرسلت",
    delivered: "وصلت",
    read: "قُرئت",
    failed: "فشلت",
    unavailable: "غير متاح",
};
const SEND_TONE: Record<
    SignupSend["status"],
    "neutral" | "warning" | "success" | "danger" | "info"
> = {
    queued: "warning",
    sent: "info",
    delivered: "success",
    read: "success",
    failed: "danger",
    unavailable: "neutral",
};

const LINE_LABEL: Record<SignupLine["type"], string> = {
    plan: "الباقة",
    addon: "إضافة",
    addon_setup: "تأسيس إضافة",
    setup: "رسوم تأسيس",
    discount: "خصم",
};

interface Props {
    requests: SignupRequest[];
    /** json: صفحاتٌ ترسل بالـfetch؛ inertia: صفحة العملاء المحتملين ترسل بنموذجها */
    mode: "json" | "inertia";
    manualShare?: string | null;
    onChanged?: () => void;
}

export default function SignupDocuments({
    requests,
    mode,
    manualShare = null,
    onChanged,
}: Props) {
    const t = useTranslate();

    if (requests.length === 0) {
        return (
            <p className="py-8 text-center text-sm text-[#9ca3af]">
                {t("لا توجد طلبات تسجيل أو وثائق مبدئية.")}
            </p>
        );
    }

    return (
        <div className="space-y-5">
            {mode === "inertia" && manualShare && (
                <a
                    href={manualShare}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-[10px] bg-[#fffbeb] px-3 py-2 text-[13px] font-medium text-[#b45309] underline"
                >
                    <MessageCircle className="size-4" />
                    {t("مشاركة يدويّة عبر واتساب")}
                </a>
            )}
            {requests.map((r) => (
                <RequestBlock
                    key={r.id}
                    request={r}
                    mode={mode}
                    onChanged={onChanged}
                />
            ))}
        </div>
    );
}

function RequestBlock({
    request: r,
    mode,
    onChanged,
}: {
    request: SignupRequest;
    mode: Props["mode"];
    onChanged?: () => void;
}) {
    const t = useTranslate();
    // صفحاتُ المنصّة تحمل العملةَ في خصائصها؛ و`context` للتاجر وحدَه
    const props = usePage<{
        currency?: Currency;
        context?: { currency: Currency };
    }>().props;
    const currency = (props.currency ?? props.context?.currency) as Currency;
    const edit = r.documents.find((d) => d.edit)?.edit ?? null;

    return (
        <div
            className="rounded-[12px] border border-[var(--ui-border,#e8e8e8)] p-4"
            data-testid="signup-request"
        >
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <h4 className="font-bold text-[#111]">
                        {r.company_name || t("شركة بلا اسم")}
                    </h4>
                    <p className="mt-0.5 text-[12px] text-[#6b7280]">
                        {r.owner_name || "—"}
                        {r.phone && (
                            <>
                                {" · "}
                                <span dir="ltr">{r.phone}</span>
                            </>
                        )}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={STATUS_TONE[r.status] ?? "neutral"}>
                        {t(STATUS[r.status] ?? r.status)}
                    </Badge>
                    <Badge
                        variant={
                            r.approval_status === "approved"
                                ? "success"
                                : "warning"
                        }
                    >
                        {t(
                            r.approval_status === "approved"
                                ? "معتمد"
                                : "غير معتمد",
                        )}
                    </Badge>
                    <Badge
                        variant={
                            r.payment_status === "unpaid"
                                ? "warning"
                                : "success"
                        }
                    >
                        {t(PAYMENT[r.payment_status] ?? r.payment_status)}
                    </Badge>
                    <Badge
                        variant={
                            r.document_status === "outdated"
                                ? "danger"
                                : "neutral"
                        }
                    >
                        {t(DOCUMENT[r.document_status] ?? r.document_status)}
                    </Badge>
                </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px] text-[#4b4b4b]">
                {r.total !== null && (
                    <span>
                        {t("الإجمالي")}:{" "}
                        <b className="tabular-nums">
                            {money(r.total, currency)}
                        </b>
                    </span>
                )}
                {r.payment && (
                    <span>
                        {t("السداد")}:{" "}
                        <b className="tabular-nums">
                            {money(r.payment.amount, currency)}
                        </b>
                        {r.payment.method && ` · ${r.payment.method}`}
                        {r.payment.reference && (
                            <>
                                {" · "}
                                <span dir="ltr">{r.payment.reference}</span>
                            </>
                        )}
                        {r.payment.at && (
                            <>
                                {" · "}
                                <span dir="ltr">
                                    {r.payment.at
                                        .slice(0, 16)
                                        .replace("T", " ")}
                                </span>
                            </>
                        )}
                    </span>
                )}
                {r.payment &&
                    !!r.payment.overpaid &&
                    r.payment.overpaid > 0 && (
                        <span className="text-[#b45309]">
                            {t("زيادة في السداد")}:{" "}
                            <b className="tabular-nums">
                                {money(r.payment.overpaid, currency)}
                            </b>
                        </span>
                    )}
                {r.settlement && (
                    <span
                        className={
                            r.settlement.status === "refund_due"
                                ? "text-[#b45309]"
                                : "text-[#047857]"
                        }
                    >
                        {t(
                            r.settlement.status === "refund_due"
                                ? "زائد مستحقّ الردّ"
                                : "رُدّ",
                        )}
                        :{" "}
                        <b className="tabular-nums">
                            {money(r.settlement.amount, currency)}
                        </b>
                    </span>
                )}
                {edit && (
                    <a
                        href={edit}
                        className="font-medium text-[#111] underline"
                    >
                        {t("فتح في المعالج")}
                    </a>
                )}
            </div>
            {r.cancel_reason && (
                <p className="mt-2 text-[12px] text-[#b91c1c]">
                    {r.cancel_reason}
                </p>
            )}

            {r.documents.length === 0 ? (
                <p className="mt-4 text-[13px] text-[#9ca3af]">
                    {t("لم تصدر وثيقة مبدئية لهذا الطلب بعد.")}
                </p>
            ) : (
                <div className="mt-4 space-y-3">
                    {r.documents.map((d) => (
                        <DocumentBlock
                            key={d.id}
                            doc={d}
                            mode={mode}
                            currency={currency}
                            onChanged={onChanged}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

function DocumentBlock({
    doc: d,
    mode,
    currency,
    onChanged,
}: {
    doc: SignupDocument;
    mode: Props["mode"];
    currency: Currency;
    onChanged?: () => void;
}) {
    const t = useTranslate();
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<{
        ok: boolean;
        text: string;
        manual: string | null;
    } | null>(null);

    const run = async (kind: "link" | "pdf") => {
        if (!d.send) return;
        if (mode === "inertia") {
            router.post(
                d.send,
                { kind, language: "ar" },
                { preserveScroll: true },
            );
            return;
        }
        setBusy(kind);
        const res = await api<any>(d.send, "POST", {
            document_id: d.id,
            kind,
            language: "ar",
        });
        setBusy(null);
        const send = res.data?.send;
        if (!res.ok || !send) {
            setFeedback({
                ok: false,
                text: res.data?.message ?? t("تعذّر الإرسال"),
                manual: null,
            });
        } else {
            const failed =
                send.state === "failed" || send.state === "unavailable";
            setFeedback({
                ok: !failed,
                // الحالةُ أوّلًا: «بانتظار التأكيد» لا تُقرأ نجاحًا مهما قالت الرسالة
                text:
                    t(
                        SEND_LABEL[send.state as SignupSend["status"]] ??
                            send.state,
                    ) + (send.message ? ` — ${send.message}` : ""),
                manual: failed ? (send.manual_url ?? null) : null,
            });
        }
        onChanged?.();
    };

    const retryArchive = async () => {
        if (!d.archive) return;
        if (mode === "inertia") {
            router.post(d.archive, {}, { preserveScroll: true });
            return;
        }
        setBusy("archive");
        const res = await api<any>(d.archive, "POST");
        setBusy(null);
        setFeedback({
            ok: res.ok,
            text:
                res.data?.message ??
                (res.ok ? t("أُعيدت الأرشفة") : t("تعذّرت إعادة الأرشفة")),
            manual: null,
        });
        onChanged?.();
    };

    return (
        <div
            className={cn(
                "rounded-[10px] border p-3",
                d.is_current
                    ? "border-[#d1d5db] bg-white"
                    : "border-[var(--ui-border,#e8e8e8)] bg-[#fafafa]",
            )}
            data-testid="signup-document"
        >
            <div className="flex flex-wrap items-center gap-2">
                <FileText className="size-4 text-[#6b7280]" />
                <span
                    className="font-mono text-sm font-semibold text-[#111]"
                    dir="ltr"
                >
                    {d.number}
                    {d.revision > 1 && ` · r${d.revision}`}
                </span>
                <Badge variant={d.is_current ? "info" : "neutral"}>
                    {t(d.is_current ? "الحاليّة" : "مستبدَلة")}
                </Badge>
                {d.approved && <Badge variant="success">{t("معتمدة")}</Badge>}
                <span className="ms-auto font-semibold tabular-nums">
                    {money(d.total, currency)}
                </span>
            </div>

            {d.matches === false && (
                <p className="mt-2 flex items-center gap-1.5 rounded-[8px] bg-[#fef2f2] px-3 py-2 text-[13px] font-medium text-[#b91c1c]">
                    <AlertTriangle className="size-4 shrink-0" />
                    {t("لا تطابق الاتفاق الحاليّ — تلزم مراجعة")}
                </p>
            )}

            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-[#6b7280]">
                {d.issued_at && (
                    <span>
                        {t("تاريخ الإصدار")}:{" "}
                        <span dir="ltr">
                            {d.issued_at.slice(0, 16).replace("T", " ")}
                        </span>
                    </span>
                )}
                {d.valid_until && (
                    <span>
                        {t("صالحة حتى")}: <span dir="ltr">{d.valid_until}</span>
                    </span>
                )}
                {d.reason && (
                    <span>
                        {t("سبب التعديل")}: {d.reason}
                    </span>
                )}
                {d.invoice && (
                    <span>
                        {t("الفاتورة الرسمية")}:{" "}
                        <span dir="ltr" className="font-mono">
                            {d.invoice.number}
                        </span>{" "}
                        <Badge status={d.invoice.status} />
                    </span>
                )}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px]">
                {d.pdf_status === "archived" && (
                    <Badge variant="success">{t("مؤرشف")}</Badge>
                )}
                {d.pdf_status === "pending" && (
                    <Badge variant="warning">{t("الأرشفة قيد الانتظار")}</Badge>
                )}
                {d.pdf_status === "failed" && (
                    <>
                        <Badge variant="danger">{t("فشلت الأرشفة")}</Badge>
                        {d.pdf_error && (
                            <span className="text-[#b91c1c]">
                                {d.pdf_error}
                            </span>
                        )}
                        {d.archive && (
                            <Button
                                size="sm"
                                variant="outline"
                                disabled={busy === "archive"}
                                onClick={retryArchive}
                            >
                                <RefreshCw />
                                {t("إعادة الأرشفة")}
                            </Button>
                        )}
                    </>
                )}
            </div>

            {d.lines.length > 0 && (
                <div className="mt-2">
                    <button
                        type="button"
                        className="text-[12px] font-medium text-[#111] underline"
                        aria-expanded={open}
                        onClick={() => setOpen(!open)}
                    >
                        {t(open ? "إخفاء البنود" : "عرض البنود")} (
                        {number(d.lines.length)})
                    </button>
                    {open && (
                        <div className="mt-2 overflow-x-auto no-scrollbar">
                            <table className="w-full text-[13px]">
                                <tbody>
                                    {d.lines.map((l, i) => (
                                        <tr
                                            key={i}
                                            className="border-t border-[var(--ui-border,#e8e8e8)]"
                                        >
                                            <td className="py-1.5 pe-3 text-[#6b7280]">
                                                {t(
                                                    LINE_LABEL[l.type] ??
                                                        l.type,
                                                )}
                                            </td>
                                            <td className="py-1.5 pe-3 text-[#111]">
                                                {l.name}
                                            </td>
                                            <td className="py-1.5 pe-3 tabular-nums text-[#6b7280]">
                                                ×{number(l.quantity)}
                                            </td>
                                            <td className="py-1.5 text-end font-medium tabular-nums">
                                                {money(l.total, currency)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {d.sends.length > 0 && (
                <ul className="mt-3 space-y-1 text-[12px]">
                    {d.sends.map((s) => (
                        <li
                            key={s.id}
                            className="flex flex-wrap items-center gap-2 text-[#4b4b4b]"
                        >
                            <span>
                                {t(s.kind === "pdf" ? "ملف PDF" : "رابط")}
                            </span>
                            <Badge variant={SEND_TONE[s.status]}>
                                {t(SEND_LABEL[s.status])}
                            </Badge>
                            {s.error && (
                                <span className="text-[#b91c1c]">
                                    {s.error}
                                </span>
                            )}
                            <span dir="ltr" className="text-[#9ca3af]">
                                {s.read_at ??
                                    s.delivered_at ??
                                    s.sent_at ??
                                    s.at}
                            </span>
                        </li>
                    ))}
                </ul>
            )}

            {d.is_current && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="outline" asChild>
                        <a href={d.pdf} target="_blank" rel="noreferrer">
                            <Eye />
                            {t("معاينة")}
                        </a>
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                        <a href={d.pdf} target="_blank" rel="noreferrer">
                            <Printer />
                            {t("طباعة")}
                        </a>
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                        <a href={`${d.pdf}?download=1`}>
                            <Download />
                            {t("تحميل")}
                        </a>
                    </Button>
                    {d.url && <CopyButton text={d.url} label="نسخ الرابط" />}
                    {d.send && (
                        <>
                            <Button
                                size="sm"
                                disabled={busy !== null}
                                onClick={() => run("link")}
                            >
                                <MessageCircle />
                                {t("إرسال الرابط عبر واتساب")}
                            </Button>
                            <Button
                                size="sm"
                                variant="outline"
                                disabled={busy !== null}
                                onClick={() => run("pdf")}
                            >
                                <MessageCircle />
                                {t("إرسال ملف PDF عبر واتساب")}
                            </Button>
                        </>
                    )}
                </div>
            )}

            {feedback && (
                <p
                    role="status"
                    className={cn(
                        "mt-2 text-[13px]",
                        feedback.ok ? "text-[#4b4b4b]" : "text-[#b91c1c]",
                    )}
                >
                    {feedback.text}{" "}
                    {feedback.manual && (
                        <a
                            href={feedback.manual}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium underline"
                        >
                            {t("مشاركة يدويّة عبر واتساب")}
                        </a>
                    )}
                </p>
            )}
        </div>
    );
}
