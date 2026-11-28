import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';

/**
 * «قبض عند التسليم» من جهة الشاشة — والخادمُ يحرس ما يقع (`AnOrderIsCollectedOnDeliveryOnceTest`).
 *
 * ═══ ما يُحرس ═══
 *
 *   - من لا يقبضه يُقال له لماذا، ولا زرّ.
 *   - الزرُّ يفتح نافذةً بالمتبقّي، ويُقال قبل الحفظ إنّ الفاتورة تُصدر إن لم تكن.
 *   - «اترك المبلغ الزائد رصيدًا للعميل» لا يظهر ما لم يزد المبلغ، ولا يُختار وحدَه.
 *   - ومفتاحُ المحاولة واحدٌ في كلّ حفظٍ من النافذة نفسِها.
 */

const sent: { url: string; data: Record<string, unknown> }[] = [];
// وما يردّه الخادم على الحقول — يُبدَّل في الاختبار
const errors: Record<string, string> = {};

vi.mock('@inertiajs/react', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@inertiajs/react');

    const useForm = (initial: Record<string, unknown>) => {
        const [data, setData] = useState(initial);
        let transform = (d: Record<string, unknown>) => d;

        return {
            data,
            errors,
            processing: false,
            setData: (key: string, value: unknown) => setData((d) => ({ ...d, [key]: value })),
            transform: (fn: (d: Record<string, unknown>) => Record<string, unknown>) => {
                transform = fn;
            },
            post: (url: string) => sent.push({ url, data: transform(data) }),
        };
    };

    return { ...actual, usePage: () => ({ props: pageProps, url: '/', component: 'Test' }), useForm };
});

const { CollectOnDeliveryButton } = await import('@/Components/CollectOnDelivery');

const m = (v: number) => v.toFixed(3);
const options = { methods: ['نقدي', 'تحويل', 'شيك'], bank_methods: ['تحويل', 'شيك'], cheque: 'شيك', accounts: [{ id: 3, name: 'بنك مسقط', is_primary: true }] };
const offer = (over = {}) => ({ may: true, refusal: null, due: 15, invoice: 'CINV-7', issues_invoice: false, ...over });

describe('قبض عند التسليم', () => {
    beforeEach(() => {
        sent.length = 0;
        for (const k of Object.keys(errors)) delete errors[k];
        globalThis.sessionStorage?.clear();
    });

    it('من لا يقبضه يُقال له لماذا — ولا زرّ', () => {
        render(<CollectOnDeliveryButton number="WEB-9" offer={offer({ may: false, refusal: 'يحتاج صلاحية' })} options={options} m={m} />);

        expect(screen.getByTestId('cod-refusal')).toHaveTextContent('يحتاج صلاحية');
        expect(screen.queryByTestId('cod-open')).toBeNull();
    });

    it('النافذةُ بالمتبقّي، ولا تُرسل شيئًا حتى يُحفظ', async () => {
        render(<CollectOnDeliveryButton number="WEB-9" offer={offer()} options={options} m={m} />);
        expect(screen.queryByTestId('cod-form')).toBeNull();

        await userEvent.click(screen.getByTestId('cod-open'));
        expect(screen.getByTestId('cod-due')).toHaveTextContent('15.000');
        expect(screen.getByTestId('cod-amount')).toHaveValue('15');
        expect(screen.queryByTestId('cod-issues-invoice')).toBeNull();
        expect(sent).toHaveLength(0);
    });

    it('طلبٌ بلا فاتورة: يُقال قبل الحفظ إنّها تُصدر', async () => {
        render(<CollectOnDeliveryButton number="WEB-9" offer={offer({ invoice: null, issues_invoice: true, due: 25 })} options={options} m={m} />);
        await userEvent.click(screen.getByTestId('cod-open'));

        expect(screen.getByTestId('cod-issues-invoice')).toBeInTheDocument();
    });

    it('الزائدُ لا يُترك رصيدًا إلّا بطلبٍ صريح — ومفتاحُ المحاولة واحد', async () => {
        render(<CollectOnDeliveryButton number="WEB-9" offer={offer()} options={options} m={m} />);
        await userEvent.click(screen.getByTestId('cod-open'));
        expect(screen.queryByTestId('cod-leave-excess')).toBeNull();

        const amount = screen.getByTestId('cod-amount');
        await userEvent.clear(amount);
        await userEvent.type(amount, '20');
        expect(screen.getByTestId('cod-excess')).toHaveTextContent('5.000');
        expect(screen.getByTestId('cod-leave-excess-box')).not.toBeChecked();

        await userEvent.click(screen.getByTestId('cod-save'));
        expect(sent[0].data.leave_excess).toBe(false);
        expect(sent[0].url).toContain('WEB-9');

        await userEvent.click(screen.getByTestId('cod-leave-excess-box'));
        await userEvent.click(screen.getByTestId('cod-save'));
        expect(sent[1].data.leave_excess).toBe(true);
        expect(sent[1].data.amount).toBe('20.000');
        // مدخلاتٌ أخرى عمليّةٌ أخرى بمفتاحٍ آخر — والمدخلاتُ نفسُها بالمفتاح نفسِه
        expect(sent[1].data.request_key).not.toBe(sent[0].data.request_key);
        await userEvent.click(screen.getByTestId('cod-save'));
        expect(sent[2].data.request_key).toBe(sent[1].data.request_key);
        expect(String(sent[0].data.request_key).length).toBeGreaterThan(8);
    });

    it('والحسابُ البنكيّ لا يُرسل مع النقد', async () => {
        render(<CollectOnDeliveryButton number="WEB-9" offer={offer()} options={options} m={m} />);
        await userEvent.click(screen.getByTestId('cod-open'));
        await userEvent.click(screen.getByTestId('cod-save'));

        expect(sent[0].data.method).toBe('نقدي');
        expect(sent[0].data.bank_account_id).toBe('');
    });

    it('تحصيلٌ مطابقٌ بمفتاحٍ آخر: يُقال ما سُجّل، و«هذا تحصيل جديد» يُرسل التأكيد', async () => {
        errors.duplicate = 'سُجّل قبل قليل تحصيلٌ مطابق';
        render(<CollectOnDeliveryButton number="WEB-9" offer={offer()} options={options} m={m} />);
        await userEvent.click(screen.getByTestId('cod-open'));

        expect(screen.getByTestId('cod-repeat')).toHaveTextContent('سُجّل قبل قليل');
        await userEvent.click(screen.getByTestId('cod-confirm-new'));
        expect(sent[0].data.confirm_new).toBe(true);
    });
});
