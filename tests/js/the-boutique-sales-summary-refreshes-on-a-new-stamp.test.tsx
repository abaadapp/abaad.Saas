import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import SalesPanel, { type SalesPage, type SalesSummary } from '@/Pages/Admin/Boutiques/SalesPanel';

/* القائمةُ المنسدلة لا تهمّ هنا */
vi.mock('@/Components/Field', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@/Components/Field');

    return { ...actual, Select: () => <select /> };
});

/**
 * ملخّصُ مبيعات البوتيك حيّ: يسأل ختمَ التغيّر كلَّ ٢٠ ثانية، ولا يعيد جلبَ
 * الملخّص إلا إن تغيّر الختم؛ والتبويبُ المخفيّ لا يطلب شيئًا.
 */

const currency = { id: 1, code: 'OMR', name: 'ريال عماني', symbol: 'ر.ع', rate: 1, is_base: true, active: true, decimals: 3 } as never;

const summary = {
    standalone: { gross: 12, commission: 2.4, net: 9.6, quantity: 2, lines: 1, orders: 1, taxed_orders: 0 },
    components: { bundle: 6, addon: 0, due: 6, quantity: 1 },
    bundles: { lines: 1, revenue: 20, boutiques_due: 6, shop_remaining: 14 },
    owed: 15.6, pieces: 'on', hosting: true, pieces_recorded: false,
    rounding: { lines_commission: 2.4, report_commission: 2.4, report_difference: 0, lines_pending_net: 9.6, sheet_pending_net: 9.6, sheet_difference: 0 },
    settlement: { sheets: 0, issued: 0, paid: 0, unpaid: 0, remaining: 15.6, pending: { standalone: 9.6, components: 6, credit: 0, total: 15.6 } },
    returns: { notes: 0, amount: 0, reduced: 0, claims_open: 0, review: 0, shop: 0, component_credits: 0, cancelled_gross: 0 },
} as SalesSummary;

const rows: SalesPage = { rows: [], page: 1, last_page: 1, total: 0, per_page: 25 };

let calls: string[] = [];
let stamp = { v: 'a', at: '10:00:00', now: '2027-02-10T10:00:00+04:00' };

const summaryCalls = () => calls.filter((u) => u.includes('summary')).length;
const stampCalls = () => calls.filter((u) => u.includes('live.stamp')).length;

const setHidden = (hidden: boolean) =>
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });

beforeEach(() => {
    vi.useFakeTimers();
    calls = [];
    stamp = { v: 'a', at: '10:00:00', now: '2027-02-10T10:00:00+04:00' };
    setHidden(false);
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
        calls.push(url);
        const body = url.includes('live.stamp') ? stamp : url.includes('summary') ? summary : rows;

        return { ok: true, json: async () => body } as Response;
    }));
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    setHidden(false);
});

const mount = () => render(
    <SalesPanel
        boutiqueId={5}
        boutiques={[{ value: 5, label: 'بوتيك لمى' }]}
        period="2027-02"
        periods={[{ value: '2027-02', label: 'فبراير 2027' }]}
        onPeriodChange={vi.fn()}
        currency={currency}
    />,
);

const tick = async (ms: number) => {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
    });
};

describe('ملخّص مبيعات البوتيك الحيّ', () => {
    it('الختمُ لم يتغيّر: لا إعادةَ جلبٍ للملخّص', async () => {
        mount();
        await tick(0);
        expect(summaryCalls()).toBe(1);
        expect(screen.getByTestId('live-updated').textContent).toContain('10:00:00');

        await tick(20000);
        await tick(20000);

        expect(stampCalls()).toBeGreaterThanOrEqual(3);
        expect(summaryCalls()).toBe(1);
    });

    it('الختمُ تغيّر: يُعاد جلبُ الملخّص ويتجدّد «آخر تحديث»', async () => {
        mount();
        await tick(0);
        expect(summaryCalls()).toBe(1);

        stamp = { v: 'b', at: '10:00:20', now: '2027-02-10T10:00:20+04:00' };
        await tick(20000);

        expect(summaryCalls()).toBe(2);
        expect(screen.getByTestId('live-updated').textContent).toContain('10:00:20');
    });

    it('التبويبُ المخفيّ لا يطلب شيئًا، وعند العودة يسأل فورًا', async () => {
        mount();
        await tick(0);
        const before = calls.length;

        setHidden(true);
        stamp = { v: 'c', at: '10:01:00', now: '2027-02-10T10:01:00+04:00' };
        await tick(60000);
        expect(calls.length).toBe(before);

        setHidden(false);
        await act(async () => {
            document.dispatchEvent(new Event('visibilitychange'));
            await vi.advanceTimersByTimeAsync(0);
        });

        expect(summaryCalls()).toBe(2);
    });
});
