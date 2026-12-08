import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { router } from '@inertiajs/react';

import { CorrectItemDialog, LineDialog } from '@/Components/InvoiceCorrection';
import ReturnsPanel, { type BoutiqueReturnsPart, type ReturnNote } from '@/Pages/Admin/Boutiques/ReturnsPanel';
import { AwaitingReturns, CancelWithPieces, UncheckedPieces, asksSomething } from '@/Pages/Admin/Orders/BoutiquePieces';

/**
 * مرتجعُ قطعة بوتيكٍ بعد ورقتها — الشاشةُ تسأل وتعرض، والحسمُ في الخادم.
 *
 * والخادمُ حارسُ ما وراءها: `ABoutiqueReturnAfterItsSheetIsANoteTest`.
 */

const currency = { code: 'OMR', symbol: 'ر.ع', decimals: 3 } as never;

const note = (o: Partial<ReturnNote> = {}): ReturnNote => ({
    id: 7, order: 'INV-9', sheet: 'BQ-2027-02-1', name: 'عطر لمى', quantity: 2, amount: 80,
    condition: 'sellable', status: 'review', basis: null, terms_ref: null, decision_note: null,
    sold_at: '2027-02-10', returned_at: '2027-03-10', booked_at: null, remaining: 0, ...o,
});

const part = (o: Partial<BoutiqueReturnsPart> = {}): BoutiqueReturnsPart => ({
    notes: [note()], open: 0, review: 1, targets: [], can_decide: true, ...o,
});

const draw = (p: BoutiqueReturnsPart, terms: string | null = null) =>
    render(<ReturnsPanel boutiqueId={3} terms={terms} termsRef={terms ? 'اتفاقية التوريد — البند 4' : null} part={p} currency={currency} />);

beforeEach(() => vi.mocked(router.post).mockClear());
afterEach(cleanup);

describe('مرتجعاتُ البوتيك بعد الورقة', () => {
    it('تقول إنّ شرط المرتجع غير موثّق وتعرض الإشعار بحاله', () => {
        draw(part());

        expect(screen.getByTestId('boutique-returns-terms-read').textContent).toContain('غير موثّق');
        expect(screen.getByText('بانتظار قرار محاسبي')).toBeTruthy();
        expect(screen.getByText(/عادت سليمة/)).toBeTruthy();
    });

    it('وتقرأ الشرطَ الموثَّق بمرجعه', () => {
        draw(part({ notes: [note({ status: 'reduced' })], review: 0 }), 'sellable');

        expect(screen.getByTestId('boutique-returns-terms-read').textContent).toContain('اتفاقية التوريد — البند 4');
        expect(screen.queryByTestId('return-on-boutique')).toBeNull();
    });

    it('قرارُ المحاسب يُرسل الإشعارَ ومَن يتحمّل وسببَه', async () => {
        draw(part());

        await userEvent.type(screen.getByLabelText('سبب القرار'), 'وافق البوتيك كتابة');
        await userEvent.click(screen.getByTestId('return-on-shop'));

        expect(router.post).toHaveBeenCalledWith(
            '/admin.boutiques.returns.review/3',
            { note: 7, bearer: 'shop', why: 'وافق البوتيك كتابة' },
            expect.anything(),
        );
    });

    it('ومن لا يملك القرار لا يرى بابَه', () => {
        draw(part({ can_decide: false }));

        expect(screen.queryByTestId('return-on-boutique')).toBeNull();
        expect(screen.queryByTestId('return-on-shop')).toBeNull();
    });

    it('الاستلامُ يُرسل المبلغَ والطريقةَ والمرجع، والخصمُ يُرسل الورقة', async () => {
        draw(part({
            notes: [note({ status: 'claim', remaining: 80 })], open: 80, review: 0,
            targets: [{ id: 12, number: 'BQ-2027-03-1', payable: 80 }],
        }), 'all');

        fireEvent.change(screen.getByLabelText('المبلغ المستلم'), { target: { value: '50' } });
        fireEvent.change(screen.getByLabelText('مرجع التحويل أو السند'), { target: { value: 'TR-501' } });
        await userEvent.click(screen.getByTestId('return-receipt'));
        await userEvent.click(screen.getByTestId('return-offset'));

        expect(router.post).toHaveBeenCalledWith(
            '/admin.boutiques.returns.receipt/3', { amount: 50, method: 'تحويل', reference: 'TR-501' }, expect.anything(),
        );
        expect(router.post).toHaveBeenCalledWith('/admin.boutiques.returns.offset/3', { settlement: 12 }, expect.anything());
    });
});

