import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { visibleTo, type TillProps } from '@/hooks/usePosCart';
import type { OutboxEntry } from '@/lib/outbox';
import { pageProps } from './setup';

/**
 * ‏بيعةُ الطابور تحمل تذكرةَ من باعها، وبيعةُ غيرك يُرى عددُها لا تفاصيلُها.
 *
 * ═══ ما كان ═══
 *
 * الطابورُ على الجهاز بمتجر البيعة وحده. فمن دخل بعد غيره رأى بيعاتِه
 * المعلّقة بأصنافها وعميلها ومبلغها، وأرسلها بجلسته فكُتبت باسمه.
 *
 * ═══ ما صار ═══
 *
 *   ١. ‏كلُّ بيعةٍ تحمل تذكرةَ الواقف يومئذٍ (`till_ticket`) ومتى وصلت الجهاز
 *      (`till_ticket_seen`) — والخادمُ يكتبها باسم صاحب التذكرة
 *      (`AQueuedSaleIsWrittenInTheNameOfWhoRangItTest`).
 *   ٢. ‏ومن باعها كما رآه الجهاز (`by`) — للعرض وحده.
 *   ٣. ‏بيعةُ موظّفٍ آخر: عددُها وحده، ولا تُعاد باليد، ولا تُعرض فاتورتُها بعد
 *      وصولها. وتُرسل كما كانت فلا يتأخّر مالُها — باسم بائعها.
 *   ٤. ‏صاحبُ النشاط يرى الكلّ، والبيعةُ القديمة بلا بائعٍ مكتوب تُعرض كما كانت،
 *      والجهازُ الذي يبيع عليه واحدٌ كما كان تمامًا.
 */

const KEY = 'abadpos:pos:outbox';
const PREFIX = `${KEY}:`;
const AHMED = 11;
const SALIM = 12;
const OWNER = 1;

const setOnline = (on: boolean) => {
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => on });
};

const entry = (uuid: string, by?: { user: number | null; cashier: number | null }, product = 1): OutboxEntry => ({
    uuid,
    at: Date.now(),
    payload: { client_uuid: uuid, items: [{ id: product, name: `صنف ${product}`, qty: 1, price: 10 }], expected_total: 10, payment_method: 'نقدي', customer_id: 77 },
    business: 5,
    v: 2,
    ...(by ? { by } : {}),
});

const seed = (...entries: OutboxEntry[]) => {
    for (const e of entries) localStorage.setItem(PREFIX + e.uuid, JSON.stringify(e));
    localStorage.setItem(KEY, JSON.stringify(entries));
};

const till = (viewer: TillProps['viewer'], ticket = 'v1.claims.sig'): TillProps => ({ ticket, viewer });

const server = () => {
    const checkouts: Record<string, unknown>[] = [];
    const written: Record<string, string> = {};
    const fetch = vi.fn(async (url: string, init: RequestInit) => {
        const body = JSON.parse(String(init.body || '{}')) as Record<string, unknown>;
        if (String(url).includes('/pos/outbox/status')) {
            return { ok: true, status: 200, json: async () => ({ saved: {} }) };
        }
        if (String(url).includes('/pos/till-ticket')) {
            return { ok: true, status: 200, json: async () => ({ ticket: 'v1.renewed.sig', viewer: { user: SALIM, cashier: SALIM, seesOthers: false } }) };
        }
        checkouts.push(body);
        const uuid = String(body.client_uuid);
        written[uuid] ??= `INV-${Object.keys(written).length + 1}`;

        return { ok: true, status: 200, json: async () => ({ ok: true, invoice: written[uuid], total: 10 }) };
    });

    return { checkouts, fetch };
};

const mount = async (srv: ReturnType<typeof server>, tillProps: TillProps | null) => {
    vi.stubGlobal('fetch', srv.fetch);
    const { usePosCart } = await import('@/hooks/usePosCart');

    return renderHook(() =>
        usePosCart({
            products: [{ id: 1, label: 'صنف 1', price: 10, image: null, sku: null, barcode: null, stock: 50 }],
            customers: [],
            customersScope: null,
            coupons: [],
            loyalty: { loyaltyEnabled: false },
            vat: { enabled: false, rate: 0, inclusive: false },
            resume: undefined,
            currency: { code: 'OMR', name: 'ريال', symbol: 'ر.ع', rate: 1, is_base: true, active: true },
            onToast: () => {},
            onSynced: () => {},
            till: tillProps,
        } as never),
    );
};

beforeEach(() => {
    localStorage.clear();
    setOnline(true);
    for (const k of Object.keys(pageProps)) delete (pageProps as Record<string, unknown>)[k];
    Object.assign(pageProps, { translations: {} });
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    setOnline(true);
});

describe('من يرى تفاصيل بيعة الطابور', () => {
    const ahmedSale = entry('a', { user: AHMED, cashier: AHMED });

    it('بائعُها يراها، وغيرُه لا، وصاحبُ النشاط يرى الكلّ', () => {
        expect(visibleTo(ahmedSale, { user: AHMED, cashier: AHMED, seesOthers: false })).toBe(true);
        expect(visibleTo(ahmedSale, { user: SALIM, cashier: SALIM, seesOthers: false })).toBe(false);
        expect(visibleTo(ahmedSale, { user: OWNER, cashier: OWNER, seesOthers: true })).toBe(true);
    });

    it('بيعةٌ كُتبت قبل التذكرة (بلا بائع) تُعرض كما كانت — وصفحةٌ بلا تذكرة كما كانت', () => {
        expect(visibleTo(entry('legacy'), { user: SALIM, cashier: SALIM, seesOthers: false })).toBe(true);
        expect(visibleTo(ahmedSale, null)).toBe(true);
    });

    it('حسابٌ واحدٌ يتناوب عليه كاشيرون: الكاشيرُ المختار هو البائع لا الحساب', () => {
        const shared = 20;
        const rang = entry('shared', { user: shared, cashier: AHMED });
        expect(visibleTo(rang, { user: shared, cashier: SALIM, seesOthers: false })).toBe(false);
        expect(visibleTo(rang, { user: shared, cashier: AHMED, seesOthers: false })).toBe(true);
    });
});

