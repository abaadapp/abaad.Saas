import { useMemo, useState, type ReactNode } from "react";
import { usePage } from "@inertiajs/react";
import {
    Check,
    ExternalLink,
    FileText,
    MessageCircle,
    Printer,
    RefreshCw,
} from "lucide-react";
import Field, { Select } from "@/Components/Field";
import CopyButton from "@/Components/CopyButton";
import { Button } from "@/Components/ui/button";
import { Card } from "@/Components/ui/card";
import { Input } from "@/Components/ui/input";
import { PasswordInput } from "@/Components/ui/password-input";
import { UsernameInput } from "@/Components/ui/username-input";
import PlatformInvoiceWorkbench from "@/Components/PlatformInvoiceWorkbench";
import SectorIcon from "@/Components/SectorIcon";
import UnifiedAgreementPanel from "@/Components/UnifiedAgreementPanel";
import { money } from "@/lib/format";
import { useTranslate } from "@/lib/i18n";
import { randomPassword } from "@/lib/password";
import type { Currency, PageProps } from "@/types";
import type { BusinessOptions } from "../../Businesses/partials/BusinessForm";
import {
    STEP_LABELS,
    toPayload,
    EMPTY_CUSTOM_LINE,
    type AddonRow,
    type CustomLine,
    type Draft,
    type StepKey,
} from "./wizard";

/* ───────────── ما يرسله الخادم ───────────── */

export interface Catalog {
    features: {
        key: string;
        label: string;
        hint: string | null;
        enterprise: boolean;
    }[];
    limits: { key: string; label: string }[];
    addons: {
        id: number;
        name: string;
        capability: string | null;
        pricing: "paid" | "free" | "quote";
        for_sale?: boolean;
        /** تكاملٌ مستقلٌّ بلا سعرٍ معتمد — لا يدخل العرضَ إلّا بسعرٍ متّفقٍ عليه صريح */
        needs_price?: boolean;
        plan_ids?: number[];
        included_plan_ids?: number[];
        counted: boolean;
        prices: { monthly: number; semiannual: number; yearly: number } | null;
    }[];
}

export interface DocumentSend {
    id?: number;
    kind: "link" | "pdf";
    status: string;
    phone: string | null;
    error: string | null;
    at?: string | null;
    sent_at?: string | null;
    delivered_at?: string | null;
    read_at?: string | null;
}

export interface SignupDocument {
    id: number;
    number: string;
    revision: number;
    status: string;
    is_current?: boolean;
    total: string | number;
    reason?: string | null;
    issued_at: string;
    valid_until: string | null;
    url: string | null;
    link_open: boolean;
    pdf_status?: "pending" | "archived" | "failed";
    pdf_error?: string | null;
    matches?: boolean | null;
    approved?: boolean;
    sends?: DocumentSend[];
    pdf: string;
}

export interface Attachment {
    id: number;
    name: string;
    size: number;
    mime: string | null;
    note: string | null;
    by: string | null;
    at: string | null;
    url: string;
}

export interface Detail {
    id: number;
    ref: string;
    payload: Partial<Draft>;
    status: string;
    approval_status: string;
    payment_status: string;
    document_status: string;
    send_status: string;
    total: string | null;
    paid_amount: string | null;
    business_id: number | null;
    cancel_reason: string | null;
    payment?: {
        amount: number | string;
        method: string | null;
        reference: string | null;
        at: string | null;
        overpaid?: number | string | null;
    } | null;
    settlement?: {
        status: "refund_due" | "refunded";
        amount: number | string;
        method: string | null;
        reference: string | null;
        note: string | null;
        at: string | null;
    } | null;
    document: SignupDocument | null;
    revisions: SignupDocument[];
    sends: {
        status: string;
        phone: string;
        error: string | null;
        created_at: string;
    }[];
    phone_matches?: {
        lead_business: { id: number; name: string } | null;
        other_requests: {
            id: number;
            company_name: string | null;
            status: string;
        }[];
    } | null;
    attachments?: Attachment[];
    /** null = يمكن الإرسال آليًّا؛ نصٌّ = سببُ تعذّره */
    send_ready?: { link: string | null; pdf: string | null } | null;
}

export interface Quote {
    mode: string;
    cycle: string | null;
    plan: { id: number; name: string } | null;
    lines: {
        type: string;
        name: string;
        quantity: number;
        unit: number;
        total: number;
        recurring?: boolean;
    }[];
    subtotal: number;
    discount: { type: string | null; value: number | null; amount: number };
    tax: { rate: number; amount: number; applicable: boolean };
    total: number;
    renewal: number;
    policy?: string;
    usage?: { addon_id: number; name: string; rate: number; per: string }[];
    renewal_breakdown?: {
        cycle: string;
        plan: number;
        addons: {
            addon_id: number;
            name: string;
            quantity: number;
            unit: string;
            amount: number;
        }[];
        addons_total: number;
        /** بنودٌ ماليّةٌ مخصّصةٌ تتكرّر مع الدورة */
        custom?: {
            name: string;
            quantity: number;
            unit: number;
            amount: number;
        }[];
        total: number;
        one_time: number;
        first_cycle_discount: number;
        tax_on_renewal: boolean;
    } | null;
    limits: {
        key: string;
        label: string;
        value: number | null;
        unlimited: boolean;
        source: string;
    }[];
    features: { key: string; label: string; source: string }[];
}

interface StepProps {
    draft: Draft;
    set: (path: string, value: unknown) => void;
    errors: Record<string, string>;
    locked: boolean;
}

const textarea =
    "w-full rounded-lg border border-[var(--border-strong,#dcdcdc)] bg-white px-3 py-2 text-sm outline-none focus:border-[#111]";

const CYCLES = [
    { value: "monthly", label: "شهري" },
    { value: "semiannual", label: "نصف سنوي" },
    { value: "yearly", label: "سنوي" },
];

