import { useCallback, useEffect, useState } from "react";
import {
    CheckCircle2,
    FileSignature,
    RefreshCw,
    ShieldAlert,
} from "lucide-react";
import CopyButton from "@/Components/CopyButton";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import { Card } from "@/Components/ui/card";
import { csrfHeaders } from "@/lib/csrf";
import { useTranslate } from "@/lib/i18n";

/** حالُ اتفاقية الطلب كما يبنيها App\Support\Agreements\UnifiedAgreement::forRequest */
export interface AgreementState {
    exists: boolean;
    required: boolean;
    id: number | null;
    number: string | null;
    status: string;
    signed_at: string | null;
    signer_name: string | null;
    signer_role: string | null;
    intact: boolean | null;
    source_matches: boolean;
    pdf_url: string | null;
    show_url: string | null;
    expires_at?: string | null;
}

interface Payload {
    agreement: AgreementState;
    blockers: string[];
    services: string[];
    preview_html: string | null;
}

const STATUS: Record<
    string,
    { label: string; variant: "success" | "warning" | "neutral" | "danger" }
> = {
    none: { label: "لم تصدر", variant: "neutral" },
    sent: { label: "بانتظار توقيع العميل", variant: "warning" },
    viewed: { label: "فتحها العميل ولم يوقّع", variant: "warning" },
    signed: { label: "موقّعة", variant: "success" },
    expired: { label: "انتهى رابط التوقيع", variant: "danger" },
    cancelled: { label: "ملغاة", variant: "neutral" },
};

/**
 * اتفاقيةُ الاشتراك الموحّدة لطلب تسجيل — اتفاقيةٌ واحدةٌ بتوقيعٍ واحد.
 *
 * تُركَّب في الخادم من الوثيقة المبدئيّة الحاليّة: الشروطُ العامّة وشروطُ الخدمات المختارة وحدَها. وهذه اللوحةُ
 * لا تركّب ولا توقّع: تعرض الحالَ وما يمنع الإصدار، وتطلب الإصدارَ أو تجديدَ الرابط. ورابطُ التوقيع يظهر
 * **مرّةً** عند الإصدار أو التجديد (الخادمُ يحفظ بصمتَه لا نصَّه) — فيُنسخ ويُشارَك يدويًّا، ومن فقده يجدّده.
 *
 * `mode="full"` للخطوة السادسة (معاينةٌ وإصدار)، و`mode="status"` للخطوة السابعة وملفّ العميل (الحالُ والتوقيع).
 */
