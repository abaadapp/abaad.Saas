import { router } from '@inertiajs/react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import InventoryIndex from '@/Pages/Admin/Inventory/Index';
import ProductsIndex from '@/Pages/Admin/Products/Index';
import QuickCell from '@/Pages/Admin/Products/partials/QuickCell';
import { pageProps } from './setup';

vi.mock('@/Layouts/AdminLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

/**
 * الكميّاتُ في شاشتَي المنتجات والمخزون تتحدّث وحدها.
 *
 * كانتا تسألان `admin.products.stockFeed` بـPOST منذ صار الصندوقُ يُرسل بصماته،
 * والمسارُ يقبل GET وحده: ‏405 كلَّ عشرين ثانية بلا أثرٍ على الشاشة، والكميّةُ كما
 * كانت لحظةَ الفتح. ولم يكن يكفي فتحُ المسار: جوابُه إجماليُّ الشركة، وشاشةُ
 * المخزون تعرض رفَّ الفرع المختار — فكان سيكتب رقمَ الشركة فوق رقم الفرع.
 *
 * وكان سيسأل بلا توقّف: جوابٌ بلا بصمةٍ يُطرح ويُعاد السؤالُ فورًا.
 *
 * فصارتا على الآليّة الموحّدة (`useLiveRefresh`): الخادمُ يعيد الصفوفَ كما حسبها
 * عند الفتح، حين يتغيّر ختمُ المتجر وحده.
 */
const currency = { code: 'OMR', name: 'ريال', symbol: 'ر.ع', rate: 1, is_base: true, active: true, decimals: 3 };
const pagination = { current_page: 1, last_page: 1, per_page: 25, total: 1, from: 1, to: 1 };
const product = (over = {}) => ({
    id: 7, name: 'ورد أحمر', label: 'ورد أحمر', sku: 'R-1', cat: '—', price: 2, cost: 1, qty: 5, alert: 2,
    stock_status: 'متوفر', active: true, pos_enabled: true, published: true, tracks_stock: true, ...over,
});
const item = (over = {}) => ({
    id: 7, name: 'ورد أحمر', label: 'ورد أحمر', sku: 'R-1', qty: 5, min: 2, status: 'متوفر', cost: 1, value: 5,
    tracked: true, updated: '2026-12-29', branches: [], ...over,
});

let serverStamp = 'v1';
const asked: { url: string; method: string }[] = [];
const wait = async (ms: number) => {
    await act(async () => vi.advanceTimersByTime(ms));
    await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
    });
};

beforeEach(() => {
    vi.useFakeTimers();
    serverStamp = 'v1';
    asked.length = 0;
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
        asked.push({ url: String(url), method: init?.method ?? 'GET' });
        // كما يردّ الخادم: بابُ التغذية القديمُ يقبل GET وحده
        if (String(url).includes('stockFeed')) return { ok: false, status: 405, json: async () => ({}) };

        return { ok: true, status: 200, json: async () => ({ v: serverStamp, at: '10:00:05', now: new Date().toISOString() }) };
    }));
    vi.mocked(router.reload).mockReset();
    vi.mocked(router.patch).mockReset();
    Object.assign(pageProps, {
        translations: {}, liveStamp: { v: 'v1', at: '10:00:00', now: new Date().toISOString() },
        products: [product()], categories: [], boutiques: [], lastImport: null, mayAdjustStock: true,
        inventory: [item()], summary: { count: 1, value: 5 },
        pagination, filters: {}, sorts: [], branches: [], currentBranchId: null, context: { currency },
    });
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    delete (pageProps as Record<string, unknown>).liveStamp;
});

describe('the products and stock screens refresh their quantities', () => {
    it.each([
        ['products', ProductsIndex, ['products', 'pagination', 'liveStamp']],
        ['stock', InventoryIndex, ['inventory', 'pagination', 'summary', 'inTransit', 'currentBranchId', 'context', 'liveStamp']],
    ])('%s: asks for its rows again when the shop changed, and for nothing while it did not', async (_name, Page, only) => {
        render(<Page />);

        await wait(45000);
        expect(router.reload).not.toHaveBeenCalled();
        // ولا سؤالَ إلّا عن الختم: لا قائمةَ أصنافٍ تُطلب، ولا بابٌ يردّ 405
        expect(new Set(asked.map((a) => `${a.method} ${a.url}`))).toEqual(new Set(['GET /admin.live.stamp']));

        serverStamp = 'v2'; // بيعٌ أو استلامٌ أو نقلٌ في جهازٍ آخر
        await wait(20000);
        expect(router.reload).toHaveBeenCalledTimes(1);
        expect([...(vi.mocked(router.reload).mock.calls[0][0]!.only as string[])].sort()).toEqual([...only].sort());
    });

    it('draws the rows the server sent, the branch quantity and its value included', () => {
        const { rerender } = render(<InventoryIndex />);
        // رفُّ الفرع اثنان من خمسين، وتكلفتُه بعد شراءٍ أغلى — كلاهما من الخادم
        Object.assign(pageProps, { inventory: [item({ qty: 2, totalQty: 50, cost: 1.5, value: 3, status: 'منخفض' })], currentBranchId: 4 });
        rerender(<InventoryIndex />);

        const row = screen.getAllByText('ورد أحمر').map((el) => el.closest('tr')).find(Boolean)!;
        expect(row.textContent).toContain('منخفض');
        expect(within(row).getAllByText('2').length).toBeGreaterThan(0);
        expect(row.textContent).toContain('1.500');
        expect(row.textContent).toContain('3.000');
        expect(within(row).queryByText('50')).toBeNull();
    });

    it('waits while a quantity is being typed, then goes on', async () => {
        render(<ProductsIndex />);
        fireEvent.click(screen.getAllByRole('button', { name: '5' })[0]);
        const box = screen.getByRole('spinbutton');
        fireEvent.change(box, { target: { value: '9' } });

        serverStamp = 'v2';
        await wait(45000);
        expect(router.reload).not.toHaveBeenCalled();
        expect(screen.getByRole('spinbutton')).toHaveValue(9);

        fireEvent.keyDown(box, { key: 'Escape' });
        await wait(20000);
        expect(router.reload).toHaveBeenCalledTimes(1);
    });
});

