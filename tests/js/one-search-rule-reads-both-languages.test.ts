import { describe, expect, it } from 'vitest';

import cases from '../fixtures/search-fold.json';
import { fold as foldFromPages } from '@/lib/pages';
import { fold, matches, rank, search } from '@/lib/search';

/*
 * قاعدةُ البحث في الواجهة — بالأمثلة نفسها التي يقرؤها اختبارُ الخادم
 * (`OneSearchRuleReadsBothLanguagesTest`). إن افترقت القاعدتان سقط أحدُهما.
 */

describe('قاعدة البحث الواحدة', () => {
    it.each(cases.fold as [string, string][])('تطبيع «%s» ← «%s» للمطابقة وحدها', (typed, folded) => {
        expect(fold(typed)).toBe(folded);
    });

    it.each(cases.match as [string, (string | null)[], boolean][])('«%s» في %j ← %s', (query, fields, expected) => {
        expect(matches(query, ...fields)).toBe(expected);
    });

    it.each(cases.rank as [string, string[], string[], number][])('درجة «%s»', (query, codes, names, expected) => {
        expect(rank(query, codes, names)).toBe(expected);
    });

    it('`fold` من صفحة الدليل هي القاعدةُ نفسُها لا نسخةٌ منها', () => {
        expect(foldFromPages).toBe(fold);
    });

    it('الرمزُ الممسوح أوّلًا ثمّ الاسمُ التامّ ثمّ ما يبدأ به — والترتيبُ الأصليّ بين المتساويين', () => {
        const rows = [
            { name: 'حقيبة ورد', name_en: 'Flower Bag', sku: 'BAG-2', barcode: null },
            { name: 'ورد أحمر', name_en: null, sku: 'R-9', barcode: '6291' },
            { name: 'باقة ورد Large', name_en: null, sku: 'ورد', barcode: null },
            { name: 'ورد', name_en: 'Rose', sku: 'R-1', barcode: null },
        ];
        const fields = (r: (typeof rows)[number]) => [r.name, r.name_en, r.sku, r.barcode];

        expect(search(rows, 'ورد', fields, (r) => [r.sku, r.barcode], (r) => [r.name, r.name_en]).map((r) => r.name)).toEqual([
            'باقة ورد Large', // رمزُه «ورد» تمامًا
            'ورد', // اسمُه «ورد» تمامًا
            'ورد أحمر', // يبدأ بـ«ورد»
            'حقيبة ورد',
        ]);
        expect(search(rows, '6291', fields, (r) => [r.sku, r.barcode]).map((r) => r.name)).toEqual(['ورد أحمر']);
        expect(search(rows, '', fields)).toEqual(rows);
    });
});
