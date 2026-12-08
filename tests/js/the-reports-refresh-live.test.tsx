import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { pageProps } from './setup';

vi.mock('@/Layouts/AdminLayout', () => ({
    default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const live = vi.fn((_options: unknown) => ({ updatedAt: '14:05:09', refreshing: false, refresh: () => {} }));
vi.mock('@/hooks/useLiveRefresh', () => ({ default: (options: unknown) => live(options) }));

const { default: ReportScreen, reportDataProps } = await import('@/Components/ReportScreen');
const { default: ReportsCustomers } = await import('@/Pages/Admin/Reports/Customers');

/**
 * كلُّ تقريرٍ يتحدّث وحده بآليّةٍ واحدة (`useLiveRefresh`).
 *
 * ═══ ما يُحرس ═══
 *
 * ١) `only` = خصائصُ التقرير الحاملةُ للأرقام وحدها ومرشّحاتُها — لا المشتركُ (auth, context…)
 *    ولا الثابتُ (limit). و`filters` يُعاد: فترةٌ افتراضيّةٌ محسوبة تتبدّل تواريخُها بانتقال اليوم.
 * ٢) الفترةُ الحيّة ٢٠ ثانية، والمضيّةُ ٣٠، وحدُّ الفترة من الخادم (`next_boundary`).
 * ٣) «آخر تحديث» تحت البطاقات، في كلّ صفحةٍ (قالبٍ أو قائمةٍ بذاتها).
 */

const base = { kind: 'month', range: 'month', label: '', params: {}, from: null, to: null, capabilities: { presets: [] }, years: [] };

const set = (extra: Record<string, unknown>) => {
    for (const k of Object.keys(pageProps)) delete (pageProps as Record<string, unknown>)[k];
    Object.assign(pageProps, {
        translations: {}, context: { currency: { code: 'OMR', symbol: 'ر.ع', decimals: 3 } },
        auth: { abilities: ['reports'], mayActions: [], planFeatures: { reports_advanced: true } },
        liveStamp: { v: 'a', at: '14:05:09', now: '2026-10-10T14:05:09+04:00' },
        filters: { status: null }, limit: 500, ...extra,
    });
};

const lastOptions = () => live.mock.calls[live.mock.calls.length - 1][0] as { only: string[]; interval: number; boundary: string | null };

beforeEach(() => live.mockClear());
afterEach(() => cleanup());

describe('reportDataProps', () => {
    it('يُسقط المشتركَ والثابت ويُبقي ما يحمل الأرقام', () => {
        expect(reportDataProps({ auth: {}, context: {}, liveStamp: {}, filters: {}, limit: 1, translations: {}, rows: [], summary: {}, period: {}, rangeLabel: '' }))
            .toEqual(['filters', 'rows', 'summary', 'period', 'rangeLabel']);
    });
});

describe('ReportScreen', () => {
    const screenWith = (period: unknown) => {
        set({ rows: [], summary: {}, period, range: 'month', rangeLabel: 'الشهر', options: {} });

        return render(
            <ReportScreen title="تقرير" reportKey="orders" subtitle="" range="month" rangeLabel="الشهر" filters={{}} stats={[{ label: 'س', value: '1', icon: 'wallet', color: 'primary' }]}>
                <div />
            </ReportScreen>,
        );
    };

    it('فترةٌ حيّة: ٢٠ ثانية وحدُّها من الخادم', () => {
        screenWith({ ...base, live: true, next_boundary: '2026-11-01T00:00:00+04:00' });

        expect(lastOptions()).toMatchObject({ interval: 20000, boundary: '2026-11-01T00:00:00+04:00' });
        expect(lastOptions().only).toEqual(['filters', 'rows', 'summary', 'period', 'range', 'rangeLabel', 'options']);
        expect(screen.getByTestId('live-updated')).toHaveTextContent('14:05:09');
    });

    it('فترةٌ مضت: ٣٠ ثانية وبلا حدّ — والختمُ يُسأل لتعديلٍ بتاريخٍ رجعيّ', () => {
        screenWith({ ...base, range: null, live: false, next_boundary: null });

        expect(lastOptions()).toMatchObject({ interval: 30000, boundary: null });
    });

    it('بلا فترةٍ أصلًا: حدٌّ فارغ', () => {
        screenWith(null);

        expect(lastOptions()).toMatchObject({ interval: 20000, boundary: null });
    });
});

describe('صفحةٌ بذاتها (العملاء)', () => {
    it('تستعمل الآليّة نفسَها وتُظهر «آخر تحديث»', () => {
        set({
            rows: [], limit: 500, rangeLabel: 'الشهر',
            summary: { total: 0, customers: 0, orders: 0, average: 0 },
            period: { ...base, live: true, next_boundary: '2026-11-01T00:00:00+04:00' },
        });
        render(<ReportsCustomers />);

        expect([...lastOptions().only].sort()).toEqual(['filters', 'period', 'rangeLabel', 'rows', 'summary']);
        expect(lastOptions().boundary).toBe('2026-11-01T00:00:00+04:00');
        expect(screen.getByTestId('live-updated')).toBeInTheDocument();
    });
});
