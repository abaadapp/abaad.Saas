import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { router } from '@inertiajs/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProductForm from '@/Pages/Admin/Products/partials/ProductForm';
import { pageProps } from './setup';

/**
 * كميّةُ صنفٍ قائمٍ لا تُرسل إلّا إن غُيّرت.
 *
 * كان النموذجُ يعيد ما فُتحت به الصفحة مع كلّ حفظ، فما بيع وهي مفتوحة يعود إلى
 * الرفّ بحفظةِ سعر. والحقلُ المحذوف يُبقي الخادمُ كميّتَه ساعةَ الحفظ.
 */
const saved = { id: 7, name: 'باقة ورد', price: 10, cost: 4, qty: 5, alert: 10, active: true, tracks_stock: true, tax: null, discount: 0 };
const typed = (v: string) => {
    fireEvent.click(screen.getByRole('tab', { name: 'المخزون' }));
    fireEvent.change(screen.getByTestId('product-quantity'), { target: { value: v } });
};
let sent: Record<string, unknown>[] = [];
/** ما يعيده الخادمُ بعد الحفظ */
let answer = saved;

describe('الكميّةُ في حفظ المنتج', () => {
    beforeEach(() => {
        sent = [];
        answer = saved;
        Object.assign(pageProps, { context: { currency: { code: 'OMR', symbol: 'ر.ع', decimals: 3 } } });
        vi.spyOn(router, 'post').mockImplementation(((_: string, data: Record<string, unknown>, o: { onSuccess?: (p: unknown) => void }) => {
            sent.push(data);
            o?.onSuccess?.({ props: { product: answer } });
        }) as never);
    });
    afterEach(() => vi.restoreAllMocks());
    const open = (product?: typeof saved) => render(<ProductForm categories={[]} currencyLabel="ر.ع" product={product as never} mayAdjustStock />);
    const save = async (n: number) => {
        fireEvent.submit(document.querySelector('form')!);
        await waitFor(() => expect(sent).toHaveLength(n));
    };

    it('لم تُمسّ: لا تُرسل', async () => {
        open(saved);
        await save(1);
        expect(sent[0]).not.toHaveProperty('quantity');
        expect(sent[0]).toHaveProperty('price', '10');
    });

    it('وما كُتب يُرسل مرّةً، والحفظُ الذي بعده لا يعيده', async () => {
        open(saved);
        typed('8');
        answer = { ...saved, qty: 8 };
        await save(1);
        expect(sent[0]).toHaveProperty('quantity', '8');
        await save(2);
        expect(sent[1]).not.toHaveProperty('quantity');
    });

    it('ومن جرد فكتب الرقمَ الذي يراه: يُرسل', async () => {
        open(saved);
        typed('');
        typed('5');
        await save(1);
        expect(sent[0]).toHaveProperty('quantity', '5');
    });
});
