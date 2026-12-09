import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import BranchItemsPicker, { type PickedItem } from '@/Components/BranchItemsPicker';

/*
 * منتقي أصناف النقل يُري رصيدَ الفرع المختار الآن، ونتائجَ المكتوب الآن.
 *
 * والشبكةُ هنا أسوأُ ما تكون: لا تقطع طلبًا أُلغي، بل تُتمّه متى شاء
 * الاختبار. فإن ظهر جوابٌ قديم فالشاشةُ هي التي قبلته، لا الشبكة.
 */

type Row = { id: number; name: string; sku: string | null; available: number | null; total: number };

const ROSE = { id: 7, name: 'ورد أحمر', sku: 'R-1', total: 54 };
const WRAP = { id: 9, name: 'ورق تغليف', sku: 'W-1', total: 20 };

const url = (params: Record<string, string>) => route('admin.inventory.transfers.products', params);

let waiting: Map<string, ((r: Response) => void)[]>;

beforeEach(() => {
    vi.useFakeTimers();
    waiting = new Map();
    vi.stubGlobal(
        'fetch',
        vi.fn(
            (u: string) =>
                new Promise<Response>((resolve) => {
                    waiting.set(u, [...(waiting.get(u) ?? []), resolve]);
                }),
        ),
    );
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

async function wait(ms: number) {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
    });
}

/** يُتمّ أقدمَ طلبٍ لهذا الرابط — ولو كانت الشاشة ألغته */
async function reply(u: string, products: Row[]) {
    const list = waiting.get(u) ?? [];
    expect(list.length, `لا طلبَ ينتظر ${u}`).toBeGreaterThan(0);
    const resolve = list.shift()!;
    await act(async () => {
        resolve(new Response(JSON.stringify({ products }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
        await vi.advanceTimersByTimeAsync(0);
    });
}

function Harness({ branch }: { branch: number | null }) {
    const [items, setItems] = useState<PickedItem[]>([]);

    return <BranchItemsPicker items={items} onChange={setItems} branchId={branch} />;
}

const type = (text: string) => fireEvent.change(screen.getByTestId('transfer-product-search'), { target: { value: text } });
const results = () => screen.queryByTestId('transfer-product-results');
const line = () => within(screen.getByTestId('transfer-lines')).getByText(ROSE.name).closest('li')!;

describe('منتقي أصناف النقل', () => {
    it('لا يُظهر جوابَ نصٍّ لم يعد مكتوبًا ولو وصل بعد الأحدث', async () => {
        render(<Harness branch={1} />);
        await wait(300);

        type('ور');
        await wait(300);
        type('ورد');
        await wait(300);

        await reply(url({ q: 'ورد', branch: '1' }), [{ ...ROSE, available: 50 }]);
        await reply(url({ q: 'ور', branch: '1' }), [
            { ...ROSE, available: 50 },
            { ...WRAP, available: 20 },
        ]);

        expect(within(results()!).getByText(ROSE.name)).toBeInTheDocument();
        expect(within(results()!).queryByText(WRAP.name)).toBeNull();
    });

    it('ولا يُبقي نتائجَ قديمة ظاهرةً وجوابُ المكتوب الآن لم يصل', async () => {
        render(<Harness branch={1} />);
        await wait(300);
        type('ور');
        await wait(300);
        await reply(url({ q: 'ور', branch: '1' }), [{ ...WRAP, available: 20 }]);
        expect(within(results()!).getByText(WRAP.name)).toBeInTheDocument();

        type('ورد');
        expect(results()).toBeNull();
    });

    it('تبديلُ الفرع يمحو رصيدَ الأسطر فورًا ثم يملؤه من الفرع الجديد — وجوابُ القديم المتأخّر لا يكتب فوقه', async () => {
        const view = render(<Harness branch={1} />);
        await wait(300);
        type('ورد');
        await wait(300);
        await reply(url({ q: 'ورد', branch: '1' }), [{ ...ROSE, available: 50 }]);

        fireEvent.click(within(results()!).getByText(ROSE.name));
        expect(line()).toHaveTextContent('50');
        await wait(0); // سؤالُ رصيد السطر لفرع 1 — يبقى معلّقًا

        view.rerender(<Harness branch={2} />);
        expect(line()).not.toHaveTextContent('50');

        await wait(0);
        await reply(url({ ids: String(ROSE.id), branch: '2' }), [{ ...ROSE, available: 4 }]);
        expect(line()).toHaveTextContent('4');

        // جوابُ فرع 1 يصل الآن متأخّرًا
        await reply(url({ ids: String(ROSE.id), branch: '1' }), [{ ...ROSE, available: 50 }]);
        expect(line()).toHaveTextContent('4');
        expect(line()).not.toHaveTextContent('50');
    });

    it('وسطرٌ ليس في نتائج البحث الظاهرة يأخذ رصيدَ الفرع الجديد أيضًا', async () => {
        const view = render(<Harness branch={1} />);
        await wait(300);
        type('ورد');
        await wait(300);
        await reply(url({ q: 'ورد', branch: '1' }), [{ ...ROSE, available: 50 }]);
        fireEvent.click(within(results()!).getByText(ROSE.name));
        await wait(0);
        await reply(url({ ids: String(ROSE.id), branch: '1' }), [{ ...ROSE, available: 50 }]);

        // المكتوبُ الآن اسمُ صنفٍ آخر — فالسطرُ ليس في النتائج
        type('ورق');
        await wait(300);
        view.rerender(<Harness branch={2} />);
        await wait(300);
        await reply(url({ q: 'ورق', branch: '2' }), [{ ...WRAP, available: 0 }]);
        await reply(url({ ids: String(ROSE.id), branch: '2' }), [{ ...ROSE, available: 4 }]);

        expect(line()).toHaveTextContent('4');
        expect(line()).not.toHaveTextContent('50');
    });
});
