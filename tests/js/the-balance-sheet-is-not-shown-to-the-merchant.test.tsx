import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import SectionTabs, { FINANCE_TABS } from '@/Components/SectionTabs';
import en from '../../lang/en.json';
import { NAV } from '@/lib/nav';
import { adminPages } from '@/lib/pages';
import { pageProps } from './setup';

/**
 * «الميزانية العمومية» مرفوعةٌ من واجهة التاجر بقرار المالك (2026-12-30).
 *
 * الشاشةُ وحسابُها ومسارُها باقية: المرفوعُ أبوابُها — التبويبُ والبحثُ
 * والقائمة. وما بقي من تبويبات المالية على حاله وترتيبه.
 */
const ROUTE = 'admin.finance.balanceSheet';

const draw = (translations: Record<string, string>) => {
    Object.assign(pageProps, {
        translations,
        auth: { abilities: ['finance', 'expenses'], mayActions: ['receivables.uncollected.view'] },
        context: { currency: { code: 'OMR', symbol: 'ر.ع', decimals: 3 }, hosted: [] },
    });

    return render(<SectionTabs tabs={FINANCE_TABS} current="admin.finance.chart" />);
};

describe('الميزانية العمومية لا تُعرض للتاجر', () => {
    beforeEach(() => {
        for (const k of Object.keys(pageProps)) delete (pageProps as Record<string, unknown>)[k];
    });

    it('ولا في شريط المالية بالعربية', () => {
        draw({});

        expect(screen.getByText('شجرة الحسابات')).toBeInTheDocument();
        expect(screen.queryByText('الميزانية العمومية')).toBeNull();
    });

    it('ولا بالإنجليزية', () => {
        const words = en as Record<string, string>;
        draw(words);

        expect(screen.getByText(words['شجرة الحسابات'])).toBeInTheDocument();
        expect(screen.queryByText(/balance sheet/i)).toBeNull();
    });

    it('ولا في البحث العامّ ولا في القائمة الجانبية', () => {
        const pages = adminPages();

        expect(pages.some((p) => p.href === route('admin.finance.chart'))).toBe(true);
        expect(pages.some((p) => p.href === route(ROUTE) || p.label === 'الميزانية العمومية')).toBe(false);
        expect(JSON.stringify(NAV)).not.toContain(ROUTE);
    });

    it('وبقيّةُ تبويبات المالية كما كانت وبترتيبها', () => {
        expect(FINANCE_TABS.map((t) => t.routeName)).toEqual([
            'admin.finance.summary',
            'admin.finance.transactions',
            'admin.finance.receivables',
            'admin.finance.uncollected',
            'admin.finance.cheques',
            'admin.finance.paymentLinks',
            'admin.finance.dues',
            'admin.expenses.index',
            'admin.finance.index',
            'admin.finance.journal',
            'admin.finance.chart',
            'admin.finance.assets',
        ]);
    });
});
