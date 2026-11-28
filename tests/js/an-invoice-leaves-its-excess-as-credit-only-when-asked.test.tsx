import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';

/**
 * «اترك المبلغ الزائد رصيدًا للعميل» في نافذة التحصيل — من جهة الشاشة.
 *
 * ═══ ما يُحرس ═══
 *
 *   - لا يظهر الخيارُ ما لم يزد المبلغُ على الباقي، ولا يُختار وحدَه.
 *   - قبل الحفظ يُقال المستحقُّ على الفاتورة والزائدُ بالعملة.
 *   - يُرسل `leave_excess` صادقًا لمن اختاره وحده، وكاذبًا إن نزل المبلغُ إلى الباقي بعد اختياره.
 *   - ومفتاحُ المحاولة يُرسل مع كلّ حفظ.
 *
 * والخادمُ يحرس ما يقع (`AnInvoiceIsCollectedOnceAndNeverPastWhatItOwesTest`، قسم الجولة 16).
 */

const sent: { url: string; data: Record<string, unknown>; done: () => void }[] = [];
/** ما يردّه الخادمُ خطأً على الحقول — يُضبط قبل الرسم */
const reply: { errors: Record<string, string> } = { errors: {} };

vi.mock('@inertiajs/react', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@inertiajs/react');

    const useForm = (initial: Record<string, unknown>) => {
        const [data, setData] = useState(initial);
        let transform = (d: Record<string, unknown>) => d;

        return {
            data,
            errors: reply.errors,
            processing: false,
            setData: (key: string, value: unknown) => setData((d) => ({ ...d, [key]: value })),
            transform: (fn: (d: Record<string, unknown>) => Record<string, unknown>) => {
                transform = fn;
            },
            // والردُّ لا يصل حتّى يُنادى `done` — فإن لم يُنادَ فقد ضاع
            post: (url: string, options?: { onSuccess?: () => void }) =>
                sent.push({ url, data: transform(data), done: () => options?.onSuccess?.() }),
        };
    };

    return { ...actual, usePage: () => ({ props: pageProps, url: '/', component: 'Test' }), Head: () => null, useForm };
});

