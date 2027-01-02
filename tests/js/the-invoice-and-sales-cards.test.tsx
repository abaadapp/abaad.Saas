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

    it('ولا بطاقاتِ الذمم الأربع القديمة ولا عنوانَها (قرار المالك 2026-12-08)', () => {
        render(
            <Index
                {...(props({ count: 1, invoiced: 10, collected: 0, remaining: 10, overdue_count: 0, overdue_amount: 0, collected_in_period: 0 }) as unknown as React.ComponentProps<typeof Index>)}
            />,
        );
        for (const gone of ['إجمالي الذمم', 'يستحق خلال ٧ أيام', 'رصيد دائن للعملاء', 'الذمم الحالية للمتجر']) {
            expect(document.body).not.toHaveTextContent(gone);
        }
        // والست باقية
        expect(screen.getByTestId('invoice-stats').querySelectorAll('[class*="p-4"]').length).toBeGreaterThanOrEqual(6);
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

    it('سجلٌّ حُصر ببحثٍ أو حالٍ يسمّي مجموعه باسمه: قيمةُ المعروض، لا «إجمالي المبيعات» الذي تقوله اللوحة', () => {
        const none = { count: 0, sales: 0 };
        render(
            <Sales
                {...(sales({ count: 1, live_count: 1, sales: 20, returns: null, net_sales: null, average: 20, collected: 0, outstanding: 0, cancelled: 0, by_source: { pos: { count: 1, sales: 20 }, website: none, invoice: none, unknown: none } }) as unknown as React.ComponentProps<typeof Sales>)}
            />,
        );
        expect(screen.getByTestId('sales-cards')).toHaveTextContent('قيمة العمليات السارية المعروضة');
        expect(screen.getByTestId('sales-cards')).not.toHaveTextContent('إجمالي المبيعات');
    });

    it('تعرض الأبواب والمتوسط، وتُنبّه إلى ما بلا مصدر محفوظ', () => {
        const by = {
            pos: { count: 2, sales: 45 }, website: { count: 1, sales: 20 }, invoice: { count: 1, sales: 100 }, unknown: { count: 1, sales: 10 },
        };
        render(
            <Sales
                {...(sales({ count: 6, live_count: 5, sales: 175, returns: 0, net_sales: 175, average: 35, collected: 0, outstanding: 0, cancelled: 1, by_source: by }) as unknown as React.ComponentProps<typeof Sales>)}
            />,
        );

        const first = screen.getByTestId('sales-cards');
        const second = screen.getByTestId('sales-source-cards');
        for (const label of ['إجمالي المبيعات', 'مبيعات الموقع الإلكتروني', 'مبيعات فواتير العملاء', 'مبيعات نقطة البيع']) {
            expect(first).toHaveTextContent(label);
        }
        // الصفُّ الأوّل بترتيب المالك (2026-12-09): الإجمالي، نقطةُ البيع، الموقع، الفواتير — في شبكةٍ واحدةٍ متساوية
        const order = ['إجمالي المبيعات', 'مبيعات نقطة البيع', 'مبيعات الموقع الإلكتروني', 'مبيعات فواتير العملاء'].map((l) => (first.textContent ?? '').indexOf(l));
        expect(order).toEqual([...order].sort((a, b) => a - b));
        expect(screen.getByTestId('sales-card-grid')).toHaveClass('min-[420px]:auto-rows-fr', 'gap-4');
        expect(screen.getByTestId('sales-card-grid')).toContainElement(second);
        for (const label of ['عدد عمليات البيع', 'متوسط قيمة البيع', 'المبالغ المحصلة', 'المبالغ المتبقية']) {
            expect(second).toHaveTextContent(label);
        }
        // العددُ غيرُ الملغاة (5 لا 6)، والملغاةُ وحدها
        expect(second).toHaveTextContent('5');
        expect(second).not.toHaveTextContent('6');
        expect(screen.getByTestId('sales-cancelled-count')).toHaveTextContent('1');
        expect(screen.getByTestId('sales-unknown-source')).toBeInTheDocument();
    });

    it('ولا تنبيهَ بلا مجهول، وبطاقاتُ الأبواب لا تختفي ولو صفرًا', () => {
        const by = { pos: { count: 1, sales: 5 }, website: { count: 0, sales: 0 }, invoice: { count: 0, sales: 0 }, unknown: { count: 0, sales: 0 } };
        const { unmount } = render(
            <Sales {...(sales({ count: 1, live_count: 1, sales: 5, average: 5, collected: 5, outstanding: 0, cancelled: 0, by_source: by }) as unknown as React.ComponentProps<typeof Sales>)} />,
        );
        expect(screen.queryByTestId('sales-unknown-source')).toBeNull();
        unmount();

        // وبطاقاتُ الأبواب تظهر ولو صفرًا — ولو لم يُرسل `by_source`
        render(<Sales {...(sales({ count: 0, sales: 0, collected: 0, outstanding: 0, cancelled: 0 }) as unknown as React.ComponentProps<typeof Sales>)} />);
        for (const label of ['مبيعات الموقع الإلكتروني', 'مبيعات فواتير العملاء', 'مبيعات نقطة البيع']) {
            expect(screen.getByTestId('sales-cards')).toHaveTextContent(label);
        }
        expect(screen.queryByTestId('sales-cancelled-count')).toBeNull();
        void pageProps;
    });
});