describe('what the merchant is in the middle of', () => {
    it('rows do not change under a selection a bulk action is about to use', async () => {
        render(<ProductsIndex />);
        fireEvent.click(screen.getAllByRole('checkbox')[0]);
        serverStamp = 'v2';
        await wait(45000);
        expect(router.reload).not.toHaveBeenCalled();

        fireEvent.click(screen.getAllByRole('checkbox')[0]);
        await wait(20000);
        expect(router.reload).toHaveBeenCalledTimes(1);
    });

    it('a refresh already on its way is cancelled when a box is opened', async () => {
        const cancel = vi.fn();
        vi.mocked(router.reload).mockImplementation(((o: { onCancelToken?: (t: { cancel: () => void }) => void }) => o.onCancelToken?.({ cancel })) as never);
        render(<ProductsIndex />);
        serverStamp = 'v2';
        await wait(20000);
        expect(router.reload).toHaveBeenCalledTimes(1);
        expect(cancel).not.toHaveBeenCalled();

        fireEvent.click(screen.getAllByRole('button', { name: '5' })[0]);
        expect(cancel).toHaveBeenCalled();
    });

    it('a stamp answered after a box was opened starts no refresh', async () => {
        let answer: (v: unknown) => void = () => {};
        vi.stubGlobal('fetch', vi.fn(() => new Promise((r) => { answer = r; })));
        render(<ProductsIndex />);
        await wait(20000);
        fireEvent.click(screen.getAllByRole('button', { name: '5' })[0]);
        await act(async () => answer({ ok: true, status: 200, json: async () => ({ v: 'v2', at: '10:00:05', now: new Date().toISOString() }) }));
        await wait(10);
        expect(router.reload).not.toHaveBeenCalled();
    });

    it('goes to the last page when the page it stands on is gone', () => {
        vi.mocked(router.get).mockReset();
        const { rerender } = render(<ProductsIndex />);
        expect(router.get).not.toHaveBeenCalled();
        // نفدت صفحتُه الثانية: ثلاثةَ عشرَ صنفًا صارت اثني عشر
        Object.assign(pageProps, { products: [], filters: { stock: 'منخفض' }, pagination: { ...pagination, current_page: 2, last_page: 1, total: 12 } });
        rerender(<ProductsIndex />);
        expect(router.get).toHaveBeenCalledTimes(1);
        expect(vi.mocked(router.get).mock.calls[0][1]).toEqual({ stock: 'منخفض', page: 1 });
    });
});

describe('a product that leaves the page while its box is open', () => {
    it('does not leave the page without refreshing', async () => {
        const { rerender } = render(<ProductsIndex />);
        fireEvent.click(screen.getAllByRole('button', { name: '5' })[0]);
        Object.assign(pageProps, { products: [product({ id: 8, qty: 3 })] });
        rerender(<ProductsIndex />);

        serverStamp = 'v2';
        await wait(20000);
        expect(router.reload).toHaveBeenCalledTimes(1);
    });
});

describe('a quantity opened and left as it was is never written back', () => {
    const cell = (value: number) => <QuickCell id={7} field="quantity" value={value} display={String(value)} />;

    it('does not undo a sale that arrived while the box was open', () => {
        const { rerender } = render(cell(5));
        fireEvent.click(screen.getByRole('button'));
        rerender(cell(4)); // بيعت واحدةٌ والحقلُ مفتوح
        fireEvent.blur(screen.getByRole('spinbutton'));

        expect(router.patch).not.toHaveBeenCalled();
        expect(screen.getByRole('button')).toHaveTextContent('4');
    });

    it('still saves what was typed', () => {
        const { rerender } = render(cell(5));
        fireEvent.click(screen.getByRole('button'));
        rerender(cell(4));
        fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '9' } });
        fireEvent.blur(screen.getByRole('spinbutton'));

        expect(router.patch).toHaveBeenCalledTimes(1);
        expect(vi.mocked(router.patch).mock.calls[0][1]).toEqual({ quantity: 9 });
    });
});