describe('طابورُ جهازٍ دخله موظّفٌ آخر', () => {
    it('يرى سالم عددَ بيعات أحمد لا تفاصيلَها، وتُرسل باسم أحمد، ولا تُعرض فاتورتُها له', async () => {
        setOnline(false);
        seed(entry('ahmed-1', { user: AHMED, cashier: AHMED }), entry('salim-1', { user: SALIM, cashier: SALIM }, 2), entry('legacy-1', undefined, 3));
        const srv = server();
        const view = await mount(srv, till({ user: SALIM, cashier: SALIM, seesOthers: false }));

        expect(view.result.current.outbox.map((e) => e.uuid).sort()).toEqual(['legacy-1', 'salim-1']);
        expect(view.result.current.othersPendingCount).toBe(1);
        expect(view.result.current.unconfirmedCount).toBe(2);
        // ‏والعددُ في شريط المزامنة يشمل الكلّ — عددٌ لا تفاصيل
        expect(view.result.current.pendingCount).toBe(3);

        // ‏ولا تُعاد باليد ممّن لا يراها
        await act(async () => {
            await view.result.current.retryOne('ahmed-1');
        });
        expect(srv.checkouts).toHaveLength(0);

        setOnline(true);
        await act(async () => {
            window.dispatchEvent(new Event('online'));
        });
        await waitFor(() => expect(srv.checkouts).toHaveLength(3));

        // ‏أُرسلت كما حُفظت — وتذكرتُها فيها إن كانت
        expect(srv.checkouts.map((b) => b.client_uuid).sort()).toEqual(['ahmed-1', 'legacy-1', 'salim-1']);
        await waitFor(() => expect(view.result.current.synced.map((s) => s.uuid).sort()).toEqual(['legacy-1', 'salim-1']));
        expect(view.result.current.othersPendingCount).toBe(0);
    });

    it('صاحبُ النشاط يرى بيعاتِ أحمد بتفاصيلها', async () => {
        setOnline(false);
        seed(entry('ahmed-2', { user: AHMED, cashier: AHMED }));
        const view = await mount(server(), till({ user: OWNER, cashier: OWNER, seesOthers: true }));

        expect(view.result.current.outbox.map((e) => e.uuid)).toEqual(['ahmed-2']);
        expect(view.result.current.othersPendingCount).toBe(0);
    });

    it('جهازٌ يبيع عليه واحدٌ: كما كان تمامًا', async () => {
        setOnline(false);
        seed(entry('mine-1', { user: AHMED, cashier: AHMED }), entry('mine-2', { user: AHMED, cashier: AHMED }, 2));
        const view = await mount(server(), till({ user: AHMED, cashier: AHMED, seesOthers: false }));

        expect(view.result.current.outbox).toHaveLength(2);
        expect(view.result.current.unconfirmedCount).toBe(2);
        expect(view.result.current.othersPendingCount).toBe(0);
    });
});

describe('البيعةُ تحمل تذكرةَ بائعها', () => {
    it('حمولتُها فيها التذكرةُ ومتى وصلت الجهاز، ومعها بائعُها على الجهاز', async () => {
        setOnline(false);
        const srv = server();
        // ‏بلا اتّصال: تبقى على الجهاز ويُقرأ ما حُفظ
        srv.fetch.mockImplementation(async () => {
            throw new TypeError('Failed to fetch');
        });
        const before = Date.now();
        const view = await mount(srv, till({ user: AHMED, cashier: AHMED, seesOthers: false }, 'v1.ahmed.sig'));

        act(() => view.result.current.add({ id: 1, label: 'صنف 1', price: 10, image: null, sku: null, barcode: null, stock: 50 } as never));
        await act(async () => {
            await view.result.current.checkoutSale('نقدي');
        });

        const kept = Object.keys(localStorage)
            .filter((k) => k.startsWith(PREFIX))
            .map((k) => JSON.parse(localStorage.getItem(k) as string) as OutboxEntry);
        expect(kept).toHaveLength(1);
        expect(kept[0].payload.till_ticket).toBe('v1.ahmed.sig');
        expect(Number(kept[0].payload.till_ticket_seen)).toBeGreaterThanOrEqual(before);
        expect(kept[0].by).toEqual({ user: AHMED, cashier: AHMED });
    });

    it('صفحةٌ بلا تذكرة (أقدم): الحمولةُ كما كانت، بلا حقلٍ جديد', async () => {
        setOnline(false);
        const srv = server();
        srv.fetch.mockImplementation(async () => {
            throw new TypeError('Failed to fetch');
        });
        const view = await mount(srv, null);

        act(() => view.result.current.add({ id: 1, label: 'صنف 1', price: 10, image: null, sku: null, barcode: null, stock: 50 } as never));
        await act(async () => {
            await view.result.current.checkoutSale('نقدي');
        });

        const kept = Object.keys(localStorage)
            .filter((k) => k.startsWith(PREFIX))
            .map((k) => JSON.parse(localStorage.getItem(k) as string) as OutboxEntry);
        expect(kept).toHaveLength(1);
        expect(kept[0].payload).not.toHaveProperty('till_ticket');
        expect(kept[0]).not.toHaveProperty('by');
    });
});
