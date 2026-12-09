import { useRef, useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';

/**
 * «إرسال الفاتورة عبر واتساب» في شاشة الفاتورة — من جهة الشاشة.
 *
 *   - الزرُّ يُرسم للفاتورة الصادرة ولو كان الإرسالُ التلقائيّ غيرَ متاح،
 *     ويقول السببَ بالعربيّة ولا يَعِد بما لم يُعتمد.
 *   - يضغطه فيذهب إلى بابه المسمّى، ويُعطَّل أثناء الطلب فلا يُضغط مرّتين.
 *   - وآخرُ إرسالٍ يُقرأ من السجلّ: «في الانتظار» لا «أُرسلت».
 *   - و«ذكّره بواتسابك» باقٍ بحاله.
 *
 * والخادمُ يحرس ما يقع (`AnInvoiceIsSentOnWhatsAppFromItsScreenTest`).
 */

const sent: { url: string; payload: Record<string, unknown> }[] = [];
const state = { processing: false };

vi.mock('@inertiajs/react', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@inertiajs/react');

    const useForm = (initial: Record<string, unknown>) => {
        const [data, setData] = useState(initial);
        const shape = useRef<(d: Record<string, unknown>) => Record<string, unknown>>((d) => d);
        const send = (url: string) => {
            sent.push({ url, payload: shape.current({ ...data }) });
        };

        return {
            data,
            errors: {},
            processing: state.processing,
            setData: (key: unknown, value?: unknown) =>
                setData((d) =>
                    typeof key === 'function'
                        ? (key as (d: Record<string, unknown>) => Record<string, unknown>)(d)
                        : typeof key === 'string'
                          ? { ...d, [key]: value }
                          : { ...d, ...(key as Record<string, unknown>) },
                ),
            transform: (fn: (d: Record<string, unknown>) => Record<string, unknown>) => {
                shape.current = fn;
            },
            post: send,
            put: send,
            reset: () => setData(initial),
            clearErrors: () => {},
            setError: () => {},
        };
    };

    return {
        ...actual,
        usePage: () => ({ props: pageProps, url: '/', component: 'Test' }),
        router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), delete: vi.fn(), reload: vi.fn(), on: vi.fn() },
        Head: () => null,
        useForm,
    };
});

vi.mock('@/Layouts/AdminLayout', () => ({
    default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/Components/PaperFrame', () => ({ default: () => null }));

/* قائمةُ Radix لا تُفتح في jsdom — فتقوم مقامها قائمةٌ أصليّة بالخيارات نفسِها */
vi.mock('@/Components/Field', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@/Components/Field');

    return {
        ...actual,
        Select: ({ id, value, onChange, options, placeholder }: {
            id: string; value: string; placeholder?: string;
            onChange: (e: { target: { value: string } }) => void;
            options: { value: string; label: string }[];
        }) => (
            <select data-testid={`${id}-input`} value={value} onChange={(e) => onChange({ target: { value: e.target.value } })}>
                <option value="">{placeholder}</option>
                {options.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                ))}
            </select>
        ),
    };
});

const Show = (await import('@/Pages/Admin/CustomerInvoices/Show')).default;

const invoice = {
    id: 3, number: 'CINV-000003', customer: 'شركة الشهر', customer_id: 7, status: 'صادرة', state: 'صادرة',
    issued_at: '2026-11-01', due_at: null, total: 200, paid: 0, outstanding: 200, days_overdue: 0,
    po_number: null, contract_number: null, external_reference: null, department: null, cost_center: null, attention_to: null,
    subtotal: 200, discount_total: 0, tax_total: 0, notes: null, internal_notes: null, may_read_attachments: false,
    attachments: [], orders: ['INV-000001', 'INV-000002'], cancellation_reason: null,
    items: [{ description: 'باقة', quantity: 20, unit_price: 10, discount: 0, tax_rate: 0, line_total: 200 }],
    payments: [], credit_notes: [] as unknown[],
    link_orders: [
        { id: 11, number: 'INV-000001', room: 80, room_tax: 0 },
        { id: 12, number: 'INV-000002', room: 120, room_tax: 0 },
    ],
};

const may = { issue: true, cancel: true, credit_note: true, credit_note_link: true, pay: false, payment_link: false };

const showPage = (over: Record<string, unknown> = {}) => {
    Object.assign(pageProps, {
        invoice, may, bank_accounts: [], methods: ['نقدي'], bank_methods: [], paper: { html: '', size: 'A4' },
        paymentLinks: { ready: false, can: false, can_cancel: false, settings_url: null, links: [] },
        paymentLinkFailure: null, preparation: null,
        ...over,
    });
    render(<Show />);

    return userEvent.setup();
};

beforeAll(() => {
    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ html: '' }))) as never;
});

beforeEach(() => {
    sent.length = 0;
    for (const k of Object.keys(pageProps)) delete (pageProps as Record<string, unknown>)[k];
    Object.assign(pageProps, {
        translations: {}, context: { currency: { code: 'OMR', symbol: 'ر.ع', decimals: 3 } },
        auth: { abilities: [], mayActions: [] }, flash: { toast: null, status: null }, errors: {},
    });
});

describe('إرسال الفاتورة عبر واتساب', () => {
    const ready = { available: true, reason: null, last: null };

    it('يُرسم الزرُّ ويرسل إلى بابه المسمّى', async () => {
        const user = showPage({ whatsappSend: ready });

        await user.click(screen.getByTestId('send-invoice-whatsapp'));

        expect(sent.map((s) => s.url)).toEqual(['/admin/customer-invoices/3/whatsapp-send']);
        expect(screen.queryByTestId('whatsapp-send-note')).toBeNull();
    });

    it('غيرُ متاحٍ: الزرُّ باقٍ والسببُ مكتوبٌ والمشاركةُ اليدويّة مذكورة', () => {
        showPage({ whatsappSend: { available: false, reason: 'قالبُ «إرسال الفاتورة» غير معتمَدٍ عند واتساب بعد.', last: null } });

        expect(screen.getByTestId('send-invoice-whatsapp')).toBeEnabled();
        expect(screen.getByTestId('whatsapp-send-unavailable')).toHaveTextContent('غير معتمَدٍ عند واتساب');
        expect(screen.getByTestId('whatsapp-send-unavailable')).toHaveTextContent('المشاركة اليدوية');
    });

    it('يُعطَّل والطلبُ في الطريق فلا ضغطةَ ثانية', () => {
        state.processing = true;
        showPage({ whatsappSend: ready });

        expect(screen.getByTestId('send-invoice-whatsapp')).toBeDisabled();
        state.processing = false;
    });

    it('الحالُ من السجلّ كما كُتبت — لا «أُرسلت» لما في الانتظار', () => {
        showPage({ whatsappSend: { ...ready, last: { status: 'queued', label: 'في الانتظار', at: '2026-12-08 10:00', reason: null } } });

        const note = screen.getByTestId('whatsapp-send-last');
        expect(note).toHaveTextContent('في الانتظار');
        expect(note).not.toHaveTextContent('أُرسلت');
    });

    it('ومسودّةٌ بلا لوحةٍ لا زرَّ لها، و«ذكّره بواتسابك» باقٍ لصادرةٍ عليها دَين', () => {
        showPage({ whatsappSend: null });
        expect(screen.queryByTestId('send-invoice-whatsapp')).toBeNull();
        expect(screen.getByRole('button', { name: /ذكّره بواتسابك/ })).toBeInTheDocument();
    });
});
