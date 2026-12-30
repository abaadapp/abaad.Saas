import { csrfHeaders } from "@/lib/csrf";

export interface AddonRow {
    addon_id: number;
    quantity: number;
    unit_price: string;
    /** رسمُ تأسيسٍ لمرّةٍ واحدةٍ لهذه الإضافة */
    setup_fee: string;
    /** رسمُ استخدامٍ — معلوماتيّ لا يدخل الإجمالي */
    usage_fee: string;
    usage_unit: string;
}

/** بندٌ ماليٌّ مخصّص — مبلغٌ فقط: لا يفتح خدمةً ولا صلاحيّة */
export interface CustomLine {
    name: string;
    quantity: string;
    unit: string;
    /** يتكرّر مع التجديد؛ وإلّا مرّةً واحدة */
    recurring: boolean;
}

export const EMPTY_CUSTOM_LINE: CustomLine = {
    name: "",
    quantity: "1",
    unit: "",
    recurring: false,
};

/** مسوّدةُ طلب التسجيل كما يحفظها الخادم — بلا كلمة مرور في أيّ موضع */
export interface Draft {
    business: {
        name: string;
        name_en: string;
        type: string;
        /** قطاعٌ أو قطاعان — والاشتراكُ واحد */
        sector_ids: number[];
        sector_id: string;
        phone: string;
        country: string;
        city: string;
        address: string;
        currency: string;
        cr: string;
        vat_number: string;
    };
    owner: {
        name: string;
        phone: string;
        email: string;
        login_username: string;
    };
    subscription: {
        mode: "trial" | "paid" | "grant";
        plan_id: string;
        cycle: string;
        grant_until: string;
        grant_reason: string;
        /** منحةٌ تتبعها دورةٌ مدفوعة: تُصدر فاتورةُ تجديدٍ معلّقة عند الإنشاء */
        grant_paid_cycle: boolean;
    };
    agreement: {
        custom: boolean;
        reason: string;
        internal_notes: string;
        /** مفتاحٌ غائبٌ = يتبع الباقة؛ true تفتح؛ false تُغلق ما تشمله الباقة */
        features: Record<string, boolean>;
        limits: Record<
            string,
            { mode: "plan" | "custom" | "unlimited"; value?: number }
        >;
    };
    pricing: {
        plan_price: string;
        final_price: string;
        setup_fee: string;
        renewal_price: string;
        discount: { type: "" | "fixed" | "percent"; value: string };
        custom_lines: CustomLine[];
    };
    addons: AddonRow[];
    document: {
        valid_days: string;
        public_notes: string;
        /** الطريقةُ المتوقَّعة — والسدادُ يُسجَّل بطريقته الفعليّة */
        payment_method: string;
    };
    /** ما أبدى صاحبُ التجربة اهتمامَه به — لا يفتح شيئًا ولا يُفوتَر */
    interests: { addons: number[]; features: string[]; note: string };
}

export const EMPTY_DRAFT: Draft = {
    business: {
        name: "",
        name_en: "",
        type: "",
        sector_ids: [],
        sector_id: "",
        phone: "",
        country: "عُمان",
        city: "",
        address: "",
        currency: "OMR",
        cr: "",
        vat_number: "",
    },
    owner: { name: "", phone: "", email: "", login_username: "" },
    subscription: {
        mode: "paid",
        plan_id: "",
        cycle: "monthly",
        grant_until: "",
        grant_reason: "",
        grant_paid_cycle: false,
    },
    agreement: {
        custom: false,
        reason: "",
        internal_notes: "",
        features: {},
        limits: {},
    },
    pricing: {
        plan_price: "",
        final_price: "",
        setup_fee: "",
        renewal_price: "",
        discount: { type: "", value: "" },
        custom_lines: [],
    },
    addons: [],
    document: { valid_days: "", public_notes: "", payment_method: "" },
    interests: { addons: [], features: [], note: "" },
};

