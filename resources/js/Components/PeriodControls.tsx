import { useEffect, useState } from 'react';
import { router } from '@inertiajs/react';
import { CalendarRange, X } from 'lucide-react';
import Tabs from '@/Components/Tabs';
import { Select } from '@/Components/Field';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { ReportRange } from '@/Components/RangeTabs';

/**
 * منتقي الفترة — الأزرارُ السريعة كما كانت، ونافذةُ «اختيار فترة».
 *
 * وبابُ النافذة `PeriodButton` في الشريط نفسِه، تحت العنوان وقبل البطاقات،
 * في كلّ الصفحات — تقاريرَ وقوائم (قرار المالك 2026-12-09).
 *
 * ═══ ولمَ في الشاشة لا في قائمة التصدير ═══
 *
 * التصديرُ يحمل ما في الرابط (`withFilters`)، فمن اختار سبتمبر ٢٠٢٥ هنا يرى
 * شاشةَ سبتمبر أوّلًا ثمّ يُنزّلها. وفترةٌ تُختار في قائمة التصدير وحدها
 * تُخرج ملفًّا غيرَ الشاشة التي فوقه.
 *
 * ═══ والرابطُ وحده يحمل الفترة ═══
 *
 * الخادمُ يقرؤها (`ReportingPeriod`) ويعيدها مسمّاةً — `label` — فلا تُحسب
 * الفترةُ هنا ولا يُكتب اسمُها مرّتين. وكلُّ اختيارٍ يمسح مفاتيحَ الفترة
 * السابقة كلَّها (`PERIOD_KEYS`): من/إلى قديمتان لا تتغلّبان على شهرٍ اختير
 * بعدهما.
 *
 * ═══ ولا `input type=month` ═══
 *
 * Safari لا يرسمه منتقيًا. فالشهرُ منتقيان: شهرٌ وسنة — والسنةُ معه دائمًا،
 * فيناير ٢٠٢٥ غيرُ يناير ٢٠٢٦. والتاريخُ `type=date`، وهو يعمل في Safari.
 */

export interface PeriodCapabilities {
    presets: string[];
    yesterday?: boolean;
    previous_week?: boolean;
    previous_month: boolean;
    previous_year?: boolean;
    month: boolean;
    month_range: boolean;
    year: boolean;
    custom: boolean;
    all: boolean;
}

export interface PeriodState {
    /** `today|week|month|year|all` لزرٍّ سريع، وإلّا نوعُ `period` */
    kind: string;
    /** الزرُّ السريع المختار — أو `null` لشهرٍ بعينه أو سنةٍ أو فترة */
    range: ReportRange | null;
    label: string;
    params: Record<string, string>;
    /** أوّلُ يومٍ وآخرُه داخل الفترة — `Y-m-d` */
    from: string | null;
    to: string | null;
    capabilities: PeriodCapabilities;
    years: number[];
    /** تُستطلع؟ — الأزرارُ السريعة */
    live?: boolean;
    /** لحظةُ انتقال الفترة وحدها (ISO بإزاحة المتجر) — أو null لفترةٍ ثابتة (`useLiveRefresh`) */
    next_boundary?: string | null;
}

/**
 * وسمُ بطاقة النشاط — «منذ البداية» لكلّ الفترات، و«خلال الفترة» لغيرها.
 *
 * والفترةُ نفسُها باسمها وتاريخيها في الشريط فوق البطاقات؛ والوسمُ يقول إنّ
 * البطاقةَ تتبعها — في مقابل «رصيد حالي» لما لا يتبعها.
 */
export function activityHint(period?: Pick<PeriodState, 'from' | 'to'> | null): string {
    return period && (period.from || period.to) ? 'خلال الفترة' : 'منذ البداية';
}

/** كلُّ مفتاحٍ في الرابط يخصّ الفترة — يُمسح عند اختيار غيرها */
export const PERIOD_KEYS = ['range', 'period', 'month', 'month_from', 'month_to', 'year', 'from', 'to'] as const;

