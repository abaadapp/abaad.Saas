import { useMemo, useState } from "react";
import { AlertTriangle, Check, Lock } from "lucide-react";
import Toggle from "@/Components/Toggle";
import { Button } from "@/Components/ui/button";
import { Badge } from "@/Components/ui/badge";
import { Input } from "@/Components/ui/input";
import { api } from "@/Pages/Platform/SignupRequests/partials/wizard";
import { money, number } from "@/lib/format";
import { useTranslate } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { Currency } from "@/types";

type Setting = "on" | "off" | "plan";
type LimitMode = "plan" | "custom" | "unlimited";

export interface AgreementChange {
    kind: "feature" | "limit" | "renewal";
    key: string;
    label: string;
    from: unknown;
    to: unknown;
    open_before?: boolean;
    open_after?: boolean;
    used?: number;
    cycle?: string;
}

export interface AgreementState {
    exists: boolean;
    version: number;
    frozen?: boolean;
    strict_integrations?: boolean;
    reference_plan: { id: number; name: string } | null;
    features: {
        key: string;
        label: string;
        hint: string | null;
        open: boolean;
        sources: ("plan" | "custom" | "purchased" | "grant")[];
        setting: Setting;
        plan_gives: boolean;
        paid_until: string | null;
        /** ما تقوم عليه، وما يقوم عليها — `FeatureDependencies` */
        needs?: string[];
        needed_by?: string[];
    }[];
    /** أقسامُ النظام المشمولة في كلّ باقة — تُغلق لهذه الشركة وحدَها */
    modules?: {
        key: string;
        label: string;
        hint: string | null;
        open: boolean;
        setting: "plan" | "off";
        needed_by?: string[];
    }[];
    core?: string[];
    limits: {
        key: string;
        label: string;
        cap: number | null;
        used: number;
        mode: LimitMode;
        value: number | null;
        plan_cap: number | null;
        extra: number;
        source: string | null;
    }[];
    renewal: {
        cycle: string | null;
        agreed: number | null;
        catalog: number | null;
        next: number | null;
        addons: { name: string; amount: number; ends_at: string | null }[];
        pending_invoice: number | null;
    };
    agreed: {
        total: number;
        plan_price: number | null;
        document: { id: number; number: string; revision: number } | null;
        reason: string | null;
        mode?: string;
        quote?: unknown;
    } | null;
    history: {
        version: number;
        source: "signup" | "edit" | "conversion";
        reason: string | null;
        by: string | null;
        at: string | null;
        changes: AgreementChange[];
    }[];
}

interface Preview {
    changes: AgreementChange[];
    warnings: string[];
    version: number;
    /** بصمةُ التعديلات وقت المعاينة — تغييرُ أيّ ضابطٍ بعدها يُبطلها */
    signature: string;
}

const SOURCE_LABEL: Record<string, string> = {
    plan: "من الباقة",
    custom: "مخصّص",
    purchased: "مشتراة",
    grant: "منحة",
};
const SETTING_LABEL: Record<string, string> = {
    plan: "حسب الباقة",
    on: "مفتوحة",
    off: "مغلقة",
};

/** مجموعةُ أزرارٍ باختيارٍ واحد — لا قائمةٌ منسدلة لثلاثة خيارات */
function Segmented<T extends string>({
    value,
    options,
    onChange,
    name,
}: {
    value: T;
    options: { value: T; label: string }[];
    onChange: (v: T) => void;
    name: string;
}) {
    const t = useTranslate();

    return (
        <div
            role="radiogroup"
            aria-label={name}
            className="inline-flex overflow-hidden rounded-[10px] border border-[var(--ui-border,#e8e8e8)]"
        >
            {options.map((o) => (
                <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={value === o.value}
                    onClick={() => onChange(o.value)}
                    className={cn(
                        "whitespace-nowrap px-3 py-1.5 text-[12px] font-medium transition-colors",
                        value === o.value
                            ? "bg-[#111] text-white"
                            : "bg-white text-[#4b4b4b] hover:bg-[#f2f2f0]",
                    )}
                >
                    {t(o.label)}
                </button>
            ))}
        </div>
    );
}

function capText(cap: number | null, t: (s: string) => string) {
    return cap === null ? t("غير محدود") : number(cap);
}

