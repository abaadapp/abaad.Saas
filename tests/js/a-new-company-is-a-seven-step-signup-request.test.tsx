import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { pageProps } from "./setup";

/**
 * إضافةُ شركةٍ معالجٌ بسبع خطوات — طلبُ تسجيلٍ يُحفظ ويُستأنف.
 *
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
    ],
    sectors: [{ id: 1, name: "التجارة والتجزئة", icon: "store" }],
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
            name: "نظام الكاشير",
            capability: "pos",
            pricing: "paid",
            counted: false,
            prices: { monthly: 3, semiannual: 18, yearly: 30 },
        },
        {
            id: 6,
            name: "واتساب API",
            capability: "whatsapp_api",
            pricing: "quote",
            counted: false,
            prices: null,
        },
    ],
};

function mount(draft: any = null) {
    Object.assign(pageProps, {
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
        expect(tabs[0]).toContain("بيانات الشركة والقطاع");
        expect(tabs[2]).toContain("اختيار الباقة");
        expect(tabs[5]).toContain("الفاتورة والاتفاقية");
        expect(tabs[6]).toContain("التوقيع والسداد وإنشاء الحساب");
        expect(screen.getByTestId("step-company")).toBeInTheDocument();
        expect(screen.getAllByRole("tab")[0]).toHaveAttribute(
            "aria-selected",
            "true",
        );
    });

    it("المدينةُ ونوعُ النشاط يُكتبان كتابةً — لا قائمةَ تقيّد", async () => {
        mount();
        render(<Wizard />);

        const step = screen.getByTestId("step-company");
        // لا قائمةَ اختيارٍ ولا قائمةَ نظام التشغيل في الخطوة: الحقلان نصّيّان
        expect(step.querySelector("select")).toBeNull();
        expect(step.querySelector("datalist")).toBeNull();
        const type = screen.getByTestId("business-type");
        const city = screen.getByTestId("business-city");
        await userEvent.type(type, "مشتل نباتات");
        await userEvent.type(city, "بدبد");
        expect(type).toHaveValue("مشتل نباتات");
        expect(city).toHaveValue("بدبد");
    });

    it("يتنقّل بالتالي والسابق وبالتبويب مباشرةً ويُبقي ما كُتب", async () => {
        mount();
        const user = userEvent.setup();
        render(<Wizard />);

        await user.type(screen.getAllByRole("textbox")[0], "زهور الندى");
        await user.click(screen.getByRole("button", { name: /التالي/ }));
        expect(await screen.findByTestId("step-owner")).toBeInTheDocument();

        await user.click(screen.getAllByRole("tab")[4]);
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
            "بيانات الشركة والقطاع",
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
        await user.click(screen.getAllByRole("tab")[4]);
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
        await user.click(screen.getAllByRole("tab")[4]);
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
        expect(
            screen.getByRole("checkbox", { name: /اشتراك مخصّص/ }),
        ).toBeChecked();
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
});
