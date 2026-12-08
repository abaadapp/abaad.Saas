import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { pageProps } from './setup';

vi.mock('@/Layouts/AdminLayout', () => ({
    default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/Components/SectionTabs', () => ({ default: () => null, EMPLOYEE_TABS: [] }));

const { default: Rates } = await import('@/Pages/Admin/Payroll/SocialProtection');
const { default: EndOfService } = await import('@/Pages/Admin/Payroll/EndOfService');

/**
 * شاشةُ نسب الحماية الاجتماعية تقول للمحاسب ما سيحدث: لا صفوفَ = لا يُقيَّد ولا يُحجز شيء،
 * ومطفأةٌ = لا أثرَ للصفوف. وشاشةُ نهاية الخدمة تقول إن السياسة مطفأة ولا تعرض زرَّ التسوية.
 */

const reset = () => {
    for (const k of Object.keys(pageProps)) delete (pageProps as Record<string, unknown>)[k];
    Object.assign(pageProps, {
        translations: {},
        context: { currency: { code: 'OMR', name: 'ريال', symbol: 'ر.ع', rate: 1, is_base: true, active: true } },
    });
};

describe('نسب الحماية الاجتماعية', () => {
    beforeEach(reset);

    it('سياسةٌ مشغّلةٌ بلا صفوف: تقول إنّه لا يُقيَّد ولا يُحجز شيء', () => {
        Object.assign(pageProps, { rates: [], policyOn: true, canEdit: true, today: '2026-04-30' });
        render(<Rates />);

        expect(screen.getByText(/لا يُقيَّد ولا يُحجز شيءٌ حتى تُدخَل صفوف سارية/)).toBeInTheDocument();
        expect(screen.getByText('صف جديد')).toBeInTheDocument();
    });

    it('سياسةٌ مطفأة: تقول إن الصفوف بلا أثر', () => {
        Object.assign(pageProps, {
            rates: [
                { id: 1, branch_code: 'old_age', party: 'employer', rate_percent: '11.000', ceiling: '3000.000', wage_basis: 'gross', effective_from: '2026-01-01', effective_to: null, notes: null },
            ],
            policyOn: false,
            canEdit: false,
            today: '2026-04-30',
        });
        render(<Rates />);

        expect(screen.getByText(/مطفأة لهذا المتجر — الصفوف هنا لا أثر لها/)).toBeInTheDocument();
        expect(screen.getByText('old_age')).toBeInTheDocument();
        expect(screen.getByText('3000.000')).toBeInTheDocument();
        // ومن لا يملك التعديل لا يرى زرَّ الإضافة
        expect(screen.queryByText('صف جديد')).toBeNull();
    });
});

describe('نهاية الخدمة', () => {
    beforeEach(reset);

    it('مطفأةٌ: تقول ذلك ولا زرَّ تسوية', () => {
        Object.assign(pageProps, {
            enabled: false,
            employees: [{ id: 1, name: 'وافد', covered: true, status: 'نشط', balance: 100 }],
            settlements: [],
            canSettle: true,
            today: '2026-04-30',
        });
        render(<EndOfService />);

        expect(screen.getByText(/غير مفعّل لهذا المتجر/)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'تسوية' })).toBeNull();
    });

    it('مشغّلةٌ: يظهر زرُّ التسوية لمن يملكه', () => {
        Object.assign(pageProps, {
            enabled: true,
            employees: [{ id: 1, name: 'وافد', covered: true, status: 'نشط', balance: 100 }],
            settlements: [],
            canSettle: true,
            today: '2026-04-30',
        });
        render(<EndOfService />);

        expect(screen.getByRole('button', { name: 'تسوية' })).toBeInTheDocument();
    });
});