vi.mock('@/Layouts/AdminLayout', () => ({
    default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/Components/PaperFrame', () => ({ default: () => null }));

const { PayForm } = await import('@/Pages/Admin/CustomerInvoices/Show');

const invoice = (outstanding: number) =>
    ({ id: 9, customer_id: 7, outstanding, total: 25, tax_total: 0 }) as unknown as Parameters<typeof PayForm>[0]['invoice'];

const form = (outstanding = 15) =>
    render(<PayForm invoice={invoice(outstanding)} accounts={[]} methods={['نقدي', 'تحويل']} bankMethods={['تحويل']} onDone={() => {}} />);

const amount = () => screen.getAllByRole('textbox')[0];

beforeEach(() => {
    sent.length = 0;
    reply.errors = {};
    sessionStorage.clear();
    Object.assign(pageProps, { auth: { abilities: [], mayActions: [], user: { id: 11, businessId: 3 } } });
});

describe('تركُ الزائد رصيدًا للعميل', () => {

    it('لا يظهر والمبلغُ هو الباقي — ويُرسل التحصيلُ بلا خيارٍ وبمفتاحه', async () => {
        form(15);

        expect(screen.queryByTestId('leave-excess')).toBeNull();
        await userEvent.click(screen.getByRole('button', { name: 'حفظ التحصيل' }));

        expect(sent).toHaveLength(1);
        expect(sent[0].url).toBe('/admin/customer-payments');
        expect(sent[0].data.leave_excess).toBe(false);
        expect(String(sent[0].data.request_key)).not.toBe('');
        expect(sent[0].data.amount).toBe('15');
    });

    it('مبلغٌ أكبرُ من الباقي: يُقال المستحقُّ والزائد، والخيارُ غيرُ مختار', async () => {
        form(15);

        await userEvent.clear(amount());
        await userEvent.type(amount(), '20');

        const box = screen.getByTestId('leave-excess');
        expect(screen.getByTestId('excess-due').textContent).toContain('15.000');
        expect(screen.getByTestId('excess-amount').textContent).toContain('5.000');
        expect(box.textContent).toContain('اترك المبلغ الزائد رصيدًا للعميل');
        expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(false);
        expect(box.textContent).toContain('بدون هذا الخيار يُردّ');

        // ومن لم يختره يُرسل بلا خيار — فيردّه الخادم بالباقي
        await userEvent.click(screen.getByRole('button', { name: 'حفظ التحصيل' }));
        expect(sent[0].data.leave_excess).toBe(false);
    });

    it('ومن اختاره يُرسله — ومن اختاره ثمّ أنزل المبلغَ إلى الباقي لا يُرسله', async () => {
        form(15);

        await userEvent.clear(amount());
        await userEvent.type(amount(), '20');
        await userEvent.click(screen.getByRole('checkbox'));
        await userEvent.click(screen.getByRole('button', { name: 'حفظ التحصيل' }));
        expect(sent[0].data.leave_excess).toBe(true);
        expect(sent[0].data.amount).toBe('20');

        await userEvent.clear(amount());
        await userEvent.type(amount(), '15');
        expect(screen.queryByTestId('leave-excess')).toBeNull();
        await userEvent.click(screen.getByRole('button', { name: 'حفظ التحصيل' }));
        expect(sent[1].data.leave_excess).toBe(false);
    });

    it('وفاتورةٌ لم يبقَ عليها شيء: لا خيار — الدفعةُ المقدّمة بابُها «تحصيل على حساب العميل»', async () => {
        form(0);

        await userEvent.clear(amount());
        await userEvent.type(amount(), '5');

        expect(screen.queryByTestId('leave-excess')).toBeNull();
    });
});

/**
 * ومفتاحُ المحاولة يبقى حتّى يُرى النجاح — لا حتّى تُغلق النافذة.
 *
 * كان يولد مع النافذة: فإغلاقُها وفتحُها، أو تحديثُ الصفحة بعد ردٍّ ضاع، يولّد مفتاحًا
 * جديدًا — وتحصيلٌ جزئيٌّ يُعاد يُكتب ثانيةً. وهو هنا راحةٌ لا ضمان: الخادمُ يسأل عن
 * التحصيل المطابق بمفتاحٍ آخر (`AnInvoiceIsCollectedOnceAndNeverPastWhatItOwesTest`).
 */
describe('مفتاحُ المحاولة بعد ردٍّ ضاع', () => {
    const typeAndSave = async (value: string) => {
        await userEvent.clear(amount());
        await userEvent.type(amount(), value);
        await userEvent.click(screen.getByRole('button', { name: 'حفظ التحصيل' }));

        return sent[sent.length - 1];
    };

    it('نافذةٌ أُغلقت وفُتحت بعد ردٍّ ضاع: المفتاحُ نفسُه لعشرةٍ من خمسةَ عشر', async () => {
        const view = form(15);
        const first = await typeAndSave('10');
        view.unmount();

        form(15);
        const again = await typeAndSave('10');

        expect(String(first.data.request_key)).not.toBe('');
        expect(again.data.request_key).toBe(first.data.request_key);
        expect(again.data.amount).toBe('10');
    });

    it('وتحديثُ الصفحة (وحدةٌ تُحمَّل من جديد وذاكرةُ الجلسة باقية): المفتاحُ نفسُه', async () => {
        const view = form(15);
        const first = await typeAndSave('10');
        view.unmount();

        vi.resetModules();
        const Fresh = (await import('@/Pages/Admin/CustomerInvoices/Show')).PayForm;
        render(<Fresh invoice={invoice(15)} accounts={[]} methods={['نقدي', 'تحويل']} bankMethods={['تحويل']} onDone={() => {}} />);
        const again = await typeAndSave('10');

        expect(again.data.request_key).toBe(first.data.request_key);
    });

    it('ويُمحى حين يُرى النجاح — فالتحصيلُ التالي بمفتاحٍ جديد', async () => {
        const view = form(15);
        const first = await typeAndSave('10');
        first.done();
        expect(Object.keys(sessionStorage).filter((k) => k.startsWith('abaad.collect.pending'))).toHaveLength(0);
        view.unmount();

        form(5);
        const next = await typeAndSave('10');
        expect(next.data.request_key).not.toBe(first.data.request_key);
    });

    it('ومدخلاتٌ أخرى عمليّةٌ أخرى: مبلغٌ آخر أو وسيلةٌ أخرى بمفتاحٍ جديد', async () => {
        form(15);
        const ten = await typeAndSave('10');
        const eleven = await typeAndSave('11');
        const tenAgain = await typeAndSave('10.000');

        expect(eleven.data.request_key).not.toBe(ten.data.request_key);
        // وعشرةٌ بكتابةٍ أخرى عمليّةٌ أخرى ما دامت «11» بينهما حلّت محلّها
        expect(tenAgain.data.request_key).not.toBe(eleven.data.request_key);
    });

    it('ولكلّ متجرٍ ومستخدمٍ وفاتورةٍ مفتاحُه', async () => {
        const view = form(15);
        const mine = await typeAndSave('10');
        view.unmount();

        Object.assign(pageProps, { auth: { abilities: [], mayActions: [], user: { id: 11, businessId: 4 } } });
        form(15);
        const otherShop = await typeAndSave('10');

        expect(otherShop.data.request_key).not.toBe(mine.data.request_key);
    });

    it('وسؤالُ الخادم عن تحصيلٍ مطابق: يُعرض، و«هذا تحصيل جديد» يُرسل التأكيدَ بمفتاحٍ آخر', async () => {
        form(15);
        const first = await typeAndSave('10');
        expect(first.data.confirm_new).toBe(false);
        expect(screen.queryByTestId('repeat-warning')).toBeNull();

        reply.errors = { duplicate: 'سُجّل قبل قليل تحصيلٌ مطابق: RCPT-000007 الساعة 10:00 بيد المالك' };
        await userEvent.clear(amount());
        await userEvent.type(amount(), '10');

        expect(screen.getByTestId('repeat-warning').textContent).toContain('RCPT-000007');
        await userEvent.click(screen.getByRole('button', { name: 'هذا تحصيل جديد' }));

        const confirmed = sent[sent.length - 1];
        expect(confirmed.data.confirm_new).toBe(true);
        expect(confirmed.data.request_key).not.toBe(first.data.request_key);
    });

    it('وذاكرةُ الجلسة الممنوعة لا توقف التحصيل: المفتاحُ في ذاكرة الصفحة حتّى تُغلق النافذة وتُفتح', async () => {
        const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('blocked');
        });
        const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new Error('blocked');
        });

        const view = form(15);
        const first = await typeAndSave('10');
        view.unmount();
        form(15);
        const again = await typeAndSave('10');

        expect(String(first.data.request_key)).not.toBe('');
        expect(again.data.request_key).toBe(first.data.request_key);
        get.mockRestore();
        set.mockRestore();
    });
});

