import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import StatCard, { type Stat } from '@/Components/StatCard';
import StatGrid, { migrateHidden, STAT_GRID, StatCards, statId } from '@/Components/StatGrid';
import PeriodControls, { periodDates, type PeriodState } from '@/Components/PeriodControls';

/**
 * البطاقاتُ متساويةٌ في كلّ أبعاد، والفترةُ تُقال بتاريخيها، والتخصيصُ لا يضيع
 * (قرار المالك 2026-12-09).
 *
 *   - شبكةٌ واحدة (`STAT_GRID`): 16px بين البطاقات، وصفوفٌ متساوية (`auto-rows-fr`)،
 *     وعمودٌ واحدٌ على الشاشة الضيّقة وأربعةٌ على العريضة.
 *   - البطاقةُ تملأ خليّتها (`h-full`) ولا ارتفاعَ ثابتٌ يقصّ نصًّا.
 *   - المقارنةُ تقول بماذا قورنت (`versus`).
 *   - عنوانُ بطاقة النشاط يتبع الفترة، والإخفاءُ المحفوظ بالعنوان القديم ينتقل
 *     إلى مفتاحها الثابت (`migrateHidden`).
 *   - شريطُ الفترة يقول تاريخي البداية والنهاية، ويُضيء الفترةَ غيرَ السريعة.
 */

afterEach(() => localStorage.clear());

const sales = (label: string): Stat => ({
    key: 'sales',
    aliases: ['مبيعات الشهر', 'مبيعات الفترة', label],
    label,
    value: '10.000 ر.ع',
    icon: 'trending-up',
    color: 'success',
});

describe('الشبكةُ والبطاقة', () => {
    it('شبكةٌ واحدةٌ بمسافة 16px وصفوفٍ متساوية — من عمودٍ إلى أربعة', () => {
        for (const cls of ['grid', 'min-[420px]:auto-rows-fr', 'gap-4', 'grid-cols-1', 'min-[420px]:grid-cols-2', 'xl:grid-cols-4']) {
            expect(STAT_GRID.split(' ')).toContain(cls);
        }
        render(<StatCards data-testid="g" className="mb-4" />);
        expect(screen.getByTestId('g')).toHaveClass('min-[420px]:auto-rows-fr', 'gap-4', 'mb-4');
    });

    it('البطاقةُ تملأ خليّتها، وسطرُ المقارنة في أسفلها يقول بماذا قورن', () => {
        render(<StatCard stat={{ label: 'مبيعات الشهر', value: '5', icon: 'wallet', color: 'primary', trend: '+10%', up: true, versus: 'مقارنة بالشهر السابق' }} />);
        const card = screen.getByTestId('stat-card');
        expect(card).toHaveClass('h-full', 'flex', 'flex-col');
        expect(card.parentElement).toHaveClass('h-full');
        expect(screen.getByTestId('stat-trend')).toHaveClass('mt-auto');
        expect(screen.getByTestId('stat-versus')).toHaveTextContent('مقارنة بالشهر السابق');
        // ولا ارتفاعَ ثابت يقصّ
        expect(card.className).not.toMatch(/\bh-\d/);
    });

    it('شبكةُ التخصيص تمدّ كلَّ بطاقةٍ إلى ارتفاع صفّها', () => {
        render(<StatGrid storageKey="t" stats={[sales('مبيعات الشهر'), { label: 'عدد الطلبات', value: '2', icon: 'receipt', color: 'info', hint: 'سطرٌ\nأطول' }]} />);
        const grid = screen.getByTestId('stat-grid');
        expect(grid).toHaveClass('min-[420px]:auto-rows-fr', 'gap-4');
        for (const cell of Array.from(grid.children)) expect(cell).toHaveClass('h-full');
    });
});

