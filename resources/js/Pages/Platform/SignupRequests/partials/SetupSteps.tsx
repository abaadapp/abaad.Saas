import { useRef, useState, type ReactNode } from "react";
import { usePage } from "@inertiajs/react";
import { Check, Gift, ImagePlus, Lock, Store } from "lucide-react";
import Field, { Select } from "@/Components/Field";
import SectorIcon from "@/Components/SectorIcon";
import Toggle from "@/Components/Toggle";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import { Card } from "@/Components/ui/card";
import { Input, Textarea } from "@/Components/ui/input";
import { PasswordInput } from "@/Components/ui/password-input";
import { money } from "@/lib/format";
import { useTranslate } from "@/lib/i18n";
import { randomPassword } from "@/lib/password";
import { cn } from "@/lib/utils";
import type { Currency, PageProps } from "@/types";
import type { BusinessOptions } from "../../Businesses/partials/BusinessForm";
import {
    Grid,
    Row,
    type Act,
    type Catalog,
    type CatalogFeature,
    type Detail,
    type Quote,
    type StepProps,
} from "./Steps";
import { STEP_LABELS, type AddonRow, type Draft, type StepKey } from "./wizard";

const CYCLES = [
    { value: "monthly", label: "شهري" },
    { value: "semiannual", label: "نصف سنوي" },
    { value: "yearly", label: "سنوي" },
] as const;

const CURRENCIES = ["OMR", "AED", "SAR", "KWD", "BHD", "QAR", "USD"];

function useCurrency(): Currency {
    return (
        usePage<PageProps>().props as unknown as { currency: Currency }
    ).currency;
}

/** بطاقةُ اختيار — مضغوطةٌ حين تُختار، ومقروءةٌ لقارئ الشاشة */
function Choice({
    on,
    disabled,
    onClick,
    children,
    className,
    testid,
}: {
    on: boolean;
    disabled?: boolean;
    onClick: () => void;
    children: ReactNode;
    className?: string;
    testid?: string;
}) {
    return (
        <button
            type="button"
            disabled={disabled}
            aria-pressed={on}
            onClick={onClick}
            data-testid={testid}
            className={cn(
                "relative rounded-[14px] border p-4 text-start transition-colors disabled:opacity-60",
                on
                    ? "border-[#111] bg-[#f7f7f5]"
                    : "border-[var(--border-strong,#dcdcdc)] bg-white hover:bg-[#fafafa]",
                className,
            )}
        >
            {on && (
                <span className="absolute end-3 top-3 flex size-5 items-center justify-center rounded-full bg-[#111] text-white">
                    <Check className="size-3" />
                </span>
            )}
            {children}
        </button>
    );
}

/* ═════════════ قبل المعالج: تجربةٌ أم اشتراك؟ ═════════════ */

export function ModeChooser({
    onPick,
    trialDays,
}: {
    onPick: (mode: "trial" | "paid") => void;
    trialDays: number;
}) {
    const t = useTranslate();

    return (
        <div
            className="mx-auto grid max-w-3xl gap-4 sm:grid-cols-2"
            data-testid="mode-chooser"
        >
            <Choice
                on={false}
                onClick={() => onPick("trial")}
                className="p-6"
                testid="choose-trial"
            >
                <Gift className="size-7 text-[#111]" />
                <span className="mt-4 block text-[17px] font-bold text-[#111]">
                    {t("تجربة مجانية لمدة :n يومًا", { n: trialDays })}
                </span>
                <span className="mt-1.5 block text-[13px] leading-relaxed text-[#6b7280]">
                    {t(
                        "ثلاث خطوات — بلا فاتورة ولا تحصيل. تُرقّى لاحقًا إلى اشتراكٍ مدفوع في الحساب نفسه.",
                    )}
                </span>
            </Choice>
            <Choice
                on={false}
                onClick={() => onPick("paid")}
                className="p-6"
                testid="choose-paid"
            >
                <Store className="size-7 text-[#111]" />
                <span className="mt-4 block text-[17px] font-bold text-[#111]">
                    {t("اشتراك مدفوع")}
                </span>
                <span className="mt-1.5 block text-[13px] leading-relaxed text-[#6b7280]">
                    {t(
                        "سبع خطوات — القطاع والباقة والتخصيص والتسعير، ثم الفاتورة المبدئية والاتفاقية والتفعيل.",
                    )}
                </span>
            </Choice>
        </div>
    );
}

/* ═════════════ الشركة ═════════════ */

