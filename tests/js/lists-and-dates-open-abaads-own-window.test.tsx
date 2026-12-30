import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync, readdirSync } from 'node:fs';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ColorBox, monthCells, sayWhen, SelectBox, split, toHex, toHsl } from '@/Components/ui/device-free';
import { Input } from '@/Components/ui/input';

/**
 * ‏‏القوائمُ والتواريخُ والألوانُ بنافذة أبعاد في كلّ شاشة، لا بعجلة الآيفون (طلبُ المالك 2026-12-30) — والحقلُ الأصليّ
 * باقٍ تحتها: يُكتب فيه، ويُقرأ منه، ويُعلن تغيّرُه.
 */
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.scrollIntoView ??= () => {};

const touch = (on: boolean) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: on && q.includes('coarse'), addEventListener: () => {}, removeEventListener: () => {} }));
const cover = (el: Element) => el.parentElement!.querySelector('button') as HTMLButtonElement;
const day = (d: string) => document.querySelector(`[data-day="${d}"]`) as HTMLButtonElement;

function Held({ said, ...props }: { said: (v: string) => void } & React.ComponentProps<typeof Input>) {
    const [v, set] = useState(String(props.value ?? ''));

    return <label htmlFor="f">الاستحقاق<Input id="f" {...props} value={v} onChange={(e) => { set(e.target.value); said(e.target.value); }} /></label>;
}

afterEach(() => { vi.unstubAllGlobals(); document.documentElement.lang = ''; });

describe('التاريخ', () => {
    it('على اللمس لا يُلمس حقلُ الجهاز، ويُقرأ التاريخُ بكلماته، ويُختار من تقويمنا', async () => {
        touch(true);
        document.documentElement.lang = 'ar';
        const said = vi.fn();
        const user = userEvent.setup();
        render(<Held said={said} type="date" value="2026-12-30" min="2026-12-10" />);
        const field = document.getElementById('f') as HTMLInputElement;
        expect(field).toHaveAttribute('inert');
        const button = screen.getByRole('button', { name: /الاستحقاق: 30 ديسمبر 2026/ });

        await user.click(button);
        expect(day('2026-12-09')).toBeDisabled();
        expect(day('2026-12-30')).toHaveAttribute('aria-pressed', 'true');
        await user.click(day('2026-12-15'));
        expect(said).toHaveBeenLastCalledWith('2026-12-15');
        expect(field.value).toBe('2026-12-15');
        expect(screen.queryByTestId('device-free')).toBeNull();
    });

    it('على الحاسوب يُكتب في الحقل كما كان، ويُفتح التقويمُ من زرّه وبالمسافة، ويُمسح', async () => {
        const said = vi.fn();
        const user = userEvent.setup();
        render(<Held said={said} type="date" value="2026-01-31" />);
        const field = document.getElementById('f') as HTMLInputElement;
        expect(field).not.toHaveAttribute('inert');
        fireEvent.change(field, { target: { value: '2026-02-02' } });
        expect(said).toHaveBeenLastCalledWith('2026-02-02');

        field.focus();
        fireEvent.keyDown(field, { key: ' ' });
        expect(screen.getByTestId('device-free')).toBeInTheDocument();
        await user.click(screen.getByTestId('when-clear'));
        expect(said).toHaveBeenLastCalledWith('');
        await user.click(cover(field));
        await user.click(screen.getByTestId('when-now'));
        const n = new Date();
        expect(said).toHaveBeenLastCalledWith(`${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`);
    });

    it('إلى سنةٍ بعيدة بثلاث ضغطات: السنةُ ثمّ الشهرُ ثمّ اليوم', async () => {
        const said = vi.fn();
        const user = userEvent.setup();
        render(<Held said={said} type="date" value="2026-12-30" />);
        await user.click(cover(document.getElementById('f')!));
        await user.click(screen.getByTestId('when-title'));
        await user.click(screen.getByTestId('when-title'));
        await user.click(within(screen.getByTestId('device-free')).getAllByRole('button')[0]);
        await user.click(screen.getByRole('button', { name: '2010' }));
        await user.click(within(screen.getByTestId('device-free')).getAllByRole('button')[4]);
        expect(day('2010-02-28')).toBeInTheDocument();
        await user.click(day('2010-02-28'));
        expect(said).toHaveBeenLastCalledWith('2010-02-28');
    });

    it('تاريخٌ ووقتٌ معًا، ووقتٌ وحده، وشهرٌ وحده — كلٌّ بصيغته التي ينتظرها الخادم', async () => {
        const user = userEvent.setup();
        for (const [type, value, act_, want] of [
            ['datetime-local', '2026-12-30T09:07', async () => { await user.click(day('2026-12-31')); await user.click(screen.getByRole('button', { name: 'مساءً' })); await user.click(screen.getByRole('button', { name: ':30' })); }, '2026-12-31T21:30'],
            ['time', '00:15', async () => { await user.click(screen.getByRole('button', { name: 'مساءً' })); await user.click(within(screen.getByRole('group', { name: 'الساعة' })).getByRole('button', { name: '5' })); }, '17:15'],
            ['month', '2026-12', async () => { await user.click(within(screen.getByTestId('device-free')).getAllByRole('button')[3]); }, '2026-01'],
        ] as const) {
            const said = vi.fn();
            const { unmount } = render(<Held said={said} type={type} value={value} />);
            await user.click(cover(document.getElementById('f')!));
            await act_();
            expect(said).toHaveBeenLastCalledWith(want);
            unmount();
        }
    });

    it('لا يُفتح المقفل، والحدودُ تُحفظ حتى في «الآن»', () => {
        touch(true);
        const { rerender } = render(<Input type="date" value="2026-12-30" disabled onChange={() => {}} data-testid="d" />);
        expect(cover(screen.getByTestId('d'))).toBeDisabled();
        rerender(<Input type="date" value="2026-12-30" max="2020-01-01" onChange={() => {}} data-testid="d" />);
        act(() => cover(screen.getByTestId('d')).click());
        expect(screen.queryByTestId('when-now')).toBeNull();
        expect(sayWhen('date', '')).toBe('');
        // ‏‏فبرايرُ 2026 يبدأ يومَ أحد، و2024 كبيسة
        expect([monthCells(2026, 1)[0], monthCells(2024, 1).filter(Boolean).length]).toEqual([1, 29]);
    });
});

