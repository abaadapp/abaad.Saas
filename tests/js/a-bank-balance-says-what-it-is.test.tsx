import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import BookBalanceNote from '@/Components/BookBalanceNote';
import OpeningConfirm from '@/Components/OpeningConfirm';

describe('رصيدُ البنك يقول ما هو', () => {
    it('بلا كشفٍ يقول إنّه لم يُطابَق، والسالبُ يُشرح', () => {
        render(<BookBalanceNote balance={-150.005} lines={0} matched={0} until={null} />);
        expect(screen.getByTestId('book-balance-note')).toHaveTextContent('لم يُطابَق بكشف البنك بعد');
        expect(screen.getByTestId('book-balance-note')).toHaveTextContent('المسجَّل خارجًا من هذا الحساب أكبر');
    });

    it('والموجبُ والصفرُ بلا شرح السالب، والمطابقةُ تُقال بقدرها', () => {
        const { rerender } = render(<BookBalanceNote balance={0} lines={5} matched={3} until="2027-01-31" />);
        expect(screen.getByTestId('book-balance-note')).toHaveTextContent('طوبق 3 من 5 سطرًا في الكشف حتى 2027-01-31');
        expect(screen.getByTestId('book-balance-note')).not.toHaveTextContent('خارجًا');
        rerender(<BookBalanceNote balance={10} lines={5} matched={5} until="2027-01-31" />);
        expect(screen.getByTestId('book-balance-note')).toHaveTextContent('طوبقت كل سطور الكشف المستورد حتى 2027-01-31');
    });

    it('وسؤالُ الافتتاحيّ لا يظهر بلا رسالة، ويُؤكَّد بيد', () => {
        const onChange = vi.fn();
        const { rerender } = render(<OpeningConfirm checked={false} onChange={onChange} />);
        expect(screen.queryByTestId('opening-confirm')).toBeNull();
        rerender(<OpeningConfirm message="الرقمان" checked={false} onChange={onChange} />);
        fireEvent.click(screen.getByRole('checkbox'));
        expect(onChange).toHaveBeenCalledWith(true);
    });
});
