import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { vatSentence } from '@/lib/vat-review';

/** الإلغاءُ لا يُمنع: تُقال ضريبتُه وحدَها. والقرارُ لا يُحفظ بلا كلمة المحاسب */
const post = vi.hoisted(() => vi.fn());
const form = vi.hoisted(() => ({ data: {} as Record<string, unknown> }));
vi.mock('@inertiajs/react', async () => {
    const { useState } = await import('react');
    const { pageProps } = await import('./setup');
    return {
        ...(await vi.importActual<Record<string, unknown>>('@inertiajs/react')),
        usePage: () => ({ props: pageProps, url: '/', component: 'Test' }),
        useForm: (start: Record<string, unknown>) => {
            const [data, set] = useState(start);
            form.data = data;
            return { data, errors: {}, processing: false, setData: (k: string, v: unknown) => set((d) => ({ ...d, [k]: v })), post };
        },
    };
});
const { Decide } = await import('@/Pages/Admin/Finance/VatReturns');
const t = ((s: string, v: Record<string, string> = {}) => Object.entries(v).reduce((out, [k, x]) => out.replace(`:${k}`, x), s)) as Parameters<typeof vatSentence>[0];

describe('ضريبةُ المرتجعات', () => {
    beforeEach(() => post.mockClear());
    it('التنبيهُ يقول السببَ والمبلغ، وأنّ المتابعة ممكنة', () => {
        const s = vatSentence(t, { tax: 0.5, on: '2026-09-01', why: 'late' }, (v) => v.toFixed(3));
        for (const part of ['أكثر من ثلاثة أشهر', 'يمكنك المتابعة', '0.500', 'محاسبك']) expect(s).toContain(part);
    });
    it('لا يُحفظ قبل الاختيار والملاحظة وكلمة المحاسب', () => {
        render(<Decide row={{ id: 7, reference: 'INV-7', tax: 0.5, why: 'late' }} money={(v) => v.toFixed(3)} onClose={() => {}} />);
        const save = () => screen.getByTestId('vat-submit') as HTMLButtonElement;
        expect(save().disabled).toBe(true); fireEvent.click(screen.getByTestId('vat-keep')); fireEvent.change(screen.getByLabelText('ملاحظة المراجعة'), { target: { value: 'راجعها' } }); expect(save().disabled).toBe(true);
        fireEvent.click(screen.getByTestId('vat-confirmed')); expect(save().disabled).toBe(false); fireEvent.click(save()); expect(post).toHaveBeenCalledOnce(); expect(form.data).toEqual({ allow: false, note: 'راجعها', confirmed: true });
    });
});
