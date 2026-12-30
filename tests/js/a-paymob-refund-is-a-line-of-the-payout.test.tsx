import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { pageProps } from './setup';
import type { PaymobPositionData } from '@/Components/PaymobPosition';

vi.mock('@/Layouts/AdminLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
const { default: PaymentLinksPage } = await import('@/Pages/Admin/Finance/PaymentLinks');

/**
 * الاسترجاعُ سطرٌ في التسوية، والرصيدُ يقول سببه — ولا يرى شيئًا من ذلك من لا استرجاعَ عنده.
 */
const sale = (id: number) => ({ key: `intent:${id}`, type: 'intent', id, amount: 10.5, label: `طلب الموقع W-${id}`, paid_at: '2027-02-10', booked: 'clearing', reason: null });
const refund = { key: 'refund:9', type: 'refund', id: 9, amount: -10.5, label: 'استرجاع: طلب الموقع W-7', paid_at: '2027-02-11', booked: 'clearing', reason: null };
const position = (over: Partial<PaymobPositionData> = {}): PaymobPositionData => ({
    balance: -10.5, waiting: { count: 0, amount: 0 }, apart: { count: 0, amount: 0, rows: [] }, old_payouts: 0, unexplained: 0, explained: true, statement: null, behind: 0,
    owed: { count: 1, amount: -10.5, rows: [{ key: 'intent:7', label: 'طلب الموقع W-7', invoice: null, paid_at: '2027-02-01', amount: 10.5, returned: 10.5, books: -10.5, paymob: -10.5, why: null }] },
    refunds: [{ id: 9, number: '555', transaction: '444', kind: 'refund', amount: 10.5, at: '2027-02-11 10:00', label: 'طلب الموقع W-7', order: 'W-7', invoice: null, invoice_id: null, settled: true, handled: 'done' }], ...over,
});
const page = (over: Record<string, unknown> = {}) => {
    for (const k of Object.keys(pageProps)) delete (pageProps as Record<string, unknown>)[k];
    Object.assign(pageProps, {
        translations: {}, context: { currency: { code: 'OMR', symbol: 'ر.ع', decimals: 3 } }, auth: { abilities: ['finance'], mayActions: [] }, flash: { toast: null, status: null }, ready: true, can: true, can_cancel: true, settings_url: '/x', links: [],
        status: null, counts: {}, customers: [], clearing: 21, payouts: [sale(1), sale(2)], settlements: [], bankAccounts: [], may_settle: true, ...over,
    });
    return render(<PaymentLinksPage />);
};
const value = (id: string) => (screen.getByTestId(id) as HTMLInputElement).value;

describe('نافذة التسوية', () => {
    it('بلا استرجاعٍ ينتظر: لا مربّعَ ولا حقلَ زائد', () => {
        page();
        fireEvent.click(screen.getByTestId('paymob-settle-open'));
        for (const id of ['paymob-settle-refunds', 'paymob-settle-back', 'paymob-position']) expect(screen.queryByTestId(id)).toBeNull();
        expect(screen.getByLabelText('الإجمالي')).toBeTruthy();
        expect(screen.queryByLabelText('منها ضريبة')).toBeNull();
    });
    it('مدفوعتان واسترجاعٌ ورسوم: 21.000 − 10.500 − 0.420 = 10.080', () => {
        page({ payouts: [sale(1), sale(2), refund] });
        fireEvent.click(screen.getByTestId('paymob-settle-open'));
        for (const box of screen.getAllByTestId('paymob-settle-pick')) fireEvent.click(box);
        fireEvent.click(screen.getByTestId('paymob-settle-pick-refund'));
        fireEvent.change(screen.getByLabelText('الرسوم'), { target: { value: '0.42' } });
        expect([value('paymob-settle-gross'), value('paymob-settle-back'), (screen.getByLabelText('الصافي') as HTMLInputElement).value]).toEqual(['21.000', '-10.500', '10.080']);
    });
    it('الاسترجاعُ وحدَه: خصمٌ مباشرٌ من البنك بالسالب', () => {
        page({ payouts: [refund] });
        fireEvent.click(screen.getByTestId('paymob-settle-open'));
        fireEvent.click(screen.getByTestId('paymob-settle-pick-refund'));
        expect((screen.getByLabelText('الصافي') as HTMLInputElement).value).toBe('-10.500');
        expect(screen.queryAllByTestId('paymob-settle-pick')).toHaveLength(0);
    });
});
describe('سبب الرصيد', () => {
    it('سالبٌ مفسَّر داخليًّا، ولا يُقال «مطابق» قبل كشف Paymob', () => {
        page({ position: position() });
        expect(screen.getByTestId('paymob-position-explained').textContent).toBe('مفسَّر من سجلاتك');
        expect(screen.getByTestId('paymob-position-statement').textContent).toBe('لم يُطابَق بكشف Paymob بعد');
        expect(screen.getByTestId('paymob-position-not-matched').textContent).toContain('ولا يعني أن الرصيد مطابق');
        expect(screen.getByTestId('paymob-position-negative')).toBeTruthy();
        expect(within(screen.getByTestId('paymob-refund')).getByTestId('paymob-refund-handled').textContent).toBe('عولج');
    });
    it('«مطابق» لا تُقال ولا تخضرّ إلّا بعد كشف Paymob، وتزول إن تحرّك الحساب', () => {
        const at = (state: 'matched' | 'moved' | 'differs' | 'review') => page({ position: position({ statement: { stated_on: '2027-02-12', stated: -10.5, difference: 0, state } }) });
        for (const state of ['moved', 'differs', 'review'] as const) {
            const { unmount } = at(state);
            expect(screen.getByTestId('paymob-position-statement').className).not.toContain('#166534');
            expect(screen.getByTestId('paymob-position-explained').className).not.toContain('#166534');
            expect(screen.getByTestId('paymob-position-not-matched')).toBeTruthy();
            unmount();
        }
        at('matched');
        expect(screen.getByTestId('paymob-position-statement').textContent).toContain('مطابق لكشف Paymob');
        expect(screen.queryByTestId('paymob-position-not-matched')).toBeNull();
    });
    it('فرقٌ غيرُ مفسَّر: لا يُقال إنّ السالبَ حقيقيّ', () => {
        page({ position: position({ explained: false, unexplained: -3 }) });
        expect(screen.queryByTestId('paymob-position-negative')).toBeNull();
        expect(screen.getByTestId('paymob-position-unexplained')).toBeTruthy();
    });
    it('مدفوعاتٌ تنتظر وحدها: لا لوحةَ تشرح ما لا يحتاج شرحًا', () => {
        page({ position: position({ balance: 21, waiting: { count: 2, amount: 21 }, owed: { count: 0, amount: 0, rows: [] }, refunds: [] }) });
        expect(screen.queryByTestId('paymob-position')).toBeNull();
    });
});
describe('جدول التسويات', () => {
    const settled = { id: 1, settled_on: '2027-02-12', gross: 10.5, fee: 0.42, net: 10.08, bank: null, reference: null, notes: null, status: 'posted', hold_reason: null, items: 3 };
    it('عمودا الاسترجاعات والبنك لمن عنده منهما شيء', () => {
        const { unmount } = page({ settlements: [settled] });
        expect(screen.queryByTestId('paymob-settlement-refunded')).toBeNull();
        expect(screen.queryByTestId('paymob-settlement-bank')).toBeNull();
        unmount();
        page({ settlements: [{ ...settled, paid: 21, refunded: -10.5, bank_line: { state: 'matched', date: '2027-02-12', amount: 10.08, difference: 0 } }] });
        expect(screen.getByTestId('paymob-settlement-refunded').textContent).toContain('10.500');
        expect(screen.getByTestId('paymob-settlement-bank').textContent).toBe('مطابق');
    });
});