describe('إلغاءُ طلبٍ فيه بندٌ حملته ورقة', () => {
    it('يسأل كم عاد سليمًا وكم تالفًا ويقول ما لم يُستلم', async () => {
        const confirm = vi.fn();
        render(<CancelWithPieces open pieces={[]} lines={[{ id: 41, name: 'عطر لمى', quantity: 3, sheet: 'BQ-1' }]}
            onClose={() => {}} onConfirm={confirm} />);

        fireEvent.change(screen.getByLabelText('عادت سليمة'), { target: { value: '2' } });
        expect(screen.getByTestId('cancel-sheet-line-open').textContent).toContain('1');

        fireEvent.change(screen.getByLabelText('تالفة أو لم تعد'), { target: { value: '5' } });
        expect(screen.getByTestId('cancel-sheet-line-open').textContent).toContain('0');

        await userEvent.click(screen.getByTestId('cancel-confirm'));
        expect(confirm).toHaveBeenCalledWith({}, { 41: { sellable: 2, damaged: 1 } });
    });

    it('وقطعةٌ منفردةٌ خرجت ولم تحملها ورقة: لا سليمَ افتراضًا — والباقي «لم يُتحقَّق منها»', async () => {
        const confirm = vi.fn();
        render(<CancelWithPieces open pieces={[]} lines={[{ id: 41, name: 'عطر لمى', quantity: 3, sheet: 'BQ-1' }]}
            unsettled={[{ id: 52, name: 'شمعة لمى', quantity: 4 }]} onClose={() => {}} onConfirm={confirm} />);

        expect(screen.getByTestId('cancel-unsettled-lines-hint')).toBeTruthy();
        expect(screen.getByTestId('cancel-unsettled-line-open').textContent).toContain('4');

        fireEvent.change(screen.getByLabelText('سليمة تعود إلى الرف'), { target: { value: '1' } });
        fireEvent.change(screen.getByLabelText('تالفة'), { target: { value: '1' } });
        fireEvent.change(screen.getAllByLabelText('لم تعد')[0], { target: { value: '9' } });
        expect(screen.getByTestId('cancel-unsettled-line-open').textContent).toContain('0');

        await userEvent.click(screen.getByTestId('cancel-confirm'));
        expect(confirm).toHaveBeenCalledWith({}, { 52: { sellable: 1, damaged: 1, lost: 2 } });
    });

    it('وطلبٌ قديمٌ لم يُكتب خروجُه: بلا «خرجت سابقًا» لا يُسأل ولا يُرسل شيء — وبها يُسأل كما بعد الخروج', async () => {
        const confirm = vi.fn();
        render(<CancelWithPieces open pieces={[]} maybeLeft={[{ id: 52, name: 'شمعة لمى', quantity: 2 }]} onClose={() => {}} onConfirm={confirm} />);

        expect(screen.queryByTestId('cancel-unsettled-line')).toBeNull();
        await userEvent.click(screen.getByTestId('cancel-confirm'));
        expect(confirm).toHaveBeenLastCalledWith({}, {});

        await userEvent.click(screen.getByTestId('cancel-left-before').querySelector('input')!);
        fireEvent.change(screen.getByLabelText('سليمة تعود إلى الرف'), { target: { value: '1' } });
        await userEvent.click(screen.getByTestId('cancel-confirm'));
        expect(confirm).toHaveBeenLastCalledWith({}, { 52: { sellable: 1, damaged: 0, lost: 0 } });
    });

    it('ومع بنودٍ خرجت فعلًا لا يُعرض «خرجت سابقًا»', () => {
        render(<CancelWithPieces open pieces={[]} unsettled={[{ id: 52, name: 'شمعة لمى', quantity: 2 }]}
            maybeLeft={[{ id: 53, name: 'عطر', quantity: 1 }]} onClose={() => {}} onConfirm={() => {}} />);
        expect(screen.queryByTestId('cancel-left-before')).toBeNull();
    });

    it('وسؤالٌ فيه «خرجت سابقًا» وحده يفتح النافذة', () => {
        expect(asksSomething({ pieces: [], lines: [], unsettled: [], maybe_left: [{ id: 1, name: 'x', quantity: 1 }], left_shop: false })).toBe(true);
    });

    it('وبلا جوابٍ يُرسل صفرًا سليمًا — فالخادمُ يسجّلها «لم يُتحقَّق منها»', async () => {
        const confirm = vi.fn();
        render(<CancelWithPieces open pieces={[]} unsettled={[{ id: 52, name: 'شمعة لمى', quantity: 2 }]} onClose={() => {}} onConfirm={confirm} />);

        await userEvent.click(screen.getByTestId('cancel-confirm'));
        expect(confirm).toHaveBeenCalledWith({}, { 52: { sellable: 0, damaged: 0, lost: 0 } });
    });

    it('وبابٌ لا يحمل القطع يسأل حين يُرسل الخادمُ ما يُسأل عنه وحده', () => {
        expect(asksSomething(null)).toBe(false);
        expect(asksSomething({ pieces: [], lines: [], unsettled: [], left_shop: false })).toBe(false);
        expect(asksSomething({ pieces: [], lines: [], unsettled: [{ id: 1, name: 'x', quantity: 1 }], left_shop: true })).toBe(true);
    });

    it('وما لم يُتحقَّق منه بعد الإلغاء يُستلم كلُّه أو بعضُه — ومعه ما رآه باقيًا', async () => {
        render(<UncheckedPieces orderNumber="INV-9" checks={[{ id: 9, name: 'شمعة لمى', quantity: 3 }]} />);

        const save = screen.getByText('سجّل الاستلام') as HTMLButtonElement;
        expect(save.disabled).toBe(true);
        fireEvent.change(screen.getByLabelText('سليمة تعود إلى الرف'), { target: { value: '1' } });
        expect(save.disabled).toBe(false);
        // ولا أكثرَ ممّا ينتظر
        fireEvent.change(screen.getByLabelText('تالفة'), { target: { value: '9' } });
        expect((screen.getByLabelText('تالفة') as HTMLInputElement).value).toBe('2');
        await userEvent.click(save);

        expect(router.post).toHaveBeenCalledWith(
            '/admin.orders.boutique-checks/INV-9', { check: 9, remaining: 3, sellable: 1, damaged: 2, lost: 0 }, expect.anything(),
        );
    });

    it('وبعده تُسجَّل القطعُ التي لم تُستلم', async () => {
        render(<AwaitingReturns orderNumber="INV-9" notes={[{ id: 7, name: 'عطر لمى', quantity: 2, sheet: 'BQ-1' }]} />);

        fireEvent.change(screen.getByLabelText('عادت سليمة'), { target: { value: '1' } });
        fireEvent.change(screen.getByLabelText('تالفة أو لم تعد'), { target: { value: '1' } });
        await userEvent.click(screen.getByText('سجّل الاستلام'));

        expect(router.post).toHaveBeenCalledWith(
            '/admin.orders.boutique-returns/INV-9', { note: 7, sellable: 1, damaged: 1 }, expect.anything(),
        );
    });
});

