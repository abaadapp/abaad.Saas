import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';

vi.mock('@inertiajs/react', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@inertiajs/react');

    return {
        ...actual,
        usePage: () => ({ props: pageProps, url: '/', component: 'Test' }),
        Head: () => null,
    };
});

vi.mock('@/Layouts/AdminLayout', () => ({
    default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const ExpensesIndex = (await import('@/Pages/Admin/Expenses/Index')).default;

/**
 * مشترياتُ الموردين في المصروفات الشهرية — لمتجر سعود وحده.
 *
 * تصل الشاشةَ خاصيّةً لا يرسلها الخادمُ لغيره (`SaudPurchases::forExpenses`). فمن لم تصله
 * لا يُرسم له شيء، ومن وصلته يرى المورّدَ والمبلغَ والحالةَ والبنكَ والسندَ المرتبط —
 * ومجموعًا منفصلًا لا يُجمع إلى «إجمالي المصروفات».
 */
const base = {
    translations: {},
    expenses: [],
    pagination: { current_page: 1, last_page: 1, from: 0, to: 0, total: 0, prev_page_url: null, next_page_url: null },
    types: [],
    accountOptions: [],
    filters: { q: null, type: null, status: null, tab: null },
    sorts: [],
    totalAmount: 0,
    totalCount: 0,
    unpaidAmount: 0,
    unpaidCount: 0,
    dueSoonCount: 0,
    overdueCount: 0,
    month: '2027-02',
    monthTotal: 0,
    monthUnpaid: 0,
    monthCount: 0,
    months: [],
    today: '2027-02-10',
    branches: [{ id: 1, name: 'الرئيسي' }],
};

const purchases = {
    category: 'مشتريات الموردين',
    rows: [
        {
            id: 3, reference: 'S-1001', entry: 'JE-0007', order: 'PO-7001', supplier: 'ورد الخليج',
            issued_at: '2027-02-10', due_at: null, total: 300, paid: 300, outstanding: 0, status: 'مدفوع',
            cancelled: false, overdue: false, bank: 'بنك ظفار', paid_from: ['بنك ظفار'], url: '/purchases/invoices/3',
        },
        {
            id: 4, reference: 'S-1002', entry: 'JE-0009', order: null, supplier: 'مورّد الجملة',
            issued_at: '2027-02-09', due_at: '2027-03-11', total: 120, paid: 0, outstanding: 120, status: 'غير مدفوع',
            cancelled: false, overdue: false, bank: null, paid_from: [], url: '/purchases/invoices/4',
        },
    ],
    totals: { count: 2, total: 420, paid: 300, outstanding: 120 },
};

beforeEach(() => {
    delete (pageProps as Record<string, unknown>).supplierPurchases;
    Object.assign(pageProps, base);
});

describe('مشترياتُ الموردين في المصروفات الشهرية', () => {
    it('لا تُرسم لمتجرٍ لم تصله', () => {
        render(<ExpensesIndex />);

        expect(screen.queryByTestId('supplier-purchases')).toBeNull();
        expect(screen.queryByText('مشتريات الموردين')).toBeNull();
    });

    it('تعرض المورّدَ والسندَ والبنكَ والحالة — ومجموعًا منفصلًا', () => {
        Object.assign(pageProps, { supplierPurchases: purchases });
        render(<ExpensesIndex />);

        const card = screen.getByTestId('supplier-purchases');
        expect(within(card).getByText('مشتريات الموردين')).toBeInTheDocument();
        expect(within(card).getByText('ورد الخليج')).toBeInTheDocument();
        expect(within(card).getByRole('link', { name: 'S-1001' })).toHaveAttribute('href', '/purchases/invoices/3');
        expect(within(card).getByText('بنك ظفار')).toBeInTheDocument();
        expect(within(card).getByText('مدفوع')).toBeInTheDocument();
        expect(within(card).getByText('غير مدفوع')).toBeInTheDocument();
        expect(within(card).getByText(/PO-7001/)).toBeInTheDocument();
        expect(within(card).getByText(/داخل إجماليات المصروفات المعروضة أعلاه/)).toBeInTheDocument();
    });
});
