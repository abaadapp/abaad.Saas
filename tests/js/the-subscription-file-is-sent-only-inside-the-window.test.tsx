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
 *   - فاتورةٌ لم تُسدَّد: زرُّ «إرسال الفاتورة للعميل» مغلقٌ ويقول لماذا، ولا رابطَ نهائيًّا لها؛ والتحميلُ باقٍ.
 *   - الرابطُ الآمن يُلغى ويُعاد إصدارُه من البطاقة، والملغى والمنتهي لا يُنسخان.
 */
const inv = (over: Record<string, unknown> = {}) => ({
    id: 11,
    number: "INV-P-0001",
    amount: "25.000",
    issued_at: "2027-01-08",
    paid: true,
    kind: "first",
    note: null,
    new_paper: true,
    archive: "kept",
    ...over,
});

const state = (over: Record<string, unknown> = {}) => ({
    file: {
        invoice: { ...inv(), url: "/i.pdf" },
        invoices: [
            inv(),
            inv({ id: 12, number: "INV-P-0002", kind: "addon", paid: false }),
        ],
        agreement: {
            number: "AGR-1",
            signer: "سالم الهنائي",
            signer_role: "المالك",
            signed_at: "2027-01-08 10:00",
            url: "/a.pdf",
        },
        own: [],
        addenda: [],
        pending_addendum: null,
        missing: [],
        full_url: "/full.pdf",
        send_url: "/send",
        archive_url: "/archive",
        addendum_url: "/addendum",
        link_revoke_url: "/link/revoke",
        link_reissue_url: "/link/reissue",
    },
    paid: true,
    link: { state: "active", expires_at: "2027-02-07", days: 30 },
    line: true,
    window_open: true,
    blocked: { invoice: null, contract: null, file: null, link: null },
    has: { invoice: true, contract: true, file: true, link: true },
    chat_url: "https://wa.me/96891234567",
    link_url: "https://abaad.test/q/abc",
    sends: [],
    ...over,
});

/** حالةٌ بفاتورةٍ أخرى مختارة — تعيد ما يحتاجه المنتقي والمستند */
const forInvoice = (
    id: number,
    number: string,
    file: Record<string, unknown>,
) => {
    const base = state();

    return {
        ...base,
        file: {
            ...base.file,
            invoice: { ...inv({ id, number }), url: `/i${id}.pdf` },
            ...file,
        },
    };
};

const closed =
    "نافذة محادثة واتساب مع العميل مغلقة (لم يكتب لرقم أبعاد خلال 24 ساعة) — شارك الملفّ أو الرابط يدويًّا.";

