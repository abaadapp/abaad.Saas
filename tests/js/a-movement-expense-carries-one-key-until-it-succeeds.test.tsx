import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';

/** ما أُرسل فعلًا — و`succeed` يقول هل يعود الخادم بنجاح */
const posted: { url: string; data: Record<string, unknown> }[] = [];
const state = { succeed: false };
// النوعُ يُختار من قائمةٍ لا يحرّكها jsdom — فيُبدأ به النموذجُ هنا
let preset: Record<string, unknown> = {};

vi.mock('@inertiajs/react', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@inertiajs/react');

    const useForm = (initial: Record<string, unknown>) => {
        const [data, setData] = useState({ ...initial, ...preset });

        return {
            data,
            errors: {} as Record<string, string>,
            processing: false,
            setData: (key: string, value: unknown) => setData((d) => ({ ...d, [key]: value })),
            post: (url: string, opts?: { onSuccess?: () => void }) => {
                posted.push({ url, data });
                if (state.succeed) opts?.onSuccess?.();
            },
            reset: () => {},
            clearErrors: () => {},
        };
    };

    return { ...actual, usePage: () => ({ props: pageProps, url: '/', component: 'Test' }), Head: () => null, useForm };
});

const MovementForm = (await import('@/Components/MovementForm')).default;

const kinds = [
    { value: 'expense', label: 'مصروف', hint: 'مالٌ خرج', asks: 'من أين خرج المال؟', direction: 'مصروف' },
    { value: 'owner_deposit', label: 'إيداع', hint: 'مالٌ دخل', asks: 'إلى أين؟', direction: 'دخل' },
];

const mount = (pos = false) =>
    render(<MovementForm movements={kinds} expenseTypes={[]} today="2027-03-01" onCancel={() => {}} onSuccess={() => {}} pos={pos} />);

const send = () => fireEvent.submit(screen.getByRole('button', { name: /حفظ/ }).closest('form')!);
const amount = (v: string) => fireEvent.change(screen.getByLabelText('المبلغ'), { target: { value: v } });

beforeEach(() => {
    posted.length = 0;
    state.succeed = false;
    preset = { kind: 'expense' };
    globalThis.sessionStorage?.clear();
    Object.assign(pageProps, { translations: {}, auth: { abilities: [], mayActions: [], user: { id: 5, businessId: 9 } } });
});

describe('مفتاحُ محاولة المصروف من شاشة الماليّة والدرج', () => {
    it.each([false, true])('يُرسل المصروفُ مفتاحًا ويبقى عند الضغط المزدوج (pos=%s)', (pos) => {
        mount(pos);
        amount('12.5');
        send();
        send();

        expect(posted).toHaveLength(2);
        expect(posted[0].url).toBe(pos ? '/pos.movements.store' : '/admin.finance.store');
        expect(typeof posted[0].data.client_uuid).toBe('string');
        expect(posted[0].data.client_uuid).toBe(posted[1].data.client_uuid);
    });

    it('يتجدّد بعد النجاح: مصروفان متطابقان متتاليان يحملان مفتاحين مختلفين', () => {
        state.succeed = true;
        mount();
        amount('12.5');
        send();
        send();

        expect(posted).toHaveLength(2);
        expect(posted[0].data.client_uuid).not.toBe(posted[1].data.client_uuid);
    });

    it('يتجدّد حين تتغيّر المدخلات', () => {
        mount();
        amount('12.5');
        send();
        amount('13');
        send();

        expect(posted[0].data.client_uuid).not.toBe(posted[1].data.client_uuid);
    });

    it('غيرُ المصروف يبقى بمعرّف النموذج نفسِه كما كان — ولو نجح وتغيّرت المدخلات', () => {
        preset = { kind: 'owner_deposit' };
        state.succeed = true;
        mount();
        amount('500');
        send();
        amount('600');
        send();

        expect(posted[0].data.client_uuid).toBe(posted[1].data.client_uuid);
    });
});