function ChangeLine({
    c,
    currency,
}: {
    c: AgreementChange;
    currency: Currency;
}) {
    const t = useTranslate();
    if (c.kind === "feature") {
        return (
            <>
                <b>{c.label}</b>:{" "}
                {t(SETTING_LABEL[String(c.from)] ?? String(c.from))} ←{" "}
                {t(SETTING_LABEL[String(c.to)] ?? String(c.to))}
                {c.open_after !== undefined && (
                    <span
                        className={
                            c.open_after ? "text-[#047857]" : "text-[#b91c1c]"
                        }
                    >
                        {" "}
                        ({t(c.open_after ? "ستكون مفتوحة" : "ستكون مغلقة")})
                    </span>
                )}
            </>
        );
    }
    if (c.kind === "limit") {
        return (
            <>
                <b>{c.label}</b>:{" "}
                {c.from === null ? t("غير محدود") : number(Number(c.from))} ←{" "}
                {c.to === null ? t("غير محدود") : number(Number(c.to))}
                {c.used !== undefined && (
                    <span className="text-[#6b7280]">
                        {" "}
                        ({t("المستخدم")}: {number(c.used)})
                    </span>
                )}
            </>
        );
    }

    return (
        <>
            <b>{t("سعر التجديد القادم")}</b>:{" "}
            {c.from === null ? "—" : money(Number(c.from), currency)} ←{" "}
            {c.to === null ? "—" : money(Number(c.to), currency)}
        </>
    );
}

