import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Numbers, { type Report } from '@/Pages/Admin/Bio/partials/Numbers';
import { pageProps } from './setup';

/** تبويبُ «الأرقام»: ثلاثُ فتراتٍ بما قبلها، ثمّ ما ضُغط ومن أين جاؤوا؛ ويقول حين لا شيء وحين يتعذّر */
const sum = (visits = 0, visitors = 0, presses = 0, pressers = 0) => ({ visits, visitors, presses, pressers });
const day = (i: number) => new Date(Date.UTC(2026, 11, 2 + i)).toISOString().slice(0, 10);
const range = (days: number, visits: number, before: number, more = {}) => ({ days, now: sum(visits, 10, 6, 4), before: sum(before), compare: days === 1 ? { now: 3, before: 2 } : { now: visits, before }, from: { instagram: 7, direct: 2 }, device: { phone: 9 }, hours: Array.from({ length: 24 }, (_, h) => (h === 21 ? 5 : 0)), top: [{ key: 'whatsapp:wa:0', n: 4, type: 'whatsapp', label: 'اطلب' }, { key: 'link:x:0', n: 2, type: 'link', label: '' }], blocks: { wa: days }, ...more });
const report: Report = { ready: true, today: day(29), days: Array.from({ length: 30 }, (_, i) => ({ day: day(i), ...sum(i) })), ranges: [range(1, 3, 0), range(7, 12, 10), range(30, 40, 80)] };
let answers: (Response | Error)[];
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const open = async (onPresses = vi.fn()) => { render(<Numbers onPresses={onPresses} />); await act(async () => {}); return onPresses; };

beforeEach(() => {
    Object.assign(pageProps, { locale: 'ar', dir: 'rtl' });
    answers = [reply(report)];
    vi.stubGlobal('fetch', vi.fn(async () => { const next = answers.shift()!; if (next instanceof Error) throw next; return next; }));
});
afterEach(() => vi.unstubAllGlobals());

describe('الأرقام', () => {
    it('الفتراتُ الثلاثُ معًا بما قبلها، والمختارةُ تبدّل ما تحتها وما يُكتب على المعاينة', async () => {
        const onPresses = await open();
        const periods = within(screen.getByRole('group', { name: 'الزيارات' })).getAllByRole('button');
        expect(periods.map((b) => b.textContent)).toEqual(['هذا اليوم3+50%', '7 أيام12+20%', '30 يومًا40-50%']);
        expect(periods[1]).toHaveAttribute('aria-pressed', 'true');
        expect(onPresses).toHaveBeenLastCalledWith({ wa: 7 });
        expect(screen.getByText('40%')).toBeInTheDocument();
        const pressed = screen.getByRole('region', { name: 'أكثر ما ضُغط' });
        expect(pressed.textContent).toContain('اطلب');
        expect(pressed.textContent).toContain('عنصر لم يعد في الصفحة');
        expect(screen.getByRole('region', { name: 'من أين جاؤوا' }).textContent).toContain('إنستغرام');
        expect(screen.getByRole('region', { name: 'أكثر الساعات (بتوقيت مسقط)' }).textContent).toContain('9 م');
        fireEvent.click(periods[2]);
        expect(onPresses).toHaveBeenLastCalledWith({ wa: 30 });
    });
    it('لا زيارات بعد', async () => {
        answers = [reply({ ...report, ranges: [range(1, 0, 0), range(7, 0, 0), range(30, 0, 0)] })];
        await open();
        expect(screen.getByText('لا زيارات بعد')).toBeInTheDocument();
    });
    it('قبل أن يُركَّب العدّ', async () => {
        answers = [reply({ ready: false })];
        await open();
        expect(screen.getByText('عدّ الزيارات لم يُفعَّل بعد.')).toBeInTheDocument();
    });
    it('تعذّر التحميل، ثمّ أعيدت المحاولة', async () => {
        answers = [new Error('offline'), reply(report)];
        await open();
        expect(screen.getByRole('alert')).toHaveTextContent('تعذّر تحميل الأرقام.');
        await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'أعد المحاولة' })); });
        expect(screen.getByRole('group', { name: 'الزيارات' })).toBeInTheDocument();
    });
});
