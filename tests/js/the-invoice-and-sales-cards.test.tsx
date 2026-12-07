import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { pageProps } from './setup';

vi.mock('@/Layouts/AdminLayout', () => ({
    default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const { default: Sales } = await import('@/Pages/Admin/CustomerInvoices/Sales');
const { default: Index } = await import('@/Pages/Admin/CustomerInvoices/Index');

/**
 * بطاقاتُ «فواتير العملاء» و«جميع عمليات البيع» — تُعرض ما يرسله الخادمُ من الاستعلام المرشَّح كلِّه.
 * والحسابُ نفسُه في `TheInvoiceAndSalesCardsFollowThePeriodAndFiltersTest`.
 */

const pagination = { current_page: 1, last_page: 1, per_page: 20, from: null, to: null, total: 0, prev_page_url: null, next_page_url: null };

describe('بطاقات فواتير العملاء', () => {
    const props = (stats?: Record<string, number>) => ({
        invoices: [], pagination, filters: {}, states: [], statuses: [], customers: [],
        totals: { total: 0, overdue: 0, due_soon: 0, credit: 0, invoices: 0, customers: 0 },
        ...(stats ? { stats } : {}),
    });

    it('تعرض البطاقاتِ الست وتشرح الفرق بين المُصدَر والمقبوض في الفترة', () => {
        render(
            <Index
                {...(props({ count: 3, invoiced: 330, collected: 90, remaining: 240, overdue_count: 2, overdue_amount: 240, collected_in_period: 75 }) as unknown as React.ComponentProps<typeof Index>)}
            />,
        );

        const cards = screen.getByTestId('invoice-stats');
        for (const label of ['عدد الفواتير', 'إجمالي الفواتير', 'المحصّل', 'المتبقي', 'عدد المتأخرة', 'مبلغ المتأخر']) {
            expect(cards).toHaveTextContent(label);
        }
        expect(cards).toHaveTextContent('330');
        expect(screen.getByTestId('invoice-stats-note')).toHaveTextContent('المقبوض في الفترة');
    });

    it('وبلا stats تبقى الشاشةُ كما كانت', () => {
        render(<Index {...(props() as unknown as React.ComponentProps<typeof Index>)} />);
        expect(screen.queryByTestId('invoice-stats')).toBeNull();
    });
});

describe('بطاقات المبيعات', () => {
    const sales = (totals: Record<string, unknown>) => ({
        rows: [], pagination, filters: {}, source: null,
        totals, sellers: [], paymentStates: [], prepStages: {}, branch: null, mayPrepare: false, unknownCount: null,
    });

    it('تعرض الأبواب والمتوسط، وتُنبّه إلى ما بلا مصدر محفوظ', () => {
        const by = {
            pos: { count: 2, sales: 45 }, website: { count: 1, sales: 20 }, invoice: { count: 1, sales: 100 }, unknown: { count: 1, sales: 10 },
        };
        render(
            <Sales
                {...(sales({ count: 6, live_count: 5, sales: 175, average: 35, collected: 0, outstanding: 0, cancelled: 1, by_source: by }) as unknown as React.ComponentProps<typeof Sales>)}
            />,
        );

        const cards = screen.getByTestId('sales-source-cards');
        for (const label of ['مبيعات نقطة البيع', 'مبيعات الموقع الإلكتروني', 'مبيعات فواتير العملاء', 'متوسط قيمة البيع']) {
            expect(cards).toHaveTextContent(label);
        }
        expect(screen.getByTestId('sales-unknown-source')).toBeInTheDocument();
        expect(screen.getByTestId('sales-live-count')).toHaveTextContent('5');
    });

    it('ولا تنبيهَ بلا مجهول، وبلا by_source تبقى الشاشةُ كما كانت', () => {
        const by = { pos: { count: 1, sales: 5 }, website: { count: 0, sales: 0 }, invoice: { count: 0, sales: 0 }, unknown: { count: 0, sales: 0 } };
        const { unmount } = render(
            <Sales {...(sales({ count: 1, live_count: 1, sales: 5, average: 5, collected: 5, outstanding: 0, cancelled: 0, by_source: by }) as unknown as React.ComponentProps<typeof Sales>)} />,
        );
        expect(screen.queryByTestId('sales-unknown-source')).toBeNull();
        unmount();

        render(<Sales {...(sales({ count: 0, sales: 0, collected: 0, outstanding: 0, cancelled: 0 }) as unknown as React.ComponentProps<typeof Sales>)} />);
        expect(screen.queryByTestId('sales-source-cards')).toBeNull();
        void pageProps;
    });
});