export function CompanyStep({
    draft,
    set,
    errors,
    locked,
    detail,
    onLogo,
    brief = false,
}: StepProps & {
    detail: Detail | null;
    onLogo: (file: File) => Promise<string | null>;
    /** في التجربة: الأساسيُّ وحدَه */
    brief?: boolean;
}) {
    const t = useTranslate();
    const b = draft.business;
    const pick = useRef<HTMLInputElement>(null);
    const [logoError, setLogoError] = useState<string | null>(null);
    const text = (
        key: keyof Draft["business"],
        label: string,
        extra: {
            required?: boolean;
            ltr?: boolean;
            hint?: string;
            testid?: string;
            max?: number;
        } = {},
    ) => (
        <Field
            label={label}
            required={extra.required}
            hint={extra.hint}
            error={errors[`business.${key}`]}
        >
            <Input
                value={String(b[key] ?? "")}
                disabled={locked}
                dir={extra.ltr ? "ltr" : undefined}
                data-testid={extra.testid}
                maxLength={extra.max ?? 150}
                onChange={(e) => set(`business.${key}`, e.target.value)}
            />
        </Field>
    );

    return (
        <Card className="space-y-4 p-6" data-testid="step-company">
            <Grid>
                {text("name", "اسم الشركة بالعربية", { required: true })}
                {text("name_en", "اسم الشركة بالإنجليزية", { ltr: true })}
                {text("phone", "هاتف الشركة", {
                    ltr: true,
                    max: 50,
                    hint: "فارغًا يُكتب هاتف المالك",
                })}
                {text("country", "الدولة", { max: 100 })}
                {text("city", "المدينة", { max: 100, testid: "business-city" })}
                {!brief && text("address", "العنوان", { max: 255 })}
                <Field
                    label="عملة المتجر"
                    hint="ما يبيع به المتجر — واشتراكه في أبعاد بالريال العُماني"
                    error={errors["business.currency"]}
                >
                    <Select
                        value={b.currency}
                        disabled={locked || !!detail?.converts}
                        onChange={(e) =>
                            set("business.currency", e.target.value)
                        }
                        options={CURRENCIES.map((c) => ({
                            value: c,
                            label: c,
                        }))}
                    />
                </Field>
                {!brief && (
                    <>
                        {text("cr", "السجل التجاري للشركة", {
                            ltr: true,
                            max: 60,
                            hint: "اختياري — يُكتب على فاتورة أبعاد",
                        })}
                        {text("vat_number", "الرقم الضريبي للشركة", {
                            ltr: true,
                            max: 60,
                            hint: "اختياري — لا يغيّر إعدادات ضريبة المتجر",
                        })}
                    </>
                )}
            </Grid>
            <div className="flex flex-wrap items-center gap-3 border-t border-[var(--ui-border,#e8e8e8)] pt-4">
                {detail?.logo && (
                    <Badge variant="success">{t("رُفع الشعار")}</Badge>
                )}
                <input
                    ref={pick}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    aria-label={t("شعار الشركة")}
                    onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) setLogoError(await onLogo(file));
                        e.target.value = "";
                    }}
                />
                <Button
                    variant="outline"
                    size="sm"
                    disabled={locked}
                    onClick={() => pick.current?.click()}
                >
                    <ImagePlus />
                    {t(detail?.logo ? "استبدال الشعار" : "رفع شعار (اختياري)")}
                </Button>
                {logoError && (
                    <span role="alert" className="text-[12px] text-[#b91c1c]">
                        {logoError}
                    </span>
                )}
            </div>
        </Card>
    );
}

/* ═════════════ القطاع ونوع النشاط ═════════════ */

const SECTOR_NOTE: Record<string, string> = {
    retail: "محلاتٌ وفروع — الباقات الثلاث، والكاشير يُضاف إلى الأساسية",
    ecommerce: "متجرٌ إلكتروني — باقةٌ أساسية واحدة قابلة للتخصيص",
};

export function SectorStep({
    draft,
    set,
    errors,
    locked,
    options,
    children,
}: StepProps & { options: BusinessOptions; children?: ReactNode }) {
    const t = useTranslate();
    const ids = draft.business.sector_ids;
    const flip = (id: number) =>
        set(
            "business.sector_ids",
            ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
        );

    return (
        <Card className="space-y-5 p-6" data-testid="step-sector">
            <Field
                label="القطاع"
                required
                error={
                    errors["business.sector_ids"] ??
                    errors["business.sector_id"]
                }
            >
                <div className="grid gap-3 sm:grid-cols-2">
                    {(options.sectors ?? []).map((s) => (
                        <Choice
                            key={s.id}
                            on={ids.includes(s.id)}
                            disabled={locked}
                            onClick={() => flip(s.id)}
                            testid={`sector-${s.id}`}
                        >
                            <SectorIcon icon={s.icon} />
                            <span className="mt-3 block text-[15px] font-bold text-[#111]">
                                {t(s.name)}
                            </span>
                            {s.code && SECTOR_NOTE[s.code] && (
                                <span className="mt-1 block text-[12.5px] leading-relaxed text-[#6b7280]">
                                    {t(SECTOR_NOTE[s.code])}
                                </span>
                            )}
                        </Choice>
                    ))}
                </div>
            </Field>
            {ids.length > 1 && (
                <p
                    className="rounded-[12px] bg-[#f7f7f5] px-4 py-3 text-[13px] text-[#4b4b4b]"
                    data-testid="combined-note"
                >
                    {t(
                        "قطاعان باشتراكٍ واحد: حسابٌ واحد، ومنتجاتٌ ومخزونٌ وعملاءُ مشتركون، ولا تُحسب ميزةٌ مرّتين.",
                    )}
                </p>
            )}
            <Field
                label="نوع النشاط"
                required
                hint="اكتبه كما هو — مثال: ورد وهدايا، عطور وبخور، ملابس، إكسسوارات"
                error={errors["business.type"]}
            >
                <Input
                    data-testid="business-type"
                    value={draft.business.type}
                    disabled={locked}
                    maxLength={100}
                    onChange={(e) => set("business.type", e.target.value)}
                />
            </Field>
            {children}
        </Card>
    );
}

/* ═════════════ الباقة والمدة ═════════════ */

