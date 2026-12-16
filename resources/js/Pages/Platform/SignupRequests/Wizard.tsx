import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { router, usePage } from "@inertiajs/react";
import { Check, ChevronLeft, ChevronRight, Save } from "lucide-react";
import PlatformLayout from "@/Layouts/PlatformLayout";
import PageHeader from "@/Components/PageHeader";
import Tabs from "@/Components/Tabs";
import { Button } from "@/Components/ui/button";
import { Badge } from "@/Components/ui/badge";
import { useTranslate } from "@/lib/i18n";
import type { BusinessOptions } from "../Businesses/partials/BusinessForm";
import type { PageProps } from "@/types";
import {
    CompanyStep,
    FeaturesStep,
    InvoiceStep,
    OwnerStep,
    PlanStep,
    PricingStep,
    ReviewStep,
    type Catalog,
    type Detail,
    type Quote,
} from "./partials/Steps";
import {
    api,
    hydrate,
    missing,
    setIn,
    STEPS,
    STEP_LABELS,
    stepOfError,
    toPayload,
    type Draft,
    type StepKey,
} from "./partials/wizard";

interface Props {
    options: BusinessOptions;
    catalog: Catalog;
    draft: Detail | null;
    clientKey: string;
    /** القطاعُ المحدَّد سلفًا لطلبٍ جديد — من صفحة القطاع */
    sectorId?: number | null;
}

/**
 * إضافةُ شركةٍ بسبع خطوات — طلبُ تسجيلٍ يُحفظ ويُستأنف، لا شركةٌ تُنشأ.
 *
 * ═══ ما يحدث وما لا يحدث ═══
 *
 * التنقّلُ بين التبويبات حرٌّ (الزرّان والتبويبُ المباشر)، وكلُّ ما كُتب يبقى. والحفظُ مسوّدةٌ على الخادم
 * (`signup-requests`) — لا `Business` ولا `User` إلى أن يُضغط «إنشاء الحساب» في الخطوة الأخيرة، وهناك وحدَها
 * تُكتب كلمةُ المرور فلا تُحفظ ولا تُرسل قبلها. والإصدارُ والإنشاءُ مقفلان حتى تكتمل متطلّباتُهما.
 *
 * وخطأُ الخادم في حقلٍ ينقل المعالجَ إلى تبويبه تلقائيًّا ويُظهر الحقل.
 */
