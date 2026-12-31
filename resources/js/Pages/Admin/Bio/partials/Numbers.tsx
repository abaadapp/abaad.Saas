import { useCallback, useEffect, useState } from 'react';
import { usePage } from '@inertiajs/react';

import AreaChart from '@/Components/charts/AreaChart';
import BarChart from '@/Components/charts/BarChart';
import { Button } from '@/Components/ui/button';
import { number } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';

interface Sum { visits: number; visitors: number; presses: number; pressers: number }
interface Range {
    days: number;
    now: Sum;
    before: Sum;
    /** ما تُحسب منه النسبة: ولليوم ما تمّ من ساعاته وساعاتُ أمس نفسُها */
    compare: { now: number; before: number };
    from: Record<string, number>;
    device: Record<string, number>;
    hours: number[];
    top: { key: string; n: number; type: string; label: string }[];
    blocks: Record<string, number>;
}
export type Report = { ready: false } | { ready: true; today: string; days: (Sum & { day: string })[]; ranges: Range[] };

/** اسمُ الفترة، وما تُقارَن به */
const PERIOD: Record<number, [string, string]> = { 1: ['هذا اليوم', 'مقارنةً بالساعات نفسها من أمس.'], 7: ['7 أيام', 'مقارنةً بالأيام السبعة قبلها.'], 30: ['30 يومًا', 'مقارنةً بالثلاثين يومًا قبلها.'] };
const FROM: Record<string, string> = { instagram: 'إنستغرام', whatsapp: 'واتساب', tiktok: 'تيك توك', snapchat: 'سناب شات', google: 'Google', qr: 'رمز QR', direct: 'دخول مباشر', other: 'مواقع أخرى' };
const DEVICE: Record<string, string> = { phone: 'جوال', computer: 'كمبيوتر' };
/** لونٌ واحدٌ هادئ للرسم والأشرطة؛ والأحمرُ والأخضرُ للنسب وحدها */
const TONE = 'var(--ui-accent, #111111)';
/** ما يُقال لما ضُغط وليس له اسمٌ في الصفحة اليوم */
const GONE: Record<string, string> = { product: 'منتج لم يعد في المتجر' };
const clock = (h: number) => `${h % 12 || 12} ${h < 12 ? 'ص' : 'م'}`;

