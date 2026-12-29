import { act, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it } from 'vitest';
import { Input } from '@/Components/ui/input';

/**
 * حقلُ المال لا يفقد فاصلتَه: من حدّد «9.9» ولصق «12.5» كان يخرج «125».
 *
 * ‎`beforeinput`‎ يُطلق هنا كما يطلقه المتصفّح (jsdom لا يطلقه)، وما لم يمنعه الحارسُ يكتبه المتصفّحُ بنفسه.
 */
function Price({ start }: { start: string }) {
    const [value, setValue] = React.useState(start);

    return <Input aria-label="السعر" type="number" step="0.001" value={value} onChange={(e) => setValue(e.target.value)} />;
}

function put(start: string, data: string, from = 0, to = start.length): string {
    const { unmount } = render(<Price start={start} />);
    const el = screen.getByLabelText('السعر') as HTMLInputElement;
    el.setSelectionRange(from, to);
    let free = true;
    act(() => {
        free = el.dispatchEvent(new InputEvent('beforeinput', { data, inputType: 'insertFromPaste', bubbles: true, cancelable: true }));
    });
    if (free) fireEvent.change(el, { target: { value: start.slice(0, from) + data + start.slice(to) } });
    const out = el.value;
    unmount();

    return out;
}

describe('السعرُ يبقى كما كُتب', () => {
    it.each(['12.5', '9.900', '0.001', '0.750', '1234.567', '999999.999', '12.345'])('يُلصق «%s» فوق سعرٍ محدَّد كما هو', (price) => {
        expect(put('9.9', price)).toBe(price);
        expect(put('29.900', price)).toBe(price);
        expect(put('', price)).toBe(price);
        expect(put('30', price)).toBe(price);
    });

    it.each([
        ['١٢٫٥', '12.5'], ['١٢٫٣٤٥', '12.345'], ['12,5', '12.5'], ['12،5', '12.5'], ['٠٫٠٠١', '0.001'],
        ['1,250.500', '1250.500'], ['١٬٢٥٠٫٥٠٠', '1250.500'], ['1,250,000', '1250000'], ['١٬٢٥٠', '1250'],
        [' 12.500 ر.ع ', '12.500'], ['OMR 7.250', '7.250'], ['ر.ع 12.500', '12.500'], ['ر.ع 1,250.500', '1250.500'], ['12 ر.ع', '12'], ['.750', '.750'],
    ])('والمنسوخُ «%s» يُقرأ «%s»', (from, to) => {
        expect(put('9.9', from)).toBe(to);
        expect(put('', from)).toBe(to);
    });

    it('ونقطةٌ ثانيةٌ فيما يبقى تُسقَط كما كانت', () => {
        expect(put('4.5', '.', 3, 3)).toBe('4.5');
        expect(put('4.5', '.6', 3, 3)).toBe('4.56');
        // حُدِّدت النقطةُ نفسُها فاستُبدلت
        expect(put('4.5', '.', 1, 2)).toBe('4.5');
        // وحُدِّد الكسرُ وحدَه
        expect(put('12.500', '750', 3, 6)).toBe('12.750');
    });

    it('والضغطةُ الواحدةُ على المحدَّد تبدأ رقمًا جديدًا', () => {
        expect(put('9.9', '.')).toBe('.');
        expect(put('9.9', '،')).toBe('.');
        expect(put('9.9', '5')).toBe('5');
    });
});
