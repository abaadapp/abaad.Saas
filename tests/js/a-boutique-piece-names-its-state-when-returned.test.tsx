import { describe, expect, it } from 'vitest';

import { piecesToState, returnLinesHint, returnTotals } from '@/Pages/Admin/CustomerInvoices/Show';

/**
 * إرجاعُ قطعة بوتيكٍ من طلبٍ مفوتَر: لكلّ قطعةٍ في الكمّيّة المُرجَعة حالُها — عادت أو تلفت أو لم تعد.
 * والشاشةُ تعدّ القطع بما كُتب ساعةَ البيع (`per_unit`)، ولا تتجاوز ما بقي من البند.
 */
describe('a boutique piece names its state when returned', () => {
    const bouquet = {
        key: 'i1', description: 'باقة الفضّة', quantity: 2, left: 2, line_total: 40, tax_amount: 0,
        pieces: [{ due: 7, name: 'قطعة فضّة', boutique: 'بوتيك لمى', per_unit: 1 }],
    };

    it('asks for as many pieces as the returned quantity holds', () => {
        expect(piecesToState(bouquet, '1', {})).toEqual([{ piece: bouquet.pieces[0], count: 1, set: 0 }]);
        expect(piecesToState(bouquet, '2', { '7': { back: '1', damaged: '', lost: '1' } })[0]).toMatchObject({ count: 2, set: 2 });
    });

    it('never asks past what is left, and nothing for no quantity', () => {
        expect(piecesToState({ ...bouquet, left: 1 }, '5', {})[0].count).toBe(1);
        expect(piecesToState(bouquet, '', {})).toEqual([]);
        expect(piecesToState(bouquet, 'x', {})).toEqual([]);
    });

    it('an invoice without loyalty that shows its lines for a boutique piece says nothing about points', () => {
        const t = (key: string) => key;
        expect(returnLinesHint(false, t)).not.toContain('نقاط ولاء');
        expect(returnLinesHint(false, t)).toContain('قطعة بوتيك');
        expect(returnLinesHint(true, t)).toContain('نقاط ولاء');
    });

    it('a line without pieces asks nothing, and the money preview is the line share as before', () => {
        const plain = { key: 'i2', description: 'ورد', quantity: 2, left: 2, line_total: 20, tax_amount: 0 };
        expect(piecesToState(plain, '1', {})).toEqual([]);
        expect(returnTotals([bouquet], { i1: '1' })).toEqual({ amount: 20, tax: 0 });
    });
});
