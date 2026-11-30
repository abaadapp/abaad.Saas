import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import SectionTabs, { FINANCE_TABS } from '@/Components/SectionTabs';
import { pageProps } from './setup';

/**
 * «الطلبات والفواتير غير المحصّلة» — من جهة الشاشة.
 *
 * ═══ ما يُحرس ═══
 *
 *   - التبويبُ لمن وصله اسمُ الفعل (`mayActions`) ومعه «المالية» — ولا يُرسم لغيره.
 *   - الشاشةُ لا تقرّر زرًّا: ترسم ما أرسل الخادمُ رابطَه، ولا ترسم ما أرسله فارغًا.
 *   - الحالُ والمصدرُ والشيكُ بجوار الباقي، والمجموعُ كما قاله الخادم.
 *
 * والخادمُ يحرس ما يقع (`TheUncollectedListIsTheOwnersUntilGrantedByNameTest`).
 */

vi.mock('@/Layouts/AdminLayout', () => ({
    default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const Uncollected = (await import('@/Pages/Admin/Finance/Uncollected')).default;
const { rowsOf } = await import('@/Pages/Admin/Finance/Uncollected');

const VIEW = 'receivables.uncollected.view';

const none = { open: null, collect: null, edit: null, cancel: null };

const row = (over: Record<string, unknown>) => ({
    key: 'invoice:1', kind: 'invoice', id: 1, number: 'CINV-1', customer: 'وزارة الثقافة', date: '2026-11-20',
    due_at: null, age_days: 3, days_overdue: 0, bucket: 'not_due', total: 100, paid: 0, credited: 0,
    remaining: 100, cheque_pending: 0, status: 'unpaid', source: 'manual_invoice', orders: [], link_pending: null,
    actions: none, ...over,
});

const ROWS = [
    row({ key: 'invoice:1', actions: { ...none, open: '/inv/1' } }),
    row({ key: 'invoice:2', id: 2, number: 'CINV-2', status: 'cheque_pending', remaining: 30, paid: 20, cheque_pending: 20, actions: { ...none, open: '/inv/2', collect: '/inv/2' } }),
    row({ key: 'order:3', kind: 'order', id: 3, number: 'WEB-3', status: 'cod_awaiting', source: 'website_cod', remaining: 30, actions: { open: '/ord/3', collect: null, edit: '/ord/3', cancel: '/ord/3' } }),
    row({ key: 'invoice:4', id: 4, number: 'CINV-4', status: 'partial', paid: 30, remaining: 50, total: 80, source: 'invoice_from_orders', orders: ['POS-1', 'POS-2'], link_pending: 25, actions: { open: '/inv/4', collect: '/inv/4', edit: '/inv/4', cancel: '/inv/4' } }),
];

const page = (rows = ROWS) => {
    Object.assign(pageProps, {
        translations: {},
        auth: { abilities: [], mayActions: [] },
        context: { currency: { code: 'OMR', symbol: 'ر.ع', decimals: 3 } },
    });

    return render(
        <Uncollected
            rows={rows as never}
            totals={{
                remaining: 210, cheques: 20, count: rows.length, credit: null,
                by_status: { unpaid: { count: 1, remaining: 100 }, partial: { count: 1, remaining: 50 }, cheque_pending: { count: 1, remaining: 30 }, cod_awaiting: { count: 1, remaining: 30 } },
            }}
            flags={{ open_link_on_paid: [], late_paid_link_unprepared: [] }}
            statuses={{ unpaid: 'غير مدفوع', partial: 'مدفوع جزئيًا', cheque_pending: 'شيك تحت التحصيل', cod_awaiting: 'الدفع عند الاستلام — بانتظار التحصيل' }}
            sources={{ manual_invoice: 'فاتورة عميل يدوية', website_cod: 'طلب الموقع — الدفع عند الاستلام', invoice_from_orders: 'فاتورة من طلبات' }}
            buckets={{ not_due: 'لم يستحقّ بعد' }}
            scope={null}
        />,
    );
};

const inRow = (key: string) => within(screen.getByTestId(`uc-row-${key}`));

describe('التبويب', () => {
    beforeEach(() => {
        for (const k of Object.keys(pageProps)) delete (pageProps as Record<string, unknown>)[k];
    });

    const tabs = (abilities: string[], mayActions: string[]) => {
        Object.assign(pageProps, { translations: {}, auth: { abilities, mayActions }, context: { currency: { code: 'OMR' } } });

        return render(<SectionTabs tabs={FINANCE_TABS} current="admin.finance.receivables" />);
    };

    it('يحرسه فعلُه بجوار الذمم المدينة', () => {
        const at = FINANCE_TABS.findIndex((t) => t.routeName === 'admin.finance.uncollected');

        expect(FINANCE_TABS[at]).toMatchObject({ section: 'finance', action: VIEW });
        expect(FINANCE_TABS[at - 1].routeName).toBe('admin.finance.receivables');
    });

    it('لا يُرسم لمن يملك «المالية» ولم يُمنح الفعل', () => {
        tabs(['finance'], ['customerPayment.create', 'customerInvoice.cancel']);

        expect(screen.getByText('الذمم المدينة')).toBeInTheDocument();
        expect(screen.queryByText('غير المحصّل')).toBeNull();
    });

    it('ولا لمن مُنح الفعلَ بلا «المالية»', () => {
        tabs(['orders', 'expenses'], [VIEW]);

        expect(screen.queryByText('غير المحصّل')).toBeNull();
    });

    it('ويُرسم لمن وصله الاسمُ ومعه القسم', () => {
        tabs(['finance'], [VIEW]);

        expect(screen.getByText('غير المحصّل')).toBeInTheDocument();
    });
});

describe('القائمة', () => {
    beforeEach(() => {
        for (const k of Object.keys(pageProps)) delete (pageProps as Record<string, unknown>)[k];
    });

    it('لا ترسم زرًّا أرسله الخادمُ فارغًا — صفُّ العرض وحده بلا أزرار', () => {
        page();

        expect(inRow('invoice:1').queryByTestId('uc-collect')).toBeNull();
        expect(inRow('invoice:1').queryByTestId('uc-edit')).toBeNull();
        expect(inRow('invoice:1').queryByTestId('uc-cancel')).toBeNull();
        // والمستندُ يُفتح بالرابط الذي أرسله
        expect(inRow('invoice:1').getByRole('link', { name: 'CINV-1' })).toHaveAttribute('href', '/inv/1');
    });

    it('وترسم كلَّ زرٍّ برابطه وحده', () => {
        page();

        expect(inRow('invoice:2').getByTestId('uc-collect')).toHaveAttribute('href', '/inv/2');
        expect(inRow('invoice:2').queryByTestId('uc-edit')).toBeNull();
        expect(inRow('invoice:2').queryByTestId('uc-cancel')).toBeNull();

        expect(inRow('order:3').queryByTestId('uc-collect')).toBeNull();
        expect(inRow('order:3').getByTestId('uc-edit')).toHaveTextContent('تعديل');
        expect(inRow('order:3').getByTestId('uc-cancel')).toHaveAttribute('href', '/ord/3');

        // والفاتورةُ الصادرةُ تُصحَّح بإشعارٍ دائن — يُسمّى الزرُّ بما يفعله
        expect(inRow('invoice:4').getByTestId('uc-edit')).toHaveTextContent('إشعار دائن');
    });

    it('ولا تفتح مستندًا لم يُرسَل رابطُه', () => {
        page([row({ key: 'invoice:9', number: 'CINV-9' })]);

        expect(inRow('invoice:9').queryByRole('link')).toBeNull();
        expect(inRow('invoice:9').getByText('CINV-9')).toBeInTheDocument();
    });

    it('تقول الحالَ والمصدرَ، والشيكَ بجوار الباقي لا منه', () => {
        page();

        expect(inRow('invoice:2').getByTestId('uc-status')).toHaveTextContent('شيك تحت التحصيل');
        expect(inRow('invoice:2').getByTestId('uc-cheque')).toHaveTextContent('منه بشيك تحت التحصيل');
        expect(inRow('invoice:2').getByTestId('uc-remaining')).toHaveTextContent('30');
        expect(inRow('order:3').getByTestId('uc-status')).toHaveTextContent('الدفع عند الاستلام — بانتظار التحصيل');
        expect(inRow('order:3').getByText('طلب الموقع — الدفع عند الاستلام')).toBeInTheDocument();
        expect(inRow('invoice:4').getByText('تغطي: POS-1، POS-2')).toBeInTheDocument();
        expect(inRow('invoice:4').getByTestId('uc-link-pending')).toBeInTheDocument();
        expect(screen.getByTestId('uc-total-remaining')).toHaveTextContent('210');
        expect(screen.getByTestId('uc-total-cheques')).toHaveTextContent('20');
    });

    it('وترشّح بالحال في الشاشة — بلا سؤالٍ ثانٍ للخادم', async () => {
        page();

        await userEvent.click(screen.getByTestId('uc-filter-cheque_pending'));

        expect(screen.getByTestId('uc-row-invoice:2')).toBeInTheDocument();
        expect(screen.queryByTestId('uc-row-invoice:1')).toBeNull();
        expect(screen.queryByTestId('uc-row-order:3')).toBeNull();
        expect(rowsOf(ROWS as never, 'cod_awaiting').map((r) => r.key)).toEqual(['order:3']);
        expect(rowsOf(ROWS as never, 'all')).toHaveLength(4);
    });
});
