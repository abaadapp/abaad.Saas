import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';

vi.mock('@/Layouts/AdminLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

const { router } = await import('@inertiajs/react');
const { default: ExpensesIndex } = await import('@/Pages/Admin/Expenses/Index');

/**
 * المصروفاتُ مفتوحةٌ على نوفمبر ويأتي أوّلُ ديسمبر (قرار المالك 2026-12-08، البند ٣):
 * التحديثُ عند الحدّ يطلب الشهرَ واليومَ والمرشّحاتِ مع الأرقام، والشاشةُ تقول الشهرَ الجديد
 * وتاريخُ «مصروفٍ جديد» اليومُ الجديد — لا أرقامُ ديسمبر تحت عنوان نوفمبر.
 */
const currency = { code: 'OMR', symbol: 'ر.ع', decimals: 3 };
const pagination = { current_page: 1, last_page: 1, from: 0, to: 0, total: 0, prev_page_url: null, next_page_url: null };
const november = {
    expenses: [], pagination, types: [], accountOptions: [], sorts: [], branches: [],
    filters: { q: null, type: null, status: null, tab: null, month: '2026-11' },
    totalAmount: 237, totalCount: 4, unpaidAmount: 500, unpaidCount: 1, dueSoonCount: 0, overdueCount: 0,
    month: '2026-11', monthTotal: 230, monthUnpaid: 0, monthCount: 2, months: ['2026-11'], today: '2026-11-30',
    payrollSummary: { count: 1, due: 200, paid: 200, remaining: 0, open: 0 },
    period: { kind: 'month', range: null, label: 'نوفمبر 2026', from: '2026-11-01', to: '2026-11-30', live: true, next_boundary: '2026-12-01T00:00:00+04:00', params: {}, capabilities: { presets: [], month: true }, years: [2026] },
    liveStamp: { v: 'v1', at: '23:59:30', now: '2026-11-30T23:59:30+04:00', midnight: '2026-12-01T00:00:00+04:00' },
};

describe('the expenses month rolls over with its labels', () => {
    beforeEach(() => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        vi.setSystemTime(new Date('2026-11-30T19:59:30Z'));
        for (const k of Object.keys(pageProps)) delete (pageProps as Record<string, unknown>)[k];
        Object.assign(pageProps, { translations: {}, context: { currency }, auth: { abilities: ['expenses'], mayActions: [] } }, november);
        vi.mocked(router.reload).mockReset();
    });
    afterEach(() => vi.useRealTimers());

    it('asks for the month, today and filters with the totals, and shows December under December', async () => {
        const view = render(<ExpensesIndex />);
        expect(view.container).toHaveTextContent('2026-11 — ');

        await act(async () => {
            await vi.advanceTimersByTimeAsync(32000); // 00:00:02
        });
        expect(router.reload).toHaveBeenCalled();
        const only = (vi.mocked(router.reload).mock.calls[0][0] as { only: string[] }).only;
        expect(only).toEqual(expect.arrayContaining(['month', 'months', 'today', 'filters', 'period', 'monthTotal', 'monthUnpaid', 'monthCount', 'payrollSummary', 'totalAmount']));

        // ردُّ الخادم مدموجًا كما يدمجه Inertia
        Object.assign(pageProps, {
            month: '2026-12', months: ['2026-12', '2026-11'], today: '2026-12-01', monthTotal: 7, monthUnpaid: 500, monthCount: 2,
            filters: { ...november.filters, month: '2026-12' },
            payrollSummary: { count: 1, due: 500, paid: 0, remaining: 500, open: 1 },
            period: { ...november.period, label: 'ديسمبر 2026', next_boundary: '2026-12-02T00:00:00+04:00' },
            liveStamp: { v: 'v2', at: '00:00:02', now: '2026-12-01T00:00:02+04:00', midnight: '2026-12-02T00:00:00+04:00' },
        });
        view.rerender(<ExpensesIndex />);

        expect(view.container).toHaveTextContent('2026-12 — ');
        expect(view.container).not.toHaveTextContent('2026-11 — ');

        // ومصروفٌ جديدٌ يُفتح على اليوم الجديد
        const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
        await user.click(screen.getByRole('button', { name: /إضافة مصروف|مصروف جديد/ }));
        const dialog = screen.getByRole('dialog');
        const date = dialog.querySelector('input[type="date"]') as HTMLInputElement;
        expect(date.value).toBe('2026-12-01');
    });
});