type Params = Record<string, string | null | undefined>;

/** المرشِّحاتُ الأخرى كما هي، بلا مفاتيح الفترة ولا رقم الصفحة — ثمّ الفترةُ الجديدة */
export function withPeriod(params: Params, next: Record<string, string>): Record<string, string> {
    const kept: Record<string, string> = {};
    for (const [key, value] of Object.entries(params)) {
        if ((PERIOD_KEYS as readonly string[]).includes(key) || key === 'page') continue;
        if (value === null || value === undefined || value === '') continue;
        kept[key] = value;
    }

    return { ...kept, ...next };
}

const PRESETS: Record<string, string> = {
    today: 'اليوم',
    week: 'الأسبوع',
    month: 'الشهر',
    year: 'السنة',
    all: 'الكل',
};

export const MONTHS = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

type Kind = 'yesterday' | 'previous_week' | 'previous_month' | 'previous_year' | 'month' | 'month_range' | 'year' | 'custom' | 'all';

const KIND_LABELS: Record<Kind, string> = {
    yesterday: 'أمس',
    previous_week: 'الأسبوع السابق',
    previous_month: 'الشهر السابق',
    previous_year: 'السنة السابقة',
    month: 'شهر محدد',
    month_range: 'نطاق أشهر',
    year: 'سنة كاملة',
    custom: 'فترة مخصصة',
    all: 'كل الفترات',
};

const pad = (n: number) => String(n).padStart(2, '0');

/** `YYYY-MM` → [سنة، شهر] */
const ym = (value: string | null | undefined, fallback: Date): [number, number] => {
    const m = /^(\d{4})-(\d{2})/.exec(value ?? '');

    return m ? [Number(m[1]), Number(m[2])] : [fallback.getFullYear(), fallback.getMonth() + 1];
};

interface Draft {
    kind: Kind;
    month: [number, number];
    fromMonth: [number, number];
    toMonth: [number, number];
    year: number;
    from: string;
    to: string;
}

/** المسودّةُ من الفترة الحاليّة — النافذةُ تُفتح على ما هو معروض */
function draftOf(period: PeriodState): Draft {
    const now = new Date();
    const kind = (Object.keys(KIND_LABELS) as Kind[]).includes(period.kind as Kind)
        ? (period.kind as Kind)
        : 'month';
    const first = ym(period.params.month ?? period.params.month_from ?? period.from, now);

    return {
        kind,
        month: first,
        fromMonth: ym(period.params.month_from ?? period.from, now),
        toMonth: ym(period.params.month_to ?? period.to, now),
        year: Number(period.params.year ?? (period.from ?? '').slice(0, 4)) || now.getFullYear(),
        from: period.params.from ?? period.from ?? '',
        to: period.params.to ?? period.to ?? '',
    };
}

/** المسودّةُ رابطًا — أو رسالةُ خطأٍ تُقال قبل أن يُرسل شيء */
export function draftParams(d: Draft): { params: Record<string, string> } | { error: string } {
    const key = ([y, m]: [number, number]) => `${y}-${pad(m)}`;

    switch (d.kind) {
        case 'yesterday':
        case 'previous_week':
        case 'previous_month':
        case 'previous_year':
            return { params: { period: d.kind } };
        case 'month':
            return { params: { period: 'month', month: key(d.month) } };
        case 'month_range':
            if (key(d.fromMonth) > key(d.toMonth)) return { error: 'شهر البداية بعد شهر النهاية.' };

            return { params: { period: 'month_range', month_from: key(d.fromMonth), month_to: key(d.toMonth) } };
        case 'year':
            return { params: { period: 'year', year: String(d.year) } };
        case 'custom':
            if (!/^\d{4}-\d{2}-\d{2}$/.test(d.from) || !/^\d{4}-\d{2}-\d{2}$/.test(d.to)) {
                return { error: 'اختر تاريخي البداية والنهاية.' };
            }
            if (d.from > d.to) return { error: 'تاريخ البداية بعد تاريخ النهاية.' };

            return { params: { period: 'custom', from: d.from, to: d.to } };
        default:
            return { params: { period: 'all' } };
    }
}