function statusText(s: string): string {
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

function Grid({ children }: { children: ReactNode }) {
    return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}

/* ───────────── ١ · الشركة والقطاع ───────────── */

export function CompanyStep({
    draft,
    set,
    errors,
    locked,
    options,
}: StepProps & { options: BusinessOptions }) {
    const t = useTranslate();
    const b = draft.business;

    return (
        <Card className="space-y-4 p-6" data-testid="step-company">
            {options.sectors && options.sectors.length > 0 && (
                <Field
                    label="القطاع"
                    required
                    error={errors["business.sector_id"]}
                >
                    <div className="flex flex-wrap gap-2">
                        {options.sectors.map((s) => (
                            <button
                                key={s.id}
                                type="button"
                                disabled={locked}
                                onClick={() =>
                                    set("business.sector_id", String(s.id))
                                }
                                aria-pressed={b.sector_id === String(s.id)}
                                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${b.sector_id === String(s.id) ? "border-[#111] bg-[#f2f2f0] font-medium" : "border-[var(--border-strong,#dcdcdc)]"}`}
                            >
                                <SectorIcon icon={s.icon} />
                                {t(s.name)}
                            </button>
                        ))}
                    </div>
                </Field>
            )}
            <Grid>
                <Field
                    label="اسم الشركة"
                    required
                    error={errors["business.name"]}
                >
                    <Input
                        value={b.name}
                        disabled={locked}
                        onChange={(e) => set("business.name", e.target.value)}
                        maxLength={150}
                    />
                </Field>
                <Field
                    label="نوع النشاط"
                    required
                    error={errors["business.type"]}
                >
                    {/* كتابةٌ حرّة — لا قائمةَ تقيّد */}
                    <Input
                        data-testid="business-type"
                        value={b.type}
                        disabled={locked}
                        onChange={(e) => set("business.type", e.target.value)}
                        maxLength={100}
                    />
                </Field>
                <Field label="المدينة" error={errors["business.city"]}>
                    <Input
                        data-testid="business-city"
                        value={b.city}
                        disabled={locked}
                        onChange={(e) => set("business.city", e.target.value)}
                        maxLength={100}
                    />
                </Field>
                <Field label="العنوان" error={errors["business.address"]}>
                    <Input
                        value={b.address}
                        disabled={locked}
                        onChange={(e) =>
                            set("business.address", e.target.value)
                        }
                        maxLength={255}
                    />
                </Field>
            </Grid>
        </Card>
    );
}

/* ───────────── ٢ · المالك وحساب الدخول ───────────── */

export function OwnerStep({
    draft,
    set,
    errors,
    locked,
    detail,
}: StepProps & { detail?: Detail | null }) {
    const t = useTranslate();
    const o = draft.owner;
    const pm = detail?.phone_matches ?? null;

    return (
        <Card className="space-y-4 p-6" data-testid="step-owner">
            <Grid>
                <Field label="اسم المالك" required error={errors["owner.name"]}>
                    <Input
                        value={o.name}
                        disabled={locked}
                        onChange={(e) => set("owner.name", e.target.value)}
                        maxLength={150}
                    />
                </Field>
                <Field
                    label="هاتف المالك (واتساب)"
                    required
                    error={errors["owner.phone"]}
                    hint="يُستعمل لإرسال المستند ولملف العميل المحتمل"
                >
                    <Input
                        dir="ltr"
                        inputMode="tel"
                        value={o.phone}
                        disabled={locked}
                        onChange={(e) => set("owner.phone", e.target.value)}
                    />
                </Field>
                <Field label="البريد الإلكتروني" error={errors["owner.email"]}>
                    <Input
                        dir="ltr"
                        type="email"
                        value={o.email}
                        disabled={locked}
                        onChange={(e) => set("owner.email", e.target.value)}
                    />
                </Field>
                <Field
                    label="اسم المستخدم"
                    required
                    error={
                        errors["owner.login_username"] ?? errors.login_username
                    }
                >
                    <UsernameInput
                        value={o.login_username}
                        onChange={(v) => set("owner.login_username", v)}
                    />
                </Field>
            </Grid>
            {pm?.lead_business && (
                <p
                    data-testid="phone-lead-business"
                    className="rounded-lg bg-[#eff6ff] px-3 py-2 text-[13px] text-[#1e40af]"
                >
                    {t("هذا الرقم لمالك شركةٍ قائمة")} «{pm.lead_business.name}»
                    {" — "}
                    {t("الطلب يُسجَّل في ملفّ الرقم نفسِه، والشركتان لا تُدمجان")}
                </p>
            )}
            {pm && pm.other_requests.length > 0 && (
                <div data-testid="phone-other-requests" className="text-[13px]">
                    <div className="font-medium">
                        {t("طلباتٌ أخرى بالرقم نفسِه")}
                    </div>
                    <ul className="mt-1 list-disc ps-5">
                        {pm.other_requests.map((r) => (
                            <li key={r.id}>
                                <a
                                    className="underline"
                                    href={route(
                                        "super-admin.signup-requests.edit",
                                        r.id,
                                    )}
                                >
                                    {r.company_name ?? `#${r.id}`}
                                </a>{" "}
                                <span className="text-[#6b7280]">
                                    ({t(statusText(r.status))})
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            <p className="text-[12px] text-[#6b7280]">
                {t(
                    "كلمةُ المرور تُكتب في الخطوة الأخيرة وحدَها ولا تُحفظ في المسوّدة ولا في أيّ مستند.",
                )}
            </p>
        </Card>
    );
}

/* ───────────── ٣ · الباقة وطريقة الاشتراك ───────────── */

export function PlanStep({
    draft,
    set,
    errors,
    locked,
    options,
}: StepProps & { options: BusinessOptions }) {
    const t = useTranslate();
    const sub = draft.subscription;
    const sector = draft.business.sector_id;
    const plans = (options.subscription?.plans ?? []).filter((p) => {
        const full = options.plans.find((x) => x.value === p.id);

        return !sector || !full?.sector_id || String(full.sector_id) === sector;
    });
    const pick = (id: number) => set("subscription.plan_id", String(id));

    return (
        <Card className="space-y-5 p-6" data-testid="step-plan">
            <Field label="طريقة الاشتراك" error={errors["subscription.mode"]}>
                <div className="flex flex-wrap gap-2">
                    {[
                        ["paid", "اشتراك مدفوع"],
                        ["trial", "تجربة مجانية"],
                        ["grant", "منحة إدارية"],
                    ].map(([v, l]) => (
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

            {sub.mode === "trial" && (
                <p className="text-sm text-[#6b7280]">
                    {t(
                        "تبدأ التجربة على الباقة الأساسية بلا فاتورة ولا سداد، وتنتهي بمدّتها.",
                    )}
                </p>
            )}

            {sub.mode !== "trial" && (
                <Field
                    label="الباقة المرجعية"
                    required
                    error={errors["subscription.plan_id"]}
                >
                    <div className="grid gap-3 sm:grid-cols-3">
                        {plans.map((p) => (
                            <button
                                key={p.id}
                                type="button"
                                disabled={locked}
                                aria-pressed={sub.plan_id === String(p.id)}
                                onClick={() => pick(p.id)}
                                className={`rounded-xl border p-4 text-start ${sub.plan_id === String(p.id) ? "border-[#111] bg-[#f2f2f0]" : "border-[var(--border-strong,#dcdcdc)]"}`}
                            >
                                <div className="flex items-center justify-between font-semibold">
                                    {p.name}
                                    {sub.plan_id === String(p.id) && (
                                        <Check className="size-4" />
                                    )}
                                </div>
                                {p.included.length > 0 && (
                                    <div className="mt-2 text-[12px] text-[#6b7280]">
                                        {t("مشمول:")}{" "}
                                        {p.included
                                            .map((i) => i.name)
                                            .join("، ")}
                                    </div>
                                )}
                            </button>
                        ))}
                    </div>
                </Field>
            )}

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
                            onChange={(e) =>
                                set("subscription.grant_reason", e.target.value)
                            }
                            maxLength={255}
                        />
                    </Field>
                    <div className="sm:col-span-2">
                        <label className="flex cursor-pointer items-start gap-3">
                            <input
                                type="checkbox"
                                className="mt-1"
                                checked={!!sub.grant_paid_cycle}
                                disabled={locked}
                                onChange={(e) =>
                                    set(
                                        "subscription.grant_paid_cycle",
                                        e.target.checked,
                                    )
                                }
                            />
                            <span>
                                <span className="block text-sm font-medium">
                                    {t("تتبع المنحةَ دورةٌ مدفوعة")}
                                </span>
                                <span className="block text-[12px] text-[#6b7280]">
                                    {t(
                                        "تصدر فاتورةُ تجديدٍ معلّقة عند إنشاء الشركة، وتُطبَّق الإضافات كما في الاشتراك المدفوع.",
                                    )}
                                </span>
                            </span>
                        </label>
                    </div>
                    {sub.grant_paid_cycle && (
                        <Field
                            label="مدّة الاشتراك"
                            required
                            error={errors["subscription.cycle"]}
                        >
                            <Select
                                value={sub.cycle}
                                disabled={locked}
                                onChange={(e) =>
                                    set("subscription.cycle", e.target.value)
                                }
                                options={(
                                    options.subscription?.cycles ?? CYCLES
                                ).map((c) => ({
                                    value: c.value,
                                    label: c.label,
                                }))}
                            />
                        </Field>
                    )}
                </Grid>
            )}
        </Card>
    );
}

/* ───────────── ٤ · المزايا والإضافات (الاشتراك المخصّص) ───────────── */

const TRI = [
    { value: "", label: "حسب الباقة" },
    { value: "on", label: "مفعّل" },
    { value: "off", label: "معطّل" },
];

export function FeaturesStep({
    draft,
    set,
    errors,
    locked,
    options,
    catalog,
}: StepProps & { options: BusinessOptions; catalog: Catalog }) {
    const t = useTranslate();
    const { currency } = usePage<PageProps>().props as unknown as {
        currency: Currency;
    };
    const a = draft.agreement;
    const planId = Number(draft.subscription.plan_id);
    const plan = options.subscription?.plans.find((p) => p.id === planId);
    const eligible = new Set((plan?.eligible ?? []).map((e) => e.id));
    const included = new Set((plan?.included ?? []).map((e) => e.id));
    const [pending, setPending] = useState<number[]>([]);
    const includedHere = (x: Catalog["addons"][number]) =>
        included.has(x.id) || !!x.included_plan_ids?.includes(planId);
    const addable = catalog.addons.filter(
        (x) =>
            !x.needs_price &&
            !included.has(x.id) &&
            (a.custom || eligible.has(x.id)),
    );
    const standalone = catalog.addons.filter(
        (x) => x.needs_price && !includedHere(x),
    );

    if (draft.subscription.mode === "trial") {
        return (
            <Card className="p-6 text-sm text-[#6b7280]">
                {t(
                    "التجربة المجانية بلا تخصيص ولا إضافات — تُطلب بعد الاشتراك.",
                )}
            </Card>
        );
    }

    const triOf = (k: string) =>
        k in a.features ? (a.features[k] ? "on" : "off") : "";
    const setTri = (k: string, v: string) => {
        const next = { ...a.features };
        if (v === "") delete next[k];
        else next[k] = v === "on";
        set("agreement.features", next);
    };
    const limitOf = (k: string) => a.limits[k] ?? { mode: "plan" as const };
    const row = (id: number) => draft.addons.find((x) => x.addon_id === id);
    const toggle = (id: number, on: boolean) =>
        set(
            "addons",
            on
                ? [
                      ...draft.addons,
                      {
                          addon_id: id,
                          quantity: 1,
                          unit_price: "",
                          setup_fee: "",
                          usage_fee: "",
                          usage_unit: "",
                      } as AddonRow,
                  ]
                : draft.addons.filter((x) => x.addon_id !== id),
        );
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
    /** تكاملٌ بلا سعرٍ معتمد: لا يدخل المسوّدةَ إلّا حين يُكتب له سعرٌ متّفقٌ عليه */
    const toggleStandalone = (id: number, on: boolean) => {
        if (on) {
            setPending((p) => [...p, id]);
        } else {
            setPending((p) => p.filter((x) => x !== id));
            if (row(id)) toggle(id, false);
        }
    };
    const priceStandalone = (id: number, v: string) => {
        if (row(id)) {
            if (v.trim() === "") {
                toggle(id, false);
                setPending((p) => (p.includes(id) ? p : [...p, id]));
            } else patch(id, "unit_price", v);
        } else if (v.trim() !== "") {
            setPending((p) => p.filter((x) => x !== id));
            set("addons", [
                ...draft.addons,
                {
                    addon_id: id,
                    quantity: 1,
                    unit_price: v,
                    setup_fee: "",
                    usage_fee: "",
                    usage_unit: "",
                } as AddonRow,
            ]);
        }
    };

    const renderAddon = (x: Catalog["addons"][number], alone: boolean) => {
        const r = row(x.id);
        const open = !!r || (alone && pending.includes(x.id));
        const cat = x.prices
            ? money(
                  x.prices[
                      (draft.subscription.cycle || "monthly") as "monthly"
                  ] ?? x.prices.monthly,
                  currency,
              )
            : null;

        return (
            <div
                key={x.id}
                className="rounded-lg border border-[var(--ui-border,#e8e8e8)] p-3"
                data-testid={`addon-${x.id}`}
            >
                <label className="flex cursor-pointer items-center gap-3">
                    <input
                        type="checkbox"
                        checked={open}
                        disabled={locked}
                        onChange={(e) =>
                            alone
                                ? toggleStandalone(x.id, e.target.checked)
                                : toggle(x.id, e.target.checked)
                        }
                    />
                    <span className="flex-1 text-sm font-medium">{x.name}</span>
                    <span className="text-[12px] text-[#6b7280]">
                        {alone || x.pricing === "quote"
                            ? t("حسب الطلب")
                            : x.pricing === "free"
                              ? t("مجانية")
                              : (cat ?? t("غير مسعّرة"))}
                    </span>
                </label>
                {open && (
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
                            required={alone}
                            hint={
                                alone
                                    ? "مطلوب قبل الإضافة — لا يوجد سعر معتمد"
                                    : x.pricing === "quote" || !x.prices
                                      ? "مطلوب — لا يوجد سعر معتمد"
                                      : "اتركه فارغًا لسعر الكتالوج اليوم"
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
                                onChange={(e) =>
                                    alone
                                        ? priceStandalone(x.id, e.target.value)
                                        : patch(
                                              x.id,
                                              "unit_price",
                                              e.target.value,
                                          )
                                }
                            />
                        </Field>
                        {r && (
                            <>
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
                                            patch(
                                                x.id,
                                                "setup_fee",
                                                e.target.value,
                                            )
                                        }
                                    />
                                </Field>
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

    return (
        <div className="space-y-4" data-testid="step-features">
            <Card className="space-y-4 p-6">
                <label className="flex cursor-pointer items-start gap-3">
                    <input
                        type="checkbox"
                        className="mt-1"
                        checked={a.custom}
                        disabled={locked}
                        onChange={(e) =>
                            set("agreement.custom", e.target.checked)
                        }
                    />
                    <span>
                        <span className="block font-medium">
                            {t("اشتراك مخصّص")}
                        </span>
                        <span className="block text-[12px] text-[#6b7280]">
                            {t(
                                "تُعدَّل المزايا والحدود لهذه الشركة وحدها — لا تتغيّر الباقة العامة ولا غيرُها من المشتركين.",
                            )}
                        </span>
                    </span>
                </label>

                {a.custom && (
                    <>
                        <div>
                            <h3 className="mb-2 text-sm font-semibold">
                                {t("المزايا")}
                            </h3>
                            <div className="divide-y divide-[var(--ui-border,#e8e8e8)] rounded-lg border border-[var(--ui-border,#e8e8e8)]">
                                {catalog.features.map((f) => (
                                    <div
                                        key={f.key}
                                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                                    >
                                        <div className="min-w-0">
                                            <div className="text-sm">
                                                {f.label}
                                            </div>
                                            {f.hint && (
                                                <div className="text-[12px] text-[#9ca3af]">
                                                    {f.hint}
                                                </div>
                                            )}
                                            {errors[
                                                `agreement.features.${f.key}`
                                            ] && (
                                                <div className="text-[12px] text-[#b91c1c]">
                                                    {
                                                        errors[
                                                            `agreement.features.${f.key}`
                                                        ]
                                                    }
                                                </div>
                                            )}
                                        </div>
                                        <Select
                                            className="w-40"
                                            value={triOf(f.key)}
                                            disabled={locked}
                                            onChange={(e) =>
                                                setTri(f.key, e.target.value)
                                            }
                                            options={TRI}
                                        />
                                    </div>
                                ))}
                            </div>
                            <p className="mt-1 text-[12px] text-[#9ca3af]">
                                {t(
                                    "«معطّل» يُغلق ما تشمله الباقة فقط — الإضافة المشتراة أو المنحة تبقى تعمل.",
                                )}
                            </p>
                        </div>

                        <div>
                            <h3 className="mb-2 text-sm font-semibold">
                                {t("الحدود")}
                            </h3>
                            <div className="grid gap-3 sm:grid-cols-3">
                                {catalog.limits.map((l) => {
                                    const cur = limitOf(l.key);

                                    return (
                                        <Field
                                            key={l.key}
                                            label={l.label}
                                            error={
                                                errors[
                                                    `agreement.limits.${l.key}`
                                                ]
                                            }
                                        >
                                            <Select
                                                value={cur.mode}
                                                disabled={locked}
                                                onChange={(e) =>
                                                    set(
                                                        `agreement.limits.${l.key}`,
                                                        e.target.value ===
                                                            "custom"
                                                            ? {
                                                                  mode: "custom",
                                                                  value:
                                                                      cur.value ??
                                                                      1,
                                                              }
                                                            : {
                                                                  mode: e.target
                                                                      .value,
                                                              },
                                                    )
                                                }
                                                options={[
                                                    {
                                                        value: "plan",
                                                        label: "حسب الباقة",
                                                    },
                                                    {
                                                        value: "custom",
                                                        label: "عدد مخصّص",
                                                    },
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
                                                        set(
                                                            `agreement.limits.${l.key}`,
                                                            {
                                                                mode: "custom",
                                                                value: Math.max(
                                                                    0,
                                                                    Math.floor(
                                                                        Number(
                                                                            e
                                                                                .target
                                                                                .value,
                                                                        ) || 0,
                                                                    ),
                                                                ),
                                                            },
                                                        )
                                                    }
                                                />
                                            )}
                                        </Field>
                                    );
                                })}
                            </div>
                        </div>

                        <Grid>
                            <Field
                                label="سبب التخصيص"
                                error={errors["agreement.reason"]}
                            >
                                <Input
                                    value={a.reason}
                                    disabled={locked}
                                    onChange={(e) =>
                                        set("agreement.reason", e.target.value)
                                    }
                                    maxLength={255}
                                />
                            </Field>
                            <Field
                                label="ملاحظات داخلية"
                                hint="لا تظهر في المستند ولا للعميل"
                                error={errors["agreement.internal_notes"]}
                            >
                                <textarea
                                    className={textarea}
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
                    </>
                )}
            </Card>

            <Card className="space-y-3 p-6">
                <h3 className="text-sm font-semibold">
                    {t("الإضافات المدفوعة")}
                </h3>
                {included.size > 0 && (
                    <p className="text-[12px] text-[#6b7280]">
                        {t("مشمولة في الباقة (لا تُفوتَر):")}{" "}
                        {(plan?.included ?? []).map((i) => i.name).join("، ")}
                    </p>
                )}
                {addable.length === 0 && (
                    <p className="text-sm text-[#6b7280]">
                        {t("لا إضافات متاحة لهذه الباقة.")}
                    </p>
                )}
                {addable.map((x) => renderAddon(x, false))}
                {errors.addons && (
                    <p className="text-[12px] text-[#b91c1c]">
                        {errors.addons}
                    </p>
                )}
            </Card>

            {standalone.length > 0 && (
                <Card className="space-y-3 p-6" data-testid="standalone-addons">
                    <h3 className="text-sm font-semibold">
                        {t("تكاملات مدفوعة مستقلّة")}
                    </h3>
                    <p className="text-[12px] text-[#6b7280]">
                        {t(
                            "لا سعرَ معتمدًا لها في الكتالوج بعد؛ لا تدخل العرضَ إلّا بسعرٍ متّفقٍ عليه تكتبه صراحةً.",
                        )}
                    </p>
                    {standalone.map((x) => renderAddon(x, true))}
                </Card>
            )}
        </div>
    );
}

/* ───────────── ٥ · التسعير والمدّة ───────────── */

export function QuoteTable({ quote }: { quote: Quote }) {
    const t = useTranslate();
    const { currency } = usePage<PageProps>().props as unknown as {
        currency: Currency;
    };

    return (
        <div className="no-scrollbar overflow-x-auto" data-testid="quote-table">
            <table className="w-full text-sm">
                <thead>
                    <tr className="border-b text-[12px] text-[#6b7280]">
                        <th className="py-2 text-start">{t("البند")}</th>
                        <th className="py-2 text-end">{t("الكمية")}</th>
                        <th className="py-2 text-end">{t("سعر الوحدة")}</th>
                        <th className="py-2 text-end">{t("الإجمالي")}</th>
                    </tr>
                </thead>
                <tbody>
                    {quote.lines.map((l, i) => (
                        <tr
                            key={i}
                            className="border-b border-[var(--ui-border,#f0f0f0)]"
                        >
                            <td className="py-2">{l.name}</td>
                            <td className="py-2 text-end">{l.quantity}</td>
                            <td className="py-2 text-end" dir="ltr">
                                {money(l.unit, currency)}
                            </td>
                            <td className="py-2 text-end" dir="ltr">
                                {money(l.total, currency)}
                            </td>
                        </tr>
                    ))}
                </tbody>
                <tfoot>
                    {quote.tax.applicable && (
                        <tr>
                            <td colSpan={3} className="py-1.5">
                                {t("الضريبة")} ({quote.tax.rate}%)
                            </td>
                            <td className="py-1.5 text-end" dir="ltr">
                                {money(quote.tax.amount, currency)}
                            </td>
                        </tr>
                    )}
                    <tr className="font-semibold">
                        <td colSpan={3} className="py-2">
                            {t("الإجمالي المستحق")}
                        </td>
                        <td className="py-2 text-end" dir="ltr">
                            {money(quote.total, currency)}
                        </td>
                    </tr>
                    <tr className="text-[#6b7280]">
                        <td colSpan={3} className="py-1.5">
                            {t("مبلغ التجديد القادم")}
                        </td>
                        <td className="py-1.5 text-end" dir="ltr">
                            {money(quote.renewal, currency)}
                        </td>
                    </tr>
                </tfoot>
            </table>
        </div>
    );
}

/** من أين جاءت الميزة/الحدّ — كما يحسبها الخادم */
export function SourceBadge({ source }: { source: string }) {
    const t = useTranslate();
    const label =
        (
            {
                plan: "من الباقة",
                custom: "اتفاق مخصّص",
                addon: "إضافة",
            } as Record<string, string>
        )[source] ?? source;

    return (
        <span className="ms-1 rounded bg-white px-1.5 py-px text-[10px] text-[#6b7280] ring-1 ring-[#e5e7eb]">
            {t(label)}
        </span>
    );
}

/** تفصيلُ التجديد القادم: الباقة وكلُّ إضافةٍ والإجمالي، وما لا يتجدّد */
export function RenewalBreakdown({ quote }: { quote: Quote }) {
    const t = useTranslate();
    const { currency } = usePage<PageProps>().props as unknown as {
        currency: Currency;
    };
    const b = quote.renewal_breakdown;

    return (
        <div
            className="mt-4 space-y-2 text-[13px]"
            data-testid="renewal-breakdown"
        >
            {b && (
                <>
                    <h4 className="font-semibold">
                        {t("تفصيل التجديد القادم")}
                    </h4>
                    <dl className="space-y-1">
                        <div className="flex justify-between gap-3">
                            <dt className="text-[#6b7280]">
                                {t("تجديد الباقة")}
                            </dt>
                            <dd dir="ltr">{money(b.plan, currency)}</dd>
                        </div>
                        {b.addons.map((a) => (
                            <div
                                key={a.addon_id}
                                className="flex justify-between gap-3"
                            >
                                <dt className="text-[#6b7280]">
                                    {t("تجديد إضافة")} {a.name}
                                    {a.quantity > 1 ? ` × ${a.quantity}` : ""}
                                </dt>
                                <dd dir="ltr">{money(a.amount, currency)}</dd>
                            </div>
                        ))}
                        {(b.custom ?? []).map((c, i) => (
                            <div
                                key={`custom-${i}`}
                                className="flex justify-between gap-3"
                            >
                                <dt className="text-[#6b7280]">
                                    {t("تجديد")} {c.name}
                                    {c.quantity > 1 ? ` × ${c.quantity}` : ""}
                                </dt>
                                <dd dir="ltr">{money(c.amount, currency)}</dd>
                            </div>
                        ))}
                        <div className="flex justify-between gap-3 border-t pt-1 font-semibold">
                            <dt>{t("إجمالي التجديد")}</dt>
                            <dd dir="ltr">{money(b.total, currency)}</dd>
                        </div>
                    </dl>
                    {b.one_time > 0 && (
                        <p className="text-[12px] text-[#6b7280]">
                            {t("الرسوم لمرّةٍ واحدة")} (
                            {money(b.one_time, currency)}) {t("لا تتجدّد.")}
                        </p>
                    )}
                    {b.first_cycle_discount > 0 && (
                        <p className="text-[12px] text-[#92400e]">
                            {t(
                                "خصمُ هذا العرض يسري على الدورة الأولى فقط — لجعله دائمًا اكتب سعر التجديد.",
                            )}{" "}
                            ({money(b.first_cycle_discount, currency)})
                        </p>
                    )}
                </>
            )}
            {quote.tax.applicable && (
                <p className="text-[12px] text-[#6b7280]">
                    {t("فواتير التجديد لا تحمل ضريبةً اليوم.")}
                </p>
            )}
            {(quote.usage ?? []).map((u) => (
                <p key={u.addon_id} className="text-[12px] text-[#6b7280]">
                    {t("رسوم استخدام")} {u.name}: {money(u.rate, currency)}{" "}
                    {u.per} — {t("تُحتسب بما يُستعمل فعلًا وليست ضمن الإجمالي")}
                </p>
            ))}
        </div>
    );
}

/**
 * بنودٌ ماليّةٌ مخصّصة — كسطرٍ يُضاف إلى فاتورة عميل: اسمٌ وعددٌ وسعرُ وحدةٍ ومرّةٌ أو مع التجديد.
 * مبلغٌ فقط: لا تفتح خدمةً ولا صلاحيّةً حتى لو سُمّيت باسم إضافة.
 */
function CustomLines({
    lines,
    errors,
    locked,
    set,
}: {
    lines: CustomLine[];
    errors: Record<string, string>;
    locked: boolean;
    set: (path: string, value: unknown) => void;
}) {
    const t = useTranslate();
    const patch = (i: number, k: keyof CustomLine, v: string | boolean) =>
        set(
            "pricing.custom_lines",
            lines.map((l, j) => (j === i ? { ...l, [k]: v } : l)),
        );

    return (
        <fieldset
            disabled={locked}
            className="min-w-0 space-y-3 border-t pt-4"
            data-testid="custom-lines"
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <legend className="text-sm font-semibold">
                        {t("بنود ماليّة مخصّصة")}
                    </legend>
                    <p className="text-[12px] text-[#6b7280]">
                        {t("بندٌ ماليّ فقط — لا يفتح أيّ خدمة أو صلاحيّة")}
                    </p>
                </div>
                {lines.length < 10 && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        data-testid="custom-line-add"
                        onClick={() =>
                            set("pricing.custom_lines", [
                                ...lines,
                                { ...EMPTY_CUSTOM_LINE },
                            ])
                        }
                    >
                        {t("إضافة بند")}
                    </Button>
                )}
            </div>
            {lines.map((l, i) => (
                <div
                    key={i}
                    className="space-y-2 rounded-lg border border-[#e5e7eb] p-3"
                    data-testid={`custom-line-${i}`}
                >
                    <div className="grid gap-3 sm:grid-cols-[1fr_5.5rem_8rem]">
                        <Field
                            label="اسم البند"
                            error={errors[`pricing.custom_lines.${i}.name`]}
                        >
                            <Input
                                value={l.name}
                                maxLength={120}
                                data-testid={`custom-line-${i}-name`}
                                onChange={(e) =>
                                    patch(i, "name", e.target.value)
                                }
                            />
                        </Field>
                        <Field
                            label="الكمية"
                            error={errors[`pricing.custom_lines.${i}.quantity`]}
                        >
                            <Input
                                type="number"
                                step="1"
                                min={1}
                                max={999}
                                dir="ltr"
                                data-testid={`custom-line-${i}-qty`}
                                value={l.quantity}
                                onChange={(e) =>
                                    patch(i, "quantity", e.target.value)
                                }
                            />
                        </Field>
                        <Field
                            label="سعر الوحدة"
                            error={errors[`pricing.custom_lines.${i}.unit`]}
                        >
                            <Input
                                type="number"
                                step="0.001"
                                min={0}
                                dir="ltr"
                                data-testid={`custom-line-${i}-unit`}
                                value={l.unit}
                                onChange={(e) =>
                                    patch(i, "unit", e.target.value)
                                }
                            />
                        </Field>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-muted-foreground">
                            {t("يُفوتَر مرّةً واحدة — لا يتكرّر مع التجديد")}
                        </span>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            data-testid={`custom-line-${i}-remove`}
                            onClick={() =>
                                set(
                                    "pricing.custom_lines",
                                    lines.filter((_, j) => j !== i),
                                )
                            }
                        >
                            {t("حذف البند")}
                        </Button>
                    </div>
                </div>
            ))}
        </fieldset>
    );
}

export function PricingStep({
    draft,
    set,
    errors,
    locked,
    options,
    quote,
    quoteError,
}: StepProps & {
    options: BusinessOptions;
    quote: Quote | null;
    quoteError: string | null;
}) {
    const t = useTranslate();
    const p = draft.pricing;

    if (draft.subscription.mode !== "paid") {
        return (
            <Card className="p-6 text-sm text-[#6b7280]">
                {t("لا تسعير لهذه الطريقة — لا فاتورة ولا سداد.")}
            </Card>
        );
    }

    return (
        <div
            className="grid gap-4 lg:grid-cols-[1fr_1.2fr]"
            data-testid="step-pricing"
        >
            <Card className="space-y-4 p-6">
                <Field
                    label="مدّة الاشتراك"
                    required
                    error={errors["subscription.cycle"]}
                >
                    <Select
                        value={draft.subscription.cycle}
                        disabled={locked}
                        onChange={(e) =>
                            set("subscription.cycle", e.target.value)
                        }
                        options={(options.subscription?.cycles ?? CYCLES).map(
                            (c) => ({ value: c.value, label: c.label }),
                        )}
                    />
                </Field>
                <Grid>
                    <Field
                        label="سعر الباقة المتّفق عليه"
                        hint="فارغ = سعر الكتالوج المعتمد"
                        error={errors["pricing.plan_price"]}
                    >
                        <Input
                            type="number"
                            step="0.001"
                            min={0}
                            dir="ltr"
                            value={p.plan_price}
                            disabled={locked}
                            onChange={(e) =>
                                set("pricing.plan_price", e.target.value)
                            }
                        />
                    </Field>
                    <Field
                        label="رسوم التأسيس (مرة واحدة)"
                        error={errors["pricing.setup_fee"]}
                    >
                        <Input
                            type="number"
                            step="0.001"
                            min={0}
                            dir="ltr"
                            value={p.setup_fee}
                            disabled={locked}
                            onChange={(e) =>
                                set("pricing.setup_fee", e.target.value)
                            }
                        />
                    </Field>
                    <Field
                        label="نوع الخصم"
                        error={errors["pricing.discount.type"]}
                    >
                        <Select
                            value={p.discount.type}
                            disabled={locked || p.final_price !== ""}
                            placeholder="بلا خصم"
                            onChange={(e) =>
                                set("pricing.discount.type", e.target.value)
                            }
                            options={[
                                { value: "fixed", label: "مبلغ ثابت" },
                                { value: "percent", label: "نسبة مئوية" },
                            ]}
                        />
                    </Field>
                    <Field
                        label="قيمة الخصم"
                        error={errors["pricing.discount.value"]}
                    >
                        <Input
                            type="number"
                            step="0.001"
                            min={0}
                            dir="ltr"
                            value={p.discount.value}
                            disabled={
                                locked ||
                                !p.discount.type ||
                                p.final_price !== ""
                            }
                            onChange={(e) =>
                                set("pricing.discount.value", e.target.value)
                            }
                        />
                    </Field>
                    <Field
                        label="السعر النهائي المتّفق عليه"
                        hint="يحلّ محلّ الخصم — لا يتجاوز مجموع البنود"
                        error={errors["pricing.final_price"]}
                    >
                        <Input
                            type="number"
                            step="0.001"
                            min={0}
                            dir="ltr"
                            value={p.final_price}
                            disabled={locked}
                            onChange={(e) =>
                                set("pricing.final_price", e.target.value)
                            }
                        />
                    </Field>
                    <Field
                        label="سعر تجديد الباقة القادم"
                        hint="فارغ = سعر الباقة المتّفق عليه — والإضافات تتجدّد بأسعارها"
                        error={errors["pricing.renewal_price"]}
                    >
                        <Input
                            type="number"
                            step="0.001"
                            min={0}
                            dir="ltr"
                            value={p.renewal_price}
                            disabled={locked}
                            onChange={(e) =>
                                set("pricing.renewal_price", e.target.value)
                            }
                        />
                    </Field>
                </Grid>
                <CustomLines
                    lines={p.custom_lines}
                    errors={errors}
                    locked={locked}
                    set={set}
                />
            </Card>

            <Card className="p-6">
                <h3 className="mb-3 text-sm font-semibold">
                    {t("ملخّص التسعير")}
                </h3>
                {quote ? (
                    <QuoteTable quote={quote} />
                ) : (
                    <p className="text-sm text-[#6b7280]">
                        {quoteError ?? t("اختر الباقة ليُحسب السعر.")}
                    </p>
                )}
                {quote && <RenewalBreakdown quote={quote} />}
                {quote && (
                    <div className="mt-4 space-y-2 text-[13px]">
                        <div>
                            <span className="text-[#6b7280]">
                                {t("الحدود:")}
                            </span>{" "}
                            {quote.limits
                                .map(
                                    (l) =>
                                        `${l.label}: ${l.unlimited ? t("غير محدود") : l.value}`,
                                )
                                .join(" · ")}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            {quote.features.map((f, i) => (
                                <span
                                    key={i}
                                    className="rounded-md bg-[#f2f2f0] px-2 py-0.5 text-[12px]"
                                >
                                    {f.label}
                                </span>
                            ))}
                        </div>
                        <p className="text-[12px] text-[#9ca3af]">
                            {t(
                                "الحساب من الخادم وهو المرجع — يُعاد عند كلّ تغيير.",
                            )}
                        </p>
                    </div>
                )}
            </Card>
        </div>
    );
}

/* ───────────── ٦ · الفاتورة المبدئية وإرسالها ───────────── */

type Act = (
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
) => Promise<any>;

const ATTACH_EXT = [
    "pdf",
    "jpg",
    "jpeg",
    "png",
    "webp",
    "doc",
    "docx",
    "xls",
    "xlsx",
];

interface LastSend {
    kind: "link" | "pdf";
    state: string;
    message: string | null;
    manual_url: string | null;
}

export function InvoiceStep({
    draft,
    set,
    errors,
    locked,
    detail,
    quote,
    act,
    busy,
}: StepProps & {
    detail: Detail | null;
    quote: Quote | null;
    act: Act;
    busy: boolean;
}) {
    const t = useTranslate();
    const [reason, setReason] = useState("");
    const doc = detail?.document ?? null;
    const [last, setLast] = useState<LastSend | null>(null);
    const [language, setLanguage] = useState("ar");
    const [file, setFile] = useState<File | null>(null);
    const [note, setNote] = useState("");
    const [fileError, setFileError] = useState<string | null>(null);
    const currency =
        usePage<PageProps<{ currency: Currency }>>().props.currency;
    // حمولةُ المعاينة تتغيّر بتغيّر المسوّدة وحدَه — وإلّا أُعيد رسمُ الورقة مع كلّ رسمٍ للشاشة
    const previewPayload = useMemo(() => toPayload(draft), [draft]);

    if (draft.subscription.mode !== "paid") {
        return (
            <Card className="p-6 text-sm text-[#6b7280]">
                {t("التجربة والمنحة بلا فاتورة — انتقل إلى المراجعة.")}
            </Card>
        );
    }

    const outdated =
        detail?.document_status === "outdated" || doc?.matches === false;
    const reasonMissing = outdated && reason.trim().length < 3;
    const ready = detail?.send_ready ?? null;

    const send = async (kind: "link" | "pdf") => {
        const r = await act("send", { kind, language });
        if (r?.send)
            setLast({
                kind,
                state: r.send.state,
                message: r.send.message ?? null,
                manual_url: r.send.manual_url ?? null,
            });
    };

    const upload = async () => {
        if (!file) return;
        const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
        if (!ATTACH_EXT.includes(ext)) {
            setFileError(t("الأنواع المقبولة: PDF وصور وWord وExcel."));
            return;
        }
        if (file.size > 10 * 1024 * 1024) {
            setFileError(t("الحدّ الأقصى للملف 10 ميغابايت."));
            return;
        }
        setFileError(null);
        const fd = new FormData();
        fd.append("file", file);
        if (note.trim()) fd.append("note", note.trim());
        const r = await act("attach", fd);
        if (r) {
            setFile(null);
            setNote("");
        }
    };

    return (
        <PlatformInvoiceWorkbench
            payload={previewPayload}
            currency={currency}
            requestId={detail?.id ?? null}
        >
            <div className="space-y-4" data-testid="step-invoice">
                <Card className="space-y-4 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold">
                            {t("الفاتورة المبدئية")}
                        </h3>
                        {doc && (
                            <span className="text-[13px]" dir="ltr">
                                {doc.number} · r{doc.revision}
                            </span>
                        )}
                    </div>
                    <p className="text-[12px] text-[#6b7280]">
                        {t(
                            "مستند اشتراكٍ مبدئيّ يُرسَل قبل إنشاء الحساب — ليس فاتورةً ضريبية ولا يُحتسب إيرادًا. تصدر الفاتورة الرسمية عند إنشاء الشركة.",
                        )}
                    </p>

                    {outdated && (
                        <p
                            role="alert"
                            data-testid="outdated-warning"
                            className="rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-[13px] font-medium text-[#92400e]"
                        >
                            {t(
                                "تغيّر الاتفاق بعد إصدار الوثيقة — الاعتمادُ السابق سقط؛ أصدر مراجعةً جديدةً بسبب ثمّ اعتمدها",
                            )}
                        </p>
                    )}

                    <Grid>
                        <Field
                            label="صالح لمدة (أيام)"
                            error={errors["document.valid_days"]}
                        >
                            <Input
                                type="number"
                                min={1}
                                max={90}
                                dir="ltr"
                                value={draft.document.valid_days}
                                disabled={locked}
                                onChange={(e) =>
                                    set("document.valid_days", e.target.value)
                                }
                            />
                        </Field>
                        <Field
                            label="ملاحظات الاتفاق (تظهر للعميل)"
                            error={errors["document.public_notes"]}
                        >
                            <textarea
                                className={textarea}
                                rows={2}
                                value={draft.document.public_notes}
                                disabled={locked}
                                onChange={(e) =>
                                    set("document.public_notes", e.target.value)
                                }
                            />
                        </Field>
                    </Grid>

                    {doc &&
                        (outdated || detail?.document_status === "issued") && (
                            <Field
                                label={
                                    outdated
                                        ? "سبب تعديل الوثيقة"
                                        : "سبب إصدار مراجعة جديدة"
                                }
                                required={outdated}
                                error={errors.reason}
                            >
                                <Input
                                    value={reason}
                                    disabled={locked}
                                    onChange={(e) => setReason(e.target.value)}
                                    placeholder={t(
                                        "مثال: أُضيفت رسوم تأسيس بطلب العميل",
                                    )}
                                />
                            </Field>
                        )}

                    <div className="flex flex-wrap gap-2">
                        <Button
                            disabled={
                                busy ||
                                locked ||
                                !quote ||
                                (!!doc && !outdated) ||
                                reasonMissing
                            }
                            onClick={() => act("issue", { reason })}
                        >
                            <FileText />
                            {doc
                                ? t("إصدار مراجعة جديدة")
                                : t("إصدار الفاتورة المبدئية")}
                        </Button>
                        {doc && (
                            <>
                                <Button variant="outline" asChild>
                                    <a
                                        href={doc.pdf}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        <ExternalLink />
                                        {t("معاينة / تحميل PDF")}
                                    </a>
                                </Button>
                                <Button
                                    variant="outline"
                                    onClick={() =>
                                        window
                                            .open(doc.pdf, "_blank")
                                            ?.addEventListener(
                                                "load",
                                                function (this: Window) {
                                                    this.print();
                                                },
                                            )
                                    }
                                >
                                    <Printer />
                                    {t("طباعة")}
                                </Button>
                                {doc.url && doc.link_open ? (
                                    <CopyButton
                                        text={doc.url}
                                        label="نسخ الرابط الآمن"
                                        variant="outline"
                                    />
                                ) : null}
                                <Button
                                    variant="outline"
                                    disabled={busy || locked}
                                    onClick={() => act("link")}
                                >
                                    <RefreshCw />
                                    {doc.link_open
                                        ? t("تجديد الرابط")
                                        : t("إعادة إصدار الرابط")}
                                </Button>
                                {doc.link_open && (
                                    <Button
                                        variant="ghost"
                                        disabled={busy || locked}
                                        onClick={() =>
                                            act("link", { revoke: true })
                                        }
                                    >
                                        {t("إلغاء الرابط")}
                                    </Button>
                                )}
                            </>
                        )}
                    </div>

                    {doc && (
                        <div className="text-[13px]" data-testid="pdf-status">
                            {doc.pdf_status === "archived" && (
                                <span className="text-[#166534]">
                                    {t("ملفّ الوثيقة مؤرشف")}
                                </span>
                            )}
                            {doc.pdf_status === "pending" && (
                                <span className="text-[#6b7280]">
                                    {t("ملفّ الوثيقة لم يُؤرشف بعد")}
                                </span>
                            )}
                            {doc.pdf_status === "failed" && (
                                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[#991b1b]">
                                    <span>
                                        {t("تعذّرت أرشفة ملفّ الوثيقة")}
                                        {doc.pdf_error
                                            ? `: ${doc.pdf_error}`
                                            : ""}
                                    </span>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={busy}
                                        onClick={() =>
                                            act("archive", { docId: doc.id })
                                        }
                                    >
                                        {t("إعادة الأرشفة")}
                                    </Button>
                                </div>
                            )}
                        </div>
                    )}

                    {doc && (
                        <div className="space-y-2 border-t pt-3">
                            <div className="flex flex-wrap items-end gap-2">
                                <Field label="لغة الرسالة">
                                    <Select
                                        className="w-32"
                                        value={language}
                                        onChange={(e) =>
                                            setLanguage(e.target.value)
                                        }
                                        options={[
                                            { value: "ar", label: "العربية" },
                                            { value: "en", label: "English" },
                                        ]}
                                    />
                                </Field>
                                <Button
                                    variant="success"
                                    disabled={busy || locked || outdated}
                                    onClick={() => send("link")}
                                >
                                    <MessageCircle />
                                    {t("إرسال الرابط عبر واتساب")}
                                </Button>
                                <Button
                                    variant="success"
                                    disabled={busy || locked || outdated}
                                    onClick={() => send("pdf")}
                                >
                                    <MessageCircle />
                                    {t("إرسال ملف PDF عبر واتساب")}
                                </Button>
                            </div>
                            {ready?.link && (
                                <p
                                    className="text-[12px] text-[#92400e]"
                                    data-testid="send-ready-link"
                                >
                                    {t("الرابط:")} {ready.link}
                                </p>
                            )}
                            {ready?.pdf && (
                                <p
                                    className="text-[12px] text-[#92400e]"
                                    data-testid="send-ready-pdf"
                                >
                                    {t("ملف PDF:")} {ready.pdf}
                                </p>
                            )}
                        </div>
                    )}

                    {last && (
                        <div
                            role="status"
                            data-testid="last-send"
                            data-state={last.state}
                            className={`rounded-lg border px-3 py-2 text-[13px] ${
                                ["sent", "delivered", "read"].includes(
                                    last.state,
                                )
                                    ? "border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]"
                                    : last.state === "queued"
                                      ? "border-[#fde68a] bg-[#fffbeb] text-[#92400e]"
                                      : "border-[#fecaca] bg-[#fef2f2] text-[#991b1b]"
                            }`}
                        >
                            {last.state === "queued"
                                ? t(
                                      "وُضعت في طابور الإرسال — بانتظار تأكيد واتساب",
                                  )
                                : ["sent", "delivered", "read"].includes(
                                        last.state,
                                    )
                                  ? t(sendLabel(last.state))
                                  : (last.message ?? t(sendLabel(last.state)))}
                            {last.manual_url &&
                                ![
                                    "queued",
                                    "sent",
                                    "delivered",
                                    "read",
                                ].includes(last.state) && (
                                    <>
                                        {" — "}
                                        {t("شارك يدويًّا:")}{" "}
                                        <a
                                            className="underline"
                                            href={last.manual_url}
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            {t("فتح واتساب بالرسالة")}
                                        </a>
                                    </>
                                )}
                        </div>
                    )}

                    {doc && (doc.sends ?? []).length > 0 && (
                        <div data-testid="send-history">
                            <h4 className="mb-1 text-[13px] font-semibold">
                                {t("سجلّ الإرسال")}
                            </h4>
                            <ul className="divide-y text-[12px]">
                                {(doc.sends ?? []).map((s, i) => (
                                    <li
                                        key={s.id ?? i}
                                        className="flex flex-wrap justify-between gap-2 py-1.5"
                                    >
                                        <span>
                                            {s.kind === "pdf"
                                                ? t("ملف PDF")
                                                : t("الرابط")}{" "}
                                            —{" "}
                                            <strong>
                                                {t(sendLabel(s.status))}
                                            </strong>
                                            {s.error ? ` (${s.error})` : ""}
                                        </span>
                                        <span
                                            className="text-[#6b7280]"
                                            dir="ltr"
                                        >
                                            {(
                                                s.read_at ??
                                                s.delivered_at ??
                                                s.sent_at ??
                                                s.at ??
                                                ""
                                            )
                                                .slice(0, 16)
                                                .replace("T", " ")}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </Card>

                {quote && (
                    <Card className="p-6">
                        <QuoteTable quote={quote} />
                    </Card>
                )}

                {detail && (
                    <Card className="space-y-3 p-6">
                        <h3 className="text-sm font-semibold">{t("السداد")}</h3>
                        <PaymentPanel
                            detail={detail}
                            errors={errors}
                            act={act}
                            busy={busy}
                        />
                    </Card>
                )}

                {detail && (
                    <Card className="space-y-3 p-6" data-testid="attachments">
                        <h3 className="text-sm font-semibold">
                            {t("المرفقات")}
                        </h3>
                        {(detail.attachments ?? []).length === 0 && (
                            <p className="text-[13px] text-[#6b7280]">
                                {t("لا مرفقات.")}
                            </p>
                        )}
                        <ul className="divide-y text-[13px]">
                            {(detail.attachments ?? []).map((a) => (
                                <li
                                    key={a.id}
                                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                                >
                                    <a
                                        className="underline"
                                        href={a.url}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        {a.name}
                                    </a>
                                    <span className="text-[12px] text-[#6b7280]">
                                        {a.note ? `${a.note} · ` : ""}
                                        {Math.max(
                                            1,
                                            Math.round(a.size / 1024),
                                        )}{" "}
                                        KB
                                        {a.by ? ` · ${a.by}` : ""}
                                    </span>
                                </li>
                            ))}
                        </ul>
                        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                            <Field
                                label="ملفّ مرفق"
                                error={fileError ?? undefined}
                            >
                                <input
                                    type="file"
                                    data-testid="attach-file"
                                    accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx"
                                    className="w-full text-sm"
                                    onChange={(e) =>
                                        setFile(e.target.files?.[0] ?? null)
                                    }
                                />
                            </Field>
                            <Field label="ملاحظة">
                                <Input
                                    value={note}
                                    maxLength={255}
                                    onChange={(e) => setNote(e.target.value)}
                                />
                            </Field>
                            <div className="flex items-end">
                                <Button
                                    variant="outline"
                                    disabled={busy || !file}
                                    onClick={upload}
                                >
                                    {t("رفع المرفق")}
                                </Button>
                            </div>
                        </div>
                        <p className="text-[12px] text-[#9ca3af]">
                            {t(
                                "PDF وصور وWord وExcel — حتى 10 ميغابايت للملف.",
                            )}
                        </p>
                    </Card>
                )}

                {detail && detail.revisions.length > 0 && (
                    <Card className="p-6">
                        <h3 className="mb-2 text-sm font-semibold">
                            {t("النسخ والمراجعات")}
                        </h3>
                        <ul className="divide-y text-[13px]">
                            {detail.revisions.map((r) => (
                                <li
                                    key={r.id}
                                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                                >
                                    <span dir="ltr">
                                        {r.number} · r{r.revision}
                                    </span>
                                    <span className="text-[#6b7280]">
                                        {r.status === "issued"
                                            ? t("المعتمدة")
                                            : t("مستبدَلة")}
                                        {r.reason ? ` — ${r.reason}` : ""}
                                    </span>
                                    <a
                                        className="underline"
                                        href={r.pdf}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        PDF
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </Card>
                )}
                {detail?.id && doc && (
                    <UnifiedAgreementPanel
                        requestId={detail.id}
                        mode="full"
                        locked={locked}
                        refreshKey={`${doc.number}-${doc.revision}-${detail.document_status}`}
                    />
                )}
            </div>
        </PlatformInvoiceWorkbench>
    );
}

/** السداد والتسوية: تسجيلٌ، وتأكيدُ الزائد، ومبلغٌ مستحقُّ الردّ، وبلا مقابل */
export function PaymentPanel({
    detail,
    errors,
    act,
    busy,
}: {
    detail: Detail;
    errors: Record<string, string>;
    act: Act;
    busy: boolean;
}) {
    const t = useTranslate();
    const { currency } = usePage<PageProps>().props as unknown as {
        currency: Currency;
    };
    const [pay, setPay] = useState({
        amount: "",
        method: "نقدًا",
        reference: "",
    });
    const [accept, setAccept] = useState(false);
    const [refund, setRefund] = useState({
        method: "",
        reference: "",
        note: "",
    });
    const fmt = (v: number | string) => money(Number(v), currency);
    const waived = detail.payment_status === "waived";
    const askPay =
        detail.status === "awaiting_payment" &&
        detail.payment_status === "unpaid";
    const s = detail.settlement ?? null;

    return (
        <div className="space-y-3" data-testid="payment-panel">
            {waived && (
                <p
                    data-testid="payment-waived"
                    className="rounded-lg bg-[#f0fdf4] px-3 py-2 text-[13px] text-[#166534]"
                >
                    {t("لا مبلغَ مستحقّ — الاتفاق بلا مقابل، جاهزٌ لإنشاء الشركة")}
                </p>
            )}

            {askPay && (
                <div className="grid gap-3 sm:grid-cols-4">
                    <Field label="المبلغ المسدَّد" error={errors.amount}>
                        <Input
                            type="number"
                            step="0.001"
                            dir="ltr"
                            value={pay.amount}
                            onChange={(e) =>
                                setPay({ ...pay, amount: e.target.value })
                            }
                            placeholder={detail.total ?? ""}
                        />
                    </Field>
                    <Field label="طريقة السداد">
                        <Input
                            value={pay.method}
                            onChange={(e) =>
                                setPay({ ...pay, method: e.target.value })
                            }
                        />
                    </Field>
                    <Field label="المرجع">
                        <Input
                            dir="ltr"
                            value={pay.reference}
                            onChange={(e) =>
                                setPay({ ...pay, reference: e.target.value })
                            }
                        />
                    </Field>
                    <div className="flex items-end">
                        <Button
                            disabled={busy || !pay.amount}
                            onClick={() =>
                                act("payment", {
                                    amount: Number(pay.amount),
                                    method: pay.method,
                                    reference: pay.reference || null,
                                    ...(accept
                                        ? { accept_overpayment: true }
                                        : {}),
                                })
                            }
                        >
                            {t("تسجيل السداد")}
                        </Button>
                    </div>
                    {errors.amount && (
                        <label className="flex cursor-pointer items-center gap-2 text-[13px] sm:col-span-4">
                            <input
                                type="checkbox"
                                checked={accept}
                                onChange={(e) => setAccept(e.target.checked)}
                            />
                            {t("أؤكّد تسجيل الزائد مستحقًّا للردّ")}
                        </label>
                    )}
                </div>
            )}

            {detail.payment && (
                <p className="text-[13px]" data-testid="payment-info">
                    {t("المسدَّد:")}{" "}
                    <strong dir="ltr">{fmt(detail.payment.amount)}</strong>
                    {detail.payment.method ? ` · ${detail.payment.method}` : ""}
                    {detail.payment.reference
                        ? ` · ${detail.payment.reference}`
                        : ""}
                    {Number(detail.payment.overpaid ?? 0) > 0 && (
                        <span className="ms-2 text-[#92400e]">
                            {t("منه زائد:")}{" "}
                            <span dir="ltr">
                                {fmt(detail.payment.overpaid as number)}
                            </span>
                        </span>
                    )}
                </p>
            )}

            {s?.status === "refund_due" && (
                <div
                    className="space-y-3 rounded-lg border border-[#fde68a] bg-[#fffbeb] p-3"
                    data-testid="refund-due"
                >
                    <p className="text-[13px] font-semibold text-[#92400e]">
                        {t("مبلغ مستحقّ الردّ:")}{" "}
                        <span dir="ltr">{fmt(s.amount)}</span>
                    </p>
                    <div className="grid gap-3 sm:grid-cols-4">
                        <Field label="طريقة الردّ">
                            <Input
                                value={refund.method}
                                onChange={(e) =>
                                    setRefund({
                                        ...refund,
                                        method: e.target.value,
                                    })
                                }
                            />
                        </Field>
                        <Field label="المرجع">
                            <Input
                                dir="ltr"
                                value={refund.reference}
                                onChange={(e) =>
                                    setRefund({
                                        ...refund,
                                        reference: e.target.value,
                                    })
                                }
                            />
                        </Field>
                        <Field label="ملاحظة">
                            <Input
                                value={refund.note}
                                onChange={(e) =>
                                    setRefund({
                                        ...refund,
                                        note: e.target.value,
                                    })
                                }
                            />
                        </Field>
                        <div className="flex items-end">
                            <Button
                                disabled={busy || !refund.method.trim()}
                                onClick={() =>
                                    act("settle", {
                                        method: refund.method,
                                        reference: refund.reference || null,
                                        note: refund.note || null,
                                    })
                                }
                            >
                                {t("تسجيل الردّ")}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
            {s?.status === "refunded" && (
                <p className="text-[13px]" data-testid="refunded">
                    {t("رُدّ المبلغ:")} <span dir="ltr">{fmt(s.amount)}</span>
                    {s.method ? ` · ${s.method}` : ""}
                    {s.reference ? ` · ${s.reference}` : ""}
                    {s.note ? ` — ${s.note}` : ""}
                </p>
            )}
        </div>
    );
}

export function sendLabel(s: string): string {
    return (
        (
            {
                none: "لم تُرسل",
                queued: "في قائمة الانتظار",
                sent: "تم الإرسال",
                delivered: "تم التسليم",
                read: "تمت القراءة",
                failed: "فشل الإرسال",
                unavailable: "الإرسال غير متاح",
            } as Record<string, string>
        )[s] ?? s
    );
}

/* ───────────── ٧ · المراجعة والإنشاء ───────────── */

export function ReviewStep({
    draft,
    errors,
    detail,
    quote,
    act,
    busy,
    missingByStep,
    options,
}: StepProps & {
    detail: Detail | null;
    quote: Quote | null;
    act: Act;
    busy: boolean;
    missingByStep: Record<StepKey, string[]>;
    options: BusinessOptions;
}) {
    const t = useTranslate();
    const { currency } = usePage<PageProps>().props as unknown as {
        currency: Currency;
    };
    const [pw, setPw] = useState("");
    const [why, setWhy] = useState("");
    const [ackRefund, setAckRefund] = useState(false);
    const paid = detail?.payment_status === "paid";
    const mode = draft.subscription.mode;
    const status = detail?.status ?? "draft";
    const plan = options.plans.find(
        (p) => String(p.value) === draft.subscription.plan_id,
    );
    const gaps = (
        Object.entries(missingByStep) as [StepKey, string[]][]
    ).filter(([, v]) => v.length > 0);
    const canCreate = status === "ready" && gaps.length === 0 && pw.length >= 8;
    const username = draft.owner.login_username;

    return (
        <div className="space-y-4" data-testid="step-review">
            <Card className="p-6">
                <dl className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
                    <Row k="الشركة" v={draft.business.name} />
                    <Row
                        k="المالك"
                        v={`${draft.owner.name} — ${draft.owner.phone}`}
                    />
                    <Row
                        k="الاشتراك"
                        v={
                            mode === "paid"
                                ? t("مدفوع")
                                : mode === "trial"
                                  ? t("تجربة")
                                  : t("منحة")
                        }
                    />
                    <Row k="الباقة" v={plan?.label ?? "—"} />
                    {quote && (
                        <Row k="الإجمالي" v={money(quote.total, currency)} />
                    )}
                    {quote && (
                        <Row
                            k="التجديد القادم"
                            v={money(quote.renewal, currency)}
                        />
                    )}
                    {detail?.document && (
                        <Row
                            k="المستند"
                            v={`${detail.document.number} r${detail.document.revision}`}
                        />
                    )}
                </dl>
                {gaps.length > 0 && (
                    <div className="mt-4 rounded-lg bg-[#fffbeb] p-3 text-[13px] text-[#92400e]">
                        {gaps.map(([k, v]) => (
                            <div key={k}>
                                {t(STEP_LABELS[k])}:{" "}
                                {v.map((x) => t(x)).join("، ")}
                            </div>
                        ))}
                    </div>
                )}
            </Card>

            {quote && (
                <Card
                    className="space-y-3 p-6"
                    data-testid="review-entitlements"
                >
                    <h3 className="text-sm font-semibold">
                        {t("المزايا والحدود التي ستُطبَّق")}
                    </h3>
                    <div className="text-[13px]">
                        <span className="text-[#6b7280]">{t("الحدود:")}</span>{" "}
                        {quote.limits.map((l, i) => (
                            <span key={l.key}>
                                {i > 0 && " · "}
                                {l.label}:{" "}
                                {l.unlimited ? t("غير محدود") : l.value}
                                <SourceBadge source={l.source} />
                            </span>
                        ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        {quote.features.map((f) => (
                            <span
                                key={f.key}
                                className="rounded-md bg-[#f2f2f0] px-2 py-0.5 text-[12px]"
                            >
                                {f.label}
                                <SourceBadge source={f.source} />
                            </span>
                        ))}
                    </div>
                    {options.subscription?.basic_plan_id != null &&
                        String(options.subscription.basic_plan_id) ===
                            draft.subscription.plan_id && (
                            <p className="text-[12px] text-[#92400e]">
                                {t(
                                    "نظام الكاشير ليس ضمن الباقة الأساسية — إلّا بإضافةٍ تُشترى أو بفتحه في الاتفاق المخصّص.",
                                )}
                            </p>
                        )}
                </Card>
            )}

            <Card className="space-y-4 p-6">
                <h3 className="text-sm font-semibold">{t("الحالة")}</h3>
                <div className="flex flex-wrap gap-2 text-[12px]">
                    <Chip
                        ok={detail?.approval_status === "approved"}
                        label="الموافقة"
                    />
                    <Chip
                        ok={
                            detail?.payment_status === "paid" ||
                            detail?.payment_status === "waived" ||
                            mode !== "paid"
                        }
                        label="السداد"
                    />
                    <Chip
                        ok={mode !== "paid" || !!detail?.document}
                        label="الفاتورة المبدئية"
                    />
                </div>

                <div className="flex flex-wrap gap-2">
                    {detail &&
                        detail.approval_status !== "approved" &&
                        ["draft", "awaiting_approval"].includes(status) &&
                        (mode !== "paid" || detail.document) && (
                            <Button
                                variant="outline"
                                disabled={
                                    busy ||
                                    (mode === "paid" &&
                                        detail.document_status !== "issued")
                                }
                                onClick={() => act("approve")}
                            >
                                {t("اعتماد الطلب (موافقة العميل)")}
                            </Button>
                        )}
                </div>

                {detail?.id && draft.subscription.mode === "paid" && (
                    <UnifiedAgreementPanel
                        requestId={detail.id}
                        mode="status"
                        locked={!!detail.business_id}
                        refreshKey={`${detail.document_status}-${detail.approval_status}`}
                    />
                )}
                {detail && (
                    <PaymentPanel
                        detail={detail}
                        errors={errors}
                        act={act}
                        busy={busy}
                    />
                )}

                {detail && !["completed", "cancelled"].includes(status) && (
                    <details className="text-[13px]">
                        <summary className="cursor-pointer text-[#b91c1c]">
                            {t("إلغاء طلب التسجيل")}
                        </summary>
                        {paid && (
                            <div
                                className="mt-2 space-y-2 rounded-lg border border-[#fde68a] bg-[#fffbeb] p-3 text-[#92400e]"
                                data-testid="cancel-paid-warning"
                            >
                                <p>
                                    {t(
                                        "هذا الطلب مسدَّد — الإلغاء ممكن، ويصير المبلغ المسدَّد «مستحقّ الردّ» ويبقى ظاهرًا حتى يُسجَّل ردُّه.",
                                    )}
                                </p>
                                <label className="flex cursor-pointer items-center gap-2">
                                    <input
                                        type="checkbox"
                                        checked={ackRefund}
                                        onChange={(e) =>
                                            setAckRefund(e.target.checked)
                                        }
                                    />
                                    {t(
                                        "أفهم أنّ المبلغ المسدَّد سيصير مستحقّ الردّ",
                                    )}
                                </label>
                            </div>
                        )}
                        <div className="mt-2 flex gap-2">
                            <Input
                                value={why}
                                onChange={(e) => setWhy(e.target.value)}
                                placeholder={t("سبب الإلغاء")}
                            />
                            <Button
                                variant="danger"
                                disabled={
                                    busy ||
                                    why.trim().length < 3 ||
                                    (paid && !ackRefund)
                                }
                                onClick={() => act("cancel", { reason: why })}
                            >
                                {t("إلغاء الطلب")}
                            </Button>
                        </div>
                        <p className="mt-1 text-[12px] text-[#6b7280]">
                            {t("تبقى المستندات محفوظةً، ويُلغى الرابط.")}
                        </p>
                    </details>
                )}
                {status === "cancelled" && (
                    <p className="text-sm text-[#b91c1c]">
                        {t("أُلغي الطلب:")} {detail?.cancel_reason}
                    </p>
                )}
            </Card>

            <Card className="space-y-4 p-6">
                <h3 className="text-sm font-semibold">{t("إنشاء الحساب")}</h3>
                <p className="text-[12px] text-[#6b7280]">
                    {t(
                        "لا تُنشأ الشركة ولا المستخدم قبل هذه الخطوة. كلمة المرور تُكتب هنا فقط ولا تُحفظ في أيّ مستند.",
                    )}
                </p>
                <Grid>
                    <Field label="اسم المستخدم" error={errors.login_username}>
                        <Input dir="ltr" value={username} disabled />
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
                    disabled={!canCreate || busy}
                    onClick={() =>
                        act("account", {
                            login_username: username,
                            login_password: pw,
                        })
                    }
                >
                    <Check />
                    {t("إنشاء الشركة والحساب")}
                </Button>
                {status !== "ready" && (
                    <p className="text-[12px] text-[#9ca3af]">
                        {t(
                            "يُفتح الإنشاء حين يكون الطلب «جاهزًا لإنشاء الحساب»: اعتماد، وسداد للاشتراك المدفوع.",
                        )}
                    </p>
                )}
            </Card>
        </div>
    );
}

function Row({ k, v }: { k: string; v: string }) {
    const t = useTranslate();

    return (
        <div className="flex justify-between gap-3 border-b border-[var(--ui-border,#f0f0f0)] py-1.5">
            <dt className="text-[#6b7280]">{t(k)}</dt>
            <dd className="font-medium">{v || "—"}</dd>
        </div>
    );
}

function Chip({ ok, label }: { ok: boolean; label: string }) {
    const t = useTranslate();

    return (
        <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${ok ? "bg-[#f0fdf4] text-[#166534]" : "bg-[#f3f4f6] text-[#4b5563]"}`}
        >
            {ok && <Check className="size-3" />}
            {t(label)}
        </span>
    );
}
