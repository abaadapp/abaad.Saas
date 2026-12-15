import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AgreementPanel, {
    type AgreementState,
} from "@/Pages/Platform/Businesses/partials/AgreementPanel";
import CompanyInvoices from "@/Pages/Platform/Businesses/partials/CompanyInvoices";
import SignupDocuments, {
    type SignupRequest,
} from "@/Components/SignupDocuments";
import "./setup";

/**
 * ملفُّ الشركة يُظهر اتفاقها وفواتيرها:
 *  • المزايا بمصادرها والحدود، ولا اعتمادَ قبل معاينةٍ حيّة.
 *  • الوثيقةُ المبدئيّة: مراجعاتها وعدمُ المطابقة، و«بانتظار» لا تُقرأ إرسالًا، والأرشفةُ الفاشلة تُعاد.
 *  • الفواتير الرسميّة وما صدر بلا مقابل.
 */

const currency = { code: "OMR", symbol: "ر.ع", decimals: 3 } as never;

const AGREEMENT: AgreementState = {
    exists: true,
    version: 3,
    reference_plan: { id: 1, name: "الأساسية" },
    features: [
        {
            key: "pos",
            label: "نقطة البيع",
            hint: "يبيع بها الكاشير",
            open: true,
            sources: ["plan", "grant"],
            setting: "plan",
            plan_gives: true,
            paid_until: "2027-01-01",
        },
        {
            key: "crm",
            label: "العملاء المحتملون",
            hint: null,
            open: false,
            sources: ["custom"],
            setting: "off",
            plan_gives: false,
            paid_until: null,
        },
    ],
    limits: [
        {
            key: "branches",
            label: "الفروع",
            cap: 2,
            used: 1,
            mode: "plan",
            value: null,
            plan_cap: 1,
            extra: 1,
            source: "plan",
        },
    ],
    renewal: {
        cycle: "monthly",
        agreed: null,
        catalog: 4.9,
        next: 4.9,
        addons: [{ name: "فرع إضافي", amount: 2, ends_at: "2027-01-01" }],
        pending_invoice: null,
    },
    agreed: {
        total: 14.9,
        plan_price: 4.9,
        document: { id: 1, number: "QT-P-0001", revision: 1 },
        reason: "اتفاق أوّل",
        mode: "paid",
    },
    history: [
        {
            version: 1,
            source: "signup",
            reason: "عند الإنشاء",
            by: "سعد",
            at: "2026-12-01",
            changes: [],
        },
    ],
};

const doc = (over: Record<string, unknown> = {}) => ({
    id: 1,
    number: "QT-P-0001",
    revision: 1,
    status: "issued",
    is_current: true,
    total: 14.9,
    reason: null,
    issued_at: "2026-12-01",
    valid_until: "2026-12-31",
    url: "https://x.test/q/abc",
    link_open: true,
    pdf_status: "archived",
    pdf_error: null,
    pdf_archived_at: null,
    matches: true,
    approved: true,
    invoice: null,
    lines: [
        {
            type: "plan",
            name: "الباقة الأساسية",
            quantity: 1,
            unit: 4.9,
            total: 4.9,
        },
    ],
    sends: [],
    pdf: "/q/1/pdf",
    send: "/q/1/send",
    archive: "/q/1/archive",
    edit: null,
    ...over,
});

const request = (documents: unknown[]): SignupRequest =>
    ({
        id: 5,
        ref: "R",
        company_name: "شركة النور",
        owner_name: "أحمد",
        phone: "96891234567",
        status: "awaiting_payment",
        approval_status: "approved",
        payment_status: "unpaid",
        document_status: "issued",
        total: 14.9,
        business_id: null,
        crm_lead_id: null,
        cancel_reason: null,
        payment: null,
        settlement: null,
        documents,
    }) as SignupRequest;

let calls: { url: string; method: string; body: any }[] = [];
let answer: (url: string, body: any) => { status: number; data: any };

beforeEach(() => {
    calls = [];
    answer = () => ({ status: 200, data: {} });
    globalThis.fetch = vi.fn(async (url: any, init: any) => {
        const body = init?.body ? JSON.parse(init.body) : undefined;
        calls.push({ url: String(url), method: init?.method, body });
        const r = answer(String(url), body);

        return {
            ok: r.status < 400,
            status: r.status,
            statusText: "",
            json: async () => r.data,
        } as Response;
    }) as never;
});