export default function Wizard() {
    const {
        options,
        catalog,
        draft: saved,
        clientKey,
        sectorId,
    } = usePage<PageProps<Props>>().props;
    const t = useTranslate();

    const [draft, setDraft] = useState<Draft>(() => {
        const d = hydrate(saved?.payload as Partial<Draft> | undefined);

        return !saved && sectorId
            ? { ...d, business: { ...d.business, sector_id: String(sectorId) } }
            : d;
    });
    const [detail, setDetail] = useState<Detail | null>(saved);
    const [step, setStep] = useState<StepKey>("company");
    const [visited, setVisited] = useState<Set<StepKey>>(
        () => new Set(saved ? STEPS : ["company"]),
    );
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [notice, setNotice] = useState<{
        tone: "ok" | "bad";
        text: string;
    } | null>(null);
    const [quote, setQuote] = useState<Quote | null>(null);
    const [quoteError, setQuoteError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const dirty = useRef(false);
    const idRef = useRef<number | null>(saved?.id ?? null);

    const locked = detail
        ? ["completed", "cancelled"].includes(detail.status) ||
          detail.payment_status === "paid"
        : false;

    const set = useCallback((path: string, value: unknown) => {
        dirty.current = true;
        setDraft((d) => setIn(d, path, value));
        setErrors((e) => {
            const next = { ...e };
            Object.keys(next).forEach((k) => {
                if (k === path || k.startsWith(path + ".")) delete next[k];
            });
            return next;
        });
    }, []);

    /** يُنسب خطأُ الخادم إلى حقله — ويُنقل المعالجُ إلى أوّل تبويبٍ فيه خطأ */
    const fail = useCallback(
        (res: { data: any }) => {
            const raw: Record<string, string[]> = res.data?.errors ?? {};
            const flat: Record<string, string> = {};
            Object.entries(raw).forEach(([k, v]) => (flat[k] = v[0]));
            setErrors(flat);
            // خطأُ المبلغ (زائدٌ يُؤكَّد) يبقى في مكانه — لا ينقل المعالجَ عن الخطوة
            const keys = Object.keys(flat).filter(
                (k) => k !== "_" && k !== "amount",
            );
            if (keys.length) {
                const target = stepOfError(keys[0]);
                setStep(target);
                setVisited((v) => new Set([...v, target]));
            }
            setNotice({
                tone: "bad",
                text: res.data?.message ?? t("تعذّر تنفيذ الطلب"),
            });
        },
        [t],
    );

    /** حفظُ المسوّدة — بنفس المفتاح لا يُنشأ طلبٌ ثانٍ */
    const save = useCallback(
        async (quiet = false): Promise<Detail | null> => {
            const id = idRef.current;
            const res = await api<Detail>(
                id
                    ? route("super-admin.signup-requests.update", id)
                    : route("super-admin.signup-requests.store"),
                id ? "PUT" : "POST",
                {
                    payload: toPayload(draft),
                    client_key: clientKey,
                },
            );
            if (!res.ok) {
                if (!quiet) fail(res);
                return null;
            }
            idRef.current = res.data.id;
            setDetail(res.data);
            dirty.current = false;
            if (!id)
                window.history.replaceState(
                    {},
                    "",
                    route("super-admin.signup-requests.edit", res.data.id),
                );
            if (!quiet)
                setNotice({
                    tone: "ok",
                    text: t("حُفظت المسوّدة — لم تُنشأ شركةٌ ولا حساب."),
                });

            return res.data;
        },
        [draft, clientKey, fail, t],
    );

    /** السعرُ من الخادم عند كلّ تغيّر — الشاشةُ تعرض ولا تحسب */
    useEffect(() => {
        if (
            draft.subscription.mode === "trial" ||
            !draft.subscription.plan_id
        ) {
            setQuote(null);
            setQuoteError(null);
            return;
        }
        const timer = setTimeout(async () => {
            const res = await api<any>(
                route("super-admin.signup-requests.quote"),
                "POST",
                { payload: toPayload(draft) },
            );
            if (res.ok) {
                setQuote(res.data.quote);
                setQuoteError(null);
            } else {
                setQuote(null);
                setQuoteError(res.data?.message ?? null);
                const raw: Record<string, string[]> = res.data?.errors ?? {};
                if (
                    Object.keys(raw).some(
                        (k) =>
                            k.startsWith("agreement") ||
                            k.startsWith("pricing.custom_lines"),
                    )
                ) {
                    const flat: Record<string, string> = {};
                    Object.entries(raw).forEach(([k, v]) => (flat[k] = v[0]));
                    setErrors((e) => ({ ...e, ...flat }));
                }
            }
        }, 350);

        return () => clearTimeout(timer);
    }, [draft]);

    const go = useCallback(
        async (to: StepKey) => {
            // الانتقالُ لا يضيّع ما كُتب: مسوّدةٌ تُحفظ إن وُجد ما يُحفظ
            const hasSomething =
                draft.business.name.trim() !== "" ||
                draft.owner.phone.trim() !== "";
            if (dirty.current && hasSomething && !locked) await save(true);
            setVisited((v) => new Set([...v, to]));
            setStep(to);
            window.scrollTo({ top: 0, behavior: "smooth" });
        },
        [draft, locked, save],
    );

    const index = STEPS.indexOf(step);
    const done = (k: StepKey) =>
        visited.has(k) && k !== step && missing(k, draft).length === 0;
    const incomplete = useMemo(
        () =>
            STEPS.filter(
                (k) =>
                    visited.has(k) &&
                    k !== step &&
                    missing(k, draft).length > 0,
            ),
        [visited, step, draft],
    );

    const act = async (
        name:
            | "issue"
            | "approve"
            | "payment"
            | "cancel"
            | "send"
            | "link"
            | "account"
            | "archive"
            | "settle"
            | "attach",
        body?: unknown,
    ) => {
        if (busy) return null;
        setBusy(true);
        setNotice(null);
        try {
            // الإصدارُ يسبقه حفظُ آخر ما كُتب
            if (dirty.current && name !== "cancel" && !locked) {
                const ok = await save(true);
                if (!ok) {
                    const res = await api(
                        route("super-admin.signup-requests.quote"),
                        "POST",
                        { payload: toPayload(draft) },
                    );
                    if (!res.ok) fail(res);
                    return null;
                }
            }
            const id = idRef.current ?? (await save(false))?.id;
            if (!id) return null;
            const res = await api(
                name === "archive"
                    ? route("super-admin.signup-requests.archive", [
                          id,
                          (body as { docId: number }).docId,
                      ])
                    : route(`super-admin.signup-requests.${name}`, id),
                "POST",
                name === "archive" ? undefined : body,
            );
            if (!res.ok) {
                fail(res);
                return null;
            }
            if (name === "account") {
                router.visit(res.data.redirect);
                return res.data;
            }
            setDetail(res.data as Detail);
            setErrors((e) => {
                const { amount: _drop, ...rest } = e;
                return rest;
            });
            // حالةُ الإرسال تُعرض في الخطوة نفسها بصدقٍ (الطابورُ ليس نجاحًا)؛ هنا الفشلُ وحدَه
            if (name === "send") {
                const st = res.data.send?.state;
                if (st === "failed" || st === "unavailable")
                    setNotice({
                        tone: "bad",
                        text:
                            res.data.send?.message ?? t("تعذّر الإرسال الآليّ."),
                    });
            } else setNotice({ tone: "ok", text: t("تمّ.") });

            return res.data;
        } finally {
            setBusy(false);
        }
    };

    const tabs = STEPS.map((k, i) => ({
        key: k,
        label: `${i + 1}. ${t(STEP_LABELS[k])}`,
        icon: done(k) ? Check : undefined,
        alert:
            incomplete.includes(k) ||
            Object.keys(errors).some((e) => stepOfError(e) === k),
    }));

    const common = { draft, set, errors, locked };

    return (
        <PlatformLayout title="إضافة شركة جديدة">
            <PageHeader
                title="إضافة شركة جديدة"
                subtitle={
                    detail
                        ? `${t("طلب تسجيل")} ${detail.ref.slice(-6).toUpperCase()}`
                        : t(
                              "طلبُ تسجيلٍ يُحفظ ويُستأنف — لا تُنشأ الشركةُ إلّا في الخطوة الأخيرة",
                          )
                }
                actions={
                    <div className="flex items-center gap-2">
                        {detail && (
                            <Badge variant="outline">
                                {t(statusLabel(detail.status))}
                            </Badge>
                        )}
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => save(false)}
                            disabled={busy || locked}
                        >
                            <Save />
                            {t("حفظ كمسودة")}
                        </Button>
                    </div>
                }
            />

            <Tabs
                className="mb-5"
                tabs={tabs}
                current={step}
                onChange={(k) => go(k as StepKey)}
            />

            {notice && (
                <div
                    role="status"
                    className={`mb-4 rounded-lg border px-4 py-2.5 text-sm ${notice.tone === "ok" ? "border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]" : "border-[#fecaca] bg-[#fef2f2] text-[#991b1b]"}`}
                >
                    {notice.text}
                </div>
            )}
            {incomplete.length > 0 && (
                <p className="mb-3 text-[12px] text-[#92400e]">
                    {t("خطواتٌ غيرُ مكتملة:")}{" "}
                    {incomplete.map((k) => t(STEP_LABELS[k])).join("، ")}
                </p>
            )}

            {step === "company" && (
                <CompanyStep {...common} options={options} />
            )}
            {step === "owner" && <OwnerStep {...common} detail={detail} />}
            {step === "plan" && <PlanStep {...common} options={options} />}
            {step === "features" && (
                <FeaturesStep {...common} options={options} catalog={catalog} />
            )}
            {step === "pricing" && (
                <PricingStep
                    {...common}
                    options={options}
                    quote={quote}
                    quoteError={quoteError}
                />
            )}
            {step === "invoice" && (
                <InvoiceStep
                    {...common}
                    detail={detail}
                    quote={quote}
                    act={act}
                    busy={busy}
                />
            )}
            {step === "review" && (
                <ReviewStep
                    {...common}
                    detail={detail}
                    quote={quote}
                    options={options}
                    act={act}
                    busy={busy}
                    missingByStep={
                        Object.fromEntries(
                            STEPS.map((k) => [k, missing(k, draft)]),
                        ) as Record<StepKey, string[]>
                    }
                />
            )}

            <div className="mt-6 flex items-center justify-between border-t border-[var(--ui-border,#e8e8e8)] pt-4">
                <Button
                    variant="outline"
                    onClick={() => go(STEPS[index - 1])}
                    disabled={index === 0}
                >
                    <ChevronRight className="rtl:rotate-0 ltr:rotate-180" />
                    {t("السابق")}
                </Button>
                {index < STEPS.length - 1 && (
                    <Button onClick={() => go(STEPS[index + 1])}>
                        {t("التالي")}
                        <ChevronLeft className="rtl:rotate-0 ltr:rotate-180" />
                    </Button>
                )}
            </div>
        </PlatformLayout>
    );
}

export function statusLabel(s: string): string {
    return (
        (
            {
                draft: "مسودة",
                awaiting_approval: "بانتظار الموافقة",
                awaiting_payment: "بانتظار السداد",
                ready: "جاهز لإنشاء الحساب",
                completed: "مكتمل",
                cancelled: "ملغى",
            } as Record<string, string>
        )[s] ?? s
    );
}