describe('القائمة', () => {
    const List = ({ said, ...p }: { said: (v: string) => void } & React.ComponentProps<typeof SelectBox>) => {
        const [v, set] = useState('');

        return <SelectBox aria-label="الفرع" data-testid="s" {...p} value={v} onChange={(e) => { set(e.target.value); said(e.target.value); }}><option value="">كل الفروع</option><optgroup label="مسقط"><option value="3">الخوض</option><option value="4" disabled>مغلق</option></optgroup></SelectBox>;
    };

    it.each([true, false])('لمس=%s: بخياراتها ومجموعاتها، والاختيارُ يصل كما كان', async (on) => {
        touch(on);
        const said = vi.fn();
        const user = userEvent.setup();
        render(<List said={said} />);
        const native = screen.getByTestId('s') as HTMLSelectElement;
        await user.click(cover(native));
        const box = screen.getByRole('listbox');
        expect(within(box).getAllByRole('option').map((o) => o.textContent)).toEqual(['كل الفروع', 'الخوض', 'مغلق']);
        expect(box).toHaveTextContent('مسقط');
        expect(within(box).getByRole('option', { name: 'مغلق' })).toBeDisabled();
        await user.click(within(box).getByRole('option', { name: 'الخوض' }));
        expect(said.mock.calls).toEqual([['3']]);
        expect(native.value).toBe('3');
        expect(screen.queryByRole('listbox')).toBeNull();
    });

    it('ما يخصّ الموضعَ على الغلاف وما يخصّ الشكلَ على الحقل', () => {
        expect(split('mt-1 h-9 w-full rounded-md border px-2 sm:max-w-xl touch:h-11 block')).toEqual({ place: 'mt-1 w-full sm:max-w-xl block', look: 'h-9 rounded-md border px-2 touch:h-11' });
    });
});

describe('اللون', () => {
    it('يُختار من ألواننا، ويصل عند الخروج من يحفظ عنده', async () => {
        const said = vi.fn();
        const left = vi.fn();
        const user = userEvent.setup();
        const C = () => { const [v, set] = useState('#112233'); return <ColorBox value={v} data-testid="c" onChange={(e) => { set(e.target.value); said(e.target.value); }} onBlur={(e) => left(e.target.value)} />; };
        render(<C />);
        await user.click(cover(screen.getByTestId('c')));
        await user.click(screen.getByRole('button', { name: '#dc2626' }));
        expect(said).toHaveBeenLastCalledWith('#dc2626');
        // ‏‏وبلوحةٍ عربيّة: الرمزُ يصل بأرقامٍ يقرؤها الخادم
        const code = screen.getByRole('textbox', { name: 'رمز اللون' });
        await user.clear(code);
        // ‏‏كما يفعل المتصفّح: حدثٌ قبل كلّ حرف، ولا يُكتب إن مُنع
        for (const data of '#٧c٣aed') {
            if (fireEvent(code, new InputEvent('beforeinput', { data, bubbles: true, cancelable: true }))) {
                fireEvent.input(code, { target: { value: (code as HTMLInputElement).value + data } });
            }
        }
        expect(said).toHaveBeenLastCalledWith('#7c3aed');
        fireEvent.change(screen.getByRole('slider', { name: 'الإضاءة' }), { target: { value: '0' } });
        expect(said).toHaveBeenLastCalledWith('#000000');
        await user.click(screen.getByRole('button', { name: '#dc2626' }));
        await user.keyboard('{Escape}');
        await vi.waitFor(() => expect(left).toHaveBeenLastCalledWith('#dc2626'));
        for (const c of ['#ff0000', '#ffffff', '#000000', '#336699']) expect(toHex(...toHsl(c))).toBe(c);
    });
});

it('لا قائمةَ جهازٍ ولا لونَ جهازٍ في شاشةٍ من شاشات أبعاد، ولا تاريخَ خارج `Input`', () => {
    const found: string[] = [];
    // ‏‏ومعاينةُ الموقع نسخةٌ مطابقةٌ من موقع المتجر، فلا تختلف عنه
    for (const f of readdirSync('resources/js', { recursive: true }) as string[]) {
        if (! f.endsWith('.tsx') || f.includes('preview/renderer') || f.endsWith('ui/device-free.tsx')) continue;
        const code = readFileSync(`resources/js/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
        if (/<select[\s>]/.test(code) || /<input[^>]*?type="(color|date|time|datetime-local|month|week)"/.test(code)) found.push(f);
    }
    expect(found).toEqual([]);
});
