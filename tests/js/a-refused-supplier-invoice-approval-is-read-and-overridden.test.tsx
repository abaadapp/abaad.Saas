import { useRef, useState } from 'react';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';

/** ما أرسله `router.post` وما أرسلته نماذجُ الصفحة بعد `transform` */
const routed: { url: string; data: unknown; opts: { onError?: (e: Record<string, string>) => void } }[] = [];
const posted: { url: string; data: Record<string, unknown> }[] = [];

vi.mock('@inertiajs/react', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@inertiajs/react');

    const useForm = (initial: Record<string, unknown>) => {
        const [data, setState] = useState(initial);
        const shape = useRef<((d: Record<string, unknown>) => Record<string, unknown>) | null>(null);
        const setData = (key: unknown, value?: unknown) =>
            setState((d) => (typeof key === 'object' ? (key as Record<string, unknown>) : { ...d, [key as string]: value }));

        return {
            data,
            errors: {} as Record<string, string>,
            processing: false,
            setData,
            post: (url: string) => posted.push({ url, data: shape.current ? shape.current(data) : data }),
            reset: () => {},
            clearErrors: () => {},
            transform: (fn: (d: Record<string, unknown>) => Record<string, unknown>) => {
                shape.current = fn;
            },
        };
    };

    return {
        ...actual,
        usePage: () => ({ props: pageProps, url: '/', component: 'Test' }),
        Head: () => null,
        router: { post: (url: string, data: unknown, opts: never) => routed.push({ url, data, opts }), get: () => {} },
        useForm,
    };
});

vi.mock('@/Layouts/AdminLayout', () => ({
    default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const props = pageProps as Record<string, unknown>;

const InvoiceShow = (await import('@/Pages/Admin/Purchases/InvoiceShow')).default;

/**
 * اعتمادُ سندٍ لا يطابق أمره — يرفضه الخادمُ بقول السبب، فتقرؤه الصفحة وتكتب سببَ التجاوز.
 *
 * كان الرفضُ صامتًا: الزرُّ يُضغط ولا يُقال شيء، ولا خانةَ لسبب التجاوز.
 */
const REFUSAL = 'السند لا يطابق أمره: لا استلام معتمَد — اكتب سبب التجاوز إن أردت اعتماده.';

const invoice = {
    id: 9, reference: 'S-2001', supplier: 'ورد الخليج', supplier_id: 1, issued_at: '2027-02-10', due_at: null,
    subtotal: 300, tax: 0, total: 300, paid: 0, outstanding: 300, status: 'غير مدفوع',
    approval_status: 'بانتظار الاعتماد', match_status: 'ممنوع', match_notes: ['لا استلام معتمَد'],
    override_reason: null, rejection_reason: null, overdue: false, notes: null, submitted_by: 'محاسب',
    approved_at: null, approved_by: null, rejected_at: null, rejected_by: null, has_attachment: false,
    attachment: null, attachment_name: null,
};

beforeEach(() => {
    routed.length = 0;
    posted.length = 0;
    Object.assign(pageProps, {
        translations: {},
        invoice,
        payments: [],
        order: null,
        paper: { html: '<p>x</p>', size: 'A4', url: '/p' },
        can: { approve: true, reject: true, pay: true },
        today: '2027-02-10',
        saudPurchases: undefined,
        errors: {},
    });
});

describe('رفضُ اعتماد سندٍ لا يطابق أمره', () => {
    it('يُقرأ الرفضُ وتظهر خانةُ سبب التجاوز ويُرسَل السبب', async () => {
        const user = userEvent.setup();
        render(<InvoiceShow />);

        // قبل الرفض: لا حوار ولا خانة، والضغطةُ تُرسل الاعتماد كما كانت
        expect(screen.queryByRole('dialog')).toBeNull();
        await user.click(screen.getByRole('button', { name: /اعتماد السند/ }));
        expect(routed).toHaveLength(1);

        // الخادمُ يرفض: يُفتح الحوارُ بالرسالة والخانة
        props.errors = { approve: REFUSAL };
        act(() => routed[0].opts.onError?.({ approve: REFUSAL }));

        const dialog = await screen.findByRole('dialog');
        expect(within(dialog).getByText(REFUSAL)).toBeInTheDocument();

        await user.type(within(dialog).getByRole('textbox'), 'وافقتُ هاتفيًّا');
        await user.click(within(dialog).getByRole('button', { name: /اعتماد السند/ }));

        expect(posted.at(-1)?.url).toBe('/admin.purchases.invoices.approve/9');
        expect(posted.at(-1)?.data).toEqual({ override_reason: 'وافقتُ هاتفيًّا' });
    });

    it('وفي متجر سعود: الحوارُ القائم يعرض الرفضَ ويُرسل السببَ مع بنكه', async () => {
        props.saudPurchases = { banks: [{ value: '1', label: 'بنك مسقط', primary: true }], bank_account_id: null, payments: [], category: 'x' };
        props.errors = { approve: REFUSAL };
        const user = userEvent.setup();
        render(<InvoiceShow />);

        await user.click(screen.getByRole('button', { name: /اعتماد السند/ }));
        const dialog = await screen.findByRole('dialog');
        expect(within(dialog).getByText(REFUSAL)).toBeInTheDocument();

        await user.type(within(dialog).getByPlaceholderText('مثال: وافقتُ على رفع السعر هاتفيًّا'), 'سبب');
        await user.click(within(dialog).getByRole('button', { name: /اعتماد السند/ }));

        expect(posted.at(-1)?.data).toMatchObject({ override_reason: 'سبب', pay_now: false });
    });
});
