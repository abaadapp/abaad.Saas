import { describe, expect, it } from 'vitest';

import { returnTotals } from '@/Pages/Admin/CustomerInvoices/Show';

/**
 * الإرجاعُ بالبنود يُعرض بقاعدة الخادم نفسِها (`CustomerInvoices::returnLines`): نصيبُ «كلِّ ما رُدّ
 * حتى الآن» من إجماليّ البند وضريبته ناقصًا نصيبَ ما قبله — والأخيرُ يأخذ ما بقي بالضبط.
 */
describe('a return names its lines and quantities', () => {
    const a = { key: 'i1', description: 'أ', quantity: 6, left: 6, line_total: 54, tax_amount: 2.571 };

    it('takes the share of the returned quantity from the saved line', () => {
        expect(returnTotals([a], { i1: '3' })).toEqual({ amount: 27, tax: 1.286 });
    });

    it('adds up to the line exactly over several returns', () => {
        const first = returnTotals([a], { i1: '2' });
        const second = returnTotals([{ ...a, left: 4 }], { i1: '2' });
        const last = returnTotals([{ ...a, left: 2 }], { i1: '2' });
        expect(Math.round((first.amount + second.amount + last.amount) * 1000) / 1000).toBe(54);
        expect(Math.round((first.tax + second.tax + last.tax) * 1000) / 1000).toBe(2.571);
    });

    it('never returns more than is left, and ignores what is not a quantity', () => {
        expect(returnTotals([{ ...a, left: 1 }], { i1: '5' })).toEqual(returnTotals([{ ...a, left: 1 }], { i1: '1' }));
        expect(returnTotals([a], { i1: 'x' })).toEqual({ amount: 0, tax: 0 });
        expect(returnTotals([a], {})).toEqual({ amount: 0, tax: 0 });
    });

    it('counts nothing for a line the server refuses, such as a boutique piece from an order', () => {
        const bag = { key: 'i2', description: 'حقيبة', quantity: 1, left: 1, line_total: 30, tax_amount: 0, refused: 'قطعة بوتيك من طلب' };
        expect(returnTotals([a, bag], { i1: '3', i2: '1' })).toEqual({ amount: 27, tax: 1.286 });
        expect(returnTotals([bag], { i2: '1' })).toEqual({ amount: 0, tax: 0 });
    });
});
