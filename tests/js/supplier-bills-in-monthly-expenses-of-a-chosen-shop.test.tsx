import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';

vi.mock('@inertiajs/react', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@inertiajs/react');

    return { ...actual, usePage: () => ({ props: pageProps, url: '/', component: 'Test' }), Head: () => null };
});

vi.mock('@/Layouts/AdminLayout', () => ({
    default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const ExpensesIndex = (await import('@/Pages/Admin/Expenses/Index')).default;

/**
 * متجرٌ اختار طريقةَ سندات الموردين: صفوفٌ مشتقّةٌ بالطبيعة والحالة والفرع والحساب، وتسويةُ الشهر قابلةٌ للطيّ تحت رأسها،
 * وتنبيهُ تسويةٍ تنتظر برابطها، والمجاميعُ مفصولةٌ بالطبيعة (ما يدخل الربح وما لا يدخله حتى البيع).
 */
const base = {
    translations: {},
    expenses: [],
    pagination: { current_page: 1, last_page: 1, from: 0, to: 0, total: 0, prev_page_url: null, next_page_url: null },
    types: [], accountOptions: [], filters: { q: null, type: null, status: null, tab: null }, sorts: [],
    totalAmount: 0, totalCount: 0, unpaidAmount: 0, unpaidCount: 0, dueSoonCount: 0, overdueCount: 0,
    month: '2027-01', monthTotal: 30, monthUnpaid: 110, monthCount: 3, months: [], today: '2027-02-10',
    branches: [{ id: 1, name: 'الرئيسي' }],
};

const row = (over: Record<string, unknown>) => ({
    entry: null, order: null, due_at: null, outstanding: 0, status: 'مدفوع', cancelled: false, overdue: false,
    bank: null, paid_from: [], supplier: 'ورد', ...over,
});

const purchases = {
    category: 'مشتريات الموردين',
    mode: 'monthly',
    rows: [
        row({ id: 3, reference: 'M-1', issued_at: '2027-01-10', total: 100, paid: 30, remaining: 70, state: 'مدفوع جزئيًا', nature: 'operating', nature_label: 'مصروفات تشغيلية', enters_profit: true, branch: 'الرئيسي', account: 'الصندوق', url: '/purchases/invoices/3', settlement: { id: 9, month: '2027-01', sequence: 1, supplementary: false } }),
        row({ id: 4, reference: 'M-2', issued_at: '2027-01-20', total: 60, paid: 0, remaining: 60, state: 'مستحق', nature: 'stock', nature_label: 'مشتريات مخزونية', enters_profit: false, branch: 'الثاني', account: null, url: '/purchases/invoices/4', settlement: { id: 9, month: '2027-01', sequence: 1, supplementary: false } }),
        row({ id: 5, reference: 'D-1', issued_at: '2027-01-25', total: 40, paid: 0, remaining: 40, state: 'معتمد', nature: 'direct_nonstock', nature_label: 'مشتريات مباشرة غير مخزونية', enters_profit: true, branch: null, account: null, url: '/purchases/invoices/5', settlement: null }),
    ],
    totals: {
        count: 3, total: 200, paid: 30, outstanding: 170,
        profit: { count: 2, total: 140, paid: 30, outstanding: 110 },
        stock: { count: 1, total: 60, paid: 0, outstanding: 60 },
    },
    settlements: [{ id: 9, month: '2027-01', sequence: 1, supplementary: false, status: 'معتمدة', count: 2, total: 160, paid: 30, due: 130, needs_approval: false, url: '/purchases/settlements/9' }],
    banner: { id: 9, month: '2027-01', supplementary: false, due: 130, count: 2, needs_approval: false, url: '/purchases/settlements/9' },
};

beforeEach(() => {
    delete (pageProps as Record<string, unknown>).supplierPurchases;
    Object.assign(pageProps, base, { supplierPurchases: purchases, locale: 'ar' });
});

describe('سنداتُ الموردين في المصروفات الشهرية لمتجرٍ اختار طريقتَه', () => {
    it('تُطوى سنداتُ التسوية تحت رأسها وتُفتح بالنقر — وغيرُ المسوّى صفٌّ منفرد', () => {
        render(<ExpensesIndex />);
        const card = screen.getByTestId('supplier-purchases');

        expect(within(card).getByTestId('settlement-group-9')).toBeInTheDocument();
        expect(within(card).queryByTestId('supplier-row-3')).toBeNull();
        expect(within(card).getByTestId('supplier-row-5')).toBeInTheDocument();

        const head = within(card).getByTestId('settlement-group-9');
        expect(within(head).getByRole('link', { name: 'عرض التسوية' })).toHaveAttribute('href', '/purchases/settlements/9');
        fireEvent.click(within(head).getByRole('button'));

        const r3 = within(card).getByTestId('supplier-row-3');
        expect(within(r3).getByText('مصروفات تشغيلية')).toBeInTheDocument();
        expect(within(r3).getByText('مدفوع جزئيًا')).toBeInTheDocument();
        expect(within(r3).getByText('الصندوق')).toBeInTheDocument();
        const r4 = within(card).getByTestId('supplier-row-4');
        expect(within(r4).getByText('لا تدخل الربح حتى البيع')).toBeInTheDocument();
    });

    it('تنبيهُ التسوية بابُه رابطُ اعتمادها وسدادها', () => {
        render(<ExpensesIndex />);
        const banner = screen.getByTestId('settlement-banner');

        expect(within(banner).getByRole('link', { name: 'سداد المستحق' })).toHaveAttribute('href', '/purchases/settlements/9');
        expect(within(banner).getByText(/على تسوية/)).toBeInTheDocument();
    });

    it('المجاميعُ مفصولةٌ بالطبيعة، والمخزونيُّ خارج إجماليات الشهر', () => {
        render(<ExpensesIndex />);

        const profit = screen.getByTestId('totals-profit');
        expect(profit).toHaveTextContent('140');
        expect(profit).toHaveTextContent('110');
        const stock = screen.getByTestId('totals-stock');
        expect(stock).toHaveTextContent('60');
        expect(screen.getByTestId('month-stock-purchases')).toHaveTextContent('لا تدخل الربح حتى البيع');
    });

    it('الصفوفُ بلا «mode» تُرسم بالبطاقة القديمة حرفًا', () => {
        Object.assign(pageProps, { supplierPurchases: { ...purchases, mode: undefined, settlements: undefined, banner: undefined, totals: { count: 1, total: 100, paid: 0, outstanding: 100 }, rows: [row({ id: 3, reference: 'S-1', issued_at: '2027-01-10', total: 100, paid: 0, outstanding: 100, status: 'غير مدفوع', url: '/purchases/invoices/3' })] } });
        render(<ExpensesIndex />);

        expect(screen.queryByTestId('settlement-banner')).toBeNull();
        expect(screen.queryByTestId('totals-profit')).toBeNull();
        expect(screen.getByText(/داخل إجماليات المصروفات المعروضة أعلاه/)).toBeInTheDocument();
    });
});

describe('اقتطاعُ الصفوف', () => {
    it('تقول الشاشةُ صراحةً حين تُقتطع الصفوفُ وأنّ المجاميع لكلّ السندات', () => {
        Object.assign(pageProps, { supplierPurchases: { ...purchases, truncated: { shown: 3, total: 520 } } });
        render(<ExpensesIndex />);

        expect(screen.getByTestId('rows-truncated')).toHaveTextContent('المعروض 3 من 520 سندًا');
        expect(screen.getByTestId('rows-truncated')).toHaveTextContent('تشمل كل السندات');
    });

    it('ولا تقول شيئًا حين لا اقتطاع', () => {
        Object.assign(pageProps, { supplierPurchases: { ...purchases, truncated: null } });
        render(<ExpensesIndex />);

        expect(screen.queryByTestId('rows-truncated')).toBeNull();
    });
});
