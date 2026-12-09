import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { pageProps } from "./setup";

/**
 * موظّفُ مبيعات المنصّة يردّ نصًّا يكتبه — لا مرفقَ ولا مساعدَ ولا حكمَ عليه.
 *
 * الخادمُ يردّ المرفقَ والمساعدَ منه على أيّ حال
 * (`PlatformSalesRepliesFromTheSalesLineTest`)؛ والحارسُ هنا أنّ الشاشةَ
 * ترسم له المُحرِّرَ نصًّا وإرسالًا فقط، وأنّ ما يُرسل يقصد بابَ الردّ وحدَه
 * بالنصّ وحدَه.
 */
const posted: { url: string; data: Record<string, unknown> }[] = [];

vi.mock("@inertiajs/react", async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>("@inertiajs/react");

    const useForm = (initial: Record<string, unknown>) => {
        const [data, setData] = useState(initial);

        return {
            data,
            errors: {},
            processing: false,
            setData: (key: unknown, value?: unknown) =>
                setData((d) =>
                    typeof key === "string"
                        ? { ...d, [key]: value }
                        : { ...d, ...(key as Record<string, unknown>) },
                ),
            transform: () => {},
            post: (url: string) => posted.push({ url, data }),
            put: () => {},
            reset: () => setData(initial),
            clearErrors: () => {},
        };
    };

    return {
        ...actual,
        usePage: () => ({ props: pageProps, url: "/", component: "Test" }),
        router: {
            visit: vi.fn(),
            get: vi.fn(),
            post: vi.fn(),
            put: vi.fn(),
            patch: vi.fn(),
            delete: vi.fn(),
            reload: vi.fn(),
            on: vi.fn(() => () => {}),
        },
        Head: () => null,
        useForm,
    };
});

const { default: CrmConversations } =
    await import("@/Pages/Platform/Crm/Conversations");

const shell = (crmOnly: boolean) => {
    const base = globalThis.route as unknown as (...a: unknown[]) => string;
    globalThis.route = ((...a: unknown[]) =>
        a.length
            ? base(...a)
            : { current: () => "super-admin.crm.conversations" }) as never;

    Object.assign(pageProps, {
        auth: {
            abilities: [],
            mayActions: [],
            isEmployee: false,
            user: crmOnly
                ? {
                      name: "مريم",
                      avatar: null,
                      roleLabel: "مبيعات المنصة",
                      role: "platform_sales",
                      businessId: null,
                      crmOnly: true,
                  }
                : {
                      name: "سالم",
                      avatar: null,
                      roleLabel: "مدير المنصة",
                      role: "super_admin",
                      businessId: null,
                  },
        },
        context: null,
        notifications: null,
        supportBadge: 0,
        crmBadge: 0,
        reportPages: [],
        locale: "ar",
        csrf: "x",
        flash: {},
    });
};

const crmProps = (blockedReason: string | null = null) => ({
    conversations: [],
    pagination: {
        current_page: 1,
        last_page: 1,
        from: null,
        to: null,
        total: 0,
        prev_page_url: null,
        next_page_url: null,
    },
    filters: {},
    counts: {},
    stages: [],
    staff: [],
    active: {
        id: 9,
        name: "عميل",
        businessName: null,
        phone: "96891234567",
        phoneNormalized: "96891234567",
        wilayat: null,
        branchesCount: null,
        currentSystem: null,
        stage: "new",
        stageLabel: "جديد",
        stageTone: "info",
        sourceLabel: "واتساب",
        assignee: null,
        assigneeId: null,
        plan: null,
        firstContactAt: null,
        lastContactAt: null,
        nextFollowUpAt: null,
        notesSummary: null,
        url: "/lead/9",
        business: null,
        windowOpen: blockedReason === null,
        windowEndsAt: blockedReason === null ? "2026-09-22T10:00:00Z" : null,
        blockedReason,
    },
    messages: [
        {
            id: 1,
            direction: "in" as const,
            body: "كم السعر؟",
            sender: null,
            at: "10:00",
            delivery: null,
            deliveryLabel: null,
            deliveryError: null,
            mediaType: null,
            files: [],
        },
    ],
    signals: null,
    assistant: { available: true, reason: null },
    line: { connected: true, number: "968" },
    maxFiles: 3,
    maxKb: 5120,
    extensions: ["png"],
    suggestion: { text: "الباقة 12 ريالًا", model: "m" },
});

describe("موظّفُ مبيعات المنصّة في محادثات CRM", () => {
    it("يُرسم له المُحرِّرُ نصًّا وإرسالًا — بلا مرفقٍ ولا مساعدٍ ولا حكم", () => {
        shell(true);
        Object.assign(pageProps, crmProps());
        render(<CrmConversations />);

        expect(
            screen.getByPlaceholderText("اكتب رسالتك..."),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "إرسال" }),
        ).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "إرفاق ملف" })).toBeNull();
        expect(
            screen.queryByRole("button", { name: /اقتراح رد|إعادة إنشاء/ }),
        ).toBeNull();
        expect(
            screen.queryByRole("button", { name: "استخدام الرد" }),
        ).toBeNull();
        expect(screen.queryByRole("button", { name: "مناسب" })).toBeNull();
        expect(screen.queryByRole("button", { name: "غير مناسب" })).toBeNull();
        expect(screen.queryByText("مساعد أبعاد الذكي")).toBeNull();
    });

    it("وما يكتبه يقصد بابَ الردّ وحدَه — بالنصّ وحدَه", () => {
        posted.length = 0;
        shell(true);
        Object.assign(pageProps, crmProps());
        render(<CrmConversations />);

        fireEvent.change(screen.getByPlaceholderText("اكتب رسالتك..."), {
            target: { value: "أهلًا بك" },
        });
        fireEvent.click(screen.getByRole("button", { name: "إرسال" }));

        expect(posted).toHaveLength(1);
        expect(posted[0].url).toContain("super-admin.crm.conversations.reply");
        expect(posted[0].data).toEqual({ body: "أهلًا بك" });
    });

    it("والسببُ يُقال قبل الكتابة: نافذةٌ مغلقة تحجب مُحرِّرَه", () => {
        shell(true);
        Object.assign(pageProps, crmProps("نافذة واتساب مغلقة"));
        render(<CrmConversations />);

        expect(screen.queryByPlaceholderText("اكتب رسالتك...")).toBeNull();
        expect(screen.getByText("نافذة واتساب مغلقة")).toBeInTheDocument();
    });

    it("ومدير المنصّة على حاله: المرفقُ والمساعد", () => {
        shell(false);
        Object.assign(pageProps, crmProps());
        render(<CrmConversations />);

        expect(
            screen.getByRole("button", { name: "إرفاق ملف" }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "استخدام الرد" }),
        ).toBeInTheDocument();
    });
});