/**
 * زرُّ الفترة — في شريط الفترة تحت العنوان، وعليه الفترةُ المعروضة.
 *
 * كان في رأس التقارير بجوار «تصدير» و«اختيار فترة» في غيرها؛ وطلب المالك
 * (2026-12-09) مكانًا واحدًا تحت العنوان وقبل البطاقات. والزرُّ يقولها
 * بكلماتها — `label` من الخادم، لا تُحسب هنا — «الفترة: سبتمبر 2025» لا
 * «اختيار فترة». والتصديرُ يحمل فترةَ الرابط (`withFilters`) كما كان.
 *
 * ═══ ولا نافذةَ ثانية ═══
 *
 * الزرُّ يفتح نافذةَ `PeriodControls` نفسَها: الصفحةُ تمسك `open` وتعطيه
 * للاثنين (`open`/`onOpenChange`). فلا منتقيان ولا منطقا رابطٍ يفترقان.
 */
export function PeriodButton({ period, onClick }: { period: PeriodState; onClick: () => void }) {
    const t = useTranslate();
    const text = `${t('الفترة')}: ${period.label}`;
    // فترةٌ ليست زرًّا سريعًا (شهرٌ بعينه، نطاقٌ، مخصّصة) — الزرُّ نفسُه هو المضيء
    const active = period.range === null;

    return (
        <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClick}
            className={cn(
                'no-print max-w-full sm:max-w-[24rem]',
                active && 'border-[#6366f1] bg-[#eef2ff] text-[#3730a3] hover:bg-[#e0e7ff]',
            )}
            aria-label={`${t('تغيير فترة التقرير')} — ${text}`}
            title={t('تغيير فترة التقرير')}
            data-testid="period-button"
            data-active={active ? 'true' : 'false'}
        >
            <CalendarRange className="size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 truncate">{text}</span>
        </Button>
    );
}

/**
 * تاريخا الفترة كما يُقرآن — «من 2026-12-01 إلى 2026-12-09» — أو `null`.
 *
 * والزرُّ السريع يحمل تاريخيه في اسمه (`Demo::rangeLabel`): «هذا الشهر
 * (2026-12-01 — 2026-12-09)»، فلا يُكتبان مرّتين.
 */
export function periodDates(period: Pick<PeriodState, 'from' | 'to' | 'label'>): { from: string; to: string } | null {
    if (!period.from || !period.to) return null;
    if (period.label.includes(period.from)) return null;

    return { from: period.from, to: period.to };
}

/**
 * شريطُ الفترة لصفحةٍ تختار فترتَها بأداةٍ خاصّة بها — دورةُ الموسم مثلًا.
 *
 * الشكلُ والمكانُ نفسُهما (تحت العنوان وقبل البطاقات): اسمُ الفترة وتاريخاها.
 * ولا أزرارَ ولا نافذة: الأداةُ الخاصّة هي المنتقي، ومنتقيان لفترةٍ واحدة يتعارضان.
 */
export function PeriodSummary({ label, from, to }: { label: string; from?: string | null; to?: string | null }) {
    const t = useTranslate();

    return (
        <div className="mb-4" data-testid="period-controls">
            <div className="flex flex-wrap items-center gap-2" data-testid="period-bar">
                <span
                    className="inline-flex h-8 max-w-full items-center gap-1.5 rounded-[10px] border border-[#6366f1] bg-[#eef2ff] px-3 text-[13px] font-medium text-[#3730a3]"
                    data-testid="period-summary"
                >
                    <CalendarRange className="size-4 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 truncate">
                        {t('الفترة')}: {label}
                    </span>
                </span>
            </div>
            {from && to && (
                <p className="mt-1.5 text-[12px] text-[#6b7280]" data-testid="period-dates">
                    {t('من')} <span dir="ltr">{from}</span> {t('إلى')} <span dir="ltr">{to}</span>
                </p>
            )}
        </div>
    );
}

