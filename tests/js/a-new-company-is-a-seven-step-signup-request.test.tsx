import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { pageProps } from "./setup";

/**
 * إضافةُ شركة: يُسأل أوّلًا «تجربةٌ أم اشتراك؟» — فثلاثُ خطواتٍ أو سبع، على مسوّدةٍ واحدةٍ تُحفظ وتُستأنف.
 *
 *  • المساران يُبدَّل بينهما بلا أن يضيع ما كُتب؛ والتجربةُ بلا تسعيرٍ ولا فاتورة.
 *  • القطاعان يُختاران معًا فتُعرض باقتُهما الواحدة؛ والمشمولُ لا يُعرض للبيع، وما لم يُنفَّذ لا يُختار.
 *  • التبويباتُ السبعُ بترتيبها، والتنقّلُ بالزرّين وبالتبويب مباشرةً، وما كُتب يبقى.
 *  • الخطوةُ الناقصةُ تُعلَّم، والمكتملةُ تُؤشَّر.
 *  • خطأُ الخادم في حقلٍ ينقل المعالجَ إلى تبويبه.
 *  • مسوّدةٌ سابقةٌ تُستأنف بما فيها.
 *  • الإنشاءُ مقفلٌ حتى يصير الطلبُ جاهزًا، وكلمةُ المرور لا تُرسَل مع الحفظ.
 *
 * والخادمُ يحكم بها: `ASignupRequestHoldsAnAgreementBeforeAnyShopExistsTest`.
 */

vi.mock("@/Layouts/PlatformLayout", () => ({
    default: ({ children }: { children: React.ReactNode }) => (
        <div>{children}</div>
    ),
}));

const calls: { url: string; method: string; body: any }[] = [];
let answer: (url: string, body: any) => { status: number; data: any } = () => ({
    status: 200,
    data: {},
});

const DETAIL = {
    id: 9,
    ref: "01HZZZZZZZZZZZZZZZZZABCDEF",
    payload: {},
    status: "draft",
    approval_status: "pending",
    payment_status: "unpaid",
    document_status: "none",
    send_status: "none",
    total: null,
    paid_amount: null,
    business_id: null,
    cancel_reason: null,
    document: null,
    revisions: [],
    sends: [],
};

const OPTIONS = {
    types: ["محل ورود"],
    cities: ["مسقط"],
    statuses: ["نشط"],
    plans: [
        {
            label: "الباقة الأساسية",
            value: 1,
            monthly: 4.9,
            yearly: 49,
            features: [],
            max_branches: 1,
            max_employees: 3,
            max_products: 100,
            sector_id: 1,
        },
        {
            label: "أساسية التجارة الإلكترونية",
            value: 2,
            monthly: 6,
            yearly: 60,
            features: ["المتجر الإلكتروني"],
            max_branches: 1,
            max_employees: 3,
            max_products: 100,
            sector_id: 2,
        },
    ],
    sectors: [
        { id: 1, code: "retail", name: "التجارة والتجزئة", icon: "store" },
        {
            id: 2,
            code: "ecommerce",
            name: "التجارة الإلكترونية",
            icon: "shopping-cart",
        },
    ],
    subscription: {
        policy: "addons_v1",
        trial_days: 14,
        basic_plan_id: 1,
        cycles: [
            { value: "monthly", label: "شهري" },
            { value: "yearly", label: "سنوي" },
        ],
        plans: [
            {
                id: 1,
                name: "الباقة الأساسية",
                prices: { monthly: 4.9, semiannual: 29.4, yearly: 49 },
                included: [],
                eligible: [
                    {
                        id: 5,
                        name: "نظام الكاشير",
                        pricing: "paid",
                        counted: false,
                        prices: { monthly: 3, semiannual: 18, yearly: 30 },
                    },
                ],
            },
            {
                id: 2,
                name: "أساسية التجارة الإلكترونية",
                combined: true,
                gives: ["website"],
                prices: { monthly: 6, semiannual: 30, yearly: 60 },
                included: [],
                eligible: [],
            },
        ],
    },
};

