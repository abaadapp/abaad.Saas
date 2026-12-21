import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';

/** ما أُرسل فعلًا (بعد `transform`) — و`succeed` يقول هل يعود الخادم بنجاح */
const posted: Record<string, unknown>[] = [];
const state = { succeed: false };

vi.mock('@inertiajs/react', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@inertiajs/react');

    const useForm = (initial: Record<string, unknown>) => {
        const [data, setState] = useState(initial);
        let transformer: ((d: Record<string, unknown>) => Record<string, unknown>) | null = null;
        const setData = (key: unknown, value?: unknown) =>
            setState((d) =>
                typeof key === 'function'
                    ? (key as (d: Record<string, unknown>) => Record<string, unknown>)(d)
                    : typeof key === 'object'
                      ? (key as Record<string, unknown>)
                      : { ...d, [key as string]: value },
            );

        return {
            data,
            errors: {} as Record<string, string>,
            processing: false,
            setData,
            transform: (fn: typeof transformer) => {
                transformer = fn;
            },
            post: (_url: string, opts?: { onSuccess?: () => void }) => {
                posted.push(transformer ? transformer(data)! : data);
                if (state.succeed) opts?.onSuccess?.();
            },
            put: () => {},
            delete: () => {},
            reset: () => {},
            setDefaults: () => {},
            clearErrors: () => {},
        };
    };

    return { ...actual, usePage: () => ({ props: pageProps, url: '/', component: 'Test' }), Head: () => null, useForm };
});

vi.mock('@/Layouts/AdminLayout', () => ({
    default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const ExpensesIndex = (await import('@/Pages/Admin/Expenses/Index')).default;

beforeEach(() => {
    posted.length = 0;
    state.succeed = false;
    globalThis.sessionStorage?.clear();
    Object.assign(pageProps, {
        translations: {},
        expenses: [],
        pagination: { current_page: 1, last_page: 1, from: 0, to: 0, total: 0, prev_page_url: null, next_page_url: null },
        types: [{ id: 1, name: 'إيجار', description: null, account_key: null }],
        accountOptions: [],
        filters: { q: null, type: null, status: null, tab: null },
        sorts: [],
        totalAmount: 0,
        totalCount: 0,
        unpaidAmount: 0,
        unpaidCount: 0,
        dueSoonCount: 0,
        overdueCount: 0,
        month: '',
        monthTotal: null,
        monthUnpaid: null,
        monthCount: null,
        months: ['2027-03'],
        today: '2027-03-02',
        branches: [{ id: 1, name: 'الرئيسي' }],
        auth: { abilities: [], mayActions: [], user: { id: 5, businessId: 9 } },
    });
});

/** يفتح النموذج، يملأ المبلغ (والنوعُ قائمةٌ منسدلة لا تغيّر المفتاحَ)، ويُرسل — كما يفعل المستخدم */
async function fillAndSend(amount: string) {
    const user = userEvent.setup();
    if (!screen.queryByRole('button', { name: /حفظ المصروف/ })) {
        await user.click(screen.getAllByRole('button', { name: /مصروف جديد/ })[0]);
    }
    const form = screen.getByRole('button', { name: /حفظ المصروف/ }).closest('form')!;
    fireEvent.change(screen.getByPlaceholderText('0.000'), { target: { value: amount } });
    fireEvent.submit(form);
}

describe('مفتاحُ محاولة المصروف اليدويّ', () => {
    it('يُرسل الطلبُ مفتاحًا', async () => {
        render(<ExpensesIndex />);
        await fillAndSend('12.5');

        expect(posted).toHaveLength(1);
        expect(typeof posted[0].request_key).toBe('string');
        expect((posted[0].request_key as string).length).toBeGreaterThanOrEqual(8);
    });

    it('يبقى المفتاحُ نفسُه عند الضغط المزدوج وإعادة المحاولة بعد فشل الشبكة', async () => {
        render(<ExpensesIndex />);
        await fillAndSend('12.5');
        fireEvent.submit(screen.getByRole('button', { name: /حفظ المصروف/ }).closest('form')!);
        fireEvent.submit(screen.getByRole('button', { name: /حفظ المصروف/ }).closest('form')!);

        expect(posted).toHaveLength(3);
        expect(new Set(posted.map((p) => p.request_key)).size).toBe(1);
    });

    it('يتجدّد بعد نجاح التسجيل: مصروفٌ ثانٍ ببيانات الأوّل نفسِها يحمل مفتاحًا آخر', async () => {
        state.succeed = true;
        render(<ExpensesIndex />);
        await fillAndSend('12.5');
        await fillAndSend('12.5');

        expect(posted).toHaveLength(2);
        expect(posted[0].request_key).not.toBe(posted[1].request_key);
    });

    it('يتجدّد حين تتغيّر المدخلاتُ: عمليّةٌ أخرى بمفتاحٍ آخر', async () => {
        render(<ExpensesIndex />);
        await fillAndSend('12.5');
        await fillAndSend('13');

        expect(posted[0].request_key).not.toBe(posted[1].request_key);
    });
});
