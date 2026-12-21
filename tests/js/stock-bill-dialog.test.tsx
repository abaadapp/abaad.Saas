import { useRef, useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';
import { stockBillTotals, stockLineError, stockLineNet } from '@/lib/supplier-bills';

const posted: { url: string; data: Record<string, unknown> }[] = [];

vi.mock('@inertiajs/react', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@inertiajs/react');

    const useForm = (initial: Record<string, unknown>) => {
        const [data, setState] = useState(initial);
        const shape = useRef<((d: Record<string, unknown>) => Record<string, unknown>) | null>(null);
        const setData = (key: unknown, value?: unknown) =>
            setState((d) => (typeof key === 'object' ? (key as Record<string, unknown>) : { ...d, [key as string]: value }));

        return {
            data, errors: {} as Record<string, string>, processing: false, setData,
            post: (url: string) => posted.push({ url, data: shape.current ? shape.current(data) : data }),
            reset: () => {}, clearErrors: () => {},
            transform: (fn: (d: Record<string, unknown>) => Record<string, unknown>) => {
                shape.current = fn;
            },
        };
    };

    return { ...actual, usePage: () => ({ props: pageProps, url: '/', component: 'Test' }), router: { reload: vi.fn() }, Head: () => null, useForm };
});

vi.mock('@/Components/Field', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@/Components/Field');

    return {
        ...actual,
        Select: ({ options, value, onChange, placeholder, id }: { id?: string; options: { label: string; value: string | number }[]; value?: string | number | null; onChange?: (e: { target: { value: string; name: string } }) => void; placeholder?: string }) => (
            <select id={id} value={value == null ? '' : String(value)} onChange={(e) => onChange?.({ target: { value: e.target.value, name: '' } })}>
                {placeholder !== undefined && <option value="">{placeholder}</option>}
                {options.map((o) => (
                    <option key={o.value} value={String(o.value)}>{o.label}</option>
                ))}
            </select>
        ),
    };
});

const StockBillDialog = (await import('@/Components/StockBillDialog')).default;

/**
 * سندُ المشتريات المخزونية: البنودُ وإجماليُّها قبل الحفظ كما يحسبه الخادم (خصمُ السطر ثمّ الضريبة)، ولا يُحفظ ما فيه خطأ.
 */
describe('حساب البنود', () => {
    it('خصمُ السطر يُطرح من قيمته ثمّ تُحسب الضريبةُ على المجموع', () => {
        const lines = [
            { product_id: '1', quantity: '4', cost: '2.500', discount: '1' },
            { product_id: '2', quantity: '1', cost: '10', discount: '' },
        ];

        expect(stockLineNet(lines[0])).toBe(9);
        expect(stockBillTotals(lines, 5)).toEqual({ subtotal: 19, tax: 0.95, total: 19.95 });
    });

    it('خصمٌ أكبر من قيمة السطر يُحصر ويُعلَّم خطأ', () => {
        const l = { product_id: '1', quantity: '2', cost: '3', discount: '9' };

        expect(stockLineNet(l)).toBe(0);
        expect(stockLineError(l)).toBe('discount');
    });

    it('التقريبُ إلى ثلاث منازل لكلّ خطوة', () => {
        expect(stockBillTotals([{ product_id: '1', quantity: '3', cost: '0.3333', discount: '' }], 5).subtotal).toBe(1);
        expect(stockLineError({ product_id: '1', quantity: '1.5', cost: '1', discount: '' })).toBe('quantity');
        expect(stockLineError({ product_id: '', quantity: '1', cost: '1', discount: '' })).toBe('product');
        expect(stockLineError({ product_id: '1', quantity: '1', cost: '0', discount: '' })).toBe('cost');
    });
});

describe('نافذة السند', () => {
    beforeEach(() => {
        posted.length = 0;
        Object.assign(pageProps, { translations: {}, locale: 'ar' });
    });

    const draw = () => {
        const onClose = vi.fn();
        render(
            <StockBillDialog
                open
                onClose={onClose}
                suppliers={[{ value: 1, label: 'ورد' }]}
                branches={[{ value: '1', label: 'الرئيسي' }, { value: '2', label: 'الثاني' }]}
                products={[{ value: '11', label: 'وردة', cost: 3.5 }, { value: '12', label: 'شمعة', cost: 0 }]}
                today="2027-02-10"
                taxRate={5}
            />,
        );

        return userEvent.setup();
    };

    it('لا يُحفظ قبل اكتمال المورّد والرقم والبنود', async () => {
        draw();
        const dialog = screen.getByRole('dialog');

        expect(within(dialog).getByRole('button', { name: /حفظ سند المورّد/ })).toBeDisabled();
    });

    it('الصنفُ يملأ تكلفتَه من بطاقته (قابلةً للتعديل) والمعاينةُ تُظهر الضريبةَ والإجمالي', async () => {
        const user = draw();
        const d = screen.getByRole('dialog');
        await user.selectOptions(within(d).getByLabelText('الصنف', { selector: '#sb-product-0' }), '11');

        expect(within(d).getByLabelText('تكلفة الوحدة')).toHaveValue('3.5');
        await user.clear(within(d).getByLabelText('الكمية'));
        await user.type(within(d).getByLabelText('الكمية'), '4');
        // 4 × 3.5 = 14 + ضريبة 5% = 14.7
        expect(d.textContent).toContain('14.700');
    });

    it('يُرسل البنودَ بالفرع والمورّد — وخصمُ البند حين يُكتب فقط', async () => {
        const user = draw();
        const d = screen.getByRole('dialog');
        await user.selectOptions(within(d).getByLabelText(/^المورّد/), '1');
        await user.type(within(d).getByLabelText(/رقم سند المورّد/), 'ST-7');
        await user.selectOptions(within(d).getByLabelText('الصنف', { selector: '#sb-product-0' }), '12');
        await user.type(within(d).getByLabelText('تكلفة الوحدة'), '2');
        await user.click(within(d).getByRole('button', { name: /إضافة بند/ }));
        await user.selectOptions(within(d).getByLabelText('الصنف', { selector: '#sb-product-1' }), '11');
        await user.type(within(d).getByLabelText('خصم البند', { selector: '#sb-disc-1' }), '0.5');
        await user.click(within(d).getByRole('button', { name: /حفظ سند المورّد/ }));

        expect(posted[0].url).toContain('purchases.invoices.stock.store');
        expect(posted[0].data).toMatchObject({ supplier_id: '1', branch_id: '1', supplier_ref: 'ST-7', issued_at: '2027-02-10', due_at: null });
        expect(posted[0].data.items).toEqual([
            { product_id: '12', quantity: '1', cost: '2' },
            { product_id: '11', quantity: '1', cost: '3.5', discount: '0.5' },
        ]);
    });
});