const CATALOG = {
    features: [
        {
            key: "website",
            label: "الموقع الإلكتروني",
            hint: null,
            enterprise: false,
        },
        {
            key: "pos",
            label: "نظام الكاشير ونقاط البيع",
            hint: null,
            enterprise: false,
        },
    ],
    limits: [{ key: "branches", label: "الفروع" }],
    addons: [
        {
            id: 5,
            kind: "addon",
            technical: "live",
            sellable: true,
            name: "نظام الكاشير",
            capability: "pos",
            pricing: "paid",
            counted: false,
            prices: { monthly: 3, semiannual: 18, yearly: 30 },
        },
        {
            id: 6,
            kind: "integration",
            technical: "live",
            sellable: true,
            name: "واتساب API",
            capability: "whatsapp_api",
            pricing: "quote",
            counted: false,
            prices: null,
        },
        {
            id: 8,
            kind: "addon",
            technical: "live",
            sellable: true,
            name: "المتجر الإلكتروني",
            capability: "website",
            pricing: "paid",
            counted: false,
            prices: { monthly: 12, semiannual: 72, yearly: 120 },
        },
        {
            id: 9,
            kind: "integration",
            technical: "planned",
            sellable: false,
            name: "شركات الشحن",
            capability: null,
            pricing: "quote",
            counted: false,
            prices: null,
        },
    ],
    modules: [
        {
            key: "module_payroll",
            label: "الرواتب والموظفون",
            hint: null,
        },
    ],
    core: ["المنتجات والمخزون"],
};

function mount(draft: any = null, mode: "trial" | "paid" | null = "paid") {
    Object.assign(pageProps, {
        mode,
        prefill: null,
        sectorId: null,
        options: OPTIONS,
        catalog: CATALOG,
        draft,
        clientKey: "k-1",
        currency: { code: "OMR", symbol: "ر.ع", decimals: 3, rate: 1 },
    });
}

beforeEach(() => {
    calls.length = 0;
    answer = (url) =>
        url.includes("quote")
            ? { status: 200, data: { quote: null } }
            : { status: 200, data: DETAIL };
    globalThis.fetch = vi.fn(async (url: any, init: any) => {
        const body = init?.body ? JSON.parse(init.body) : null;
        calls.push({ url: String(url), method: init?.method, body });
        const a = answer(String(url), body);

        return {
            ok: a.status < 400,
            status: a.status,
            statusText: "",
            json: async () => a.data,
        } as Response;
    }) as any;
    window.scrollTo = vi.fn() as any;
    window.history.replaceState = vi.fn() as any;
});

const { default: Wizard } =
    await import("@/Pages/Platform/SignupRequests/Wizard");