describe("ملفّ الاشتراك", () => {
    let fetchMock: ReturnType<typeof vi.fn>;

    const mount = async (first: unknown, ...rest: unknown[]) => {
        const queue = [first, ...rest];
        let last: unknown = first;
        fetchMock = vi.fn().mockImplementation(async () => {
            if (queue.length) last = queue.shift();

            return { ok: true, json: async () => last };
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
                        invoice: "INV-P-0001",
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
            invoice: 11,
        });
        // قبولُ الطلب ليس تسليمًا
        expect(await screen.findByTestId("send-log")).toHaveTextContent(
            "في الطابور — لم يؤكَّد التسليم",
        );
        expect(screen.getByTestId("send-log")).not.toHaveTextContent("وصلت");
        expect(screen.getByTestId("send-log")).toHaveTextContent("INV-P-0001");
    });

    it("outside the window there is no send button, the reason is written and the manual ways are offered", async () => {
        await mount(
            state({
                window_open: false,
                has: { invoice: true, contract: true, file: true, link: true },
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
        // التحميلُ ونسخُ رابط الفاتورة النهائية — ولا إرسال ما لم يُضغط
        expect(
            screen.getByRole("link", { name: /تحميل الفاتورة PDF/ }),
        ).toHaveAttribute("href", "/i.pdf");
        expect(
            screen.getByRole("button", { name: /نسخ رابط الفاتورة النهائية/ }),
        ).toBeInTheDocument();
    });

    it("the copy button copies the final invoice link_url", async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, "clipboard", {
            value: { writeText },
            configurable: true,
        });
        await mount(
            state({
                blocked: {
                    invoice: closed,
                    contract: closed,
                    file: closed,
                    link: closed,
                },
            }),
        );
        await userEvent.click(screen.getByTestId("send-documents-toggle"));
        await userEvent.click(
            screen.getByRole("button", { name: /نسخ رابط الفاتورة النهائية/ }),
        );
        await waitFor(() =>
            expect(writeText).toHaveBeenCalledWith("https://abaad.test/q/abc"),
        );
    });

    it("choosing another invoice refetches with ?invoice= and shows that invoice's own addendum only", async () => {
        await mount(
            state(),
            forInvoice(12, "INV-P-0002", {
                own: [
                    {
                        number: "ADD-9",
                        signed_at: "2027-02-01",
                        url: "/add9.pdf",
                    },
                ],
                addenda: [
                    {
                        number: "ADD-3",
                        signed_at: "2027-01-20",
                        url: "/add3.pdf",
                    },
                ],
            }),
        );
        expect(screen.queryByTestId("subscription-file-addenda")).toBeNull();

        await userEvent.selectOptions(
            screen.getByTestId("invoice-chooser"),
            "12",
        );

        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
        expect(fetchMock.mock.calls[1][0]).toBe("/state?invoice=12");
        const box = await screen.findByTestId("subscription-file-addenda");
        expect(box).toHaveTextContent("ملحق هذه الفاتورة");
        expect(box).toHaveTextContent("ADD-9");
        expect(box).toHaveTextContent("ملاحق أخرى للاتفاقية");
        expect(box).toHaveTextContent("ADD-3");
        expect(screen.getByTestId("final-invoice-pdf")).toHaveAttribute(
            "href",
            "/i12.pdf",
        );
    });

    it("a lost archive shows the retry button, which POSTs archive_url and shows the message", async () => {
        const lost = state();
        lost.file.invoice = {
            ...inv({ archive: "lost" }),
            url: "/i.pdf",
        } as never;
        const fixed = { ...state(), ok: true, message: "حُفظت النسخة من جديد." };
        await mount(lost);
        expect(screen.getByTestId("invoice-archive-state")).toHaveTextContent(
            "الأصل المحفوظ ضاع أو تغيّر",
        );

        fetchMock.mockImplementationOnce(async () => ({
            ok: true,
            json: async () => fixed,
        }));
        await userEvent.click(screen.getByTestId("archive-retry"));

        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
        const [url, init] = fetchMock.mock.calls[1];
        expect(url).toBe("/archive");
        expect(init.method).toBe("POST");
        expect(await screen.findByTestId("archive-notice")).toHaveTextContent(
            "حُفظت النسخة",
        );
        expect(screen.queryByTestId("archive-retry")).toBeNull();
    });

    it("a pending addendum shows its blockers and prepares nothing until pressed", async () => {
        const s = state();
        s.file.pending_addendum = {
            required: true,
            number: null,
            status: "none",
            show_url: null,
            blockers: ["لا بريد للعميل لإرسال الرابط."],
        } as never;
        await mount(s);

        const box = screen.getByTestId("pending-addendum");
        expect(box).toHaveTextContent("ملحق هذه الفاتورة لم يُجهَّز");
        expect(box).toHaveTextContent("لا بريد للعميل لإرسال الرابط.");
        expect(box).toHaveTextContent("شرط التوقيع مفعّل");
        expect(fetchMock).toHaveBeenCalledTimes(1);

        const sentState = state();
        sentState.file.pending_addendum = {
            required: true,
            number: "ADD-5",
            status: "sent",
            show_url: "/add5",
            blockers: [],
        } as never;
        fetchMock.mockImplementationOnce(async () => ({
            ok: true,
            json: async () => ({
                ...sentState,
                number: "ADD-5",
                status: "sent",
                sign_url: "https://abaad.test/sign/xyz",
                show_url: "/add5",
            }),
        }));
        await userEvent.click(screen.getByTestId("pending-addendum-go"));
        expect(fetchMock.mock.calls[1][0]).toBe("/addendum");
        expect(
            await screen.findByTestId("addendum-sign-link"),
        ).toHaveTextContent("https://abaad.test/sign/xyz");
    });

    it("a sent addendum offers a fresh signing link", async () => {
        const s = state();
        s.file.pending_addendum = {
            required: false,
            number: "ADD-5",
            status: "sent",
            show_url: "/add5",
            blockers: [],
        } as never;
        await mount(s);
        expect(screen.getByTestId("pending-addendum")).toHaveTextContent(
            "ADD-5 بانتظار توقيع العميل",
        );
        expect(screen.getByTestId("pending-addendum-go")).toHaveTextContent(
            "رابط توقيع جديد",
        );
    });

    it("a file that lacks its signed agreement is not offered whole and says what is missing", async () => {
        const s = state();
        s.file.agreement = null as never;
        s.file.missing = ["لا اتفاقيةَ موقّعةً لهذه الشركة."] as never;
        s.has = { ...s.has, file: false, contract: false };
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
    it("an unpaid invoice cannot be sent: the button is closed, the reason is written, and the PDF is still there", async () => {
        const unpaid = "الفاتورة INV-P-0002 لم تُسدَّد بعد";
        await mount(
            state({
                paid: false,
                link: { state: "unavailable", expires_at: null, days: 30 },
                link_url: null,
                blocked: { invoice: unpaid, contract: unpaid, file: unpaid, link: unpaid },
                has: { invoice: false, contract: false, file: false, link: false },
            }),
        );

        expect(screen.getByTestId("send-documents-toggle")).toBeDisabled();
        expect(screen.getByTestId("send-after-payment")).toHaveTextContent("بعد تأكيد السداد");
        expect(screen.queryByTestId("send-documents")).toBeNull();
        expect(screen.queryByTestId("send-documents-go")).toBeNull();
        expect(screen.queryByTestId("invoice-link")).toBeNull();
        // المعاينةُ والتحميلُ قبل السداد باقيان
        expect(document.querySelector('a[href="/i.pdf"]')).not.toBeNull();
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("the admin revokes the invoice link and issues a new one from the card", async () => {
        const user = userEvent.setup();
        await mount(
            state(),
            state({
                link_url: null,
                link: { state: "revoked", expires_at: null, days: 30 },
                message: "أُلغي رابطُ الفاتورة — لم يعد يفتحها.",
            }),
            state({ link_url: "https://abaad.test/pi/new", link: { state: "active", expires_at: "2027-03-01", days: 30 } }),
        );

        const box = screen.getByTestId("invoice-link");
        expect(box).toHaveTextContent("2027-02-07");
        await user.click(screen.getByTestId("invoice-link-revoke"));
        await waitFor(() => expect(screen.getByTestId("invoice-link")).toHaveTextContent("ملغى"));
        expect(fetchMock.mock.calls[1][0]).toBe("/link/revoke");
        expect(fetchMock.mock.calls[1][1].method).toBe("POST");
        // الملغى لا يُنسخ ولا يُلغى ثانيةً — يُعاد إصدارُه
        expect(screen.queryByRole("button", { name: /نسخ رابط الفاتورة النهائية/ })).toBeNull();
        expect(screen.queryByTestId("invoice-link-revoke")).toBeNull();

        await user.click(screen.getByTestId("invoice-link-reissue"));
        await waitFor(() => expect(screen.getByTestId("invoice-link")).toHaveTextContent("2027-03-01"));
        expect(fetchMock.mock.calls[2][0]).toBe("/link/reissue");
        expect(screen.getByRole("button", { name: /نسخ رابط الفاتورة النهائية/ })).toBeInTheDocument();
    });

    it("an expired link is shown as expired and only a new one is offered", async () => {
        await mount(state({ link_url: null, link: { state: "expired", expires_at: null, days: 30 } }));

        expect(screen.getByTestId("invoice-link")).toHaveTextContent("انتهت صلاحيته");
        expect(screen.queryByRole("button", { name: /نسخ رابط الفاتورة النهائية/ })).toBeNull();
        expect(screen.getByTestId("invoice-link-reissue")).toBeEnabled();
    });
});