/** الباقاتُ المعروضة لهذه القطاعات — كما يحكم بها الخادم (`Sectors::plansFor`) */
export function plansFor(options: BusinessOptions, sectorIds: number[]) {
    const sectorOf = (id: number) =>
        options.plans.find((p) => p.value === id)?.sector_id ?? null;
    const mine = (options.subscription?.plans ?? []).filter((p) => {
        const s = sectorOf(p.id);

        return !sectorIds.length || !s || sectorIds.includes(s);
    });
    const combined = mine.filter((p) => p.combined);

    return sectorIds.length > 1 && combined.length ? combined : mine;
}

export function PlanStep({
    draft,
    set,
    errors,
    locked,
    options,
    converting,
}: StepProps & { options: BusinessOptions; converting: boolean }) {
    const t = useTranslate();
    const currency = useCurrency();
    const sub = draft.subscription;
    const cycle = (sub.cycle || "monthly") as "monthly";
    const plans = plansFor(options, draft.business.sector_ids);
    const limit = (n: number | null | undefined) =>
        n ? n.toLocaleString("en-US") : t("غير محدود");

    return (
        <Card className="space-y-5 p-6" data-testid="step-plan">
            {!converting && (
                <Field
                    label="طريقة الاشتراك"
                    error={errors["subscription.mode"]}
                >
                    <div className="flex flex-wrap gap-2">
                        {(
                            [
                                ["paid", "اشتراك مدفوع"],
                                ["grant", "منحة إدارية بلا سداد"],
                            ] as const
                        ).map(([v, l]) => (
                            <button
                                key={v}
                                type="button"
                                disabled={locked}
                                aria-pressed={sub.mode === v}
                                onClick={() => set("subscription.mode", v)}
                                className={`rounded-lg border px-4 py-2 text-sm ${sub.mode === v ? "border-[#111] bg-[#f2f2f0] font-medium" : "border-[var(--border-strong,#dcdcdc)]"}`}
                            >
                                {t(l)}
                            </button>
                        ))}
                    </div>
                </Field>
            )}

            {(sub.mode === "paid" || sub.grant_paid_cycle) && (
                <Field
                    label="مدّة الاشتراك"
                    required
                    error={errors["subscription.cycle"]}
                >
                    <div className="flex flex-wrap gap-2">
                        {CYCLES.map((c) => (
                            <button
                                key={c.value}
                                type="button"
                                disabled={locked}
                                aria-pressed={sub.cycle === c.value}
                                data-testid={`cycle-${c.value}`}
                                onClick={() =>
                                    set("subscription.cycle", c.value)
                                }
                                className={`rounded-lg border px-4 py-2 text-sm ${sub.cycle === c.value ? "border-[#111] bg-[#f2f2f0] font-medium" : "border-[var(--border-strong,#dcdcdc)]"}`}
                            >
                                {t(c.label)}
                            </button>
                        ))}
                    </div>
                </Field>
            )}

            <Field
                label="الباقة"
                required
                error={errors["subscription.plan_id"]}
            >
                {plans.length === 0 && (
                    <p className="text-sm text-[#b45309]">
                        {t("لا باقة معروضة لهذا القطاع — أضفها من «القطاعات والباقات».")}
                    </p>
                )}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {plans.map((p) => {
                        const full = options.plans.find(
                            (x) => x.value === p.id,
                        );

                        return (
                            <Choice
                                key={p.id}
                                on={sub.plan_id === String(p.id)}
                                disabled={locked}
                                testid={`plan-${p.id}`}
                                onClick={() =>
                                    set("subscription.plan_id", String(p.id))
                                }
                            >
                                <span className="block pe-7 text-[15px] font-bold text-[#111]">
                                    {t(p.name)}
                                </span>
                                <span className="mt-1.5 block text-[17px] font-bold tabular-nums text-[#111]">
                                    {p.prices
                                        ? money(p.prices[cycle], currency)
                                        : t("السعر لم يُعتمد بعد")}
                                </span>
                                {full && (
                                    <span className="mt-2 block text-[12.5px] leading-relaxed text-[#6b7280]">
                                        {t("الفروع")}:{" "}
                                        {limit(full.max_branches)} ·{" "}
                                        {t("المستخدمون")}:{" "}
                                        {limit(full.max_employees)} ·{" "}
                                        {t("المنتجات")}:{" "}
                                        {limit(full.max_products)}
                                    </span>
                                )}
                                {(full?.features ?? [])
                                    .slice(0, 6)
                                    .map((f) => (
                                        <span
                                            key={f}
                                            className="mt-1 flex items-center gap-1.5 text-[12.5px] text-[#4b4b4b]"
                                        >
                                            <Check className="size-3 shrink-0 text-[#047857]" />
                                            {t(f)}
                                        </span>
                                    ))}
                            </Choice>
                        );
                    })}
                </div>
            </Field>

            {sub.mode === "grant" && (
                <Grid>
                    <Field
                        label="نهاية المنحة"
                        required
                        error={errors["subscription.grant_until"]}
                    >
                        <Input
                            type="date"
                            dir="ltr"
                            value={sub.grant_until}
                            disabled={locked}
                            onChange={(e) =>
                                set("subscription.grant_until", e.target.value)
                            }
                        />
                    </Field>
                    <Field
                        label="سبب المنحة"
                        required
                        error={errors["subscription.grant_reason"]}
                    >
                        <Input
                            value={sub.grant_reason}
                            disabled={locked}
                            maxLength={255}
                            onChange={(e) =>
                                set("subscription.grant_reason", e.target.value)
                            }
                        />
                    </Field>
                    <div className="sm:col-span-2">
                        <Toggle
                            on={!!sub.grant_paid_cycle}
                            disabled={locked}
                            label="تتبع المنحةَ دورةٌ مدفوعة"
                            hint="تصدر فاتورةُ تجديدٍ معلّقة عند إنشاء الشركة، وتُطبَّق الإضافات كما في الاشتراك المدفوع."
                            onChange={(v) =>
                                set("subscription.grant_paid_cycle", v)
                            }
                        />
                    </div>
                </Grid>
            )}
        </Card>
    );
}