describe("معالج إضافة الشركة", () => {
    it("يعرض السبعَ بترتيبها ويبدأ من الأولى", () => {
        mount();
        render(<Wizard />);

        const tabs = screen.getAllByRole("tab").map((t) => t.textContent);
        expect(tabs).toHaveLength(7);
        [
            "بيانات الشركة",
            "القطاع والنشاط",
            "الباقة والمدة",
            "تخصيص النظام",
            "حساب المالك",
            "التسعير والدفع",
            "المراجعة والتفعيل",
        ].forEach((label, i) => expect(tabs[i]).toContain(label));
        expect(screen.getByTestId("step-company")).toBeInTheDocument();
        expect(screen.getAllByRole("tab")[0]).toHaveAttribute(
            "aria-selected",
            "true",
        );
    });

    it("المدينةُ ونوعُ النشاط يُكتبان كتابةً — لا قائمةَ تقيّد", async () => {
        mount();
        render(<Wizard />);

        const city = screen.getByTestId("business-city");
        await userEvent.type(city, "بدبد");
        expect(city).toHaveValue("بدبد");

        await userEvent.click(screen.getAllByRole("tab")[1]);
        const step = await screen.findByTestId("step-sector");
        // لا قائمةَ اختيارٍ ولا قائمةَ نظام التشغيل في الخطوة: الحقلان نصّيّان
        expect(step.querySelector("select")).toBeNull();
        expect(step.querySelector("datalist")).toBeNull();
        const type = screen.getByTestId("business-type");
        await userEvent.type(type, "مشتل نباتات");
        expect(type).toHaveValue("مشتل نباتات");
    });

    it("يتنقّل بالتالي والسابق وبالتبويب مباشرةً ويُبقي ما كُتب", async () => {
        mount();
        const user = userEvent.setup();
        render(<Wizard />);

        await user.type(screen.getAllByRole("textbox")[0], "زهور الندى");
        await user.click(screen.getByRole("button", { name: /التالي/ }));
        expect(await screen.findByTestId("step-sector")).toBeInTheDocument();

        await user.click(screen.getAllByRole("tab")[5]);
        expect(await screen.findByTestId("step-pricing")).toBeInTheDocument();

        await user.click(screen.getAllByRole("tab")[0]);
        expect(
            await screen.findByDisplayValue("زهور الندى"),
        ).toBeInTheDocument();

        // والانتقالُ حفظ مسوّدةً — بلا كلمة مرور، وبمفتاح الشاشة
        const save = calls.find((c) => c.url.includes("signup-requests.store"));
        expect(save?.body.client_key).toBe("k-1");
        expect(save?.body.payload.business.name).toBe("زهور الندى");
        expect(JSON.stringify(calls)).not.toMatch(/password/i);
    });

    it("يعلّم الخطوةَ الناقصة حين تُترك", async () => {
        mount();
        const user = userEvent.setup();
        render(<Wizard />);

        await user.click(screen.getAllByRole("tab")[1]);
        expect(await screen.findByText(/خطواتٌ غيرُ مكتملة/)).toHaveTextContent(
            "بيانات الشركة",
        );
    });

    it("خطأُ الخادم في حقلٍ ينقل إلى تبويبه ويعرضه", async () => {
        mount();
        const user = userEvent.setup();
        answer = (url) =>
            url.includes("quote")
                ? { status: 200, data: { quote: null } }
                : {
                      status: 422,
                      data: {
                          message: "خطأ",
                          errors: {
                              "owner.phone": ["اكتب رقم هاتفٍ صالحًا للمالك."],
                          },
                      },
                  };
        render(<Wizard />);

        await user.type(screen.getAllByRole("textbox")[0], "س");
        await user.click(screen.getAllByRole("tab")[6]);
        await user.click(screen.getByRole("button", { name: /حفظ كمسودة/ }));

        expect(await screen.findByTestId("step-owner")).toBeInTheDocument();
        expect(
            screen.getByText("اكتب رقم هاتفٍ صالحًا للمالك."),
        ).toBeInTheDocument();
    });

    it("بنودٌ ماليّةٌ مخصّصة: تُضاف وتُحذف وتُحفظ مبلغًا فقط، والناقصُ لا يُرسَل", async () => {
        mount();
        const user = userEvent.setup();
        render(<Wizard />);

        // المسوّدةُ لا تُحفظ بلا اسم شركةٍ أو هاتف
        await user.type(screen.getAllByRole("textbox")[0], "زهور الندى");
        await user.click(screen.getAllByRole("tab")[5]);
        expect(await screen.findByTestId("step-pricing")).toBeInTheDocument();
        expect(
            screen.getByText("بندٌ ماليّ فقط — لا يفتح أيّ خدمة أو صلاحيّة"),
        ).toBeInTheDocument();

        await user.click(screen.getByTestId("custom-line-add"));
        await user.type(screen.getByTestId("custom-line-0-name"), "تدريب");
        await user.clear(screen.getByTestId("custom-line-0-qty"));
        await user.type(screen.getByTestId("custom-line-0-qty"), "2");
        await user.type(screen.getByTestId("custom-line-0-unit"), "7.5");
        // مرّةً واحدةً فقط: لا مفتاحَ «يتكرّر» — التجديدُ لا يفوتر بنودًا مخصّصة
        expect(
            within(screen.getByTestId("custom-line-0")).queryByRole("switch"),
        ).not.toBeInTheDocument();

        // وبندٌ ثانٍ بلا سعرٍ لم يكتمل: يبقى في الشاشة ولا يُرسَل
        await user.click(screen.getByTestId("custom-line-add"));
        await user.type(screen.getByTestId("custom-line-1-name"), "ناقص");
        expect(screen.getByTestId("custom-line-1")).toBeInTheDocument();

        // وحفظُ المسوّدة (بالانتقال) يحمل المكتمل وحدَه
        await user.click(screen.getAllByRole("tab")[0]);
        const lastSave = () =>
            [...calls]
                .reverse()
                .find((c) => /signup-requests\.(store|update)/.test(c.url));
        await waitFor(() =>
            expect(
                lastSave()?.body.payload.pricing?.custom_lines,
            ).toBeDefined(),
        );
        const saved = lastSave();
        expect(saved?.body.payload.pricing.custom_lines).toEqual([
            { name: "تدريب", quantity: "2", unit: "7.5", recurring: false },
        ]);

        // والحذفُ يُزيل الصفّ
        await user.click(screen.getAllByRole("tab")[5]);
        await user.click(await screen.findByTestId("custom-line-1-remove"));
        expect(screen.queryByTestId("custom-line-1")).not.toBeInTheDocument();
        expect(screen.getByTestId("custom-line-0")).toBeInTheDocument();
    });

    it("يستأنف مسوّدةً سابقةً بما فيها", async () => {
        mount({
            ...DETAIL,
            payload: {
                business: {
                    name: "محل قديم",
                    type: "محل ورود",
                    sector_id: "1",
                },
                owner: {
                    name: "سالم",
                    phone: "91234567",
                    login_username: "old",
                },
                subscription: { mode: "paid", plan_id: "1", cycle: "yearly" },
                agreement: {
                    custom: true,
                    features: { website: true },
                    limits: { branches: { mode: "custom", value: 4 } },
                },
            },
        });
        const user = userEvent.setup();
        render(<Wizard />);

        expect(screen.getByDisplayValue("محل قديم")).toBeInTheDocument();
        await user.click(screen.getAllByRole("tab")[3]);
        expect(await screen.findByTestId("step-features")).toBeInTheDocument();
        // ما خُصِّص يُقرأ من مفتاحه: المتجرُ مفتوحٌ بتخصيصٍ إداريّ لا بالباقة
        const store = screen.getByTestId("feature-website");
        expect(within(store).getByRole("switch")).toBeChecked();
        expect(store).toHaveTextContent("تخصيص إداري");
        expect(screen.getByDisplayValue("4")).toBeInTheDocument();
    });

    it("الإنشاءُ مقفلٌ حتى يصير الطلبُ جاهزًا", async () => {
        mount({
            ...DETAIL,
            status: "awaiting_approval",
            payload: {
                business: { name: "م", type: "محل ورود", sector_id: "1" },
                owner: { name: "س", phone: "91234567", login_username: "u" },
                subscription: { mode: "paid", plan_id: "1", cycle: "monthly" },
            },
        });
        const user = userEvent.setup();
        render(<Wizard />);

        await user.click(screen.getAllByRole("tab")[6]);
        const create = await screen.findByRole("button", {
            name: /إنشاء الشركة والحساب/,
        });
        expect(create).toBeDisabled();
        expect(calls.some((c) => c.url.includes(".account"))).toBe(false);
    });

    it("الإنشاءُ يُفتح للطلب الجاهز بكلمة مرورٍ تُكتب في الخطوة الأخيرة وحدها", async () => {
        mount({
            ...DETAIL,
            status: "ready",
            approval_status: "approved",
            payment_status: "paid",
            payload: {
                business: { name: "م", type: "محل ورود", sector_id: "1" },
                owner: { name: "س", phone: "91234567", login_username: "u" },
                subscription: { mode: "paid", plan_id: "1", cycle: "monthly" },
            },
        });
        const user = userEvent.setup();
        answer = (url) =>
            url.includes(".account")
                ? { status: 200, data: { redirect: "/x", business_id: 3 } }
                : { status: 200, data: { quote: null } };
        render(<Wizard />);

        await user.click(screen.getAllByRole("tab")[6]);
        const create = await screen.findByRole("button", {
            name: /إنشاء الشركة والحساب/,
        });
        expect(create).toBeDisabled();

        await user.click(screen.getByRole("button", { name: "ولّد" }));
        await waitFor(() => expect(create).toBeEnabled());
        await user.click(create);

        await waitFor(() =>
            expect(calls.some((c) => c.url.includes(".account"))).toBe(true),
        );
        const account = calls.find((c) => c.url.includes(".account"))!;
        expect(account.body.login_username).toBe("u");
        expect(account.body.login_password.length).toBeGreaterThanOrEqual(8);
        // ولم تُرسل كلمةُ المرور إلى أيّ مسارٍ آخر
        expect(
            calls
                .filter((c) => !c.url.includes(".account"))
                .every(
                    (c) =>
                        !JSON.stringify(c.body ?? {}).includes(
                            account.body.login_password,
                        ),
                ),
        ).toBe(true);
    });

    it("يُسأل أوّلًا: تجربةٌ أم اشتراك — والتجربةُ ثلاثُ خطواتٍ بلا تسعير", async () => {
        mount(null, null);
        const user = userEvent.setup();
        render(<Wizard />);

        expect(screen.queryAllByRole("tab")).toHaveLength(0);
        await user.click(screen.getByTestId("choose-trial"));

        const tabs = screen.getAllByRole("tab").map((t) => t.textContent);
        expect(tabs).toHaveLength(3);
        expect(tabs.join()).not.toMatch(/التسعير|الباقة/);
        await user.type(screen.getAllByRole("textbox")[0], "زهور الندى");

        await user.click(screen.getAllByRole("tab")[1]);
        await user.click(await screen.findByRole("button", { name: "واتساب API" }));
        await user.click(screen.getAllByRole("tab")[0]);
        await waitFor(() => {
            const saved = [...calls].reverse().find((c) => /signup-requests\.(store|update)/.test(c.url));
            expect(saved?.body.payload.interests.addons).toEqual([6]);
            // الاهتمامُ ليس إضافة
            expect(saved?.body.payload.addons).toEqual([]);
            expect(saved?.body.payload.subscription.mode).toBe("trial");
        });
        expect(calls.some((c) => c.url.includes("quote"))).toBe(false);

        // وتحويلُها إلى اشتراكٍ لا يضيّع ما كُتب
        await user.click(screen.getByRole("button", { name: "تحويل إلى اشتراك مدفوع" }));
        expect(screen.getAllByRole("tab")).toHaveLength(7);
        expect(screen.getByDisplayValue("زهور الندى")).toBeInTheDocument();
    });

    it("القطاعان معًا: باقةٌ واحدةٌ تُختار وحدَها، والمشمولُ لا يُباع، وما لم يُنفَّذ لا يُختار", async () => {
        mount();
        const user = userEvent.setup();
        render(<Wizard />);

        await user.click(screen.getAllByRole("tab")[1]);
        await user.click(await screen.findByTestId("sector-1"));
        await user.click(screen.getByTestId("sector-2"));
        expect(screen.getByTestId("combined-note")).toBeInTheDocument();

        await user.click(screen.getAllByRole("tab")[2]);
        await waitFor(() =>
            expect(screen.getByTestId("plan-2")).toHaveAttribute("aria-pressed", "true"),
        );
        expect(screen.queryByTestId("plan-1")).toBeNull();

        await user.click(screen.getAllByRole("tab")[3]);
        const box = (id: number) =>
            within(screen.getByTestId(`addon-${id}`)).getByRole("checkbox");
        await screen.findByTestId("step-features");
        expect(box(8)).toBeDisabled();
        expect(screen.getByTestId("addon-8")).toHaveTextContent("مشمول");
        expect(box(9)).toBeDisabled();
        expect(box(9)).not.toBeChecked();
        expect(screen.getByTestId("addon-9")).toHaveTextContent("لم يُنفَّذ بعد");

        await user.click(box(5));
        await user.click(within(screen.getByTestId("feature-module_payroll")).getByRole("switch"));
        await waitFor(() => {
            const q = [...calls].reverse().find((c) => c.url.includes("quote"));
            expect(q?.body.payload.addons.map((a: any) => a.addon_id)).toEqual([5]);
            expect(q?.body.payload.agreement).toMatchObject({ custom: true, features: { module_payroll: false } });
            expect(q?.body.payload.business.sector_ids).toEqual([1, 2]);
        });
    });

    it("ترقيةُ شركةٍ قائمة تنتهي بالتفعيل لا بالإنشاء — بلا كلمة مرور", async () => {
        mount({
            ...DETAIL,
            status: "ready",
            approval_status: "approved",
            payment_status: "paid",
            converts: { id: 3, name: "متجر التجربة" },
            payload: {
                business: { name: "م", type: "محل ورود", sector_ids: [1] },
                owner: { name: "س", phone: "91234567" },
                subscription: { mode: "paid", plan_id: "1", cycle: "monthly" },
            },
        });
        const user = userEvent.setup();
        render(<Wizard />);

        await user.click(screen.getAllByRole("tab")[6]);
        expect(await screen.findByTestId("convert-card")).toHaveTextContent("متجر التجربة");
        expect(screen.queryByRole("button", { name: /إنشاء الشركة والحساب/ })).toBeNull();
        await user.click(screen.getByRole("button", { name: "تفعيل الاشتراك المدفوع" }));
        await waitFor(() =>
            expect(calls.some((c) => c.url.includes("signup-requests.convert"))).toBe(true),
        );
        expect(JSON.stringify(calls)).not.toMatch(/password/i);
    });
});
