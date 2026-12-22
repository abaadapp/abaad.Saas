import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';

vi.mock('@inertiajs/react', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@inertiajs/react');

    return {
        ...actual,
        usePage: () => ({ props: pageProps, url: '/', component: 'Test' }),
        router: { reload: vi.fn(), get: vi.fn(), post: vi.fn(), delete: vi.fn(), visit: vi.fn(), on: vi.fn(() => () => {}) },
        Head: () => null,
        useForm: (initial: Record<string, unknown>) => ({
            data: initial, errors: {}, processing: false, setData: () => {}, post: () => {}, put: () => {}, delete: () => {},
            reset: () => {}, clearErrors: () => {}, transform: () => {},
        }),
    };
});

vi.mock('@/Layouts/AdminLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

const Show = (await import('@/Pages/Admin/Purchases/InvoiceShow')).default;

/**
 * صفحةُ السند على الجوّال: جدولُ «السدادات» يُظهر المبلغَ كاملًا (عمودُ رقم القيد يُخفى دون `sm`)،
 * ورابطُ التسوية بصيغةٍ واحدة «— الشهر» في سطرٍ عريضٍ لا يُقطع بـ«…».
 */
const payment = (over: Record<string, unknown> = {}) => ({ id: 1, number: 'JV-000011', at: '2027-02-02', amount: 100, from: 'بنك مسقط', reversed: false, ...over });

function props(over: Record<string, unknown>) {
    Object.keys(pageProps).forEach((k) => k !== 'translations' && k !== 'context' && delete (pageProps as Record<string, unknown>)[k]);
    Object.assign(pageProps, {
        translations: {}, locale: 'ar',
        auth: { abilities: [], mayActions: [], user: { id: 3, businessId: 9 } },
        invoice: {
            id: 9, reference: 'S-2001', supplier: 'ورد الخليج', supplier_id: 1, issued_at: '2027-01-10', due_at: null, subtotal: 300, tax: 0, total: 300,
            paid: 100, outstanding: 200, status: 'مدفوع جزئيًا', approval_status: 'معتمد', match_status: 'مطابق', match_notes: [], override_reason: null,
            rejection_reason: null, overdue: false, notes: null, submitted_by: 'م', approved_at: '2027-02-01', approved_by: 'م', rejected_at: null,
            rejected_by: null, has_attachment: false, attachment: null, attachment_name: null,
            bill: {
                state: 'مدفوع جزئيًا', nature: 'operating', branch: null, account: 'بنك مسقط', paid: 100, remaining: 200, approved_at: '2027-02-01',
                last_paid_at: '2027-02-02', settlement: { id: 5, month: '2027-01', sequence: 1, supplementary: false },
            },
        },
        payments: [], order: null, paper: { html: '', size: 'A4', url: '/p' },
        can: { approve: false, reject: false, pay: false, reverse: true }, today: '2027-02-10', ...over,
    });
}

const cellOf = (name: RegExp) => screen.getByRole('columnheader', { name });

describe('جدولُ «السدادات» على الجوّال', () => {
    beforeEach(() => props({ supplierBills: { mode: 'monthly', canReverse: false, payments: [payment()] } }));

    it('رقمُ القيد يُخفى دون sm والمبلغُ لا — ولا عرضَ أدنى على الجوّال', () => {
        render(<Show />);

        expect(cellOf(/رقم القيد/).className).toMatch(/\bhidden\b/);
        expect(cellOf(/رقم القيد/).className).toMatch(/sm:table-cell/);
        expect(cellOf(/المبلغ/).className).not.toMatch(/\bhidden\b/);
        expect(screen.getByText('JV-000011').className).toMatch(/\bhidden\b/);
        expect(screen.getByText('JV-000011').className).toMatch(/sm:table-cell/);

        const table = cellOf(/المبلغ/).closest('table')!;
        expect(table.className).toMatch(/sm:min-w-\[420px\]/);
        expect(table.className).not.toMatch(/(^|\s)min-w-\[420px\]/);
    });

    it('وجدولُ الصرف المباشر (المسارُ نفسه لمتجر سعود) كذلك', () => {
        props({ supplierBills: { mode: 'direct', canReverse: true, payments: [] }, saudPurchases: { banks: [], bank_account_id: null, payments: [payment()], category: 'x' } });
        render(<Show />);

        expect(cellOf(/رقم القيد/).className).toMatch(/\bhidden\b.*sm:table-cell|sm:table-cell.*\bhidden\b/);
        expect(cellOf(/المبلغ/).className).not.toMatch(/\bhidden\b/);
        expect(cellOf(/المبلغ/).closest('table')!.className).not.toMatch(/(^|\s)min-w-\[420px\]/);
    });
});

describe('رابطُ التسوية في صفحة السند', () => {
    beforeEach(() => props({ supplierBills: { mode: 'monthly', canReverse: false, payments: [] } }));

    it('«— الشهر» لا «·»، وفي خليّةٍ عريضةٍ لا تُقطع', () => {
        render(<Show />);
        const link = screen.getByRole('link', { name: /عرض التسوية الشهرية/ });

        expect(link.textContent).toMatch(/^عرض التسوية الشهرية — /);
        expect(link.textContent).not.toContain('·');
        // الخليّةُ العريضةُ لا تحمل `truncate` (قطعًا بالنقاط)
        expect(link.parentElement!.className).not.toMatch(/truncate/);
        expect(link.parentElement!.className).toMatch(/whitespace-pre-line/);
    });
});
