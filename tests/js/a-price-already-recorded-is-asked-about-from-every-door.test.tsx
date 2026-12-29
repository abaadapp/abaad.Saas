import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Handler = (e: { detail: Record<string, unknown> }) => void;
const on: Record<string, Handler> = {};
const visit = vi.fn();

vi.mock('@inertiajs/react', async () => {
    const { pageProps } = await import('./setup');

    return {
        usePage: () => ({ props: pageProps, url: '/' }),
        router: {
            visit: (...a: unknown[]) => visit(...a),
            on: (name: string, fn: Handler) => {
                on[name] = fn;
                return () => delete on[name];
            },
        },
    };
});

import OverlapGate, { acknowledged } from '@/Components/OverlapGate';

const refuse = (url: string, data: unknown, errors: Record<string, string>, more: Record<string, unknown> = {}) =>
    act(() => {
        on.before({ detail: { visit: { id: 'v1', url, method: 'post', data, preserveScroll: true, completed: false, cancelled: false, interrupted: false, ...more } } });
        // تحديثٌ حيٌّ بينهما لا يُنسي الطلبَ المردود
        on.before({ detail: { visit: { url: '/x', method: 'get', data: {} } } });
        on.error({ detail: { errors } });
    });

describe('الثمنُ المسجّل من قبل يُسأل عنه من كلّ باب', () => {
    beforeEach(() => visit.mockClear());

    it('ردٌّ بالتكرار يفتح النافذة برسالته، والمتابعةُ تعيد الطلبَ نفسَه بالإقرار وبما كان سيفعله عند النجاح', () => {
        render(<OverlapGate />);
        const onSuccess = vi.fn();
        refuse('/admin/finance', { amount: '160.500', client_uuid: 'k-1' }, { overlap: 'المبلغ يطابق سندات' }, { onSuccess });

        expect(screen.getByTestId('overlap-gate')).toHaveTextContent('المبلغ يطابق سندات');
        fireEvent.change(document.getElementById('overlap-reason')!, { target: { value: ' شراء آخر ' } });
        fireEvent.click(screen.getByRole('button', { name: 'عملية مختلفة — تابع' }));

        const [url, options] = visit.mock.calls[0];
        expect(url).toBe('/admin/finance');
        expect(options.data).toEqual({ amount: '160.500', client_uuid: 'k-1', acknowledge_overlap: 1, overlap_reason: 'شراء آخر' });
        expect(options.onSuccess).toBe(onSuccess);
        expect(options.method).toBe('post');
        expect(options).not.toHaveProperty('completed');
        expect(screen.queryByTestId('overlap-gate')).toBeNull();
    });

    it('الإلغاءُ لا يرسل شيئًا، وخطأٌ آخر لا يفتحها، ولنموذج المصروف نافذتُه', () => {
        render(<OverlapGate />);
        refuse('/admin/finance', {}, { amount: 'خطأ' });
        expect(screen.queryByTestId('overlap-gate')).toBeNull();
        refuse('http://localhost/admin/expenses?month=1', {}, { overlap: 'تكرار' });
        expect(screen.queryByTestId('overlap-gate')).toBeNull();

        refuse('/admin/expenses/7/paid', {}, { overlap: 'تكرار' });
        fireEvent.click(screen.getByRole('button', { name: 'إلغاء' }));
        expect(screen.queryByTestId('overlap-gate')).toBeNull();
        expect(visit).not.toHaveBeenCalled();
    });

    it('نموذجٌ بمرفقٍ يبقى مرفقُه', () => {
        const form = new FormData();
        form.append('attachment', new File(['x'], 'bill.pdf'));
        const sent = acknowledged(form, 'سبب') as FormData;

        expect((sent.get('attachment') as File).name).toBe('bill.pdf');
        expect(sent.get('acknowledge_overlap')).toBe('1');
        expect(form.get('acknowledge_overlap')).toBeNull();
    });
});