/** يدمج ما حفظه الخادم فوق الافتراضيّ — ويُسقط أيَّ مفتاحٍ غريب */
export function hydrate(saved: Partial<Draft> | null | undefined): Draft {
    const s = (saved ?? {}) as Record<string, any>;
    const m = (a: Record<string, any>, b: Record<string, any> | undefined) => ({
        ...a,
        ...(b ?? {}),
    });

    return {
        business: {
            ...m(EMPTY_DRAFT.business, s.business),
            sector_id:
                s.business?.sector_id == null
                    ? ""
                    : String(s.business.sector_id),
            // مسوّدةٌ أقدمُ من القطاعَين تحمل واحدًا
            sector_ids: (Array.isArray(s.business?.sector_ids)
                ? s.business.sector_ids
                : [s.business?.sector_id]
            )
                .map(Number)
                .filter((n: number) => n > 0),
        } as Draft["business"],
        owner: m(EMPTY_DRAFT.owner, s.owner) as Draft["owner"],
        subscription: {
            ...m(EMPTY_DRAFT.subscription, s.subscription),
            plan_id:
                s.subscription?.plan_id == null
                    ? ""
                    : String(s.subscription.plan_id),
        } as Draft["subscription"],
        agreement: {
            ...m(EMPTY_DRAFT.agreement, s.agreement),
            features: s.agreement?.features ?? {},
            limits: s.agreement?.limits ?? {},
        } as Draft["agreement"],
        pricing: {
            ...m(EMPTY_DRAFT.pricing, s.pricing),
            discount: m(EMPTY_DRAFT.pricing.discount, s.pricing?.discount),
            custom_lines: Array.isArray(s.pricing?.custom_lines)
                ? s.pricing.custom_lines.map((l: any) => ({
                      name: l.name == null ? "" : String(l.name),
                      quantity: l.quantity == null ? "1" : String(l.quantity),
                      unit: l.unit == null ? "" : String(l.unit),
                      recurring: !!l.recurring,
                  }))
                : [],
        } as Draft["pricing"],
        addons: Array.isArray(s.addons)
            ? s.addons.map((a: any) => ({
                  addon_id: Number(a.addon_id),
                  quantity: Number(a.quantity ?? 1),
                  unit_price: a.unit_price == null ? "" : String(a.unit_price),
                  setup_fee: a.setup_fee == null ? "" : String(a.setup_fee),
                  usage_fee: a.usage_fee == null ? "" : String(a.usage_fee),
                  usage_unit: a.usage_unit == null ? "" : String(a.usage_unit),
              }))
            : [],
        document: m(EMPTY_DRAFT.document, s.document) as Draft["document"],
        interests: {
            addons: (s.interests?.addons ?? []).map(Number),
            features: s.interests?.features ?? [],
            note: s.interests?.note ?? "",
        },
    };
}

/** نسخةٌ جديدةٌ بقيمةٍ مكتوبةٍ على مسار «a.b.c» — بلا مساس بالأصل */
export function setIn<T>(obj: T, path: string, value: unknown): T {
    const keys = path.split(".");
    const copy: any = Array.isArray(obj)
        ? [...(obj as any)]
        : { ...(obj as any) };
    let cur = copy;
    keys.forEach((k, i) => {
        if (i === keys.length - 1) {
            cur[k] = value;
        } else {
            cur[k] = Array.isArray(cur[k])
                ? [...cur[k]]
                : { ...(cur[k] ?? {}) };
            cur = cur[k];
        }
    });

    return copy;
}

/** ما يُرسل للخادم: الحقولُ الفارغةُ تُحذف، والأرقامُ تبقى نصًّا يقرؤه الخادم */
export function toPayload(d: Draft): Record<string, unknown> {
    const clean = (v: any): any => {
        if (Array.isArray(v)) return v.map(clean);
        if (v && typeof v === "object") {
            const out: Record<string, unknown> = {};
            Object.entries(v).forEach(([k, x]) => {
                const c = clean(x);
                if (
                    c !== "" &&
                    c !== undefined &&
                    !(
                        c &&
                        typeof c === "object" &&
                        !Array.isArray(c) &&
                        Object.keys(c).length === 0 &&
                        k !== "features" &&
                        k !== "limits"
                    )
                )
                    out[k] = c;
            });
            return out;
        }
        return v;
    };
    const p = clean(d) as Record<string, any>;
    if (p.pricing?.discount && !p.pricing.discount.type)
        delete p.pricing.discount;
    // بندٌ ناقصُ الاسم أو السعر لم يكتمل بعد: يبقى في الشاشة ولا يُرسَل — فلا يمنع حفظَ المسوّدة
    p.pricing = {
        ...(p.pricing ?? {}),
        custom_lines: d.pricing.custom_lines
            .filter((l) => l.name.trim() !== "" && l.unit.trim() !== "")
            .map((l) => ({
                name: l.name.trim(),
                quantity: l.quantity.trim() === "" ? 1 : l.quantity.trim(),
                unit: l.unit.trim(),
                recurring: !!l.recurring,
            })),
    };
    if (p.pricing.custom_lines.length === 0) delete p.pricing.custom_lines;
    // الاهتماماتُ للتجربة وحدَها، والفارغُ منها لا يُرسَل
    if (!d.interests.addons.length && !d.interests.features.length && !d.interests.note.trim())
        delete p.interests;
    // الحقلُ الأوّلُ أوّلُ ما اختير — يقرؤه ما بُني قبل تعدّد القطاع
    if (d.business.sector_ids.length)
        p.business = {
            ...(p.business ?? {}),
            sector_ids: d.business.sector_ids,
            sector_id: String(d.business.sector_ids[0]),
        };
    p.agreement = {
        ...(p.agreement ?? {}),
        features: d.agreement.features,
        limits: d.agreement.limits,
    };

    return p;
}