describe("الاتفاق", () => {
    it("يعرض مصادر المزايا والحدود ولا يعتمد قبل معاينة", async () => {
        const user = userEvent.setup();
        answer = (url) =>
            url.includes("preview")
                ? {
                      status: 200,
                      data: {
                          changes: [
                              {
                                  kind: "feature",
                                  key: "crm",
                                  label: "العملاء المحتملون",
                                  from: "off",
                                  to: "on",
                                  open_before: false,
                                  open_after: true,
                              },
                          ],
                          warnings: ["تحذير: ميزة مدفوعة"],
                          version: 3,
                      },
                  }
                : {
                      status: 200,
                      data: { agreement: { ...AGREEMENT, version: 4 } },
                  };

        render(
            <AgreementPanel
                businessId={7}
                agreement={AGREEMENT}
                currency={currency}
            />,
        );

        expect(screen.getAllByText("من الباقة").length).toBeGreaterThan(0);
        expect(screen.getByText("منحة")).toBeInTheDocument();
        expect(screen.getAllByText("مخصّص").length).toBeGreaterThan(0);
        expect(screen.getByText("الاتفاق الأصلي")).toBeInTheDocument();
        expect(screen.getByText(/لا يُعدَّل من هنا/)).toBeInTheDocument();
        expect(screen.getByText("الفروع")).toBeInTheDocument();
        expect(screen.getByText("1 / 2")).toBeInTheDocument();

        const approve = screen.getByRole("button", { name: "اعتماد التعديل" });
        expect(approve).toBeDisabled();
        expect(
            screen.getByRole("button", { name: "معاينة الأثر" }),
        ).toBeDisabled();

        const crm = document.querySelector(
            '[data-feature="crm"]',
        ) as HTMLElement;
        await user.click(within(crm).getByRole("radio", { name: "مفتوحة" }));
        await user.type(screen.getByLabelText("سبب التعديل *"), "طلب التاجر");
        expect(approve).toBeDisabled(); // لم تُجرَ معاينة

        await user.click(screen.getByRole("button", { name: "معاينة الأثر" }));
        await screen.findByText("تحذير: ميزة مدفوعة");
        // لا يُرسَل إلا ما تغيّر
        expect(calls[0].body.features).toEqual({ crm: "on" });
        expect(calls[0].body.limits).toEqual({});
        expect(approve).toBeEnabled();

        // تغيير ضابطٍ بعد المعاينة يُبطلها
        await user.click(
            within(crm).getByRole("radio", { name: "حسب الباقة" }),
        );
        expect(
            screen.queryByText("تحذير: ميزة مدفوعة"),
        ).not.toBeInTheDocument();
        expect(approve).toBeDisabled();

        await user.click(within(crm).getByRole("radio", { name: "مفتوحة" }));
        await user.click(screen.getByRole("button", { name: "معاينة الأثر" }));
        await waitFor(() => expect(approve).toBeEnabled());
        await user.click(approve);
        await screen.findByText(/اعتُمد التعديل/);
        const put = calls.find((c) => c.method === "PUT")!;
        expect(put.body).toMatchObject({
            features: { crm: "on" },
            reason: "طلب التاجر",
            version: 3,
        });
    });

    it("يعرض خطأ التحقّق بجانب سبب التعديل", async () => {
        const user = userEvent.setup();
        answer = (url) =>
            url.includes("preview")
                ? {
                      status: 200,
                      data: { changes: [], warnings: [], version: 3 },
                  }
                : {
                      status: 422,
                      data: {
                          message: "x",
                          errors: { reason: ["السبب قصير"] },
                      },
                  };
        render(
            <AgreementPanel
                businessId={7}
                agreement={AGREEMENT}
                currency={currency}
            />,
        );
        const crm = document.querySelector(
            '[data-feature="crm"]',
        ) as HTMLElement;
        await user.click(within(crm).getByRole("radio", { name: "مفتوحة" }));
        await user.click(screen.getByRole("button", { name: "معاينة الأثر" }));
        await user.type(
            await screen.findByLabelText("سبب التعديل *"),
            "سببٌ كافٍ",
        );
        await user.click(
            screen.getByRole("button", { name: "اعتماد التعديل" }),
        );
        expect(await screen.findByText("السبب قصير")).toBeInTheDocument();
    });
});

