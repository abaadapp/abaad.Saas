import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import StatCard from '@/Components/StatCard';
import en from '../../lang/en.json';

/**
 * بطاقةُ المبيعات تقول ما بِيع، وتحته ما رُدَّ وأُلغي والصافي — كلٌّ في سطره،
 * بالعربيّة والإنجليزيّة. والخادمُ يرسل السطورَ مفصولةً بسطرٍ جديد في `hint`،
 * فإن ضُمّت في سطرٍ واحد قُرئ الرقمان رقمًا واحدًا.
 */

const AR = ['مرتجعات وإلغاءات: :a', 'صافي المبيعات: :a'];
const NOTES = [
    'إجمالي المبيعات: :a',
    'صافي المبيعات',
    'مرتجعات وإلغاءات',
    'غير مرحَّل للدفتر: :a (:n) — لا يدخل المصروفات ولا الربح',
    'يشمل ردَّ مبيعاتٍ من فترات سابقة: :a',
    'تنبيه: مبيعات بقيمة :a (:n بندًا) بلا تكلفة مسجَّلة — الربح لا يطرح تكلفتها',
    'ومصروفات غير مرحَّلة: :a',
];
const fill = (text: string, a: string) => text.replace(':a', a).replace(':n', '2');

describe('ما بِيع وما رُدَّ والصافي على البطاقة', () => {
    for (const [name, lines] of [
        ['بالعربيّة', AR.map((k, i) => fill(k, ['12.500 ر.ع', '-2.500 ر.ع'][i]))],
        ['بالإنجليزيّة', AR.map((k, i) => fill((en as Record<string, string>)[k], ['OMR 12.500', 'OMR -2.500'][i]))],
    ] as const) {
        it(`${name}: الرقمُ فوق، وكلُّ سطرٍ تحته في سطره`, () => {
            render(<StatCard stat={{ key: 'sales', label: 'x', value: '10.000', icon: 'trending-up', color: 'success', hint: ['h', ...lines].join('\n') }} />);
            const hint = screen.getByTestId('stat-hint');
            expect(hint).toHaveClass('whitespace-pre-line');
            expect(hint.textContent?.split('\n')).toEqual(['h', ...lines]);
            expect(screen.getByTestId('stat-card')).toHaveClass('h-full');
        });
    }

    it('كلُّ نصٍّ جديدٍ له ترجمةٌ إنجليزيّة تحفظ مواضعَ أرقامه ولا عربيّةَ فيها', () => {
        for (const key of [...AR, ...NOTES]) {
            const text = (en as Record<string, string>)[key];
            expect(text, key).toBeTruthy();
            expect(text).not.toMatch(/[\u0600-\u06FF]/);
            for (const slot of key.match(/:[an]\b/g) ?? []) expect(text).toContain(slot);
        }
    });
});