export default function AgreementPanel({
    businessId,
    agreement: initial,
    currency,
}: {
    businessId: number;
    agreement: AgreementState;
    currency: Currency;
}) {
    const t = useTranslate();
    const [agreement, setAgreement] = useState<AgreementState>(initial);
    const [features, setFeatures] = useState<Record<string, Setting>>({});
    const [limits, setLimits] = useState<
        Record<string, { mode: LimitMode; value: string }>
    >({});
    const [renewalInput, setRenewalInput] = useState<string | null>(null);
    const [reason, setReason] = useState("");
    const [preview, setPreview] = useState<Preview | null>(null);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState<"preview" | "save" | null>(null);
    const [done, setDone] = useState(false);

    const initialRenewal =
        agreement.renewal.agreed === null
            ? ""
            : String(agreement.renewal.agreed);

    /** ما غيّره المدير وحده — الباقي لا يُرسل */
    const payload = useMemo(() => {
        const f: Record<string, Setting> = {};
        for (const x of agreement.features) {
            const v = features[x.key];
            if (v !== undefined && v !== x.setting) f[x.key] = v;
        }
        for (const x of agreement.modules ?? []) {
            const v = features[x.key];
            if (v !== undefined && v !== x.setting) f[x.key] = v;
        }
        const l: Record<string, { mode: LimitMode; value?: number }> = {};
        for (const x of agreement.limits) {
            const v = limits[x.key];
            if (!v) continue;
            const num = v.value === "" ? undefined : Number(v.value);
            const same =
                v.mode === x.mode &&
                (v.mode !== "custom" || num === (x.value ?? undefined));
            if (!same)
                l[x.key] =
                    v.mode === "custom"
                        ? { mode: v.mode, value: num }
                        : { mode: v.mode };
        }
        const body: Record<string, unknown> = { features: f, limits: l };
        if (renewalInput !== null && renewalInput !== initialRenewal) {
            body.renewal_price =
                renewalInput.trim() === "" ? null : Number(renewalInput);
        }

        return body;
    }, [agreement, features, limits, renewalInput, initialRenewal]);

    const signature = JSON.stringify(payload);
    const hasChanges =
        Object.keys(payload.features as object).length > 0 ||
        Object.keys(payload.limits as object).length > 0 ||
        "renewal_price" in payload;
    const previewValid = preview !== null && preview.signature === signature;

    const failure = (data: any) => {
        const flat: Record<string, string> = {};
        for (const [k, v] of Object.entries<any>(data?.errors ?? {}))
            flat[k] = Array.isArray(v) ? v[0] : String(v);
        if (Object.keys(flat).length === 0)
            flat._ = data?.message ?? t("تعذّر تنفيذ الطلب");
        setErrors(flat);
    };

    const runPreview = async () => {
        setBusy("preview");
        setErrors({});
        setDone(false);
        const res = await api<any>(
            route("super-admin.businesses.agreement.preview", businessId),
            "POST",
            payload,
        );
        setBusy(null);
        if (!res.ok) return failure(res.data);
        setPreview({
            changes: res.data.changes ?? [],
            warnings: res.data.warnings ?? [],
            version: res.data.version,
            signature,
        });
    };

    const approve = async () => {
        if (!preview || !previewValid) return;
        setBusy("save");
        setErrors({});
        const res = await api<any>(
            route("super-admin.businesses.agreement.update", businessId),
            "PUT",
            {
                ...payload,
                reason,
                version: preview.version,
            },
        );
        setBusy(null);
        if (!res.ok) return failure(res.data);
        setAgreement(res.data.agreement);
        setFeatures({});
        setLimits({});
        setRenewalInput(null);
        setReason("");
        setPreview(null);
        setDone(true);
    };

    const sourceBadge = (s: string) => (
        <Badge
            key={s}
            variant={
                s === "plan"
                    ? "neutral"
                    : s === "custom"
                      ? "primary"
                      : s === "purchased"
                        ? "info"
                        : "success"
            }
        >
            {t(SOURCE_LABEL[s] ?? s)}
        </Badge>
    );

    const r = agreement.renewal;
    const addonsSum = r.addons.reduce((a, x) => a + Number(x.amount), 0);

    return (
        <div className="space-y-6 p-5">
            {/* الرأس */}
            <div className="flex flex-wrap items-center gap-3 text-sm text-[#4b4b4b]">
                <span>
                    {t("الباقة المرجعيّة")}:{" "}
                    <b className="text-[#111]">
                        {agreement.reference_plan?.name ?? "—"}
                    </b>
                </span>
                <span>
                    {t("نسخة الاتفاق")}:{" "}
                    <b className="tabular-nums text-[#111]">
                        {number(agreement.version)}
                    </b>
                </span>
            </div>

            {!agreement.exists && (
                <p className="rounded-[12px] bg-[#eff6ff] p-3 text-[13px] text-[#1d4ed8]">
                    {t(
                        "هذه الشركة سابقةٌ لنظام الاتفاقات: تتبع باقتها كما هي. الحفظ هنا ينشئ اتفاقًا مخصّصًا يحوي ما غيّرتَه وحده.",
                    )}
                </p>
            )}

            {agreement.agreed && (
                <div className="rounded-[12px] border border-[var(--ui-border,#e8e8e8)] bg-[#fafafa] p-4">
                    <h3 className="mb-2 flex items-center gap-2 font-bold text-[#111]">
                        <Lock className="size-4" />
                        {t("الاتفاق الأصلي")}
                    </h3>
                    <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                            <dt className="text-[#6b7280]">
                                {t("الإجمالي المتّفق عليه")}
                            </dt>
                            <dd className="font-semibold tabular-nums">
                                {money(agreement.agreed.total, currency)}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-[#6b7280]">
                                {t("سعر الباقة")}
                            </dt>
                            <dd className="font-semibold tabular-nums">
                                {agreement.agreed.plan_price === null
                                    ? "—"
                                    : money(
                                          agreement.agreed.plan_price,
                                          currency,
                                      )}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-[#6b7280]">
                                {t("رقم الوثيقة")}
                            </dt>
                            <dd dir="ltr" className="font-mono font-semibold">
                                {agreement.agreed.document?.number ?? "—"}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-[#6b7280]">{t("السبب")}</dt>
                            <dd>{agreement.agreed.reason || "—"}</dd>
                        </div>
                    </dl>
                    <p className="mt-3 text-[12px] text-[#6b7280]">
                        {t(
                            "الاتفاق المالي الأصلي لا يُعدَّل من هنا — التعديل يمسّ المزايا والحدود والتجديد القادم فقط.",
                        )}
                    </p>
                </div>
            )}

            {/* أقسامُ النظام */}
            {(agreement.modules?.length ?? 0) > 0 && (
                <section data-testid="agreement-modules">
                    <h3 className="mb-1 font-bold text-[#111]">
                        {t("أقسام النظام")}
                    </h3>
                    <p className="mb-3 text-[13px] text-[#6b7280]">
                        {t("مشمولة في كل باقة — أغلق ما لا تحتاجه هذه الشركة")}
                        {(agreement.core?.length ?? 0) > 0 &&
                            ` · ${t("أساسية دائمًا")}: ${agreement.core!.join("، ")}`}
                    </p>
                    <div className="divide-y divide-[var(--ui-border,#e8e8e8)] rounded-[12px] border border-[var(--ui-border,#e8e8e8)] px-4">
                        {agreement.modules!.map((m) => (
                            <div key={m.key}>
                                <Toggle
                                    on={(features[m.key] ?? m.setting) !== "off"}
                                    label={m.label}
                                    hint={m.hint ?? undefined}
                                    onChange={(v) =>
                                        setFeatures({
                                            ...features,
                                            [m.key]: v ? "plan" : "off",
                                        })
                                    }
                                />
                                {errors[`features.${m.key}`] && (
                                    <p className="pb-2 text-[12px] text-[#b91c1c]">
                                        {errors[`features.${m.key}`]}
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* المزايا */}
            <section>
                <h3 className="mb-3 font-bold text-[#111]">{t("المزايا")}</h3>
                <div className="divide-y divide-[var(--ui-border,#e8e8e8)] rounded-[12px] border border-[var(--ui-border,#e8e8e8)]">
                    {agreement.features.map((f) => {
                        const value = features[f.key] ?? f.setting;

                        return (
                            <div
                                key={f.key}
                                className="flex flex-col gap-2 p-3 lg:flex-row lg:items-center lg:justify-between"
                                data-feature={f.key}
                            >
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-[#111]">
                                        {f.label}
                                    </p>
                                    {f.hint && (
                                        <p className="text-[12px] text-[#9ca3af]">
                                            {f.hint}
                                        </p>
                                    )}
                                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                        <Badge
                                            variant={
                                                f.open ? "success" : "neutral"
                                            }
                                        >
                                            {t(f.open ? "مفتوحة" : "مغلقة")}
                                        </Badge>
                                        {f.sources.map(sourceBadge)}
                                        {f.paid_until && (
                                            <span className="text-[12px] text-[#6b7280]">
                                                {t("حتى")}{" "}
                                                <span dir="ltr">
                                                    {f.paid_until}
                                                </span>
                                            </span>
                                        )}
                                    </div>
                                    {errors[`features.${f.key}`] && (
                                        <p className="mt-1 text-[12px] text-[#b91c1c]">
                                            {errors[`features.${f.key}`]}
                                        </p>
                                    )}
                                </div>
                                <Segmented<Setting>
                                    name={f.label}
                                    value={value}
                                    onChange={(v) =>
                                        setFeatures({ ...features, [f.key]: v })
                                    }
                                    options={[
                                        { value: "plan", label: "حسب الباقة" },
                                        { value: "on", label: "مفتوحة" },
                                        { value: "off", label: "مغلقة" },
                                    ]}
                                />
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* الحدود */}
            <section>
                <h3 className="mb-3 font-bold text-[#111]">{t("الحدود")}</h3>
                <div className="divide-y divide-[var(--ui-border,#e8e8e8)] rounded-[12px] border border-[var(--ui-border,#e8e8e8)]">
                    {agreement.limits.map((l) => {
                        const cur = limits[l.key] ?? {
                            mode: l.mode,
                            value: l.value === null ? "" : String(l.value),
                        };

                        return (
                            <div
                                key={l.key}
                                className="flex flex-col gap-2 p-3 lg:flex-row lg:items-center lg:justify-between"
                                data-limit={l.key}
                            >
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-[#111]">
                                        {l.label}
                                    </p>
                                    <p className="text-[13px] tabular-nums text-[#4b4b4b]">
                                        {number(l.used)} / {capText(l.cap, t)}
                                        {l.source && (
                                            <span className="ms-2 text-[12px] text-[#9ca3af]">
                                                {t(
                                                    SOURCE_LABEL[l.source] ??
                                                        l.source,
                                                )}
                                            </span>
                                        )}
                                    </p>
                                    <p className="text-[12px] text-[#9ca3af]">
                                        {t("سقف الباقة")}:{" "}
                                        {capText(l.plan_cap, t)}
                                        {l.extra > 0 &&
                                            ` · ${t("إضافي من الإضافات")}: ${number(l.extra)}`}
                                    </p>
                                    {(errors[`limits.${l.key}`] ||
                                        errors[`limits.${l.key}.value`]) && (
                                        <p className="mt-1 text-[12px] text-[#b91c1c]">
                                            {errors[`limits.${l.key}`] ??
                                                errors[`limits.${l.key}.value`]}
                                        </p>
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <Segmented<LimitMode>
                                        name={l.label}
                                        value={cur.mode}
                                        onChange={(m) =>
                                            setLimits({
                                                ...limits,
                                                [l.key]: { ...cur, mode: m },
                                            })
                                        }
                                        options={[
                                            {
                                                value: "plan",
                                                label: "حسب الباقة",
                                            },
                                            { value: "custom", label: "مخصّص" },
                                            {
                                                value: "unlimited",
                                                label: "غير محدود",
                                            },
                                        ]}
                                    />
                                    {cur.mode === "custom" && (
                                        <Input
                                            type="number"
                                            min={0}
                                            dir="ltr"
                                            aria-label={`${l.label} — ${t("القيمة")}`}
                                            className="w-28"
                                            value={cur.value}
                                            onChange={(e) =>
                                                setLimits({
                                                    ...limits,
                                                    [l.key]: {
                                                        ...cur,
                                                        value: e.target.value,
                                                    },
                                                })
                                            }
                                        />
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* التجديد */}
            <section>
                <h3 className="mb-3 font-bold text-[#111]">
                    {t("التجديد القادم")}
                </h3>
                <div className="rounded-[12px] border border-[var(--ui-border,#e8e8e8)] p-4 text-sm">
                    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                            <dt className="text-[#6b7280]">
                                {t("ما ستفوتره المنصّة للباقة")}
                            </dt>
                            <dd className="font-semibold tabular-nums">
                                {r.next === null
                                    ? "—"
                                    : money(r.next, currency)}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-[#6b7280]">
                                {t("سعر الباقة في الكتالوج")}
                            </dt>
                            <dd className="font-semibold tabular-nums">
                                {r.catalog === null
                                    ? "—"
                                    : money(r.catalog, currency)}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-[#6b7280]">
                                {t("مجموع تجديد الإضافات")}
                            </dt>
                            <dd className="font-semibold tabular-nums">
                                {money(addonsSum, currency)}
                            </dd>
                        </div>
                    </dl>
                    {r.addons.length > 0 && (
                        <ul className="mt-3 space-y-1 text-[13px] text-[#4b4b4b]">
                            {r.addons.map((a, i) => (
                                <li
                                    key={i}
                                    className="flex flex-wrap justify-between gap-2"
                                >
                                    <span>{a.name}</span>
                                    <span className="tabular-nums">
                                        {money(a.amount, currency)}
                                        {a.ends_at && (
                                            <span
                                                dir="ltr"
                                                className="ms-2 text-[#9ca3af]"
                                            >
                                                {a.ends_at}
                                            </span>
                                        )}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                    {r.pending_invoice !== null && (
                        <p className="mt-3 flex items-center gap-1.5 rounded-[8px] bg-[#fffbeb] p-2 text-[13px] text-[#b45309]">
                            <AlertTriangle className="size-4 shrink-0" />
                            {t("توجد فاتورة تجديد معلّقة بقيمة")}{" "}
                            {money(r.pending_invoice, currency)} —{" "}
                            {t("التعديل لا يغيّرها، يسري على التجديد التالي.")}
                        </p>
                    )}
                    <div className="mt-4 max-w-xs">
                        <label
                            className="mb-1.5 block text-[13px] font-medium text-[#111]"
                            htmlFor="renewal-price"
                        >
                            {t("سعر تجديد الباقة القادم")}
                        </label>
                        <Input
                            id="renewal-price"
                            type="number"
                            min={0}
                            step="0.001"
                            dir="ltr"
                            value={renewalInput ?? initialRenewal}
                            placeholder={
                                r.catalog === null ? "" : String(r.catalog)
                            }
                            onChange={(e) => setRenewalInput(e.target.value)}
                        />
                        <p className="mt-1 text-[12px] text-[#9ca3af]">
                            {t("اتركه فارغًا ليتبع سعر الباقة في الكتالوج.")}
                        </p>
                        {errors.renewal_price && (
                            <p className="mt-1 text-[12px] text-[#b91c1c]">
                                {errors.renewal_price}
                            </p>
                        )}
                    </div>
                </div>
            </section>

            {/* المعاينة والاعتماد */}
            <section className="rounded-[12px] border border-[var(--ui-border,#e8e8e8)] p-4">
                {errors._ && (
                    <p className="mb-3 rounded-[8px] bg-[#fef2f2] p-2 text-[13px] text-[#b91c1c]">
                        {errors._}
                    </p>
                )}
                {done && (
                    <p
                        role="status"
                        className="mb-3 flex items-center gap-1.5 rounded-[8px] bg-[#ecfdf5] p-2 text-[13px] text-[#047857]"
                    >
                        <Check className="size-4" />
                        {t("اعتُمد التعديل وحُفظ في سجل الاتفاق.")}
                    </p>
                )}
                <Button
                    type="button"
                    variant="outline"
                    disabled={!hasChanges || busy !== null}
                    onClick={runPreview}
                >
                    {t("معاينة الأثر")}
                </Button>
                {!hasChanges && (
                    <span className="ms-3 text-[12px] text-[#9ca3af]">
                        {t("غيّر ضابطًا واحدًا على الأقل لتعاين الأثر.")}
                    </span>
                )}

                {preview && previewValid && (
                    <div
                        className="mt-4 space-y-3"
                        data-testid="agreement-preview"
                    >
                        {preview.warnings.length > 0 && (
                            <ul className="space-y-1 rounded-[10px] border border-[#fed7aa] bg-[#fff7ed] p-3 text-[13px] font-medium text-[#9a3412]">
                                {preview.warnings.map((w, i) => (
                                    <li
                                        key={i}
                                        className="flex items-start gap-1.5"
                                    >
                                        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                                        {w}
                                    </li>
                                ))}
                            </ul>
                        )}
                        <ul className="space-y-1 rounded-[10px] bg-[#fafafa] p-3 text-[13px] text-[#4b4b4b]">
                            {preview.changes.length === 0 ? (
                                <li>{t("لا أثر لهذه التعديلات.")}</li>
                            ) : (
                                preview.changes.map((c, i) => (
                                    <li key={i}>
                                        <ChangeLine c={c} currency={currency} />
                                    </li>
                                ))
                            )}
                        </ul>
                    </div>
                )}
                {preview && !previewValid && (
                    <p className="mt-3 text-[12px] text-[#b45309]">
                        {t(
                            "تغيّرت التعديلات بعد المعاينة — أعد المعاينة قبل الاعتماد.",
                        )}
                    </p>
                )}

                <div className="mt-4 space-y-3">
                    <div>
                        <label
                            htmlFor="agreement-reason"
                            className="mb-1.5 block text-[13px] font-medium text-[#111]"
                        >
                            {t("سبب التعديل")} *
                        </label>
                        <textarea
                            id="agreement-reason"
                            rows={2}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            className="w-full resize-none rounded-[10px] border border-[#e8e8e8] bg-white p-2.5 text-[13px] outline-none placeholder:text-[#9ca3af] focus:border-[#111]"
                        />
                        {errors.reason && (
                            <p className="mt-1 text-[12px] text-[#b91c1c]">
                                {errors.reason}
                            </p>
                        )}
                    </div>
                    <Button
                        type="button"
                        disabled={
                            !previewValid ||
                            busy !== null ||
                            reason.trim().length < 5
                        }
                        onClick={approve}
                    >
                        {t("اعتماد التعديل")}
                    </Button>
                </div>
            </section>

            {/* السجل */}
            <section>
                <h3 className="mb-3 font-bold text-[#111]">
                    {t("سجل الاتفاق")}
                </h3>
                {agreement.history.length === 0 ? (
                    <p className="text-sm text-[#9ca3af]">
                        {t("لا تعديلات مسجّلة بعد.")}
                    </p>
                ) : (
                    <ul className="space-y-3">
                        {agreement.history.map((h) => (
                            <li
                                key={h.version}
                                className="rounded-[12px] border border-[var(--ui-border,#e8e8e8)] p-3 text-[13px]"
                            >
                                <div className="flex flex-wrap items-center gap-2">
                                    <Badge variant="neutral">
                                        v{number(h.version)}
                                    </Badge>
                                    <span className="font-medium text-[#111]">
                                        {t(
                                            h.source === "signup"
                                                ? "عند إنشاء الشركة"
                                                : "تعديل",
                                        )}
                                    </span>
                                    <span className="text-[#6b7280]">
                                        {h.by ?? "—"} ·{" "}
                                        <span dir="ltr">{h.at ?? ""}</span>
                                    </span>
                                </div>
                                {h.reason && (
                                    <p className="mt-1 text-[#4b4b4b]">
                                        {h.reason}
                                    </p>
                                )}
                                {h.changes.length > 0 && (
                                    <ul className="mt-2 space-y-0.5 text-[#4b4b4b]">
                                        {h.changes.map((c, i) => (
                                            <li key={i}>
                                                <ChangeLine
                                                    c={c}
                                                    currency={currency}
                                                />
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    );
}
