import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import PaymobRefundDecision, { type Decide } from '@/Components/PaymobRefundDecision';

/** «ماذا كان هذا الاسترجاع؟»: كلامُ تاجر، والضريبةُ لا تُخفَّض ولا تُذكر من تلقاء نفسها */
const post = vi.hoisted(() => vi.fn());
const sent = vi.hoisted(() => ({ body: null as null | Record<string, unknown> }));
vi.mock('@inertiajs/react', async () => {
    const { useState } = await import('react');
    const { pageProps } = await import('./setup');
    return {
        ...(await vi.importActual<Record<string, unknown>>('@inertiajs/react')),
        usePage: () => ({ props: pageProps, url: '/', component: 'Test' }),
        Link: ({ children, href, ...rest }: { children: React.ReactNode; href: string }) => <a href={href} {...rest}>{children}</a>,
        useForm: (start: Record<string, unknown>) => {
            const [data, set] = useState(start);
            let how = (d: Record<string, unknown>) => d;
            return { data, errors: {}, processing: false, setData: (k: string, v: unknown) => set((d) => ({ ...d, [k]: v })), transform: (f: typeof how) => (how = f), post: (url: string) => { sent.body = how(data); post(url); } };
        },
    };
});
const open = (over: Partial<Decide> = {}) => render(<PaymobRefundDecision id={7} decide={{ left: 5.25, type: 'intent', invoice: false, debt: true, order: 'W-7', tax: 0.25, ...over }} money={(v) => v.toFixed(3)} onClose={() => {}} />);
const pick = (key: string) => fireEvent.click(screen.getByTestId(`paymob-decide-${key}`));
const save = () => { fireEvent.change(screen.getByLabelText('السبب'), { target: { value: 'بطلب العميل' } }); fireEvent.click(screen.getByTestId('paymob-decide-submit')); };

describe('ماذا كان هذا الاسترجاع؟', () => {
    it('بضاعةُ الطلب تعود من صفحته، ولا يُحفظ شيءٌ من هنا', () => { open(); pick('goods'); expect(screen.getByTestId('paymob-decide-order')).toBeTruthy(); expect(screen.queryByTestId('paymob-decide-submit')).toBeNull(); });
    it('تخفيضُ السعر: بلا ضريبةٍ ما لم تُطلب ويؤكَّد شرطُها', () => {
        open(); pick('price'); save();
        expect(sent.body).toEqual({ kind: 'reduction', amount: '5.250', reason: 'بطلب العميل', basis: 'discount', confirmed: false, tax: null, token: expect.any(String) });
        fireEvent.click(screen.getByTestId('paymob-decide-lower')); save();
        expect(sent.body).toMatchObject({ confirmed: true, tax: '0.250' });
    });
    it('طلبٌ أُقفل تصحيحُه: تُسمّى قطعُه، ولا يُحفظ بلا قطعة', () => {
        open({ pieces: [{ id: 3, name: 'وردة', left: 2 }] }); pick('goods'); fireEvent.change(screen.getByLabelText('السبب'), { target: { value: 'بطلب العميل' } });
        expect((screen.getByTestId('paymob-decide-submit') as HTMLButtonElement).disabled).toBe(true);
        fireEvent.change(screen.getByLabelText('وردة'), { target: { value: '9' } }); save();
        expect(sent.body).toMatchObject({ kind: 'reduction', basis: 'return', tax: null, pieces: [{ id: 3, quantity: 2, sound: true }] });
    });
    it('خفضُ ضريبة المرتجع يحمل تاريخ رجوع البضاعة، والخصمُ لا يحمله', () => {
        open({ pieces: [{ id: 3, name: 'وردة', left: 2 }] }); pick('goods'); fireEvent.change(screen.getByLabelText('وردة'), { target: { value: '1' } }); fireEvent.click(screen.getByTestId('paymob-decide-lower'));
        fireEvent.change(screen.getByLabelText('تاريخ رجوع البضاعة'), { target: { value: '2026-12-01' } }); save(); expect(sent.body).toMatchObject({ basis: 'return', confirmed: true, returned_on: '2026-12-01' });
        pick('price'); save(); expect(sent.body).not.toHaveProperty('returned_on');
    });
    it('«ما زال مطالبًا بالدفع» خيارٌ ظاهرٌ دائمًا، وأوّلُها', () => { for (const over of [{}, { type: 'link' as const, invoice: true, order: null }]) { const { unmount } = open(over); expect(screen.getAllByRole('radio')[0].getAttribute('data-testid')).toBe('paymob-decide-debt'); unmount(); } });
    it('التعويضُ والدينُ لا يذكران ضريبةً', () => { open(); for (const [k, kind] of [['gift', 'compensation'], ['debt', 'debt']]) { pick(k); expect(screen.queryByTestId('paymob-decide-tax')).toBeNull(); save(); expect(sent.body).toEqual({ kind, amount: '5.250', reason: 'بطلب العميل', token: expect.any(String) }); } });
    it('متجرٌ غيرُ مسجَّل: لا ذكرَ للضريبة', () => { open({ tax: null }); pick('price'); expect(screen.queryByTestId('paymob-decide-tax')).toBeNull(); });
    it('فاتورةُ رابط: إشعارٌ دائنٌ عليها، وللبضاعة بابُها هنا', () => { open({ type: 'link', invoice: true, order: null }); pick('goods'); save(); expect(sent.body).toMatchObject({ kind: 'credit', basis: 'return' }); });
    it('ما لا بابَ له لا يُعرض: دينٌ لا يُحصَّل، وإشعارٌ بلا فاتورة', () => { open({ type: 'link', invoice: false, debt: false }); for (const k of ['goods', 'price', 'debt']) expect(screen.queryByTestId(`paymob-decide-${k}`)).toBeNull(); expect(screen.getByTestId('paymob-decide-gift')).toBeTruthy(); });
});
