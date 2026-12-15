import { useState, type ReactNode } from "react";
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
import SectorIcon from "@/Components/SectorIcon";
import { money } from "@/lib/format";
import { useTranslate } from "@/lib/i18n";
import { randomPassword } from "@/lib/password";
import type { Currency, PageProps } from "@/types";
import type { BusinessOptions } from "../../Businesses/partials/BusinessForm";
import { STEP_LABELS, type Draft, type StepKey } from "./wizard";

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
        counted: boolean;
        prices: { monthly: number; semiannual: number; yearly: number } | null;
    }[];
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
    document: {
        id: number;
        number: string;
        revision: number;
        total: string;
        issued_at: string;
        valid_until: string | null;
        url: string | null;
        link_open: boolean;
        pdf: string;
    } | null;
    revisions: {
        id: number;
        number: string;
        revision: number;
        status: string;
        total: string;
        reason: string | null;
        issued_at: string;
        pdf: string;
    }[];
    sends: {
        status: string;
        phone: string;
        error: string | null;
        created_at: string;
    }[];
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
    }[];
    subtotal: number;
    discount: { type: string | null; value: number | null; amount: number };
    tax: { rate: number; amount: number; applicable: boolean };
    total: number;
    renewal: number;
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
                    <Select
                        value={b.type}
                        disabled={locked}
                        placeholder="اختر"
                        onChange={(e) => set("business.type", e.target.value)}
                        options={options.types.map((x) => ({
                            label: x,
                            value: x,
                        }))}
                    />
                </Field>
                <Field label="المدينة" error={errors["business.city"]}>
                    <Select
                        value={b.city}
                        disabled={locked}
                        placeholder="اختر"
                        onChange={(e) => set("business.city", e.target.value)}
                        options={options.cities.map((x) => ({
                            label: x,
                            value: x,
                        }))}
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

