import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { pageProps } from "./setup";

/**
 * معالجُ طلب التسجيل يقول الحالةَ كما هي:
 *  • تكاملٌ بلا سعرٍ معتمدٍ لا يدخل المسوّدة إلا بسعرٍ متّفقٍ عليه.
 *  • رسومُ التأسيس والاستخدام لكلّ إضافةٍ تدخل الحمولة.
 *  • «في الطابور» ليست نجاحًا.
 *  • الوثيقة التي تغيّر الاتفاقُ بعدها تُنبَّه ويُطلب سببُ المراجعة.
 *  • الزائدُ في السداد يُؤكَّد قبل التسجيل، والاتفاقُ بلا مقابلٍ لا يطلب سدادًا.
 *  • دورةٌ مدفوعةٌ بعد المنحة تُظهر اختيار المدّة.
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

const QUOTE = {
    mode: "paid",
    cycle: "monthly",
    plan: { id: 1, name: "الباقة الأساسية" },
    lines: [],
    subtotal: 4.9,
    discount: { type: null, value: null, amount: 0 },
    tax: { rate: 0, amount: 0, applicable: false },
    total: 4.9,
    renewal: 4.9,
    limits: [],
    features: [],
    usage: [],
    renewal_breakdown: null,
};

const DOC = {
    id: 3,
    number: "QT-P-0001",
    revision: 1,
    status: "issued",
    is_current: true,
    total: 4.9,
    reason: null,
    issued_at: "2026-12-15T10:00:00Z",
    valid_until: "2026-12-30",
    url: "https://x.test/q/abc",
    link_open: true,
    pdf_status: "archived",
    pdf_error: null,
    matches: true,
    approved: false,
    sends: [],
    pdf: "/pdf/3",
};

const DETAIL = {
    id: 9,
    ref: "01HZZZZZZZZZZZZZZZZZABCDEF",
    payload: {},
    status: "awaiting_approval",
    approval_status: "pending",
    payment_status: "unpaid",
    document_status: "issued",
    send_status: "none",
    total: "4.900",
    paid_amount: null,
    business_id: null,
    cancel_reason: null,
    document: DOC,
    revisions: [DOC],
    sends: [],
    attachments: [],
    phone_matches: null,
    send_ready: { link: null, pdf: null },
};

const PAYLOAD = {
    business: { name: "محل", type: "محل ورود", sector_id: "1" },
    owner: { name: "س", phone: "91234567", login_username: "u" },
    subscription: { mode: "paid", plan_id: "1", cycle: "monthly" },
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
                eligible: [],
            },
        ],
    },
};

const CATALOG = {
    features: [],
    limits: [],
    addons: [
        {
            id: 7,
            kind: "integration",
            technical: "live",
            sellable: true,
            name: "واتساب API",
            capability: "whatsapp_api",
            pricing: "quote",
            for_sale: false,
            needs_price: true,
            plan_ids: [],
            included_plan_ids: [],
            counted: false,
            prices: null,
        },
    ],
};

function mount(draft: any) {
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
            ? { status: 200, data: { quote: QUOTE } }
            : { status: 200, data: DETAIL };
    globalThis.fetch = vi.fn(async (url: any, init: any) => {
        let body: any = null;
        try {
            body = init?.body ? JSON.parse(init.body) : null;
        } catch {
            body = init?.body ?? null;
        }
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

const lastQuote = () =>
    [...calls].reverse().find((c) => c.url.includes("quote"))?.body?.payload;

describe("معالج طلب التسجيل — الحالاتُ بصدق", () => {
    it("تكاملٌ بلا سعرٍ معتمدٍ لا يدخل الحمولة إلا بسعرٍ متّفقٍ عليه", async () => {
        mount({ ...DETAIL, payload: PAYLOAD });
        const user = userEvent.setup();
        render(<Wizard />);

        await user.click(screen.getAllByRole("tab")[3]);
        expect(
            await screen.findByTestId("standalone-addons"),
        ).toBeInTheDocument();

        const box = within7().getByRole("checkbox");
        await user.click(box);
        // ظهر حقلُ السعر لكن الحمولة بلا إضافة
        const price = await screen.findByTestId("addon-7-price");
        await new Promise((r) => setTimeout(r, 450));
        expect(lastQuote()?.addons ?? []).toHaveLength(0);

        await user.type(price, "12.5");
        await waitFor(() =>
            expect(lastQuote()?.addons?.[0]).toMatchObject({
                addon_id: 7,
                unit_price: "12.5",
            }),
        );

        // رسومُ التأسيس والاستخدام ووحدتُه تدخل الحمولة
        await user.type(screen.getByTestId("addon-7-setup"), "20");
        await user.type(screen.getByTestId("addon-7-usage"), "0.02");
        await user.type(screen.getByTestId("addon-7-unit"), "لكل رسالة");
        await waitFor(() =>
            expect(lastQuote()?.addons?.[0]).toMatchObject({
                setup_fee: "20",
                usage_fee: "0.02",
                usage_unit: "لكل رسالة",
            }),
        );
    });

    it("«في الطابور» ليست نجاحًا", async () => {
        mount({ ...DETAIL, payload: PAYLOAD });
        const user = userEvent.setup();
        answer = (url) =>
            url.includes("quote")
                ? { status: 200, data: { quote: QUOTE } }
                : url.includes(".send")
                  ? {
                        status: 200,
                        data: {
                            ...DETAIL,
                            send: {
                                state: "queued",
                                message: "تم",
                                manual_url: null,
                            },
                        },
                    }
                  : { status: 200, data: DETAIL };
        render(<Wizard />);

        await user.click(screen.getAllByRole("tab")[6]);
        await user.click(
            await screen.findByRole("button", {
                name: /إرسال الرابط عبر واتساب/,
            }),
        );

        const box = await screen.findByTestId("last-send");
        expect(box).toHaveAttribute("data-state", "queued");
        expect(box).toHaveTextContent(
            "وُضعت في طابور الإرسال — بانتظار تأكيد واتساب",
        );
        expect(box.className).not.toMatch(/f0fdf4/);
        const send = calls.find((c) => c.url.includes(".send"))!;
        expect(send.body).toMatchObject({ kind: "link" });
    });

    it("وثيقةٌ تغيّر الاتفاقُ بعدها: تنبيهٌ ولا مراجعةَ بلا سبب", async () => {
        mount({
            ...DETAIL,
            payload: PAYLOAD,
            document_status: "outdated",
            document: { ...DOC, matches: false },
        });
        const user = userEvent.setup();
        render(<Wizard />);

        await user.click(screen.getAllByRole("tab")[6]);
        expect(await screen.findByTestId("outdated-warning")).toHaveTextContent(
            "الاعتمادُ السابق سقط",
        );
        const issue = screen.getByRole("button", {
            name: /إصدار مراجعة جديدة/,
        });
        await waitFor(() => expect(issue).toBeDisabled());
        await user.type(
            screen.getByPlaceholderText(/أُضيفت رسوم تأسيس/),
            "تغيّر السعر",
        );
        await waitFor(() => expect(issue).toBeEnabled());
    });

    it("سدادٌ زائدٌ يُؤكَّد ثم يُعاد بقبول الزائد", async () => {
        mount({
            ...DETAIL,
            payload: PAYLOAD,
            status: "awaiting_payment",
            approval_status: "approved",
        });
        const user = userEvent.setup();
        let n = 0;
        answer = (url) =>
            url.includes("quote")
                ? { status: 200, data: { quote: QUOTE } }
                : url.includes(".payment")
                  ? ++n === 1
                      ? {
                            status: 422,
                            data: {
                                message: "المبلغ أكبر من المستحق",
                                errors: { amount: ["المبلغ أكبر من المستحق"] },
                            },
                        }
                      : {
                            status: 200,
                            data: {
                                ...DETAIL,
                                payment_status: "paid",
                                status: "ready",
                            },
                        }
                  : { status: 200, data: DETAIL };
        render(<Wizard />);

        await user.click(screen.getAllByRole("tab")[6]);
        const amount = await screen.findByPlaceholderText("4.900");
        await user.type(amount, "9");
        await user.click(screen.getByRole("button", { name: "تسجيل السداد" }));

        const ack = await screen.findByRole("checkbox", {
            name: /أؤكّد تسجيل الزائد مستحقًّا للردّ/,
        });
        expect(
            screen.getAllByText("المبلغ أكبر من المستحق").length,
        ).toBeGreaterThan(0);
        // ولم يُنقل المعالجُ عن الخطوة
        expect(screen.getByTestId("step-invoice")).toBeInTheDocument();
        await user.click(ack);
        await user.click(screen.getByRole("button", { name: "تسجيل السداد" }));

        await waitFor(() =>
            expect(
                calls.filter((c) => c.url.includes(".payment")),
            ).toHaveLength(2),
        );
        const second = calls.filter((c) => c.url.includes(".payment"))[1];
        expect(second.body.accept_overpayment).toBe(true);
        expect(
            calls.filter((c) => c.url.includes(".payment"))[0].body
                .accept_overpayment,
        ).toBeUndefined();
    });

    it("اتفاقٌ بلا مقابل لا يطلب سدادًا", async () => {
        mount({
            ...DETAIL,
            payload: PAYLOAD,
            status: "ready",
            payment_status: "waived",
            approval_status: "approved",
            total: "0.000",
        });
        const user = userEvent.setup();
        render(<Wizard />);

        await user.click(screen.getAllByRole("tab")[6]);
        expect(await screen.findByTestId("payment-waived")).toHaveTextContent(
            "لا مبلغَ مستحقّ",
        );
        expect(
            screen.queryByRole("button", { name: "تسجيل السداد" }),
        ).toBeNull();
    });

    it("دورةٌ مدفوعةٌ بعد المنحة تُظهر اختيار المدّة", async () => {
        mount({
            ...DETAIL,
            payload: {
                ...PAYLOAD,
                subscription: {
                    mode: "grant",
                    plan_id: "1",
                    grant_until: "2027-01-01",
                    grant_reason: "منحة تجريبية",
                },
            },
        });
        const user = userEvent.setup();
        render(<Wizard />);

        await user.click(screen.getAllByRole("tab")[2]);
        const step = await screen.findByTestId("step-plan");
        expect(step).not.toHaveTextContent("مدّة الاشتراك");
        await user.click(
            screen.getByRole("switch", { name: /تتبع المنحةَ دورةٌ مدفوعة/ }),
        );
        expect(await screen.findByTestId("step-plan")).toHaveTextContent(
            "مدّة الاشتراك",
        );
        await user.click(screen.getAllByRole("tab")[3]);
        await waitFor(() =>
            expect(lastQuote()?.subscription?.grant_paid_cycle).toBe(true),
        );
    });
});

function within7() {
    const box = screen.getByTestId("addon-7");
    return {
        getByRole: (r: string) =>
            box.querySelector(`input[type=${r}]`) as HTMLInputElement &
                HTMLElement,
    } as unknown as { getByRole: (r: string) => HTMLElement };
}
void fireEvent;
