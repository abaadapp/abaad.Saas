import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import SubscriptionFileCard from "@/Components/SubscriptionFileCard";
import { pageProps } from "./setup";

/**
 * بطاقةُ «ملفّ الاشتراك» — التحميلُ والإرسالُ باختيار المدير.
 *
 * ما يُحفظ وما يُضمّ وما يُرسل يحرسه PHP (`TheSubscriptionFileIsKeptWholeAndSentOnlyWhenAskedTest`). وهنا الشاشة:
 *   - داخلَ النافذة زرُّ إرسالٍ من رقم أبعاد، و«الفاتورة والاتفاقية معًا» تُرسل نوعَين.
 *   - خارجَها لا زرَّ إرسال: السببُ مكتوبٌ وتُعرض المشاركةُ اليدويّة (تحميل، فتح المحادثة).
 *   - «في الطابور» لا تُعرض على أنّها وصلت.
 *   - ملفٌّ ينقصه أصلٌ لا يُحمَّل كاملًا ويقول ما ينقصه.
 */
const state = (over: Record<string, unknown> = {}) => ({
    file: {
        invoice: {
            number: "INV-P-0001",
            paid: true,
            archived: true,
            url: "/i.pdf",
        },
        agreement: {
            number: "AGR-1",
            signer: "سالم الهنائي",
            signer_role: "المالك",
            signed_at: "2027-01-08 10:00",
            url: "/a.pdf",
        },
        addenda: [],
        missing: [],
        full_url: "/full.pdf",
        send_url: "/send",
    },
    line: true,
    window_open: true,
    blocked: { invoice: null, contract: null, file: null, link: null },
    chat_url: "https://wa.me/96891234567",
    link_url: "https://abaad.test/q/abc",
    sends: [],
    ...over,
});

const closed =
    "نافذة محادثة واتساب مع العميل مغلقة (لم يكتب لرقم أبعاد خلال 24 ساعة) — شارك الملفّ أو الرابط يدويًّا.";

describe("ملفّ الاشتراك", () => {
    let fetchMock: ReturnType<typeof vi.fn>;

    const mount = async (first: unknown, second?: unknown) => {
        fetchMock = vi
            .fn()
            .mockResolvedValueOnce({ ok: true, json: async () => first })
            .mockResolvedValueOnce({
                ok: true,
                json: async () => second ?? first,
            });
        vi.stubGlobal("fetch", fetchMock);
        render(<SubscriptionFileCard stateUrl="/state" />);
        await screen.findByTestId("subscription-file");
    };

    beforeEach(() => {
        Object.assign(pageProps, { locale: "ar", csrf: "x", flash: {} });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("inside the window the admin picks invoice and agreement and both kinds are posted", async () => {
        await mount(
            state(),
            state({
                sends: [
                    {
                        id: 1,
                        kind: "invoice",
                        status: "queued",
                        error: null,
                        at: "2027-01-08 10:05",
                    },
                ],
            }),
        );
        expect(screen.getByTestId("subscription-file-full")).toHaveAttribute(
            "href",
            "/full.pdf",
        );
        expect(screen.getByTestId("invoice-archive-state")).toHaveTextContent(
            "محفوظة بأصلها",
        );

        await userEvent.click(screen.getByTestId("send-documents-toggle"));
        await userEvent.click(screen.getByTestId("send-choice-both"));
        await userEvent.click(screen.getByTestId("send-documents-go"));

        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
        const [url, init] = fetchMock.mock.calls[1];
        expect(url).toBe("/send");
        expect(JSON.parse(init.body)).toEqual({
            kinds: ["invoice", "contract"],
        });
        // قبولُ الطلب ليس تسليمًا
        expect(await screen.findByTestId("send-log")).toHaveTextContent(
            "في الطابور — لم يؤكَّد التسليم",
        );
        expect(screen.getByTestId("send-log")).not.toHaveTextContent("وصلت");
    });

    it("outside the window there is no send button, the reason is written and the manual ways are offered", async () => {
        await mount(
            state({
                window_open: false,
                blocked: {
                    invoice: closed,
                    contract: closed,
                    file: closed,
                    link: closed,
                },
            }),
        );

        await userEvent.click(screen.getByTestId("send-documents-toggle"));

        expect(screen.queryByTestId("send-documents-go")).toBeNull();
        expect(screen.getByTestId("send-manual")).toHaveTextContent(
            "نافذة محادثة واتساب مع العميل مغلقة",
        );
        expect(screen.getByTestId("send-manual")).toHaveTextContent(
            "المشاركة اليدوية لا تُسجَّل إرسالًا",
        );
        expect(screen.getByTestId("open-chat")).toHaveAttribute(
            "href",
            "https://wa.me/96891234567",
        );
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("a file that lacks its signed agreement is not offered whole and says what is missing", async () => {
        const s = state();
        s.file.agreement = null as never;
        s.file.missing = ["لا اتفاقيةَ موقّعةً لهذه الشركة."] as never;
        await mount(s);

        expect(screen.getByTestId("subscription-file-full")).toBeDisabled();
        expect(
            screen.getByTestId("subscription-file-missing"),
        ).toHaveTextContent("لا اتفاقيةَ موقّعةً");
        expect(screen.getByTestId("final-invoice-pdf")).toHaveAttribute(
            "href",
            "/i.pdf",
        );
    });
});