describe("الوثيقة المبدئيّة", () => {
    it("تُظهر المراجعات وعدم المطابقة ولا تعدّ «بانتظار» إرسالًا", async () => {
        const user = userEvent.setup();
        const onChanged = vi.fn();
        answer = () => ({
            status: 200,
            data: {
                send: {
                    state: "queued",
                    message: "قُبل الطلب",
                    manual_url: null,
                },
            },
        });
        render(
            <SignupDocuments
                mode="json"
                onChanged={onChanged}
                requests={[
                    request([
                        doc({
                            id: 2,
                            revision: 2,
                            matches: false,
                            reason: "تغيّر السعر",
                            sends: [
                                {
                                    id: 1,
                                    kind: "link",
                                    status: "queued",
                                    phone: "9689",
                                    error: null,
                                    at: "2026-12-02",
                                    sent_at: null,
                                    delivered_at: null,
                                    read_at: null,
                                },
                            ],
                        }),
                        doc({
                            id: 1,
                            revision: 1,
                            is_current: false,
                            status: "superseded",
                            matches: null,
                            pdf_status: "failed",
                            pdf_error: "تعذّر الحفظ",
                        }),
                    ]),
                ]}
            />,
        );

        expect(screen.getByText("شركة النور")).toBeInTheDocument();
        expect(screen.getByText("الحاليّة")).toBeInTheDocument();
        expect(screen.getByText("مستبدَلة")).toBeInTheDocument();
        expect(
            screen.getByText("لا تطابق الاتفاق الحاليّ — تلزم مراجعة"),
        ).toBeInTheDocument();
        expect(
            screen.getAllByText("بانتظار تأكيد واتساب").length,
        ).toBeGreaterThan(0);
        expect(screen.queryByText("أُرسلت")).not.toBeInTheDocument();
        expect(screen.getByText("تعذّر الحفظ")).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "إعادة الأرشفة" }),
        ).toBeInTheDocument();

        await user.click(
            screen.getByRole("button", { name: "إرسال الرابط عبر واتساب" }),
        );
        await waitFor(() => expect(onChanged).toHaveBeenCalled());
        expect(calls[0].body).toEqual({
            document_id: 2,
            kind: "link",
            language: "ar",
        });
        expect(screen.getByRole("status")).toHaveTextContent(
            "بانتظار تأكيد واتساب",
        );
        expect(screen.getByRole("status")).not.toHaveTextContent("أُرسلت");
    });

    it("يعرض رابط المشاركة اليدويّة حين يتعذّر الإرسال", async () => {
        const user = userEvent.setup();
        answer = () => ({
            status: 200,
            data: {
                send: {
                    state: "unavailable",
                    message: "واتساب غير مفعّل",
                    manual_url: "https://wa.me/1",
                },
            },
        });
        render(<SignupDocuments mode="json" requests={[request([doc()])]} />);
        await user.click(
            screen.getByRole("button", { name: "إرسال ملف PDF عبر واتساب" }),
        );
        const link = await screen.findByRole("link", {
            name: "مشاركة يدويّة عبر واتساب",
        });
        expect(link).toHaveAttribute("href", "https://wa.me/1");
    });

    it("حالةٌ فارغة بلا طلبات", () => {
        render(<SignupDocuments mode="json" requests={[]} />);
        expect(
            screen.getByText("لا توجد طلبات تسجيل أو وثائق مبدئية."),
        ).toBeInTheDocument();
    });
});

describe("فواتير الشركة", () => {
    it("تسرد الفواتير وتعلّم ما صدر بلا مقابل", () => {
        render(
            <CompanyInvoices
                request={null}
                currency={currency}
                invoices={[
                    {
                        id: 1,
                        number: "INV-1",
                        amount: 4.9,
                        status: "مدفوعة",
                        kind: "اشتراك",
                        note: null,
                        date: "2026-12-01",
                        paid_at: null,
                        cycle: "شهر",
                        period: null,
                        free: false,
                        document: { id: 1, number: "QT-P-0001", revision: 1 },
                        pdf: "/inv/1",
                    },
                    {
                        id: 2,
                        number: "INV-2",
                        amount: 0,
                        status: "مدفوعة",
                        kind: "منحة",
                        note: null,
                        date: "2026-12-02",
                        paid_at: null,
                        cycle: null,
                        period: null,
                        free: true,
                        document: null,
                        pdf: "/inv/2",
                    },
                ]}
            />,
        );
        expect(screen.getByText("INV-1")).toBeInTheDocument();
        expect(screen.getByText("INV-2")).toBeInTheDocument();
        expect(screen.getAllByText("بلا مقابل")).toHaveLength(1);
        expect(screen.getByText("QT-P-0001")).toBeInTheDocument();
    });
});