/* ═════════════ تخصيص النظام ═════════════ */

type AddonItem = Catalog["addons"][number];

/** ميزةٌ بمفتاحها ومصدرها وما تقوم عليه */
function FeatureSwitch({
    f,
    on,
    source,
    disabled,
    error,
    onChange,
}: {
    f: CatalogFeature;
    on: boolean;
    source: "plan" | "custom" | "none";
    disabled: boolean;
    error?: string;
    onChange: (v: boolean) => void;
}) {
    const t = useTranslate();

    return (
        <div
            className="border-b border-[var(--ui-border,#f0f0f0)] px-4 py-1 last:border-0"
            data-testid={`feature-${f.key}`}
        >
            <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                    <Toggle
                        on={on}
                        label={f.label}
                        hint={f.hint ?? undefined}
                        disabled={disabled}
                        onChange={onChange}
                    />
                </div>
                <Badge
                    className="mt-3 shrink-0"
                    variant={
                        source === "plan"
                            ? "success"
                            : source === "custom"
                              ? "info"
                              : "neutral"
                    }
                >
                    {t(
                        source === "plan"
                            ? "مشمولة"
                            : source === "custom"
                              ? "تخصيص إداري"
                              : "غير مفعّلة",
                    )}
                </Badge>
            </div>
            {(f.needs?.length ?? 0) > 0 && (
                <p className="pb-2 text-[12px] text-[#9ca3af]">
                    {t("تحتاج")}: {f.needs!.join("، ")}
                </p>
            )}
            {(f.needed_by?.length ?? 0) > 0 && (
                <p className="pb-2 text-[12px] text-[#9ca3af]">
                    {t("يعتمد عليها")}: {f.needed_by!.join("، ")}
                </p>
            )}
            {error && (
                <p role="alert" className="pb-2 text-[12px] text-[#b91c1c]">
                    {error}
                </p>
            )}
        </div>
    );
}

