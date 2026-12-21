import { fireEvent, render, screen, within } from '@testing-library/react';
import { useRef, useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';

const sent: { url: string; payload: Record<string, unknown> }[] = [];

vi.mock('@inertiajs/react', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@inertiajs/react');

    /* بديلٌ أصغرُ ما يصدق: يمسك ما يُحوَّل وما يُرسَل، ولا يفتح شبكة */
    const useForm = (initial: Record<string, unknown>) => {
        const [data, setData] = useState(initial);
        const shape = useRef<(d: Record<string, unknown>) => Record<string, unknown>>((d) => d);

        return {
            data,
            errors: {} as Record<string, string>,
            processing: false,
            setData: (key: unknown, value?: unknown) =>
                setData((d) =>
                    typeof key === 'string' ? { ...d, [key]: value } : { ...d, ...(key as Record<string, unknown>) },
                ),
            transform: (fn: (d: Record<string, unknown>) => Record<string, unknown>) => {
                shape.current = fn;
            },
            post: (url: string) => {
                sent.push({ url, payload: shape.current({ ...data }) });
            },
            put: () => {},
            reset: () => setData(initial),
            clearErrors: () => {},
            setDefaults: () => {},
            setError: () => {},
        };
    };

    return {
        ...actual,
        usePage: () => ({ props: pageProps, url: '/', component: 'Test' }),
        router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), reload: vi.fn(), on: vi.fn(() => () => {}) },
        Head: () => null,
        useForm,
    };
});

vi.mock('@/Layouts/AdminLayout', () => ({
    default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const ExpensesIndex = (await import('@/Pages/Admin/Expenses/Index')).default;

/**
 * تنبيهُ التكرار: يصل الشاشةَ بعد محاولة تسجيلٍ مشتبه بها خاصيّة `overlapSuspects` فيُفتح حوارٌ بالسندات —
 * «اعرضها» تكشف قائمتها، و«سجّل رغم ذلك» يعيد الإرسالَ بالإقرار (`acknowledge_overlap`) وسببه، ولا شيء قبل ذلك.
 */
const base = {
    translations: {},
    expenses: [],
    pagination: { current_page: 1, last_page: 1, from: 0, to: 0, total: 0, prev_page_url: null, next_page_url: null },
    types: [],
    accountOptions: [],
    filters: { q: null, type: null, status: null, tab: null },
    sorts: [],
    totalAmount: 0, totalCount: 0, unpaidAmount: 0, unpaidCount: 0, dueSoonCount: 0, overdueCount: 0,
    month: '2027-02', monthTotal: 0, monthUnpaid: 0, monthCount: 0, months: [], today: '2027-02-10',
    branches: [{ id: 1, name: 'الرئيسي' }],
};

const suspects = {
    message: 'يبدو أن هذا المصروف يغطي سندات موردين سُجّلت',
    reason: 'sum',
    invoices: [
        { id: 3, reference: 'S-1001', supplier: 'ورد الخليج', issued_at: '2027-02-05', total: 120.5, remaining: 120.5, url: '/purchases/invoices/3' },
        { id: 4, reference: 'S-1002', supplier: 'مورّد الجملة', issued_at: '2027-02-06', total: 80, remaining: 0, url: '/purchases/invoices/4' },
    ],
};

beforeEach(() => {
    sent.length = 0;
    delete (pageProps as Record<string, unknown>).overlapSuspects;
    Object.assign(pageProps, base);
});

describe('تنبيهُ تكرار المصروف اليدويّ', () => {
    it('لا حوارَ ما لم يصل الخادمَ اشتباه', () => {
        render(<ExpensesIndex />);

        expect(screen.queryByTestId('overlap-dialog')).toBeNull();
    });

    it('يفتح الحوارَ بالرسالة وعددِ السندات — ولا يكشف أسماءها حتى «اعرضها»', () => {
        Object.assign(pageProps, { overlapSuspects: suspects });
        render(<ExpensesIndex />);

        const dialog = screen.getByTestId('overlap-dialog');
        expect(within(dialog).getByText(/يبدو أن هذا المصروف يغطي سندات موردين/)).toBeInTheDocument();
        expect(within(dialog).getByText('2 سند')).toBeInTheDocument();
        expect(within(dialog).queryByTestId('overlap-list')).toBeNull();

        fireEvent.click(within(dialog).getByRole('button', { name: 'اعرضها' }));

        const list = within(dialog).getByTestId('overlap-list');
        expect(within(list).getByRole('link', { name: 'S-1001' })).toHaveAttribute('href', '/purchases/invoices/3');
        expect(within(list).getByText('مورّد الجملة')).toBeInTheDocument();
        expect(sent).toHaveLength(0);
    });

    it('«سجّل رغم ذلك» يعيد الإرسالَ بالإقرار وسببِه — لا قبله', () => {
        Object.assign(pageProps, { overlapSuspects: suspects });
        render(<ExpensesIndex />);

        const dialog = screen.getByTestId('overlap-dialog');
        fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'دُفعت نقدًا' } });
        fireEvent.click(within(dialog).getByRole('button', { name: 'سجّل رغم ذلك' }));

        expect(sent).toHaveLength(1);
        expect(sent[0].url).toBe('/admin.expenses.store');
        expect(sent[0].payload).toMatchObject({ acknowledge_overlap: 1, overlap_reason: 'دُفعت نقدًا' });
    });
});