export function OwnerStep({ draft, set, errors, locked }: StepProps) {
    const o = draft.owner;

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
            <p className="text-[12px] text-[#6b7280]">
                {useTranslate()(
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
    const addable = catalog.addons.filter(
        (x) => !included.has(x.id) && (a.custom || eligible.has(x.id)),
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
                      { addon_id: id, quantity: 1, unit_price: "" },
                  ]
                : draft.addons.filter((x) => x.addon_id !== id),
        );
    const patch = (id: number, k: "quantity" | "unit_price", v: string) =>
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
                {addable.map((x) => {
                    const r = row(x.id);
                    const cat = x.prices
                        ? money(
                              x.prices[
                                  (draft.subscription.cycle ||
                                      "monthly") as "monthly"
                              ] ?? x.prices.monthly,
                              currency,
                          )
                        : null;

                    return (
                        <div
                            key={x.id}
                            className="rounded-lg border border-[var(--ui-border,#e8e8e8)] p-3"
                        >
                            <label className="flex cursor-pointer items-center gap-3">
                                <input
                                    type="checkbox"
                                    checked={!!r}
                                    disabled={locked}
                                    onChange={(e) =>
                                        toggle(x.id, e.target.checked)
                                    }
                                />
                                <span className="flex-1 text-sm font-medium">
                                    {x.name}
                                </span>
                                <span className="text-[12px] text-[#6b7280]">
                                    {x.pricing === "quote"
                                        ? t("حسب الطلب")
                                        : x.pricing === "free"
                                          ? t("مجانية")
                                          : (cat ?? t("غير مسعّرة"))}
                                </span>
                            </label>
                            {r && (
                                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                    {x.counted && (
                                        <Field label="الكمية">
                                            <Input
                                                type="number"
                                                min={1}
                                                max={50}
                                                dir="ltr"
                                                value={r.quantity}
                                                disabled={locked}
                                                onChange={(e) =>
                                                    patch(
                                                        x.id,
                                                        "quantity",
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        </Field>
                                    )}
                                    <Field
                                        label="سعر الوحدة المتّفق عليه"
                                        hint={
                                            x.pricing === "quote" || !x.prices
                                                ? "مطلوب — لا يوجد سعر معتمد"
                                                : "اتركه فارغًا لسعر الكتالوج اليوم"
                                        }
                                        error={
                                            errors[
                                                `addons.${draft.addons.indexOf(r)}.unit_price`
                                            ]
                                        }
                                    >
                                        <Input
                                            type="number"
                                            step="0.001"
                                            min={0}
                                            dir="ltr"
                                            value={r.unit_price}
                                            disabled={locked}
                                            onChange={(e) =>
                                                patch(
                                                    x.id,
                                                    "unit_price",
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    </Field>
                                </div>
                            )}
                        </div>
                    );
                })}
                {errors.addons && (
                    <p className="text-[12px] text-[#b91c1c]">
                        {errors.addons}
                    </p>
                )}
            </Card>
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
        | "account",
    body?: unknown,
) => Promise<any>;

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
    const [manual, setManual] = useState<string | null>(null);

    if (draft.subscription.mode !== "paid") {
        return (
            <Card className="p-6 text-sm text-[#6b7280]">
                {t("التجربة والمنحة بلا فاتورة — انتقل إلى المراجعة.")}
            </Card>
        );
    }

    const outdated = detail?.document_status === "outdated";

    return (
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

                {doc && (outdated || detail?.document_status === "issued") && (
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

                {outdated && (
                    <p className="rounded-lg bg-[#fffbeb] px-3 py-2 text-[13px] text-[#92400e]">
                        {t(
                            "تغيّر الاتفاق بعد إصدار الوثيقة — أصدر مراجعةً جديدة؛ الأولى تبقى محفوظةً كما صدرت.",
                        )}
                    </p>
                )}

                <div className="flex flex-wrap gap-2">
                    <Button
                        disabled={
                            busy || locked || !quote || (!!doc && !outdated)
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
                            <Button
                                variant="success"
                                disabled={busy || locked || outdated}
                                onClick={async () => {
                                    const r = await act("send");
                                    setManual(r?.send?.manual_url ?? null);
                                }}
                            >
                                <MessageCircle />
                                {detail?.send_status &&
                                detail.send_status !== "none"
                                    ? t("إعادة الإرسال عبر واتساب")
                                    : t("إرسال الفاتورة عبر واتساب")}
                            </Button>
                        </>
                    )}
                </div>

                {detail && detail.send_status !== "none" && (
                    <p className="text-[13px]">
                        {t("حالة الإرسال:")}{" "}
                        <strong>{t(sendLabel(detail.send_status))}</strong>
                    </p>
                )}
                {manual && (
                    <p className="text-[13px]">
                        {t("الإرسال الآلي غير متاح — شارك يدويًّا:")}{" "}
                        <a
                            className="underline"
                            href={manual}
                            target="_blank"
                            rel="noreferrer"
                        >
                            {t("فتح واتساب بالرسالة")}
                        </a>
                    </p>
                )}
            </Card>

            {quote && (
                <Card className="p-6">
                    <QuoteTable quote={quote} />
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
    const [pay, setPay] = useState({
        amount: "",
        method: "نقدًا",
        reference: "",
    });
    const [why, setWhy] = useState("");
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

            <Card className="space-y-4 p-6">
                <h3 className="text-sm font-semibold">{t("الحالة")}</h3>
                <div className="flex flex-wrap gap-2 text-[12px]">
                    <Chip
                        ok={detail?.approval_status === "approved"}
                        label="الموافقة"
                    />
                    <Chip
                        ok={
                            detail?.payment_status === "paid" || mode !== "paid"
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

                {status === "awaiting_payment" && (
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
                                placeholder={detail?.total ?? ""}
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
                                    setPay({
                                        ...pay,
                                        reference: e.target.value,
                                    })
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
                                    })
                                }
                            >
                                {t("تسجيل السداد")}
                            </Button>
                        </div>
                    </div>
                )}

                {detail && !["completed", "cancelled"].includes(status) && (
                    <details className="text-[13px]">
                        <summary className="cursor-pointer text-[#b91c1c]">
                            {t("إلغاء طلب التسجيل")}
                        </summary>
                        <div className="mt-2 flex gap-2">
                            <Input
                                value={why}
                                onChange={(e) => setWhy(e.target.value)}
                                placeholder={t("سبب الإلغاء")}
                            />
                            <Button
                                variant="danger"
                                disabled={busy || why.trim().length < 3}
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
