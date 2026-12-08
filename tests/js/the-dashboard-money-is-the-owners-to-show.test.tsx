import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { router } from '@inertiajs/react';

import { pageProps } from './setup';

vi.mock('@/Layouts/AdminLayout', () => ({
    default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/Components/StatGrid', () => ({
    default: ({ stats }: { stats: { label: string; value: string }[] }) => (
        <ul data-testid="stats">
            {stats.map((s) => (
                <li key={s.label}>{`${s.label}: ${s.value}`}</li>
            ))}
        </ul>
    ),
}));

const { default: AdminDashboard } = await import('@/Pages/Admin/Dashboard');
const { default: AppHome } = await import('@/Pages/Admin/AppHome');
const { default: DashboardMoneyField } = await import('@/Pages/Admin/Employees/partials/DashboardMoneyField');
const { default: PermissionBoard } = await import('@/Pages/Admin/Employees/partials/PermissionBoard');

/**
 * «عرض الأرقام المالية في لوحة التحكم» — ما تقوله الشاشة حين لا يُرسل المال.
 *
 * والحمايةُ في الخادم (`TheDashboardMoneyIsTheOwnersToShowTest`): هنا أنّ
 * الشاشة لا تنكسر حين لا يصلها، ولا تُبقي مالًا قديمًا بعد نبضةٍ تقول إنّه
 * سُحب، وأنّ المفتاحَ في موضعه تحت «لوحة التحكم» ولصاحب النشاط وحده.
 */

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const CURRENCY = { code: 'OMR', symbol: 'ر.ع', decimals: 3 };

const reset = (props: Record<string, unknown>) => {
    for (const k of Object.keys(pageProps)) delete (pageProps as Record<string, unknown>)[k];
    Object.assign(pageProps, { translations: {}, context: { currency: CURRENCY, businessName: 'متجري' } }, props);
};

const withMoney = {
    stats: [{ label: 'مبيعات اليوم', value: '7,654.321 ر.ع', icon: 'shopping-bag', color: 'primary' }],
    statCatalog: [],
    salesSeries: { labels: MONTHS, full: MONTHS, data: Array(12).fill(1), counts: Array(12).fill(1) },
    paymentDistribution: { labels: ['نقدي'], series: [7654.321] },
    moneyHidden: false,
    recentOrders: [{ id: 'INV-1', customer: 'سالم', status: 'مكتمل', total: 7654.321 }],
    topProducts: [{ name: 'بوكيه', cat: 'ورد', sold: 3, revenue: 7654.321 }],
    topEmployees: [],
};

const counts = [
    { label: 'عدد الطلبات', value: '1', icon: 'receipt', color: 'info' },
    { label: 'عدد العملاء', value: '0', icon: 'users', color: 'primary' },
];

describe('the dashboard without money', () => {
    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('draws counts, orders without totals, and a quiet note — no charts, no top lists', () => {
        reset({
            ...withMoney,
            stats: counts,
            salesSeries: null,
            paymentDistribution: null,
            moneyHidden: true,
            recentOrders: [{ id: 'INV-1', customer: 'سالم', status: 'مكتمل' }],
            topProducts: [],
        });
        vi.stubGlobal('fetch', vi.fn());

        render(<AdminDashboard />);

        expect(screen.getByTestId('dashboard-money-hidden')).toBeInTheDocument();
        expect(screen.getByTestId('stats')).toHaveTextContent('عدد الطلبات: 1');
        expect(screen.getByText('INV-1')).toBeInTheDocument();
        expect(screen.queryByText('مبيعات هذه السنة حسب الشهر')).toBeNull();
        expect(screen.queryByText('طرق الدفع')).toBeNull();
        expect(screen.queryByText('الإجمالي')).toBeNull();
        expect(screen.queryByText('أفضل المنتجات')).toBeNull();
        expect(screen.queryByText('أداء الموظفين')).toBeNull();
    });

    it('drops the money already on screen when the next pulse says it was withdrawn', async () => {
        vi.useFakeTimers();
        // الآليّةُ الموحّدة: ختمٌ تغيّر ← إعادةٌ جزئيّة يحسبها الخادمُ بصلاحيّة اللحظة
        reset({ ...withMoney, liveStamp: { v: 'v1', at: '10:00:00', now: new Date(Date.now()).toISOString() } });
        vi.stubGlobal('fetch', vi.fn(async () => ({
            ok: true,
            status: 200,
            json: async () => ({ v: 'v2', at: '10:00:15', now: new Date(Date.now()).toISOString() }),
        })));
        vi.mocked(router.reload).mockReset();
        vi.mocked(router.reload).mockImplementation(((opts: { only: string[]; onFinish?: () => void }) => {
            expect(opts.only).toEqual(expect.arrayContaining(['stats', 'salesSeries', 'paymentDistribution', 'moneyHidden', 'topProducts', 'topEmployees', 'recentOrders']));
            Object.assign(pageProps, {
                stats: counts, salesSeries: null, paymentDistribution: null, moneyHidden: true, topProducts: [], topEmployees: [],
                liveStamp: { v: 'v2', at: '10:00:15', now: new Date(Date.now()).toISOString() },
            });
            opts.onFinish?.();
        }) as never);

        const { container, rerender } = render(<AdminDashboard />);
        expect(container).toHaveTextContent('7,654.321');
        expect(screen.getByText('أفضل المنتجات')).toBeInTheDocument();

        await act(async () => {
            await vi.advanceTimersByTimeAsync(15000);
        });
        rerender(<AdminDashboard />);
        expect(router.reload).toHaveBeenCalledTimes(1);

        expect(screen.getByTestId('dashboard-money-hidden')).toBeInTheDocument();
        expect(container).not.toHaveTextContent('7,654.321');
        expect(screen.queryByText('الإجمالي')).toBeNull();
        expect(screen.queryByText('أفضل المنتجات')).toBeNull();
        expect(screen.queryByText('مبيعات هذه السنة حسب الشهر')).toBeNull();
    });
});

