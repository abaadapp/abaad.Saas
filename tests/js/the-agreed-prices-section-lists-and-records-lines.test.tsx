import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { pageProps } from './setup';
import AgreementsPanel, { type PriceAgreement } from '@/Pages/Admin/Boutiques/AgreementsPanel';

const post = vi.fn();

/* النموذجُ يُستبدل بحالةٍ محلّيّة تلتقط الإرسال — فيُقاس ما يُرسل وإلى أين */
vi.mock('@inertiajs/react', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@inertiajs/react');

    return {
        ...actual,
        usePage: () => ({ props: pageProps, url: '/', component: 'Test' }),
        useForm: (initial: Record<string, string>) => {
            const [data, setData] = useState(initial);

            return {
                data, errors: {}, processing: false,
                setData: (k: string, v: string) => setData((d) => ({ ...d, [k]: v })),
                reset: () => setData(initial), clearErrors: () => {},
                post: (url: string, opts: unknown) => post(url, data, opts),
            };
        },
    };
});

/* قائمةُ Radix لا تُختار في jsdom — فتُرسم قائمةً أصليّة بالعقد نفسِه */
vi.mock('@/Components/Field', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@/Components/Field');

    return {
        ...actual,
        Select: ({ options, value, onChange, 'aria-label': label }: {
            options: { label: string; value: string | number }[];
            value?: string | number | null;
            onChange?: (e: { target: { value: string; name: string } }) => void;
            'aria-label'?: string;
        }) => (
            <select aria-label={label} value={value ?? ''} onChange={(e) => onChange?.({ target: { value: e.target.value, name: '' } })}>
                <option value="" />
                {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
        ),
    };
});

const currency = { id: 1, code: 'OMR', name: 'ريال عماني', symbol: 'ر.ع', rate: 1, is_base: true, active: true, decimals: 3 } as never;
const products = [{ id: 7, name: 'خاتم' }, { id: 8, name: 'سوار' }];

const line = (over: Partial<PriceAgreement> = {}): PriceAgreement => ({
    id: 1, product: 'خاتم', variant: null, price: 9.5, starts_on: '2027-02-01', ends_on: null, reference: 'اتفاق 1',
    by: 'المالك', at: '2027-02-01 09:00', last_day: null, ending: null, can_end: true, state: 'active', ...over,
});

const draw = (agreements: PriceAgreement[]) => render(<AgreementsPanel boutiqueId={3} agreements={agreements} products={products} currency={currency} />);

describe('قسم الأسعار المتفق عليها', () => {
    afterEach(() => { cleanup(); post.mockClear(); });

    it('يشرح الأثر ويقول إنّه لا يسري إلا بالسياسة', () => {
        draw([]);

        expect(screen.getByTestId('agreements-explain').textContent).toContain('مشغّلة لمتجرك');
        expect(screen.getByTestId('agreements-empty')).toBeInTheDocument();
    });

    it('يعرض كلّ سطرٍ بحاله ومرجعه ومن سجّله، بلا زرّ تعديل أو حذف', () => {
        draw([line(), line({ id: 2, state: 'ended', can_end: false, last_day: '2027-01-31', ends_on: '2027-01-31', starts_on: '2027-01-01' }), line({ id: 3, state: 'upcoming', starts_on: '2027-03-01' })]);

        expect(screen.getByText('ساري')).toBeInTheDocument();
        expect(screen.getByText('منتهٍ')).toBeInTheDocument();
        expect(screen.getByText('لم يبدأ')).toBeInTheDocument();
        expect(screen.getAllByText(/المرجع: اتفاق 1/).length).toBe(3);
        expect(screen.queryByRole('button', { name: /حذف|تعديل/ })).toBeNull();
        // «إنهاء» لما يسري أو لم يبدأ وحده — لا لمنتهٍ
        expect(screen.getByTestId('agreement-end-1')).toBeInTheDocument();
        expect(screen.queryByTestId('agreement-end-2')).toBeNull();
        expect(screen.getByTestId('agreement-end-3')).toBeInTheDocument();
    });

    it('يقول ما بعد الانتهاء ويعرض الإنهاء بتاريخه ومرجعه ولا يعرض زرًّا له', () => {
        draw([line({ id: 5, state: 'ended', can_end: false, last_day: '2027-02-14', ending: { effective_on: '2027-02-15', reference: 'قرار 4', by: 'المالك', at: '2027-02-10 10:00' } }), line({ id: 6, state: 'ending', last_day: '2027-03-01' })]);

        expect(screen.getByTestId('agreements-explain').textContent).toContain('تعود القطعة لسعرها وعمولتها العاديين');
        expect(screen.getByTestId('agreement-ending-5').textContent).toContain('2027-02-15');
        expect(screen.getByTestId('agreement-ending-5').textContent).toContain('قرار 4');
        expect(screen.queryByTestId('agreement-end-5')).toBeNull();
        expect(screen.getByText('آخر يوم للاتفاق: 2027-03-01')).toBeInTheDocument();
    });

    it('الإنهاء يشرح معنى التاريخ ويرسل التاريخ والمرجع إلى بابه', () => {
        draw([line({ id: 9 })]);
        fireEvent.click(screen.getByTestId('agreement-end-9'));

        expect(screen.getByText(/آخر يوم للاتفاق هو اليوم السابق/)).toBeInTheDocument();
        const submit = screen.getByRole('button', { name: 'أنهِ الاتفاق' });
        expect(submit).toBeDisabled();
        fireEvent.change(screen.getByLabelText('يسري الإنهاء من'), { target: { value: '2027-03-01' } });
        fireEvent.change(screen.getByLabelText('مرجع الإنهاء'), { target: { value: 'قرار 7' } });
        expect(submit).not.toBeDisabled();
        fireEvent.submit(screen.getByTestId('agreement-end-form'));

        expect(post).toHaveBeenCalledTimes(1);
        expect(post.mock.calls[0][0]).toBe('/admin.boutiques.agreements.end/3/9');
        expect(post.mock.calls[0][1]).toEqual({ effective_on: '2027-03-01', reference: 'قرار 7' });
    });

    it('يرسل الصنف والسعر والتاريخ والمرجع إلى بابه، ولا يُرسل ناقصًا', () => {
        draw([]);
        fireEvent.click(screen.getByTestId('agreement-add'));

        const submit = screen.getByRole('button', { name: 'سجّل السعر' });
        expect(submit).toBeDisabled();

        fireEvent.change(screen.getByLabelText('الصنف'), { target: { value: '8' } });
        fireEvent.change(screen.getByLabelText('السعر المتفق عليه'), { target: { value: '4.250' } });
        fireEvent.change(screen.getByLabelText('مرجع الاتفاق'), { target: { value: 'اتفاق 9' } });
        expect(submit).not.toBeDisabled();
        fireEvent.submit(screen.getByTestId('agreement-form'));

        expect(post).toHaveBeenCalledTimes(1);
        expect(post.mock.calls[0][0]).toBe('/admin.boutiques.agreements.store/3');
        expect(post.mock.calls[0][1]).toMatchObject({ product_id: '8', price: '4.250', reference: 'اتفاق 9', ends_on: '' });
    });
});
