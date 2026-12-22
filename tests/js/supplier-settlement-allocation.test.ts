import { describe, expect, it } from 'vitest';
import {
    allocationPayload,
    allocationText,
    checkAllocation,
    defaultAllocation,
    monthLabel,
    parseMilli,
    settlementVariant,
    stateVariant,
    BILL_STATES,
} from '@/lib/supplier-bills';

/**
 * توزيعُ سداد التسوية على سنداتها — الأقدمُ فالأقدم افتراضًا، ويُخصَّص بتحقّقٍ حيّ.
 * والمالُ بالبيسات الصحيحة: لا كسرَ عائمًا يُقرَّب في صمت.
 */

const rows = [
    { id: 11, remaining: 100.5, payable: true },
    { id: 12, remaining: 50.25, payable: true },
    { id: 13, remaining: 30, payable: false },
    { id: 14, remaining: 20.125, payable: true },
];
// ترتيبُ الخادم: الأقدم أوّلًا (لا يُعاد ترتيبه هنا)
const order = [12, 11, 13, 14];

describe('التوزيع الافتراضي — الأقدم أوّلًا', () => {
    it('يملأ الأقدم بكامل متبقّيه ثمّ ما يليه', () => {
        const a = defaultAllocation(rows, order, 100000n);

        expect(a).toEqual({ 12: 50250n, 11: 49750n });
    });

    it('ويتخطّى ما لا يُسدَّد (مخزونيٌّ لم يُستلم)', () => {
        const a = defaultAllocation(rows, order, 180000n);

        expect(a[13]).toBeUndefined();
        expect(a).toEqual({ 12: 50250n, 11: 100500n, 14: 20125n });
    });

    it('ويقف عند المبلغ — جزئيٌّ لا يتجاوزه', () => {
        expect(defaultAllocation(rows, order, 10n)).toEqual({ 12: 10n });
        expect(defaultAllocation(rows, order, 0n)).toEqual({});
    });

    it('ومبلغٌ أكبر من المجموع القابل للسداد لا يُوزَّع كلُّه', () => {
        const a = defaultAllocation(rows, order, 999999n);
        const sum = Object.values(a).reduce((x, y) => x + y, 0n);

        expect(sum).toBe(50250n + 100500n + 20125n);
    });
});

describe('تحليل المبلغ المكتوب', () => {
    it('ثلاثُ منازل لا أكثر، ولا سالب، ولا حروف', () => {
        expect(parseMilli('12.345')).toBe(12345n);
        expect(parseMilli('0.1')).toBe(100n);
        expect(parseMilli('')).toBe(0n);
        expect(parseMilli('12.3456')).toBeNull();
        expect(parseMilli('-1')).toBeNull();
        expect(parseMilli('abc')).toBeNull();
    });

    it('وثلاثُ منازل من الكسور العائمة تُقرأ دون انجراف (0.1+0.2)', () => {
        expect(parseMilli('0.3')).toBe(300n);
        expect(Number(parseMilli('0.1')! + parseMilli('0.2')!)).toBe(300);
    });
});

describe('التوزيع المخصَّص', () => {
    it('يصحّ حين المجموع = المبلغ ولا سندَ فوق متبقّيه', () => {
        const c = checkAllocation(rows, 70000n, { 11: '20', 12: '50.000' });

        expect(c.ok).toBe(true);
        expect(c.diff).toBe(0n);
    });

    it('ينقص: الفرقُ موجب', () => {
        const c = checkAllocation(rows, 70000n, { 11: '20', 12: '40' });

        expect(c.ok).toBe(false);
        expect(c.diff).toBe(10000n);
    });

    it('يزيد: الفرقُ سالب', () => {
        const c = checkAllocation(rows, 70000n, { 11: '40', 12: '40' });

        expect(c.ok).toBe(false);
        expect(c.diff).toBe(-10000n);
    });

    it('سندٌ فوق متبقّيه يُعلَّم ويمنع', () => {
        const c = checkAllocation(rows, 60000n, { 12: '60' });

        expect(c.rows[12]).toBe('exceeds');
        expect(c.ok).toBe(false);
    });

    it('وسندٌ لا يُسدَّد يُعلَّم، وقيمةٌ غير صالحة تُعلَّم', () => {
        const c = checkAllocation(rows, 30000n, { 13: '30', 11: 'x' });

        expect(c.rows[13]).toBe('unpayable');
        expect(c.rows[11]).toBe('invalid');
        expect(c.ok).toBe(false);
    });

    it('وتقريبُ البيسة: 33.335 لا يُقبل (أكثر من ثلاث منازل) بل يُردّ', () => {
        expect(checkAllocation(rows, 33335n, { 11: '33.3350' }).rows[11]).toBe('invalid');
    });

    it('ومبلغٌ صفر لا يصحّ', () => {
        expect(checkAllocation(rows, 0n, {}).ok).toBe(false);
    });
});

describe('ما يُرسل', () => {
    it('السنداتُ ذواتُ المبلغ بالريال وثلاث منازل', () => {
        const text = allocationText({ 12: 50250n, 11: 49750n });

        expect(text).toEqual({ 12: '50.250', 11: '49.750' });
        expect(allocationPayload({ ...text, 14: '0' })).toEqual([
            { invoice_id: 11, amount: 49.75 },
            { invoice_id: 12, amount: 50.25 },
        ]);
    });
});

describe('شارة الحالة والشهر', () => {
    it('لكلّ حالةٍ لونٌ، ولا تتّحد الحمراءُ إلّا بالمرفوض', () => {
        expect(BILL_STATES.map(stateVariant)).toEqual(['neutral', 'info', 'primary', 'warning', 'warning', 'success', 'neutral', 'danger']);
        expect(stateVariant('غير معروفة')).toBe('neutral');
        expect(settlementVariant('مسدّدة')).toBe('success');
        expect(settlementVariant('مسدّدة جزئيًا')).toBe('warning');
    });

    it('الشهر بلغة الواجهة وأرقامٍ لاتينية', () => {
        expect(monthLabel('2027-01', 'en')).toBe('January 2027');
        expect(monthLabel('2027-01', 'ar')).toMatch(/2027/);
        expect(monthLabel('bad', 'en')).toBe('bad');
    });
});