describe('التخصيصُ لا يضيع حين يتبع العنوانُ الفترة', () => {
    it('إخفاءٌ حُفظ بـ«مبيعات الشهر» يُخفي بطاقةَ المبيعات في «السنة» — والبطاقةُ بلا مفتاحٍ تُعرف بعنوانها كما كانت', () => {
        const stats = [sales('مبيعات السنة'), { label: 'عدد الطلبات', value: '2', icon: 'receipt', color: 'info' }];
        expect(migrateHidden(['مبيعات الشهر', 'عدد الطلبات'], stats)).toEqual(['sales', 'عدد الطلبات']);
        expect(statId(stats[0])).toBe('sales');
        expect(statId(stats[1])).toBe('عدد الطلبات');

        localStorage.setItem('abaad:stats:t:hidden', JSON.stringify(['مبيعات الشهر']));
        render(<StatGrid storageKey="t" stats={stats} />);
        expect(screen.queryByText('مبيعات السنة')).toBeNull();
        expect(screen.getByText('عدد الطلبات')).toBeInTheDocument();

        // وإعادتُها من «تخصيص» بعنوانها الحاليّ — ويُحفظ مفتاحُها
        fireEvent.click(screen.getByRole('button', { name: /تخصيص/ }));
        fireEvent.click(screen.getByRole('button', { name: /مبيعات السنة/ }));
        expect(JSON.parse(localStorage.getItem('abaad:stats:t:hidden') ?? '[]')).toEqual([]);
        expect(screen.getByText('مبيعات السنة')).toBeInTheDocument();
    });

    it('إخفاءُ «مبيعات اليوم» القديمة وحدها لا يُخفي بطاقةَ المبيعات للفترة', () => {
        expect(migrateHidden(['مبيعات اليوم'], [sales('مبيعات الشهر')])).toEqual(['مبيعات اليوم']);
        localStorage.setItem('abaad:stats:t:hidden', JSON.stringify(['مبيعات اليوم']));
        render(<StatGrid storageKey="t" stats={[sales('مبيعات الشهر')]} />);
        expect(screen.getByText('مبيعات الشهر')).toBeInTheDocument();
    });
});

const base: Omit<PeriodState, 'kind' | 'range' | 'label' | 'from' | 'to' | 'params'> = {
    capabilities: { presets: ['today', 'week', 'month', 'year', 'all'], yesterday: true, previous_week: true, previous_month: true, previous_year: true, month: true, month_range: true, year: true, custom: true, all: true },
    years: [2025, 2026],
};

describe('شريطُ الفترة', () => {
    it('الفترةُ غيرُ السريعة: اسمُها وتاريخاها، والزرُّ مضيء', () => {
        const p: PeriodState = { ...base, kind: 'month', range: null, label: 'سبتمبر 2025', from: '2025-09-01', to: '2025-09-30', params: { period: 'month', month: '2025-09' } };
        render(<PeriodControls period={p} />);
        expect(screen.getByTestId('period-dates')).toHaveTextContent('من 2025-09-01 إلى 2025-09-30');
        expect(screen.getByTestId('period-button')).toHaveAttribute('data-active', 'true');
        expect(screen.getByTestId('period-button')).toHaveTextContent('الفترة: سبتمبر 2025');
        // وزرٌّ واحدٌ إلى النافذة
        expect(screen.getAllByTestId('period-button')).toHaveLength(1);
        expect(screen.queryByTestId('period-open')).toBeNull();
    });

    it('الزرُّ السريع: التبويبُ مضيء، والتاريخان في اسمه فلا يُكرَّران', () => {
        const p: PeriodState = { ...base, kind: 'month', range: 'month', label: 'هذا الشهر (2026-12-01 — 2026-12-09)', from: '2026-12-01', to: '2026-12-09', params: { range: 'month' } };
        render(<PeriodControls period={p} />);
        expect(screen.queryByTestId('period-dates')).toBeNull();
        expect(periodDates(p)).toBeNull();
        expect(screen.getByTestId('period-button')).toHaveAttribute('data-active', 'false');
        expect(within(screen.getByTestId('period-bar')).getByRole('tab', { name: 'الشهر' })).toHaveAttribute('aria-selected', 'true');
    });

    it('«كل الفترات» بلا تاريخين', () => {
        expect(periodDates({ from: null, to: null, label: 'كل الفترات' })).toBeNull();
    });
});
