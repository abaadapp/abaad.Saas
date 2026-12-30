import type { useTranslate } from '@/lib/i18n';

/** لماذا تبقى ضريبةُ مرتجعٍ مستحقّةً حتى تُراجع. من الخادم وحدَه (`finance/support/vat_returns.ts`) */
export type VatWhy = 'late' | 'not_back' | 'no_policy' | 'no_date';
export interface VatWarning {
    tax: number;
    /** يومُ البيع أو خروج البضاعة */
    on: string | null;
    why: VatWhy;
}
export const VAT_WHY: Record<VatWhy, string> = {
    late: 'مضى على البيع أكثر من ثلاثة أشهر',
    not_back: 'لم ترجع البضاعة كلها',
    no_policy: 'لم تُؤكَّد سياسة خصم معلنة',
    no_date: 'تاريخ البيع غير معروف',
};
/** جملةٌ تُقال قبل الإلغاء: لا تمنعه، وتقول ما يبقى */
export const vatSentence = (t: ReturnType<typeof useTranslate>, v: VatWarning, money: (n: number) => string): string =>
    t(':why. يمكنك المتابعة ورد المبلغ، لكن ضريبة :a تبقى مستحقة حتى يراجعها محاسبك.', { why: t(VAT_WHY[v.why]), a: money(v.tax) });
