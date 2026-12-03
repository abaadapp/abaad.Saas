import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { payStateText, type PayState } from '@/Components/OrderPaymentState';
import PrepCard from '@/Pages/Admin/Preparation/partials/PrepCard';
import type { PrepOrder } from '@/Pages/Admin/Preparation/partials/types';

/**
 * كلمةُ السداد على الشارة من `pay_state` لا من الحقل — ونصٌّ داخل الشارة وحدها.
 *
 * `payment_status` يُكتب يومَ البيع: طلبُ الدفع عند الاستلام يبقى فيه «غير مدفوع» بعد أن
 * قُبضت فاتورتُه. فالشارةُ تقول «مدفوع»، ولا يُزاد على البطاقة سطرٌ ولا شارةٌ ولا مبلغ.
 */

const pay = (over: Partial<PayState> = {}): PayState => ({ state: 'مدفوع', label: 'مدفوع', marker: null, cheque_marker: null, ...over });

const order = (over: Partial<PrepOrder> = {}): PrepOrder => ({
    number: 'WEB-9',
    status: 'جاهز',
    customer: 'مريم',
    customer_phone: '96899110001',
    total: 25,
    payment_status: 'غير مدفوع',
    payment_method: 'نقدي',
    fulfillment: 'pickup',
    scheduled_for: '2027-02-11 10:00',
    scheduled: { date: '2027-02-11', time: '10:00', day: 'today', minutes_left: 120 },
    overdue: false,
    recipient: null,
    recipient_phone: null,
    address: null,
    occasion: null,
    card_message: null,
    sender: null,
    hide_sender: false,
    delivery_notes: null,
    internal_notes: null,
    order_notes: null,
    branch: null,
    items: [{ id: 1, name: 'مزهرية', qty: 1, price: 15, total: 15, note: null, image: null, addons: [] }],
    next: ['تم الاستلام'],
    checks: {},
    ...over,
});

const noop = () => {};
const draw = (o: Partial<PrepOrder>) => render(<PrepCard order={order(o)} ageMs={0} onOpen={noop} onMove={noop} />);

describe('كلمةُ السداد على الشارة', () => {
    it('طلبٌ قُبضت فاتورتُه يُقرأ «مدفوع» — والحقلُ ما زال «غير مدفوع» — بلا مبلغٍ ولا سطرٍ جديد', () => {
        draw({ pay_state: pay() });
        const money = screen.getByTestId('prep-money');

        expect(money).toHaveTextContent('مدفوع');
        expect(money).not.toHaveTextContent('غير مدفوع');
        expect(money).not.toHaveTextContent('يُحصَّل');
        expect(money.querySelectorAll('[data-testid]').length).toBe(0);
    });

    it('وما سُدّ بشيكٍ لم يُصرف يُسمّى «شيك تحت التحصيل» — لا «مدفوع»', () => {
        draw({ pay_state: pay({ label: 'شيك تحت التحصيل' }) });
        const money = screen.getByTestId('prep-money');

        expect(money).toHaveTextContent('شيك تحت التحصيل');
        expect(money).not.toHaveTextContent(/(^|\s)مدفوع(\s|$)/);
    });

    it('والملغى «ملغى»', () => {
        draw({ pay_state: pay({ state: 'ملغى', label: 'ملغى' }) });

        expect(screen.getByTestId('prep-money')).toHaveTextContent('ملغى');
        expect(screen.getByTestId('prep-money')).not.toHaveTextContent('غير مدفوع');
    });

    it('وبطاقةٌ بلا `pay_state` تبقى كما كانت', () => {
        draw({});

        expect(screen.getByTestId('prep-money')).toHaveTextContent('غير مدفوع');
    });

    it('والكلماتُ في الشارة نفسِها بفاصلة', () => {
        const t = (s: string) => s;

        expect(payStateText(pay({ state: 'مدفوع جزئيًا', label: 'مدفوع جزئيًا', cheque_marker: 'شيك تحت التحصيل' }), t)).toBe('مدفوع جزئيًا · شيك تحت التحصيل');
        expect(payStateText(pay({ marker: 'مسترد جزئيًا' }), t)).toBe('مدفوع · مسترد جزئيًا');
        expect(payStateText(pay({ label: 'مسترد بالكامل' }), t)).toBe('مسترد بالكامل');
    });
});
