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
    InvoiceStep,
    OwnerStep,
    PricingStep,
    ReviewStep,
    type Catalog,
    type Detail,
    type Quote,
} from "./partials/Steps";
import {
    CompanyStep,
    FeaturesStep,
    InterestsFields,
    ModeChooser,
    MoneySummary,
    PlanStep,
    plansFor,
    SectorStep,
    TrialReviewStep,
} from "./partials/SetupSteps";
import {
    api,
    hydrate,
    missing,
    setIn,
    STEP_LABELS,
    stepOfError,
    stepsOf,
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
    /** المسارُ من الرابط (`?mode=trial|paid`) — وبلاه يُسأل أوّلًا */
    mode?: "trial" | "paid" | null;
    /** ما يُعرف عن عميلٍ محتملٍ بدأ منه الطلب */
    prefill?: Partial<Draft> | null;
}

/**
 * إضافةُ شركة — تجربةٌ بثلاث خطوات أو اشتراكٌ بسبع؛ طلبٌ يُحفظ ويُستأنف، لا شركةٌ تُنشأ.
 *
 * ═══ المساران ═══
 *
 * يُسأل عنهما قبل المعالج، ويُبدَّل بينهما في أيّ وقتٍ بلا أن يضيع ما كُتب: المسوّدةُ واحدةٌ والخطواتُ
 * عرضٌ لها (`stepsOf`). وطلبٌ يرقّي شركةً قائمةً يمرّ بالسبع نفسِها، وآخرُه «تفعيل» لا «إنشاء».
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
        mode: startMode,
        prefill,
    } = usePage<PageProps<Props>>().props;
    const t = useTranslate();

    const [draft, setDraft] = useState<Draft>(() => {
        const d = hydrate(
            (saved?.payload ?? prefill) as Partial<Draft> | undefined,
        );
        if (saved) return d;
        const only = options.sectors?.length === 1 ? options.sectors[0].id : 0;
        const first = sectorId || only;

        return {
            ...d,
            business: {
                ...d.business,
                sector_ids: first ? [first] : d.business.sector_ids,
            },
            subscription: { ...d.subscription, mode: startMode ?? "paid" },
        };
    });
    const [chosen, setChosen] = useState(!!saved || !!startMode);
    const converting = !!saved?.converts;
    const trial = draft.subscription.mode === "trial";
    const STEPS = stepsOf(draft);
    const [detail, setDetail] = useState<Detail | null>(saved);
    const [step, setStep] = useState<StepKey>(
        () => stepsOf(draft)[0],
    );
    const [visited, setVisited] = useState<Set<StepKey>>(
        () => new Set(saved ? stepsOf(draft) : [stepsOf(draft)[0]]),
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
                const target = stepOfError(keys[0], trial);
                setStep(target);
                setVisited((v) => new Set([...v, target]));
            }
            setNotice({
                tone: "bad",
                text: res.data?.message ?? t("تعذّر تنفيذ الطلب"),
            });
        },
        [t, trial],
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
                    ...(prefill ? { source: "crm" } : {}),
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
        [draft, clientKey, prefill, fail, t],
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

    /** يبدّل المسارَ بلا أن يضيع شيء: الخطواتُ وحدَها تتبدّل */
    const switchMode = (to: "trial" | "paid") => {
        set("subscription.mode", to);
        const first = stepsOf(setIn(draft, "subscription.mode", to))[0];
        setStep(first);
        setVisited(new Set([first]));
    };

    /** تغيُّرُ القطاع قد يُسقط الباقةَ المختارة — وباقةٌ واحدةٌ معروضةٌ تُختار وحدَها */
    const sectorKey = draft.business.sector_ids.join(",");
    useEffect(() => {
        if (trial || locked || !options.subscription) return;
        const offered = plansFor(options, draft.business.sector_ids);
        const id = draft.subscription.plan_id;
        if (id && !offered.some((p) => String(p.id) === id))
            set(
                "subscription.plan_id",
                offered.length === 1 ? String(offered[0].id) : "",
            );
        else if (!id && draft.business.sector_ids.length && offered.length === 1)
            set("subscription.plan_id", String(offered[0].id));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sectorKey, trial]);

    const uploadLogo = async (file: File): Promise<string | null> => {
        const id = idRef.current ?? (await save(false))?.id;
        if (!id) return t("اكتب اسم الشركة أولًا ليُحفظ الشعار معها.");
        const body = new FormData();
        body.append("file", file);
        const res = await api<Detail>(
            route("super-admin.signup-requests.logo", id),
            "POST",
            body,
        );
        if (res.ok) setDetail(res.data);

        return res.ok
            ? null
            : ((res.data as any)?.message ?? t("تعذّر رفع الشعار."));
    };

    const lacks = useCallback(
        (k: StepKey) => missing(k, draft, converting),
        [draft, converting],
    );
    const index = STEPS.indexOf(step);
    const done = (k: StepKey) =>
        visited.has(k) && k !== step && lacks(k).length === 0;
    const incomplete = useMemo(
        () =>
            STEPS.filter(
                (k) =>
                    visited.has(k) &&
                    k !== step &&
                    lacks(k).length > 0,
            ),
        [visited, step, STEPS, lacks],
    );

    const act = async (
        name:
            | "convert"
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
            if (name === "account" || name === "convert") {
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
            Object.keys(errors).some((e) => stepOfError(e, trial) === k),
    }));

    const common = { draft, set, errors, locked };

    const title = converting ? "ترقية إلى اشتراك مدفوع" : "إضافة شركة جديدة";

    if (!chosen) {
        return (
            <PlatformLayout title={title}>
                <PageHeader
                    title={title}
                    subtitle={t("كيف تبدأ هذه الشركة؟")}
                />
                <ModeChooser
                    trialDays={options.subscription?.trial_days ?? 14}
                    onPick={(m) => {
                        switchMode(m);
                        setChosen(true);
                    }}
                />
            </PlatformLayout>
        );
    }

    const missingByStep = Object.fromEntries(
        STEPS.map((k) => [k, lacks(k)]),
    ) as Record<StepKey, string[]>;
    const withSummary =
        !trial && ["plan", "features", "owner"].includes(step);

    return (
        <PlatformLayout title={title}>
            <PageHeader
                title={title}
                subtitle={
                    detail
                        ? `${t("طلب تسجيل")} ${detail.ref.slice(-6).toUpperCase()}${detail.converts ? ` — ${detail.converts.name}` : ""}`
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
                        {!locked && !converting && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                    switchMode(trial ? "paid" : "trial")
                                }
                            >
                                {t(
                                    trial
                                        ? "تحويل إلى اشتراك مدفوع"
                                        : "تحويل إلى تجربة",
                                )}
                            </Button>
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

            <div
                className={
                    withSummary
                        ? "grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]"
                        : undefined
                }
            >
                <div className="min-w-0 space-y-4">
                    {(step === "company" || step === "account") && (
                        <CompanyStep
                            {...common}
                            detail={detail}
                            onLogo={uploadLogo}
                            brief={step === "account"}
                        />
                    )}
                    {(step === "owner" || step === "account") && (
                        <OwnerStep {...common} detail={detail} />
                    )}
                    {step === "sector" && (
                        <SectorStep {...common} options={options} />
                    )}
                    {step === "interests" && (
                        <SectorStep {...common} options={options}>
                            <InterestsFields {...common} catalog={catalog} />
                        </SectorStep>
                    )}
                    {step === "plan" && (
                        <PlanStep
                            {...common}
                            options={options}
                            converting={converting}
                        />
                    )}
                    {step === "features" && (
                        <FeaturesStep
                            {...common}
                            options={options}
                            catalog={catalog}
                        />
                    )}
                    {step === "pricing" && (
                        <PricingStep
                            {...common}
                            quote={quote}
                            quoteError={quoteError}
                        />
                    )}
                    {step === "review" && (
                        <>
                            <InvoiceStep
                                {...common}
                                detail={detail}
                                quote={quote}
                                act={act}
                                busy={busy}
                            />
                            <ReviewStep
                                {...common}
                                detail={detail}
                                quote={quote}
                                options={options}
                                act={act}
                                busy={busy}
                                missingByStep={missingByStep}
                            />
                        </>
                    )}
                    {step === "trial" && (
                        <TrialReviewStep
                            {...common}
                            detail={detail}
                            options={options}
                            catalog={catalog}
                            act={act}
                            busy={busy}
                            missingByStep={missingByStep}
                        />
                    )}
                </div>
                {withSummary && (
                    <MoneySummary
                        quote={quote}
                        error={quoteError}
                        draft={draft}
                    />
                )}
            </div>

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