interface Props {
    period: PeriodState;
    /** المرشِّحاتُ الأخرى في الرابط — تبقى كما هي */
    params?: Params;
    /** ما يُعاد تحميله من الصفحة — كما في `RangeTabs` */
    only?: string[];
    /**
     * حالُ النافذة تمسكه الصفحةُ إن شاءت — اختياريّ.
     *
     * والبابُ واحدٌ في الحالين: `PeriodButton` داخل الشريط نفسِه.
     */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
}

export default function PeriodControls({ period, params = {}, only, open: outer, onOpenChange }: Props) {
    const t = useTranslate();
    const caps = period.capabilities;
    const [inner, setInner] = useState(false);
    const controlled = onOpenChange !== undefined;
    const open = controlled ? (outer ?? false) : inner;
    const setOpen = controlled ? onOpenChange : setInner;
    const [draft, setDraft] = useState<Draft>(() => draftOf(period));
    const [error, setError] = useState<string | null>(null);

    // نافذةٌ تُفتح على الفترة المعروضة الآن — لا على ما تُرك فيها آخرَ مرّة
    useEffect(() => {
        if (open) {
            setDraft(draftOf(period));
            setError(null);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    const go = (next: Record<string, string>) =>
        router.get(window.location.pathname, withPeriod(params, next), {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            only,
        });

    const presets = caps.presets.map((key) => ({ key, label: PRESETS[key] ?? key }));
    const kinds = (Object.keys(KIND_LABELS) as Kind[]).filter((k) => caps[k]);
    const years = period.years.length > 0 ? period.years : [new Date().getFullYear()];
    const monthOptions = MONTHS.map((m, i) => ({ value: String(i + 1), label: t(m) }));
    const yearOptions = years.map((y) => ({ value: String(y), label: String(y) }));
    const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

    const apply = () => {
        const result = draftParams(draft);
        if ('error' in result) {
            setError(result.error);

            return;
        }
        setOpen(false);
        go(result.params);
    };

    /** شهرٌ وسنتُه — منتقيان متجاوران */
    const monthPicker = (label: string, value: [number, number], onChange: (v: [number, number]) => void, id: string) => (
        <fieldset className="flex flex-col gap-1" data-testid={id}>
            <legend className="mb-1 text-[12px] text-[#6b7280]">{t(label)}</legend>
            <div className="grid grid-cols-2 gap-2">
                <Select
                    aria-label={`${t(label)} — ${t('الشهر')}`}
                    value={String(value[1])}
                    onChange={(e) => onChange([value[0], Number(e.target.value)])}
                    options={monthOptions}
                />
                <Select
                    aria-label={`${t(label)} — ${t('السنة')}`}
                    value={String(value[0])}
                    onChange={(e) => onChange([Number(e.target.value), value[1]])}
                    options={yearOptions}
                />
            </div>
        </fieldset>
    );

    const dates = periodDates(period);

    /*
     * ═══ شريطُ الفترة الموحَّد (قرار المالك 2026-12-09) ═══
     *
     * مكانٌ واحدٌ في كلّ الصفحات: تحت العنوان وقبل البطاقات — لا في الرأس
     * بجوار «تصدير» في التقارير وفوق البطاقات في غيرها. وفيه بابٌ واحدٌ إلى
     * النافذة (`PeriodButton`) يقول الفترةَ بكلماتها بدل «اختيار فترة»،
     * وتاريخا بدايتها ونهايتها. والتصديرُ يحمل فترةَ الرابط (`withFilters`)
     * كما كان، فما يُنزَّل هو ما فوقه.
     */
    return (
        <div className="mb-4" data-testid="period-controls">
            <div className="flex flex-wrap items-center gap-2" data-testid="period-bar">
                {presets.length > 0 && (
                    // والزرُّ يُضاء لزرٍّ سريعٍ وحده — سبتمبرُ الماضي ليس «الشهر»
                    <Tabs className="min-w-0" current={period.range ?? ''} onChange={(key) => key !== period.range && go({ range: key })} tabs={presets} />
                )}
                {period.range === null ? (
                    // الفترةُ المختارة تُقال بكلماتها — ولا يُوهَم أنّ «الشهر» هو المختار
                    <span className="flex min-w-0 max-w-full flex-wrap items-center gap-1" data-testid="period-active">
                        <PeriodButton period={period} onClick={() => setOpen(true)} />
                        <button
                            type="button"
                            onClick={() => go({})}
                            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[12px] text-[#6b7280] hover:bg-[#f3f4f6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6366f1]"
                            data-testid="period-clear"
                        >
                            <X className="size-3.5" aria-hidden="true" />
                            {t('مسح الفترة')}
                        </button>
                    </span>
                ) : (
                    <PeriodButton period={period} onClick={() => setOpen(true)} />
                )}
            </div>

            {dates && (
                <p className="mt-1.5 text-[12px] text-[#6b7280]" data-testid="period-dates">
                    {t('من')} <span dir="ltr">{dates.from}</span> {t('إلى')} <span dir="ltr">{dates.to}</span>
                </p>
            )}

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>{t('اختيار فترة')}</DialogTitle>
                    </DialogHeader>
                    <div className="flex flex-col gap-4 px-5 pb-2">
                        <fieldset>
                            <legend className="mb-2 text-[12px] text-[#6b7280]">{t('نوع الفترة')}</legend>
                            <div className="grid grid-cols-2 gap-2" role="radiogroup">
                                {kinds.map((k) => (
                                    <label
                                        key={k}
                                        className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--ui-border,#e8e8e8)] px-3 py-2 text-[13px] has-[:checked]:border-[#6366f1] has-[:checked]:bg-[#eef2ff]"
                                    >
                                        <input
                                            type="radio"
                                            name="period-kind"
                                            value={k}
                                            checked={draft.kind === k}
                                            onChange={() => {
                                                set({ kind: k });
                                                setError(null);
                                            }}
                                            className="size-4"
                                        />
                                        {t(KIND_LABELS[k])}
                                    </label>
                                ))}
                            </div>
                        </fieldset>

                        {draft.kind === 'month' && monthPicker('الشهر', draft.month, (v) => set({ month: v }), 'period-month')}

                        {draft.kind === 'month_range' && (
                            <div className="flex flex-col gap-3">
                                {monthPicker('من شهر', draft.fromMonth, (v) => set({ fromMonth: v }), 'period-month-from')}
                                {monthPicker('إلى شهر', draft.toMonth, (v) => set({ toMonth: v }), 'period-month-to')}
                            </div>
                        )}

                        {draft.kind === 'year' && (
                            <label className="flex flex-col gap-1" data-testid="period-year">
                                <span className="text-[12px] text-[#6b7280]">{t('السنة')}</span>
                                <Select
                                    aria-label={t('السنة')}
                                    value={String(draft.year)}
                                    onChange={(e) => set({ year: Number(e.target.value) })}
                                    options={yearOptions}
                                />
                            </label>
                        )}

                        {draft.kind === 'custom' && (
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid="period-custom">
                                <label className="flex flex-col gap-1">
                                    <span className="text-[12px] text-[#6b7280]">{t('من تاريخ')}</span>
                                    <Input type="date" dir="ltr" value={draft.from} onChange={(e) => set({ from: e.target.value })} />
                                </label>
                                <label className="flex flex-col gap-1">
                                    <span className="text-[12px] text-[#6b7280]">{t('إلى تاريخ')}</span>
                                    <Input type="date" dir="ltr" value={draft.to} onChange={(e) => set({ to: e.target.value })} />
                                </label>
                            </div>
                        )}

                        {error && (
                            <p role="alert" className="text-[12.5px] text-[#b91c1c]" data-testid="period-error">
                                {t(error)}
                            </p>
                        )}
                    </div>
                    <DialogFooter className="px-5 pb-5">
                        <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                            {t('إلغاء')}
                        </Button>
                        <Button type="button" onClick={apply} data-testid="period-apply">
                            {t('تطبيق')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