export default function UnifiedAgreementPanel({
    requestId,
    mode = "full",
    locked = false,
    refreshKey,
    onChanged,
}: {
    requestId: number;
    mode?: "full" | "status";
    /** طلبٌ أُغلق (أُنشئت شركتُه أو أُلغي): تُعرض الحالُ بلا إجراء */
    locked?: boolean;
    /** يتغيّر حين تتغيّر الوثيقةُ المبدئيّة — فتُقرأ الحالُ من جديد */
    refreshKey?: string | number | null;
    onChanged?: (a: AgreementState) => void;
}) {
    const t = useTranslate();
    const [data, setData] = useState<Payload | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [link, setLink] = useState<string | null>(null);
    const [showPreview, setShowPreview] = useState(false);

    const load = useCallback(async () => {
        try {
            const r = await fetch(
                route("super-admin.signup-requests.agreement", requestId),
                {
                    headers: { Accept: "application/json" },
                    credentials: "same-origin",
                },
            );
            if (!r.ok) throw new Error(String(r.status));
            const json = (await r.json()) as Payload;
            // ردٌّ بلا حال الاتفاقية ليس حالًا: يُقال الخطأ ولا تُرسم لوحةٌ على فراغ
            if (!json?.agreement?.status) throw new Error("shape");
            setData({
                ...json,
                blockers: json.blockers ?? [],
                services: json.services ?? [],
            });
            onChanged?.(json.agreement);
        } catch {
            setError(t("تعذّرت قراءة حال الاتفاقية — أعد المحاولة."));
        }
        // onChanged يتغيّر مع كلّ رسمٍ عند المستدعي — لا يُعاد الجلبُ لأجله
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [requestId]);

    useEffect(() => {
        void load();
    }, [load, refreshKey]);

    const post = async (name: string) => {
        setBusy(true);
        setError(null);
        try {
            const r = await fetch(route(name, requestId), {
                method: "POST",
                headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json",
                    ...csrfHeaders(),
                },
                credentials: "same-origin",
                body: "{}",
            });
            const json = await r.json().catch(() => ({}));
            if (!r.ok) {
                const first = json?.errors
                    ? (Object.values(json.errors)[0] as string[])[0]
                    : json?.message;
                setError(first ?? t("تعذّر تنفيذ الطلب."));
            } else if (json.sign_url) {
                setLink(json.sign_url);
            }
            await load();
        } catch {
            setError(t("تعذّر تنفيذ الطلب."));
        } finally {
            setBusy(false);
        }
    };

    if (!data) {
        return (
            <Card
                className="p-6 text-[13px] text-[#6b7280]"
                data-testid="agreement-panel"
            >
                {error ?? t("جارٍ قراءة حال الاتفاقية…")}
            </Card>
        );
    }

    const a = data.agreement;
    const st = STATUS[a.status] ?? {
        label: a.status,
        variant: "neutral" as const,
    };
    const signed = a.status === "signed";
    const waiting = a.exists && !signed && a.status !== "cancelled";
    const stale = a.exists && !a.source_matches;

    return (
        <Card
            className="space-y-4 p-6"
            data-testid="agreement-panel"
            data-status={a.status}
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <FileSignature className="size-4 text-[#6b7280]" />
                    <h3 className="text-[15px] font-bold text-[#111]">
                        {t("اتفاقية الاشتراك الموحّدة")}
                    </h3>
                    {a.number && (
                        <span
                            className="text-[12px] tabular-nums text-[#6b7280]"
                            dir="ltr"
                        >
                            {a.number}
                        </span>
                    )}
                </div>
                <Badge variant={st.variant} data-testid="agreement-status">
                    {signed && <CheckCircle2 className="me-1 size-3.5" />}
                    {t(st.label)}
                </Badge>
            </div>

            <p className="text-[13px] text-[#4b4b4b]">
                {t(
                    "اتفاقيةٌ واحدةٌ تشمل الشروط العامّة وشروط الخدمات المختارة وحدَها — يوقّعها العميل مرّةً واحدة.",
                )}
                {!a.required &&
                    " " +
                        t(
                            "التوقيعُ ليس شرطًا لإنشاء الحساب الآن (إعداد المنصّة).",
                        )}
            </p>

            {signed && (
                <dl
                    className="grid grid-cols-1 gap-2 text-[13px] sm:grid-cols-3"
                    data-testid="agreement-signature"
                >
                    <div>
                        <dt className="text-[12px] text-[#6b7280]">
                            {t("اسم الموقّع")}
                        </dt>
                        <dd className="font-semibold text-[#111]">
                            {a.signer_name ?? "—"}
                        </dd>
                    </div>
                    <div>
                        <dt className="text-[12px] text-[#6b7280]">
                            {t("صفته")}
                        </dt>
                        <dd className="font-semibold text-[#111]">
                            {a.signer_role ?? "—"}
                        </dd>
                    </div>
                    <div>
                        <dt className="text-[12px] text-[#6b7280]">
                            {t("تاريخ التوقيع")}
                        </dt>
                        <dd
                            className="font-semibold tabular-nums text-[#111]"
                            dir="ltr"
                        >
                            {a.signed_at
                                ? a.signed_at.slice(0, 16).replace("T", " ")
                                : "—"}
                        </dd>
                    </div>
                </dl>
            )}

            {signed && a.intact === false && (
                <p
                    className="flex items-center gap-2 text-[13px] text-[#b91c1c]"
                    data-testid="agreement-tampered"
                >
                    <ShieldAlert className="size-4" />
                    {t(
                        "بصمةُ الاتفاقية الموقّعة لا تطابق محتواها — لا يُعتمد عليها حتى تُراجَع.",
                    )}
                </p>
            )}

            {stale && (
                <p
                    className="text-[13px] text-[#b45309]"
                    data-testid="agreement-stale"
                >
                    {signed
                        ? t(
                              "الوثيقةُ المبدئيّة تغيّرت بعد التوقيع — الاتفاقيةُ الموقّعة تبقى كما هي، والتغييرُ يحتاج ملحقًا أو اتفاقيةً جديدة.",
                          )
                        : t("الوثيقةُ المبدئيّة تغيّرت — أصدر اتفاقيةً جديدةً لها.")}
                </p>
            )}

            {!a.exists && data.blockers.length > 0 && (
                <ul
                    className="list-disc space-y-1 ps-5 text-[13px] text-[#b45309]"
                    data-testid="agreement-blockers"
                >
                    {data.blockers.map((b) => (
                        <li key={b}>{b}</li>
                    ))}
                </ul>
            )}

            {error && <p className="text-[13px] text-[#b91c1c]">{error}</p>}

            {link && (
                <div
                    className="space-y-2 rounded-[10px] border border-[var(--ui-border,#e8e8e8)] p-3"
                    data-testid="agreement-link"
                >
                    <p className="text-[12px] text-[#6b7280]">
                        {t(
                            "رابط التوقيع — يظهر الآن فقط. انسخه وشاركه مع العميل يدويًّا؛ ومن فقده يجدّده فيتوقّف القديم.",
                        )}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                        <code
                            className="min-w-0 flex-1 truncate text-[12px]"
                            dir="ltr"
                        >
                            {link}
                        </code>
                        <CopyButton text={link} label={t("نسخ الرابط")} />
                    </div>
                </div>
            )}

            <div className="flex flex-wrap justify-end gap-2">
                {mode === "full" && data.preview_html && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowPreview((v) => !v)}
                        data-testid="agreement-preview-toggle"
                    >
                        {t(showPreview ? "إخفاء المعاينة" : "معاينة الاتفاقية")}
                    </Button>
                )}
                {a.pdf_url && (
                    <Button asChild variant="outline" size="sm">
                        <a
                            href={a.pdf_url}
                            target="_blank"
                            rel="noreferrer"
                            data-testid="agreement-pdf"
                        >
                            {t(
                                signed
                                    ? "الاتفاقية الموقّعة PDF"
                                    : "الاتفاقية PDF",
                            )}
                        </a>
                    </Button>
                )}
                {!locked && waiting && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        loading={busy}
                        onClick={() =>
                            post("super-admin.signup-requests.agreement.link")
                        }
                        data-testid="agreement-relink"
                    >
                        <RefreshCw />
                        {t("رابط توقيع جديد")}
                    </Button>
                )}
                {!locked &&
                    mode === "full" &&
                    (!a.exists || (stale && !signed)) && (
                        <Button
                            type="button"
                            size="sm"
                            loading={busy}
                            disabled={data.blockers.length > 0}
                            onClick={() =>
                                post(
                                    "super-admin.signup-requests.agreement.issue",
                                )
                            }
                            data-testid="agreement-issue"
                        >
                            {t("إصدار الاتفاقية للتوقيع")}
                        </Button>
                    )}
            </div>

            {mode === "full" && showPreview && data.preview_html && (
                <iframe
                    title={t("معاينة الاتفاقية")}
                    sandbox=""
                    className="h-[60svh] w-full rounded-[10px] border border-[var(--ui-border,#e8e8e8)] bg-white"
                    srcDoc={`<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:system-ui,'IBM Plex Sans Arabic',sans-serif;font-size:14px;line-height:1.8;color:#111;padding:20px;max-width:780px;margin:auto}h2,h3{margin:18px 0 6px}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #e5e7eb;padding:6px 8px;text-align:start}</style></head><body>${data.preview_html}</body></html>`}
                    data-testid="agreement-preview"
                />
            )}
        </Card>
    );
}
