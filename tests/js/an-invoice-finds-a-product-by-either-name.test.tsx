import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { AddonDialog, ProductDialog, customerMatches } from '@/Pages/Admin/CustomerInvoices/Create';

/*
 * نافذةُ أصناف الفاتورة تجد الصنفَ بأيّ اسمٍ حُفظ له — وبرمزه وباركوده.
 *
 * والأسماءُ كما كتبها التاجر: عربيّة وإنجليزيّة ومختلطة. والكلماتُ بأيّ
 * ترتيب، وبلا همزةٍ ولا تاءٍ مربوطة ولا حالةِ أحرف. والمسموحُ تامًّا أوّلًا:
 * قارئُ الباركود يكتب ثمّ Enter، فيأخذ صنفَه لا أوّلَ صنفٍ يحوي أرقامَه.
 */

const PRODUCTS = [
    { id: 1, name: 'باقة 16291041500213', name_en: null, sku: 'BQ-16', barcode: '16291041500213', price: 9 },
    { id: 2, name: 'حقيبة ورد', name_en: 'Flower Bag', sku: 'BAG-2', barcode: '6291041500213', price: 12 },
    { id: 3, name: 'باقة ورد Large', name_en: null, sku: 'BQ-3', barcode: null, price: 20 },
    { id: 4, name: 'محمد ٢', name_en: null, sku: null, barcode: null, price: 1 },
];

function open() {
    const onPick = vi.fn();
    render(<ProductDialog open onOpenChange={vi.fn()} products={PRODUCTS} truncated={false} picked={[]} onPick={onPick} />);

    return { onPick, user: userEvent.setup() };
}

describe('نافذة أصناف الفاتورة', () => {
    it('الباركودُ الممسوح كاملًا يُضاف هو — ولو سبقه في الكتالوج صنفٌ يحوي أرقامه', async () => {
        const { onPick, user } = open();
        await user.type(screen.getByRole('textbox'), '6291041500213{Enter}');

        expect(onPick).toHaveBeenCalledTimes(1);
        expect(onPick.mock.calls[0][0].id).toBe(2);
    });

    it.each([
        ['flower', 2],
        ['FLOWER BAG', 2],
        ['حقيبه', 2],
        ['ورد bag', 2],
        ['large ورد', 3],
        ['LARGE', 3],
        ['محمد 2', 4],
        ['bq-3', 3],
    ])('«%s» يُضيف الصنف %i بـEnter', async (typed, id) => {
        const { onPick, user } = open();
        await user.type(screen.getByRole('textbox'), `${typed}{Enter}`);

        expect(onPick.mock.calls[0][0].id).toBe(id);
    });

    it('وكلمةٌ لا توجد في أيّ حقل لا تُبقي صنفًا', async () => {
        const { onPick, user } = open();
        await user.type(screen.getByRole('textbox'), 'ورد تغليف{Enter}');

        expect(onPick).not.toHaveBeenCalled();
    });
});

describe('الإضافات والعملاء في الفاتورة', () => {
    it('الإضافةُ تُوجد باسمها الآخر وبلا همزة', async () => {
        const onPick = vi.fn();
        render(
            <AddonDialog
                open
                onOpenChange={vi.fn()}
                addons={[
                    { id: 7, name: 'شوكولاتة فاخرة', name_en: 'Chocolate', price: 2 },
                    { id: 8, name: 'بالون', name_en: null, price: 1 },
                ]}
                truncated={false}
                picked={[]}
                onPick={onPick}
            />,
        );
        await userEvent.setup().type(screen.getByRole('textbox'), 'chocolate شوكولاته{Enter}');

        expect(onPick.mock.calls[0][0].id).toBe(7);
    });

    it('العميلُ يُوجد بأيّ اسمَيه وبكلماتٍ بأيّ ترتيب', () => {
        const ahmed = { name: 'أحمد البلوشي', name_en: 'Ahmed Al Balushi', phone_keys: ['91234567'] };

        expect(customerMatches(ahmed, 'احمد')).toBe(true);
        expect(customerMatches(ahmed, 'balushi ahmed')).toBe(true);
        expect(customerMatches(ahmed, 'البلوشي احمد')).toBe(true);
        expect(customerMatches(ahmed, '9123')).toBe(true);
        expect(customerMatches(ahmed, 'سالم')).toBe(false);
    });
});
