import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';

vi.mock('@/Layouts/AdminLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

const { default: Dues } = await import('@/Pages/Admin/Finance/Dues');

/**
 * سحبُ `payroll.view` والصفحةُ مفتوحة (قرار المالك 2026-12-08، البند ٢).
 *
 * التحديثُ الجزئيّ يدمج ردَّ الخادم فوق خصائص الصفحة. فالخادمُ يردّ `payroll: []`
 * و`payrollHidden: true` (انظر `TheFinanceSummaryFollowsThePeriodAndHidesPayrollTest`)،
 * والصفحةُ لا ترسم صفَّ رواتبٍ ولا بطاقتَها ما دامت محجوبة — ولو بقي في الخصائص قديمٌ.
 */
const currency = { code: 'OMR', symbol: 'ر.ع', decimals: 3 };
const run = { id: 7, number: 'PR-2026-09', period: '2026-09', amount: 4321.5, employees: 3 };

const open = (props: Record<string, unknown>) => {
    for (const k of Object.keys(pageProps)) delete (pageProps as Record<string, unknown>)[k];
    Object.assign(pageProps, { translations: {}, context: { currency }, auth: { abilities: ['finance'], mayActions: [] }, expenses: [], invoices: [] }, props);
};

describe('payroll leaves the screen when its permission is withdrawn', () => {
    beforeEach(() => open({}));

    it('the next refresh drops the payroll rows, card and total — and says why', () => {
        open({ payroll: [run], payrollHidden: false, totals: { expenses: 0, invoices: 0, payroll: 4321.5, total: 4321.5, overdue: 0 } });
        const view = render(<Dues />);
        expect(screen.getByText('PR-2026-09')).toBeInTheDocument();
        expect(screen.getByText('رواتب لم تُصرف')).toBeInTheDocument();

        // ردُّ التحديث بعد السحب، مدموجًا فوق الخصائص كما يدمجه Inertia
        Object.assign(pageProps, { payroll: [], payrollHidden: true, totals: { expenses: 0, invoices: 0, total: 0, overdue: 0 } });
        view.rerender(<Dues />);

        expect(screen.queryByText('PR-2026-09')).toBeNull();
        expect(screen.queryByText('رواتب لم تُصرف')).toBeNull();
        expect(view.container).not.toHaveTextContent('4,321.5');
        expect(screen.getByTestId('payroll-hidden-note')).toBeInTheDocument();
    });

    it('even a stale payroll list left in the props is not drawn while payroll is hidden', () => {
        open({ payroll: [run], payrollHidden: true, totals: { expenses: 0, invoices: 0, total: 0, overdue: 0 } });
        const view = render(<Dues />);
        expect(screen.queryByText('PR-2026-09')).toBeNull();
        expect(view.container).not.toHaveTextContent('4,321.5');
    });
});