describe('the app screen without money', () => {
    beforeEach(() => {
        reset({});
        Object.defineProperty(window, 'screen', { configurable: true, value: { width: 390, height: 844 } });
    });
    afterEach(() => {
        delete (window as { screen?: unknown }).screen;
    });

    it('says the figures are the owner’s to grant, and shows today’s counts', () => {
        render(<AppHome cards={[{ label: 'طلبات اليوم', value: '4', icon: 'receipt', color: 'info' }]} links={[]} fullUrl="/admin/dashboard" moneyHidden />);

        expect(screen.getByTestId('app-money-hidden')).toBeInTheDocument();
        expect(screen.getByText('4')).toBeInTheDocument();
    });

    it('says nothing when the money is shown', () => {
        render(<AppHome cards={[]} links={[]} fullUrl="/admin/dashboard" />);

        expect(screen.queryByTestId('app-money-hidden')).toBeNull();
    });
});

describe('the switch on the employee screen', () => {
    const access = (over: Partial<{ value: boolean | null; sees: boolean; can_grant: boolean; always: boolean }> = {}) => ({
        value: null, sees: true, can_grant: true, always: false, ...over,
    });

    it('reads as on for an employee from before the switch, and the owner turns it off', () => {
        const onChange = vi.fn();
        render(<DashboardMoneyField access={access()} value={null} onChange={onChange} />);

        const box = screen.getByRole('checkbox', { name: 'عرض الأرقام المالية في لوحة التحكم' });
        expect(box).toBeChecked();
        expect(box).toBeEnabled();

        fireEvent.click(box);
        expect(onChange).toHaveBeenCalledWith(false);
    });

    it('is off for a new employee, locked for anyone but the owner, and always on for the owner', () => {
        const { rerender } = render(<DashboardMoneyField access={access({ value: false, sees: false })} value={false} onChange={vi.fn()} />);
        expect(screen.getByTestId('dashboard-money-toggle')).not.toBeChecked();

        rerender(<DashboardMoneyField access={access({ can_grant: false })} value={null} onChange={vi.fn()} />);
        expect(screen.getByTestId('dashboard-money-toggle')).toBeDisabled();
        expect(screen.getByTestId('dashboard-money-note')).toHaveTextContent('يمنحها صاحب النشاط وحده.');

        rerender(<DashboardMoneyField access={access({ value: false, can_grant: false, always: true })} value={false} onChange={vi.fn()} />);
        expect(screen.getByTestId('dashboard-money-toggle')).toBeChecked();
        expect(screen.getByTestId('dashboard-money-toggle')).toBeDisabled();
    });

    it('sits right under «لوحة التحكم» in the permission board', () => {
        render(
            <PermissionBoard
                sections={{ dashboard: 'لوحة التحكم', reports: 'التقارير' }}
                checked={['dashboard']}
                live
                mayGrant={() => true}
                onToggle={vi.fn()}
                onSetMany={vi.fn()}
                under={{ dashboard: <span data-testid="under-dashboard">money</span> }}
            />,
        );

        const dashboard = screen.getByTestId('permission-dashboard').closest('label')!;
        expect(dashboard.nextElementSibling).toBe(screen.getByTestId('under-dashboard'));
        expect(screen.getByTestId('permission-group-overview')).toContainElement(screen.getByTestId('under-dashboard'));
    });
});