/** «الأرقام»: زياراتُ صفحتي وما ضُغط فيها. تُقرأ عند فتح التبويب. ‎onPresses‎ عددُ الضغطات على كلّ عنصر في الفترة المختارة، للمعاينة */
export default function Numbers({ onPresses }: { onPresses?: (counts: Record<string, number>) => void }) {
    const t = useTranslate();
    const { locale } = usePage<{ locale: string }>().props;
    const [data, setData] = useState<Report | null>(null);
    const [failed, setFailed] = useState(false);
    const [days, setDays] = useState(7);

    const load = useCallback(() => {
        setFailed(false);
        fetch(route('admin.bio.stats'), { credentials: 'same-origin', headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' } })
            .then((r) => (r.ok ? r.json() : Promise.reject(r)))
            .then(setData, () => setFailed(true));
    }, []);
    useEffect(load, [load]);

    const range = data?.ready ? data.ranges.find((r) => r.days === days) : undefined;
    useEffect(() => { onPresses?.(range?.blocks ?? {}); }, [range, onPresses]);

    if (failed) {
        return (
            <div className="space-y-3 p-4 text-center">
                <p role="alert" className="text-[13px] text-[#991b1b]">{t('تعذّر تحميل الأرقام.')}</p>
                <Button type="button" variant="outline" size="sm" onClick={load}>{t('أعد المحاولة')}</Button>
            </div>
        );
    }
    if (!data) return <p role="status" className="p-6 text-center text-[13px] text-[#62666d]">{t('نحمّل الأرقام…')}</p>;
    if (!data.ready) return <p className="p-6 text-center text-[13px] text-[#62666d]">{t('عدّ الزيارات لم يُفعَّل بعد.')}</p>;

    const month = data.ranges[data.ranges.length - 1];
    const format = (day: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'ar-u-nu-latn-ca-gregory', { ...options, timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));
    if (!month.now.visits && !month.before.visits) {
        return (
            <div className="p-6 text-center">
                <p className="text-[14px] font-semibold text-[#111]">{t('لا زيارات بعد')}</p>
                <p className="mt-1 text-[13px] text-[#62666d]">{t('انشر صفحتي وضع رابطها في بايو إنستغرام، وستظهر الأرقام هنا.')}</p>
            </div>
        );
    }

    const picked = range!;
    const shown = data.days.slice(picked.days === 30 ? -30 : -7);
    const rate = picked.now.visitors ? Math.min(100, Math.round((picked.now.pressers / picked.now.visitors) * 100)) : 0;
    const hours = picked.hours.map((n, h) => [h, n] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const sorted = (counts: Record<string, number>, names: Record<string, string>) => Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, n]) => [t(names[k] ?? k), n] as const);
    // اسمان متطابقان (زرّان بالنصّ نفسه) يُرقَّمان
    const pressed = picked.top.map((x, i, all) => {
        const name = x.label || t(GONE[x.type] ?? 'عنصر لم يعد في الصفحة');
        const same = all.slice(0, i).filter((y) => y.label === x.label && (x.label !== '' || y.type === x.type)).length;

        return [same ? `${name} (${same + 1})` : name, x.n] as const;
    });

    return (
        <div className="space-y-5 p-4">
            <div role="group" aria-label={t('الزيارات')} className="grid grid-cols-3 gap-2">
                {data.ranges.map((r) => {
                    const change = r.compare.before ? Math.round(((r.compare.now - r.compare.before) / r.compare.before) * 100) : null;

                    return (
                        <button key={r.days} type="button" aria-pressed={r.days === days} onClick={() => setDays(r.days)} className={cn('min-w-0 rounded-[12px] border px-2 py-2.5 text-center', r.days === days ? 'border-[#111] bg-white' : 'border-[#e8e8e8] bg-[#fafafa]')}>
                            <span className="block text-[12px] text-[#62666d]">{t(PERIOD[r.days][0])}</span>
                            <b className="block text-[20px] font-bold leading-tight text-[#111] tabular-nums">{number(r.now.visits)}</b>
                            <span className={cn('block text-[12px] font-semibold', change === null || change === 0 ? 'text-[#62666d]' : change > 0 ? 'text-[#047857]' : 'text-[#b91c1c]')}>
                                {change === null ? '—' : <bdi dir="ltr">{change > 0 ? `+${change}%` : `${change}%`}</bdi>}
                            </span>
                        </button>
                    );
                })}
            </div>
            <div>
                <dl className="grid grid-cols-3 gap-2 text-center">
                    {([['زوار (تقدير)', number(picked.now.visitors)], ['ضغطات (تقدير)', number(picked.now.presses)], ['ضغط من الزوار', `${rate}%`]] as const).map(([label, value]) => (
                        <div key={label} className="min-w-0">
                            <dt className="text-[12px] text-[#62666d]">{t(label)}</dt>
                            <dd className="text-[16px] font-bold text-[#111] tabular-nums">{value}</dd>
                        </div>
                    ))}
                </dl>
                <p className="mt-1.5 text-center text-[12px] text-[#62666d]">{t(PERIOD[picked.days][1])}</p>
            </div>

            <section aria-label={t('الزيارات يومًا بيوم')}>
                <h3 className="mb-1 text-[14px] font-bold text-[#111]">{t('الزيارات يومًا بيوم')}</h3>
                <AreaChart color={TONE} width={320} height={170} data={shown.map((d) => d.visits)} labels={shown.map((d) => (shown.length > 7 ? '' : format(d.day, { day: 'numeric' })))} fullLabels={shown.map((d) => format(d.day, { weekday: 'long', day: 'numeric', month: 'long' }))} format={(v) => (Number.isInteger(v) ? String(v) : '')} />
                <p className="flex justify-between text-[11px] text-[#9ca3af]"><span>{format(shown[0].day, { day: 'numeric', month: 'short' })}</span><span>{t('هذا اليوم')}</span></p>
            </section>

            <List title={t('أكثر ما ضُغط')} rows={pressed} empty={t('لا ضغطات في هذه الفترة.')} />
            <List title={t('من أين جاؤوا')} rows={sorted(picked.from, FROM)} empty={t('لا زيارات في هذه الفترة.')} />
            <List title={t('جوال أم كمبيوتر')} rows={sorted(picked.device, DEVICE)} empty={t('لا زيارات في هذه الفترة.')} />
            <List title={t('أكثر الساعات (بتوقيت مسقط)')} rows={hours.map(([h, n]) => [locale === 'en' ? `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}` : clock(h), n] as const)} empty={t('لا زيارات في هذه الفترة.')} />

            <p className="border-t border-[#e8e8e8] pt-3 text-[12px] leading-relaxed text-[#62666d]">{t('لا نحفظ عنوان الزائر ولا جهازه. الزوار والضغطات تقدير: بعض المتصفّحات لا تُبلغ بالضغط. «دخول مباشر» يشمل غالبًا من فتح الرابط من واتساب. وزيارتك لصفحتك من هذا المتصفّح لا تُعدّ.')}</p>
        </div>
    );
}

function List({ title, rows, empty }: { title: string; rows: (readonly [string, number])[]; empty: string }) {
    return (
        <section aria-label={title}>
            <h3 className="mb-2 text-[14px] font-bold text-[#111]">{title}</h3>
            {rows.length ? <BarChart color={TONE} labels={rows.map(([name]) => name)} series={rows.map(([, n]) => n)} format={(n) => number(n)} /> : <p className="text-[13px] text-[#62666d]">{empty}</p>}
        </section>
    );
}