/** الاشتراكُ المدفوع (والمنحة): سبعُ خطوات */
export const STEPS = [
    "company",
    "sector",
    "plan",
    "features",
    "owner",
    "pricing",
    "review",
] as const;

/** التجربةُ المجّانيّة: ثلاث — بلا تسعيرٍ ولا فاتورة */
export const TRIAL_STEPS = ["account", "interests", "trial"] as const;

export type StepKey = (typeof STEPS)[number] | (typeof TRIAL_STEPS)[number];

export const STEP_LABELS: Record<StepKey, string> = {
    company: "بيانات الشركة",
    sector: "القطاع والنشاط",
    plan: "الباقة والمدة",
    features: "تخصيص النظام",
    owner: "حساب المالك",
    pricing: "التسعير والدفع",
    review: "المراجعة والتفعيل",
    account: "الشركة والمالك",
    interests: "القطاع والاهتمامات",
    trial: "المراجعة والاعتماد",
};

export const stepsOf = (d: Draft): readonly StepKey[] =>
    d.subscription.mode === "trial" ? TRIAL_STEPS : STEPS;

/** أيُّ خطوةٍ يخصّها حقلٌ أخطأ الخادمُ فيه — فينتقل المعالجُ إليها */
export function stepOfError(key: string, trial = false): StepKey {
    const sector =
        key.startsWith("business.sector") || key.startsWith("business.type");
    if (trial) {
        if (sector || key.startsWith("interests")) return "interests";
        if (key.startsWith("login_password")) return "trial";

        return key.startsWith("business") ||
            key.startsWith("owner") ||
            key.startsWith("login_")
            ? "account"
            : "trial";
    }
    if (sector) return "sector";
    if (key.startsWith("business")) return "company";
    if (key.startsWith("owner") || key.startsWith("login_"))
        return key.startsWith("login_password") ? "review" : "owner";
    if (key.startsWith("subscription")) return "plan";
    if (key.startsWith("agreement") || key.startsWith("addons"))
        return "features";
    if (key.startsWith("pricing")) return "pricing";

    return "review";
}

/** ما ينقص الخطوة قبل أن تُعدّ مكتملة — أسماءُ حقولٍ تُعرض. و`converting`: الشركةُ قائمةٌ وحسابُها حسابُها */
export function missing(
    step: StepKey,
    d: Draft,
    converting = false,
): string[] {
    const out: string[] = [];
    const need = (ok: unknown, label: string) => {
        if (!ok) out.push(label);
    };

    if (step === "company" || step === "account") {
        need(d.business.name.trim(), "اسم الشركة");
    }
    if (step === "sector" || step === "interests") {
        need(d.business.sector_ids.length > 0, "القطاع");
        need(d.business.type.trim(), "نوع النشاط");
    }
    if (step === "owner" || step === "account") {
        need(d.owner.name.trim(), "اسم المالك");
        need(d.owner.phone.trim(), "هاتف المالك");
        if (!converting) need(d.owner.login_username.trim(), "اسم المستخدم");
    }
    if (step === "plan") {
        need(d.subscription.plan_id, "الباقة");
        if (d.subscription.mode === "grant") {
            need(d.subscription.grant_until, "نهاية المنحة");
            need(d.subscription.grant_reason.trim().length >= 5, "سبب المنحة");
        } else {
            need(d.subscription.cycle, "مدّة الاشتراك");
        }
    }

    return out;
}

export interface ApiResult<T = any> {
    ok: boolean;
    status: number;
    data: T;
}

/** طلبُ JSON إلى الخادم — أخطاءُ التحقّق تعود بحقولها لا تُرمى */
export async function api<T = any>(
    url: string,
    method: "POST" | "PUT",
    body?: unknown,
): Promise<ApiResult<T>> {
    const isForm = typeof FormData !== "undefined" && body instanceof FormData;
    const res = await fetch(url, {
        method,
        credentials: "same-origin",
        headers: {
            ...(isForm ? {} : { "Content-Type": "application/json" }),
            Accept: "application/json",
            "X-Requested-With": "XMLHttpRequest",
            ...csrfHeaders(),
        },
        body:
            body === undefined
                ? undefined
                : isForm
                  ? (body as FormData)
                  : JSON.stringify(body),
    });
    let data: any = null;
    try {
        data = await res.json();
    } catch {
        data = { message: res.statusText };
    }

    return { ok: res.ok, status: res.status, data };
}
