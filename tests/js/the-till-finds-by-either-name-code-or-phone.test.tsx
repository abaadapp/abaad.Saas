import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { pageProps } from './setup';
import { usePosCart } from '@/hooks/usePosCart';
import DataTable from '@/Components/DataTable';

vi.mock('@/Layouts/PosLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/Layouts/AdminLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/hooks/useLiveFeed', () => ({ default: () => ({ data: null }) }));
vi.mock('@/Components/ExportMenu', () => ({ default: () => <div /> }));
vi.mock('@/hooks/useLiveStock', () => ({ default: (_url: string, p: unknown[]) => ({ products: p, updatedAt: null }) }));

/*
 * الصندوقُ يجد بقاعدة البحث الواحدة (`lib/search`) — أيًّا كانت لغةُ الواجهة.
 *
 *   - الشبكة: الاسمان والرمز والباركود. والحقلُ يقول «بالاسم أو الرمز»، وكان
 *     لا يقرأ الرمزَ قطّ. وكلُّ كلمةٍ في أحدها بأيّ ترتيب، بلا همزةٍ ولا تاءٍ
 *     مربوطةٍ ولا حالة أحرف — والرمزُ التامّ أوّلًا.
 *   - العملاء: بالاسمين، وبالهاتف بأرقامه لا كما خُزّن.
 */

const product = (id: number, name: string, over: Record<string, unknown> = {}) => ({
    id, name, name_en: null, label: name, cat: 'باقات', price: 5, cost: 1, qty: 10,
    sku: `S-${id}`, barcode: `B-${id}`, image: null, stock_status: 'متوفر', tracks_stock: true,
    active: true, published: true, pos_enabled: true, alert: 0, tax: 0, ...over,
});

/** الواجهةُ الإنجليزيّة تعرض `label` = الاسم الإنجليزيّ إن وُجد — والبحثُ لا يتبعها */
function till(locale: 'ar' | 'en') {
    const label = (name: string, en: string | null) => (locale === 'en' && en ? en : name);
    for (const k of Object.keys(pageProps)) delete (pageProps as Record<string, unknown>)[k];
    Object.assign(pageProps, {
        translations: {},
        products: [
            // يسبق «حقيبة ورد» في الكتالوج ويحوي أرقامَ باركودها — فلا يتقدّمها إلّا الترتيبُ بالدرجة
            product(5, 'باقة 16291041500213', { sku: 'BQ-16', barcode: '16291041500213' }),
            product(1, 'حقيبة ورد', { name_en: 'Flower Bag', label: label('حقيبة ورد', 'Flower Bag'), sku: 'BAG-2', barcode: '6291041500213' }),
            product(2, 'باقة ورد Large', { sku: 'BQ-3', barcode: null }),
            product(3, 'محمد ٢', { sku: null, barcode: null }),
            product(4, 'أحمد', { sku: null, barcode: null }),
        ],
        categories: [{ value: 'الكل', label: 'الكل' }, { value: 'باقات', label: 'باقات' }],
        seasons: [], customers: [], addons: [], addonsLayout: 'strip', coupons: [], resumeCart: null, settings: {},
        orderOptions: undefined, customOrder: { templates: [] },
        context: { currency: { code: 'OMR', name: 'ريال', symbol: 'ر.ع', rate: 1, is_base: true, active: true, decimals: 3 } },
    });
}

const NAMES: Record<number, { ar: string; en: string }> = {
    1: { ar: 'حقيبة ورد', en: 'Flower Bag' },
    2: { ar: 'باقة ورد Large', en: 'باقة ورد Large' },
    3: { ar: 'محمد ٢', en: 'محمد ٢' },
    4: { ar: 'أحمد', en: 'أحمد' },
    5: { ar: 'باقة 16291041500213', en: 'باقة 16291041500213' },
};

async function shown(locale: 'ar' | 'en', q: string): Promise<number[]> {
    till(locale);
    const { default: PosIndex } = await import('@/Pages/Pos/Index');
    const view = render(<PosIndex />);
    fireEvent.change(screen.getByPlaceholderText('ابحث عن منتج بالاسم أو الرمز…'), { target: { value: q } });

    const html = view.container.innerHTML;
    const at = (id: number) => html.indexOf(`>${NAMES[id][locale]}<`);
    const ids = Object.keys(NAMES).map(Number).filter((id) => at(id) >= 0);
    view.unmount();

    // بترتيب ظهورها في الشبكة
    return ids.sort((a, b) => at(a) - at(b));
}