describe('تصحيحُ كمّيّة قطعة بوتيكٍ خرجت من المحلّ — يسأل عن حال الناقصة', () => {
    const draw = (asks: boolean) => {
        render(<CorrectItemDialog url="/fix" item={{ id: 1, name: 'عطر لمى', qty: 3, asks_condition: asks }} onClose={() => {}} />);
        fireEvent.change(screen.getAllByRole('spinbutton')[0], { target: { value: '1' } });
    };

    it('نقصٌ بعد الخروج: سليمةٌ وتالفةٌ ولم تعد — ولا أكثرَ من الناقصة', () => {
        draw(true);
        expect(screen.getByTestId('decrease-condition')).toBeTruthy();
        const save = screen.getByText('حفظ التصحيح').closest('button') as HTMLButtonElement;
        fireEvent.change(screen.getByLabelText('تالفة'), { target: { value: '3' } });
        expect(save.disabled).toBe(true);
        fireEvent.change(screen.getByLabelText('تالفة'), { target: { value: '1' } });
        expect(save.disabled).toBe(false);
    });

    it('وقبل الخروج لا سؤال', () => {
        draw(false);
        expect(screen.queryByTestId('decrease-condition')).toBeNull();
    });
});

describe('استبدالُ قطعة بوتيكٍ خرجت من المحلّ — يسأل عن حالها', () => {
    const draw = (asks?: number) =>
        render(<LineDialog url="/replace" title="استبدال" catalog={[]} paid={false} methods={[]} replacing="عطر لمى"
            replacingAsks={asks} format={(v) => String(v)} onClose={() => {}} />);

    it('بعد الخروج: سليمةٌ وتالفةٌ ولم تعد — ولا أكثرَ من كمّيّته', () => {
        draw(2);
        expect(screen.getByTestId('decrease-condition')).toBeTruthy();
        const save = screen.getByTestId('line-submit') as HTMLButtonElement;
        fireEvent.change(screen.getByLabelText('لم تعد'), { target: { value: '3' } });
        expect(save.disabled).toBe(true);
        fireEvent.change(screen.getByLabelText('لم تعد'), { target: { value: '2' } });
        expect(save.disabled).toBe(false);
    });

    it('وقبل الخروج لا سؤال', () => {
        draw(undefined);
        expect(screen.queryByTestId('decrease-condition')).toBeNull();
    });
});