export function FeaturesStep({
    draft,
    set,
    errors,
    locked,
    options,
    catalog,
}: StepProps & { options: BusinessOptions; catalog: Catalog }) {
    const t = useTranslate();
    const currency = useCurrency();
    const a = draft.agreement;
    const planId = Number(draft.subscription.plan_id);
    const plan = options.subscription?.plans.find((p) => p.id === planId);
    const cycle = (draft.subscription.cycle || "monthly") as "monthly";
    const [pending, setPending] = useState<number[]>([]);

    if (!plan) {
        return (
            <Card
                className="p-6 text-sm text-[#6b7280]"
                data-testid="step-features"
            >
                {t("اختر الباقة أوّلًا — التخصيص يبدأ ممّا تشمله.")}
            </Card>
        );
    }

    const gives = new Set(plan.gives ?? []);
    const isOn = (k: string) =>
        k in a.features ? a.features[k] : gives.has(k);
    /** ما طابق الباقةَ لا يُكتب: فلا يصير الاتفاقُ «مخصّصًا» بلا تخصيص */
    const write = (features: Record<string, boolean>, limits = a.limits) =>
        set("agreement", {
            ...a,
            features,
            limits,
            custom:
                Object.keys(features).length > 0 ||
                Object.values(limits).some((l) => l.mode !== "plan"),
        });
    const flip = (k: string, on: boolean, base: boolean) => {
        const next = { ...a.features };
        if (on === base) delete next[k];
        else next[k] = on;
        write(next);
    };

    const row = (id: number) => draft.addons.find((x) => x.addon_id === id);
    const patch = (id: number, k: keyof AddonRow, v: string) =>
        set(
            "addons",
            draft.addons.map((x) =>
                x.addon_id === id
                    ? {
                          ...x,
                          [k]:
                              k === "quantity"
                                  ? Math.max(1, Number(v) || 1)
                                  : v,
                      }
                    : x,
            ),
        );
    const add = (x: AddonItem, price = "") =>
        set("addons", [
            ...draft.addons,
            {
                addon_id: x.id,
                quantity: 1,
                unit_price: price,
                // رسومُ التأسيس كما في الكتالوج — يعدّلها المديرُ أو يمحوها
                setup_fee: x.setup_fee ? String(x.setup_fee) : "",
                usage_fee: "",
                usage_unit: "",
            } as AddonRow,
        ]);
    const drop = (id: number) =>
        set(
            "addons",
            draft.addons.filter((x) => x.addon_id !== id),
        );

    const includedHere = (x: AddonItem) =>
        !!x.included_plan_ids?.includes(planId) ||
        plan.included.some((i) => i.id === x.id) ||
        (x.capability !== null && gives.has(x.capability));
    const sold = (x: AddonItem) => x.sellable !== false;
    const inSector = (x: AddonItem) =>
        !x.sector_ids?.length ||
        !draft.business.sector_ids.length ||
        x.sector_ids.some((s) => draft.business.sector_ids.includes(s));
    /** بلا سعرٍ معتمد: لا يدخل العرضَ إلّا حين يُكتب له سعر */
    const alone = (x: AddonItem) =>
        x.needs_price ?? (x.pricing === "quote" || !x.prices);

    const addons = catalog.addons.filter(
        (x) => x.kind !== "integration" && inSector(x) && (!alone(x) || !x.kind),
    );
    const apps = catalog.addons.filter(
        (x) => (x.kind === "integration" || (alone(x) && !!x.kind)) && inSector(x),
    );
    // ميزةٌ تُباع إضافةً وليست في الباقة تُعرض في «الإضافات» وحدَها — مدفوعةً أو بلا مقابل، لا في موضعَين
    const soldKeys = new Set(
        addons
            .filter((x) => !includedHere(x) && x.capability)
            .map((x) => x.capability as string),
    );
    const features = catalog.features.filter(
        (f) => !soldKeys.has(f.key) || f.key in a.features,
    );

    const renderAddon = (x: AddonItem) => {
        const r = row(x.id);
        const inPlan = includedHere(x);
        const open = !!r || pending.includes(x.id);
        const byHand = alone(x);
        const free = r?.unit_price !== undefined && r.unit_price !== "" && Number(r.unit_price) === 0;
        const price = x.prices ? money(x.prices[cycle], currency) : null;
        const status = inPlan
            ? "مشمول"
            : !sold(x)
              ? x.technical === "planned"
                  ? "لم يُنفَّذ بعد"
                  : x.technical === "open"
                    ? "متاح لكل الباقات"
                    : "موقوف"
              : null;

        return (
            <div
                key={x.id}
                className="rounded-[12px] border border-[var(--ui-border,#e8e8e8)] p-3.5"
                data-testid={`addon-${x.id}`}
            >
                <label
                    className={cn(
                        "flex items-start gap-3",
                        status === null && "cursor-pointer",
                    )}
                >
                    <input
                        type="checkbox"
                        className="mt-1 size-4 accent-[#111]"
                        checked={open || inPlan || x.technical === "open"}
                        disabled={locked || status !== null}
                        onChange={(e) => {
                            if (!e.target.checked) {
                                setPending((p) => p.filter((i) => i !== x.id));
                                drop(x.id);
                            } else if (byHand) setPending((p) => [...p, x.id]);
                            else add(x);
                        }}
                    />
                    <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-[#111]">
                            {t(x.name)}
                        </span>
                        {x.description && (
                            <span className="mt-0.5 block text-[12px] leading-relaxed text-[#9ca3af]">
                                {x.description}
                            </span>
                        )}
                        {x.technical === "service" && (
                            <span className="mt-0.5 block text-[12px] text-[#b45309]">
                                {t("خدمةٌ يقدّمها فريق أبعاد — لا تفتح شيئًا في النظام تلقائيًا")}
                            </span>
                        )}
                    </span>
                    {status ? (
                        <Badge
                            className="shrink-0"
                            variant={
                                inPlan || x.technical === "open"
                                    ? "success"
                                    : "neutral"
                            }
                        >
                            {status === "مشمول" || x.technical === "open" ? null : (
                                <Lock className="size-3" />
                            )}
                            {t(status)}
                        </Badge>
                    ) : (
                        <span className="shrink-0 text-[12.5px] font-medium tabular-nums text-[#4b4b4b]">
                            {free
                                ? t("بلا مقابل")
                                : byHand
                                  ? t("حسب الطلب")
                                  : x.pricing === "free"
                                    ? t("مجانية")
                                    : (price ?? t("غير مسعّرة"))}
                        </span>
                    )}
                </label>
                {open && !status && (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        {x.counted && r && (
                            <Field label="الكمية">
                                <Input
                                    type="number"
                                    min={1}
                                    max={50}
                                    dir="ltr"
                                    value={r.quantity}
                                    disabled={locked}
                                    onChange={(e) =>
                                        patch(x.id, "quantity", e.target.value)
                                    }
                                />
                            </Field>
                        )}
                        <Field
                            label="سعر الوحدة المتّفق عليه"
                            required={byHand}
                            hint={
                                byHand
                                    ? "مطلوب — لا يوجد سعر معتمد. اكتب 0 لمنحها بلا مقابل"
                                    : "فارغ = سعر الكتالوج · 0 = بلا مقابل"
                            }
                            error={
                                r
                                    ? errors[
                                          `addons.${draft.addons.indexOf(r)}.unit_price`
                                      ]
                                    : undefined
                            }
                        >
                            <Input
                                type="number"
                                step="0.001"
                                min={0}
                                dir="ltr"
                                data-testid={`addon-${x.id}-price`}
                                value={r?.unit_price ?? ""}
                                disabled={locked}
                                onChange={(e) => {
                                    const v = e.target.value;
                                    if (r && byHand && v.trim() === "") {
                                        drop(x.id);
                                        setPending((p) => [...p, x.id]);
                                    } else if (r)
                                        patch(x.id, "unit_price", v);
                                    else if (v.trim() !== "") {
                                        setPending((p) =>
                                            p.filter((i) => i !== x.id),
                                        );
                                        add(x, v);
                                    }
                                }}
                            />
                        </Field>
                        {r && (
                            <Field
                                label="رسوم تأسيس الإضافة (مرة واحدة)"
                                hint="لا تتكرّر عند التجديد"
                            >
                                <Input
                                    type="number"
                                    step="0.001"
                                    min={0}
                                    dir="ltr"
                                    data-testid={`addon-${x.id}-setup`}
                                    value={r.setup_fee}
                                    disabled={locked}
                                    onChange={(e) =>
                                        patch(x.id, "setup_fee", e.target.value)
                                    }
                                />
                            </Field>
                        )}
                        {r && x.kind === "integration" && (
                            <>
                                <Field
                                    label="رسم الاستخدام"
                                    hint="معلوماتيّ — يُحتسب بما يُستعمل فعلًا وليس ضمن الإجمالي"
                                >
                                    <Input
                                        type="number"
                                        step="0.001"
                                        min={0}
                                        dir="ltr"
                                        data-testid={`addon-${x.id}-usage`}
                                        value={r.usage_fee}
                                        disabled={locked}
                                        onChange={(e) =>
                                            patch(
                                                x.id,
                                                "usage_fee",
                                                e.target.value,
                                            )
                                        }
                                    />
                                </Field>
                                <Field label="وحدة الاستخدام">
                                    <Input
                                        value={r.usage_unit}
                                        placeholder={t("لكل رسالة")}
                                        maxLength={40}
                                        data-testid={`addon-${x.id}-unit`}
                                        disabled={locked}
                                        onChange={(e) =>
                                            patch(
                                                x.id,
                                                "usage_unit",
                                                e.target.value,
                                            )
                                        }
                                    />
                                </Field>
                            </>
                        )}
                    </div>
                )}
            </div>
        );
    };

    const section = (title: string, hint: string, body: ReactNode) => (
        <Card className="overflow-hidden">
            <div className="border-b border-[var(--ui-border,#e8e8e8)] px-5 py-4">
                <h3 className="text-[15px] font-bold text-[#111]">{t(title)}</h3>
                <p className="mt-0.5 text-[12.5px] text-[#6b7280]">{t(hint)}</p>
            </div>
            {body}
        </Card>
    );

    return (
        <div className="space-y-4" data-testid="step-features">
            {section(
                "أقسام النظام",
                "مشمولة في كل باقة — أغلق ما لا تحتاجه هذه الشركة",
                <>
                    {(catalog.core?.length ?? 0) > 0 && (
                        <p className="border-b border-[var(--ui-border,#f0f0f0)] px-4 py-3 text-[13px] text-[#4b4b4b]">
                            <span className="text-[#9ca3af]">
                                {t("أساسية دائمًا")}:
                            </span>{" "}
                            {catalog.core!.join(" · ")}
                        </p>
                    )}
                    {(catalog.modules ?? []).map((m) => (
                        <FeatureSwitch
                            key={m.key}
                            f={m}
                            on={a.features[m.key] !== false}
                            source={
                                a.features[m.key] === false ? "custom" : "plan"
                            }
                            disabled={locked}
                            error={errors[`agreement.features.${m.key}`]}
                            onChange={(v) => flip(m.key, v, true)}
                        />
                    ))}
                </>,
            )}

            {features.length > 0 &&
                section(
                    "مميزات الباقة",
                    "ما تشمله الباقة مفعّل — وتفعيل غيره هنا تخصيصٌ لهذه الشركة وحدها بلا بندٍ في الفاتورة",
                    features.map((f) => (
                        <FeatureSwitch
                            key={f.key}
                            f={f}
                            on={isOn(f.key)}
                            source={
                                f.key in a.features
                                    ? "custom"
                                    : gives.has(f.key)
                                      ? "plan"
                                      : "none"
                            }
                            disabled={locked}
                            error={errors[`agreement.features.${f.key}`]}
                            onChange={(v) => flip(f.key, v, gives.has(f.key))}
                        />
                    )),
                )}

            {section(
                "الإضافات",
                "كل إضافة بندٌ مستقلّ في الفاتورة — والمشمول لا يُحتسب مرّتين",
                <div className="grid gap-3 p-4 lg:grid-cols-2">
                    {addons.length === 0 && (
                        <p className="text-sm text-[#6b7280]">
                            {t("لا إضافات متاحة لهذه الباقة.")}
                        </p>
                    )}
                    {addons.map(renderAddon)}
                    {errors.addons && (
                        <p
                            role="alert"
                            className="text-[12px] text-[#b91c1c] lg:col-span-2"
                        >
                            {errors.addons}
                        </p>
                    )}
                </div>,
            )}

            {apps.length > 0 &&
                section(
                    "التطبيقات التكاملية",
                    "استحقاقٌ تجاريّ فقط — الربط التقنيّ يتمّ لاحقًا من إعدادات المتجر، واختيارها هنا لا يربط شيئًا",
                    <div
                        className="grid gap-3 p-4 lg:grid-cols-2"
                        data-testid="standalone-addons"
                    >
                        {apps.map(renderAddon)}
                    </div>,
                )}

            {section(
                "حدود الاستخدام",
                "زد الفروع أو الموظفين أو المنتجات لهذه الشركة وحدها",
                <div className="grid gap-4 p-5 sm:grid-cols-3">
                    {catalog.limits.map((l) => {
                        const cur = a.limits[l.key] ?? {
                            mode: "plan" as const,
                        };
                        const put = (v: Draft["agreement"]["limits"][string]) => {
                            const next = { ...a.limits, [l.key]: v };
                            if (v.mode === "plan") delete next[l.key];
                            write(a.features, next);
                        };

                        return (
                            <Field
                                key={l.key}
                                label={l.label}
                                error={errors[`agreement.limits.${l.key}`]}
                            >
                                <Select
                                    value={cur.mode}
                                    disabled={locked}
                                    aria-label={l.label}
                                    onChange={(e) =>
                                        put(
                                            e.target.value === "custom"
                                                ? {
                                                      mode: "custom",
                                                      value: cur.value ?? 1,
                                                  }
                                                : {
                                                      mode: e.target
                                                          .value as "plan",
                                                  },
                                        )
                                    }
                                    options={[
                                        { value: "plan", label: "حسب الباقة" },
                                        { value: "custom", label: "عدد مخصّص" },
                                        {
                                            value: "unlimited",
                                            label: "غير محدود",
                                        },
                                    ]}
                                />
                                {cur.mode === "custom" && (
                                    <Input
                                        className="mt-2"
                                        type="number"
                                        min={0}
                                        dir="ltr"
                                        value={cur.value ?? 0}
                                        disabled={locked}
                                        onChange={(e) =>
                                            put({
                                                mode: "custom",
                                                value: Math.max(
                                                    0,
                                                    Math.floor(
                                                        Number(
                                                            e.target.value,
                                                        ) || 0,
                                                    ),
                                                ),
                                            })
                                        }
                                    />
                                )}
                            </Field>
                        );
                    })}
                </div>,
            )}

            {a.custom && (
                <Card className="p-5">
                    <Grid>
                        <Field
                            label="سبب التخصيص"
                            error={errors["agreement.reason"]}
                        >
                            <Input
                                value={a.reason}
                                disabled={locked}
                                maxLength={255}
                                onChange={(e) =>
                                    set("agreement.reason", e.target.value)
                                }
                            />
                        </Field>
                        <Field
                            label="ملاحظات داخلية"
                            hint="لا تظهر في المستند ولا للعميل"
                            error={errors["agreement.internal_notes"]}
                        >
                            <Textarea
                                rows={2}
                                value={a.internal_notes}
                                disabled={locked}
                                onChange={(e) =>
                                    set(
                                        "agreement.internal_notes",
                                        e.target.value,
                                    )
                                }
                            />
                        </Field>
                    </Grid>
                </Card>
            )}
        </div>
    );
}

/* ═════════════ الملخّص الماليّ المباشر ═════════════ */

/** يتحدّث مع كلّ اختيار — والأرقامُ كلُّها من الخادم، ولا حسابَ في الشاشة */
export function MoneySummary({
    quote,
    error,
    draft,
}: {
    quote: Quote | null;
    error: string | null;
    draft: Draft;
}) {
    const t = useTranslate();
    const currency = useCurrency();
    const included = (quote?.features ?? []).filter(
        (f) => f.source !== "addon",
    );
    const line = (label: string, value: string, strong = false) => (
        <div
            className={cn(
                "flex items-baseline justify-between gap-3 py-1",
                strong && "text-[15px] font-bold text-[#111]",
            )}
        >
            <dt className={strong ? undefined : "text-[#6b7280]"}>{label}</dt>
            <dd dir="ltr" className="shrink-0 tabular-nums">
                {value}
            </dd>
        </div>
    );

    return (
        <Card className="p-5 lg:sticky lg:top-24" data-testid="money-summary">
            <h3 className="text-[15px] font-bold text-[#111]">
                {t("الملخّص المالي")}
            </h3>
            {!quote || quote.mode !== "paid" ? (
                <p className="mt-3 text-[13px] text-[#6b7280]">
                    {draft.subscription.mode === "grant"
                        ? t("منحةٌ إدارية — لا فاتورة ولا سداد.")
                        : (error ?? t("اختر الباقة ليُحسب السعر."))}
                </p>
            ) : (
                <dl className="mt-3 text-[13px]">
                    {quote.lines
                        .filter((l) => l.type !== "discount")
                        .map((l, i) => (
                            <div key={i}>
                                {line(
                                    l.name +
                                        (l.quantity > 1
                                            ? ` × ${l.quantity}`
                                            : ""),
                                    money(l.total, currency),
                                )}
                            </div>
                        ))}
                    {quote.discount.amount > 0 &&
                        line(
                            t("الخصم"),
                            `− ${money(quote.discount.amount, currency)}`,
                        )}
                    {quote.tax.applicable &&
                        line(
                            `${t("الضريبة")} (${quote.tax.rate}%)`,
                            money(quote.tax.amount, currency),
                        )}
                    <div className="mt-2 border-t border-[var(--ui-border,#e8e8e8)] pt-2">
                        {line(
                            t("الدفعة الأولى"),
                            money(quote.total, currency),
                            true,
                        )}
                        {line(
                            t("التجديد القادم"),
                            money(quote.renewal, currency),
                        )}
                        {quote.period && (
                            <>
                                {line(
                                    t("البداية (لو فُعّل اليوم)"),
                                    quote.period.starts,
                                )}
                                {line(t("النهاية"), quote.period.ends)}
                            </>
                        )}
                    </div>
                    {included.length > 0 && (
                        <p className="mt-3 text-[12.5px] leading-relaxed text-[#6b7280]">
                            <span className="font-medium text-[#047857]">
                                {t("مشمول")}:
                            </span>{" "}
                            {included.map((f) => f.label).join("، ")}
                        </p>
                    )}
                    {(quote.closed_modules?.length ?? 0) > 0 && (
                        <p className="mt-1.5 text-[12.5px] text-[#6b7280]">
                            <span className="font-medium">
                                {t("مغلق لهذه الشركة")}:
                            </span>{" "}
                            {quote
                                .closed_modules!.map((m) => m.label)
                                .join("، ")}
                        </p>
                    )}
                </dl>
            )}
        </Card>
    );
}

/* ═════════════ التجربة: الاهتمامات والاعتماد ═════════════ */

export function InterestsFields({
    draft,
    set,
    errors,
    locked,
    catalog,
}: StepProps & { catalog: Catalog }) {
    const t = useTranslate();
    const ids = draft.interests.addons;
    const flip = (id: number) =>
        set(
            "interests.addons",
            ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
        );

    return (
        <div className="space-y-4" data-testid="step-interests">
            <Field
                label="مميزات وتطبيقات محلّ الاهتمام"
                hint="تُسجَّل للمتابعة فقط — لا تُفعَّل في التجربة ولا تُفوتَر"
                error={errors["interests.addons"]}
            >
                <div className="flex flex-wrap gap-2">
                    {catalog.addons.map((x) => (
                        <button
                            key={x.id}
                            type="button"
                            disabled={locked}
                            aria-pressed={ids.includes(x.id)}
                            onClick={() => flip(x.id)}
                            className={cn(
                                "rounded-full border px-3.5 py-1.5 text-[13px] transition-colors",
                                ids.includes(x.id)
                                    ? "border-[#111] bg-[#111] text-white"
                                    : "border-[var(--border-strong,#dcdcdc)] text-[#4b4b4b] hover:bg-[#fafafa]",
                            )}
                        >
                            {t(x.name)}
                        </button>
                    ))}
                </div>
            </Field>
            <Field label="ملاحظة المتابعة" error={errors["interests.note"]}>
                <Input
                    value={draft.interests.note}
                    disabled={locked}
                    maxLength={500}
                    onChange={(e) => set("interests.note", e.target.value)}
                />
            </Field>
        </div>
    );
}

export function TrialReviewStep({
    draft,
    errors,
    detail,
    act,
    busy,
    options,
    catalog,
    missingByStep,
}: StepProps & {
    detail: Detail | null;
    act: Act;
    busy: boolean;
    options: BusinessOptions;
    catalog: Catalog;
    missingByStep: Partial<Record<StepKey, string[]>>;
}) {
    const t = useTranslate();
    const [pw, setPw] = useState("");
    const gaps = (
        Object.entries(missingByStep) as [StepKey, string[]][]
    ).filter(([, v]) => v.length > 0);
    const done = ["completed", "cancelled"].includes(detail?.status ?? "");
    const names = (options.sectors ?? [])
        .filter((s) => draft.business.sector_ids.includes(s.id))
        .map((s) => t(s.name));
    const wanted = catalog.addons
        .filter((x) => draft.interests.addons.includes(x.id))
        .map((x) => t(x.name));

    const start = async () => {
        if (
            detail?.approval_status !== "approved" &&
            !(await act("approve"))
        )
            return;
        await act("account", {
            login_username: draft.owner.login_username,
            login_password: pw,
        });
    };

    return (
        <Card className="space-y-5 p-6" data-testid="step-trial">
            <dl className="grid gap-x-8 text-sm sm:grid-cols-2">
                <Row k="الشركة" v={draft.business.name} />
                <Row
                    k="المالك"
                    v={`${draft.owner.name} — ${draft.owner.phone}`}
                />
                <Row k="القطاع" v={names.join(" + ")} />
                <Row k="نوع النشاط" v={draft.business.type} />
                <Row
                    k="مدة التجربة"
                    v={t(":n يومًا", {
                        n: options.subscription?.trial_days ?? 14,
                    })}
                />
                <Row k="محلّ الاهتمام" v={wanted.join("، ")} />
            </dl>
            <p className="rounded-[12px] bg-[#f7f7f5] px-4 py-3 text-[13px] leading-relaxed text-[#4b4b4b]">
                {t(
                    "لا فاتورة ولا تحصيل. الكاشير والإضافات المدفوعة لا تُفعَّل في التجربة، وتُرقّى إلى اشتراكٍ مدفوع في الحساب نفسه ببياناته كلّها.",
                )}
            </p>
            {gaps.length > 0 && (
                <div className="rounded-lg bg-[#fffbeb] p-3 text-[13px] text-[#92400e]">
                    {gaps.map(([k, v]) => (
                        <div key={k}>
                            {t(STEP_LABELS[k])}: {v.map((x) => t(x)).join("، ")}
                        </div>
                    ))}
                </div>
            )}
            <Grid>
                <Field label="اسم المستخدم" error={errors.login_username}>
                    <Input dir="ltr" value={draft.owner.login_username} disabled />
                </Field>
                <Field
                    label="كلمة المرور"
                    required
                    error={errors.login_password}
                >
                    <div className="flex gap-2">
                        <PasswordInput
                            className="w-full"
                            autoComplete="new-password"
                            value={pw}
                            onChange={(e) => setPw(e.target.value)}
                        />
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setPw(randomPassword())}
                        >
                            {t("ولّد")}
                        </Button>
                    </div>
                </Field>
            </Grid>
            <Button
                disabled={busy || done || gaps.length > 0 || pw.length < 8}
                onClick={start}
            >
                <Check />
                {t("اعتماد التجربة وإنشاء الحساب")}
            </Button>
        </Card>
    );
}