describe('شبكةُ الصندوق', () => {
    beforeEach(() => localStorage.clear());

    it.each(['ar', 'en'] as const)('الواجهة %s: بالاسمين والرمز والباركود، وبلا همزةٍ ولا تاءٍ مربوطة', async (locale) => {
        expect(await shown(locale, 'حقيبه')).toEqual([1]);
        expect(await shown(locale, 'FLOWER')).toEqual([1]);
        expect(await shown(locale, 'large ورد')).toEqual([2]);
        expect(await shown(locale, 'bq-3')).toEqual([2]);
        expect(await shown(locale, 'احمد')).toEqual([4]);
        expect(await shown(locale, 'محمد 2')).toEqual([3]);
        expect(await shown(locale, 'ورد تغليف')).toEqual([]);
    });

    it('والباركودُ التامّ أوّلًا — قبل صنفٍ سبقه يحوي أرقامه', async () => {
        expect(await shown('ar', '6291041500213')).toEqual([1, 5]);
    });
});

describe('عملاءُ الصندوق', () => {
    const customers = [
        { id: 1, name: 'أحمد البلوشي', name_en: 'Ahmed Al Balushi', label: 'أحمد البلوشي', phone: '+968 9123 4567', points: 0, language: 'ar' },
        { id: 2, name: 'سالمة', name_en: null, label: 'سالمة', phone: '٩٩٨٨-٧٧٦٦', points: 0, language: 'ar' },
    ];
    const cart = () =>
        renderHook(() =>
            usePosCart({
                products: [], customers, coupons: [],
                loyalty: { redeemMaxPct: 50, earnRate: 1, redeemMin: 100 },
                resume: null,
                currency: { code: 'OMR', name: 'ريال', symbol: 'ر.ع', rate: 1, is_base: true, active: true },
                onToast: vi.fn(),
            }),
        );
    const found = (result: ReturnType<typeof cart>['result'], q: string) => {
        act(() => result.current.setCustomerSearch(q));

        return result.current.filteredCustomers.map((c) => c.id);
    };

    beforeEach(() => localStorage.clear());

    it('بالاسمين وبأيّ ترتيب وبلا همزةٍ ولا تاءٍ مربوطة', () => {
        const { result } = cart();

        expect(found(result, 'احمد')).toEqual([1]);
        expect(found(result, 'balushi ahmed')).toEqual([1]);
        expect(found(result, 'سالمه')).toEqual([2]);
    });

    it('وبالهاتف بأرقامه لا كما خُزّن — بمفتاح عُمان وبدونه وبأرقامٍ عربيّة', () => {
        const { result } = cart();

        expect(found(result, '91234567')).toEqual([1]);
        expect(found(result, '96891234567')).toEqual([1]);
        expect(found(result, '99887766')).toEqual([2]);
        expect(found(result, '٩٩٨٨')).toEqual([2]);
    });
});

describe('الجدولُ المحلّيّ (عملاءُ الصندوق ومدفوعاتُه وبقيّةُ الجداول المحلّيّة)', () => {
    const rows = [
        { id: 1, name: 'أحمد البلوشي', payment: 'نقدي' },
        { id: 2, name: 'Flower Shop ورد', payment: 'بطاقة' },
        { id: 3, name: 'مدرسة الورود', payment: 'تحويل' },
    ];

    function table() {
        render(
            <DataTable
                rows={rows}
                rowKey={(r) => r.id}
                columns={[{ key: 'name', header: 'الاسم' }]}
                searchPlaceholder="ابحث…"
                searchable={(r) => `${r.name} ${r.payment}`}
            />,
        );
    }
    const type = (q: string) => fireEvent.change(screen.getByPlaceholderText('ابحث…'), { target: { value: q } });
    const visible = () => rows.filter((r) => screen.queryByText(r.name) !== null).map((r) => r.id);

    beforeEach(() => {
        for (const k of Object.keys(pageProps)) delete (pageProps as Record<string, unknown>)[k];
        Object.assign(pageProps, { translations: {}, context: { currency: { code: 'OMR', symbol: 'ر.ع', decimals: 3 } } });
    });

    it('بلا همزةٍ ولا تاءٍ مربوطة، وكلماتٌ بأيّ ترتيب', () => {
        table();
        type('احمد');
        expect(visible()).toEqual([1]);
        type('ورد flower');
        expect(visible()).toEqual([2]);
        type('مدرسه');
        expect(visible()).toEqual([3]);
        type('ورد تغليف');
        expect(visible()).toEqual([]);
    });
});
