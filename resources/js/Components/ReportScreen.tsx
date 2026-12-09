import { useEffect, useState, type ReactNode } from 'react';
import { router, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import ExportMenu from '@/Components/ExportMenu';
import BackToReports from '@/Components/BackToReports';
import RangeTabs, { type ReportRange } from '@/Components/RangeTabs';
import PeriodControls, { PeriodButton, type PeriodState } from '@/Components/PeriodControls';
import StatCard from '@/Components/StatCard';
import LiveUpdated from '@/Components/LiveUpdated';
import useLiveRefresh from '@/hooks/useLiveRefresh';
import { Select } from '@/Components/Field';
import { Input } from '@/Components/ui/input';
import { Card } from '@/Components/ui/card';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export interface Option {
    value: string;
    label: string;
}

export type Filter =
    | { kind: 'select'; key: string; label: string; options: Option[]; /** نصُّ «الكل» — «كل الفروع» أدقّ حين يُقال */ placeholder?: string }
    | { kind: 'toggle'; key: string; label: string }
    /**
     * حقلُ بحثٍ نصّيّ — يُرشَّح عند الخادم كبقيّة المرشّحات.
     *
     * ولا يُرشَّح في المتصفّح: الجدول مبتورٌ بسقفٍ، فالبحث فيما وصل يفتّش
     * أوّل خمسمئة صفٍّ ويقول «لا نتائج» عن صفٍّ في الدفتر.
     */
    | { kind: 'search'; key: string; label: string; placeholder?: string };

export interface Stat {
    label: string;
    value: string;
    icon: string;
    color: string;
    /** سطرٌ تحت القيمة — «رصيد حالي» لبطاقةٍ لا تتبع الفترة */
    hint?: string;
}

interface Props {
    title: string;
    /** مفتاح التقرير — تُبنى منه روابط التنزيل الثلاثة */
    reportKey: string;
    subtitle: string;
    /**
     * القدرةُ التي يحتاجها التنزيل — أو null لتقريرٍ ملفُّه مفتوحٌ للجميع.
     *
     * وتُطابق `CheckPlanFeature::OPEN_EXPORTS`: قائمةٌ تُعرض على بابٍ مقفل
     * تصطدم بـ٤٠٣، وقائمةٌ تُخفى عن بابٍ مفتوح تمنع ما بيع.
     */
    exportFeature?: string | null;
    /** الفترة، أو null لتقريرٍ لا معنى للفترة فيه (رصيدُ اليوم لا مدّته) */
    range: ReportRange | null;
    rangeLabel: string;
    filters: Record<string, string | null>;
    controls?: Filter[];
    stats: Stat[];
    truncated?: { shown: number; total: number } | null;
    /** كيف يُقرأ التقرير — جملةٌ من الخادم (`note`) تُكتب في ملفّاته أيضًا */
    note?: string | null;
    children: ReactNode;
}

/**
 * ما يشترك فيه كلُّ نظامٍ من الخصائص المشتركة ولا يخصّ التقرير — لا يُعاد في التحديث الحيّ.
 * و`limit` ثابتٌ لرابطٍ واحد. أمّا `filters` فيُعاد: فترةٌ افتراضيّةٌ محسوبة («من أوّل الشهر
 * إلى اليوم») تتبدّل تواريخُها بانتقال اليوم والرابطُ هو هو — فتتبدّل مع أرقامها لا بعدها.
 */
export const NON_DATA_PROPS = [
    'auth', 'context', 'posCashier', 'reportPages', 'notifications', 'supportBadge', 'crmBadge',
    'crmLeadsBadge', 'whatsappInboxBadge', 'flash', 'csrf', 'locale', 'liveStamp', 'dir', 'translations',
    'errors', 'limit',
];

/** الخصائصُ الحاملةُ للأرقام: كلُّ ما وصل من المتحكّم عدا المشترك والثابت */
export function reportDataProps(props: Record<string, unknown>): string[] {
    return Object.keys(props).filter((k) => !NON_DATA_PROPS.includes(k));
}

/**
 * التحديثُ الحيّ لصفحة تقرير — واحدٌ لكلّ التقارير (`useLiveRefresh`).
 *
 * الفترةُ الحيّة (اليوم، الأسبوع…) كلَّ ٢٠ ثانية، والمضيّةُ ٣٠ ثانية:
 * الختمُ رخيصٌ وتعديلٌ بتاريخٍ رجعيّ يقع. وحدُّ الفترة يأتي من الخادم.
 */
export function useReportLive(period?: PeriodState | null) {
    const props = usePage().props as Record<string, unknown>;

    return useLiveRefresh({
        only: reportDataProps(props),
        interval: period?.live === false ? 30000 : 20000,
        boundary: period?.next_boundary ?? null,
    });
}

/**
 * هيكلُ صفحة تقرير — ما يشترك فيه الجميع، لا ما يميّز كلًّا.
 *
 * وليس هذا عودةً إلى القالب الواحد الذي حُذف: ذاك كان يرسم **البيانات**
 * نفسها أعمدةً وصفوفًا لأيّ تقرير، فلا فرق بين تقريرٍ وآخر إلا محتوى
 * الخلايا. وهذا يرسم **الإطار** وحده — الترويسة والتنقّل والمرشّحات
 * والمؤشّرات — ويترك لكلّ صفحةٍ أن تقول مؤشّراتِها وأعمدتَها ومخطّطاتِها.
 *
 * والفرقُ عمليّ: زرُّ طباعةٍ يُضاف هنا مرّةً يصل التقارير كلَّها، ولا يُنسى
 * في واحدٍ منها كما نُسي حين كُتبت الصفحات الثلاث الأولى بأيديها.
 */
export default function ReportScreen({
    title, subtitle, reportKey, range, rangeLabel,
    filters, controls, stats, truncated, note, children,
    exportFeature = 'reports_advanced',
}: Props) {
    const t = useTranslate();
    // الفترةُ من الخادم (`ReportPageController::shell`) — فارغةٌ لتقريرٍ لا فترةَ له
    const { period } = usePage<{ period?: PeriodState | null }>().props;
    // نافذةُ الفترة واحدة: يفتحها زرُّ الرأس، وتُرسم في `PeriodControls`
    const [picking, setPicking] = useState(false);
    const { updatedAt, refreshing } = useReportLive(period);

    /*
     * كل تبديلٍ يُعيد التحميل من الخادم لا يُرشّح في المتصفّح: الجدول مبتورٌ
     * بسقف، فترشيحُ ما وصل وحده يبحث في أوّل خمسمئة صفٍّ ويقول «لا نتائج».
     *
     * والمرشّحات تُحمل كلُّها في كل انتقال، وإلا أسقط تبديلُ واحدٍ البقيّة.
     */
    const go = (patch: Record<string, string | null>) =>
        router.get(window.location.pathname, { ...filters, ...patch }, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });

    return (
        <AdminLayout title={title}>
            {/*
                الكشف للطابعة يبقى وإن رُفع زرّ الطباعة: القاعدة العامة تُخفي
                الصفحة كلّها إلا الإيصال الحراري، فبلا هذا يُخرج Ctrl+P ورقةً
                بيضاء. والتصدير هو الطريق المعتمد، وهذا لمن طبع بمتصفّحه.
            */}
            <div className="printable-report">
                {/* الرجوع فوق العنوان: أوّلُ ما تقع عليه العين عند الخروج */}
                <div className="no-print">
                    <BackToReports />
                </div>

                {/*
                    التصديرات الثلاث المعتمدة — إكسل وPDF وCSV.
                    وحلّت محلّ زرّ الطباعة: الورقة تخرج من المتصفّح بهوامشه
                    وترويسته، والملفّ يخرج بترويسة المتجر وفترته ويُرسَل
                    ويُجمع عمودُه. ومن أراد ورقةً طبع الـPDF.
                */}
                <PageHeader
                    title={title}
                    subtitle={t(subtitle)}
                    actions={
                        <>
                            {/* الفترةُ بجوار «تصدير»: ما يُعرض هو ما يُنزَّل — وتقريرٌ بلا فترةٍ بلا زرّ */}
                            {period && <PeriodButton period={period} onClick={() => setPicking(true)} />}
                            {/*
                                والقدرة تُقال هنا كما تُقال في «ملخّص المبيعات».
                                الخادمُ يردّ ٤٠٣ لمن لا تفتحه باقتُه، فقائمةٌ
                                تُفتح وتُختار منها صيغةٌ ثمّ تصطدم بصفحة منعٍ
                                تجعل صاحبها يظنّ العطب في النظام.
                            */}
                            <ExportMenu
                                feature={exportFeature ?? undefined}
                                xlsx={route('admin.reports.export.xlsx', reportKey)}
                                pdf={route('admin.reports.export.pdf', reportKey)}
                                csv={route('admin.reports.export.csv', reportKey)}
                            />
                        </>
                    }
                />

                {/* الأدوات لا تُطبع: التقرير ورقةٌ لا لوحةُ تحكّم */}
                <div className="no-print">
                    {/*
                        الأزرارُ السريعة واسمُ الفترة المختارة — لكلّ تقريرٍ له فترة،
                        ونافذتُها يفتحها زرُّ الرأس. والرصيدُ الحالي والمواسمُ بلا
                        منتقٍ (`Reports::PERIODS`).
                    */}
                    {period ? (
                        <PeriodControls period={period} params={filters} open={picking} onOpenChange={setPicking} />
                    ) : (
                        range && <RangeTabs current={range} params={filters} />
                    )}

                    {controls && controls.length > 0 && (
                        <Card className="mb-6 flex flex-wrap items-end gap-3 p-4">
                            {controls.map((c) =>
                                c.kind === 'select' ? (
                                    <label key={c.key} className="flex min-w-[10rem] flex-1 flex-col gap-1">
                                        <span className="text-[12px] text-[#6b7280]">{t(c.label)}</span>
                                        {/*
                                            منتقي النظام لا القائمة الأصلية: تلك يرسمها نظام
                                            التشغيل نافذةً داكنةً ضيّقة تطفو فوق الحقل فتحجبه،
                                            ولا تحترم عرضه ولا خطّه ولا اتجاه الواجهة.
                                        */}
                                        <Select
                                            value={filters[c.key] ?? ''}
                                            onChange={(e) => go({ [c.key]: e.target.value || null })}
                                            placeholder={c.placeholder ?? 'الكل'}
                                            options={c.options}
                                            aria-label={t(c.label)}
                                        />
                                    </label>
                                ) : c.kind === 'search' ? (
                                    <SearchFilter
                                        key={c.key}
                                        label={c.label}
                                        placeholder={c.placeholder}
                                        value={filters[c.key] ?? ''}
                                        onChange={(v) => go({ [c.key]: v || null })}
                                    />
                                ) : (
                                    <label key={c.key} className="flex h-10 cursor-pointer items-center gap-2 text-[13px] text-[#111]">
                                        <input
                                            type="checkbox"
                                            checked={filters[c.key] === '1'}
                                            onChange={(e) => go({ [c.key]: e.target.checked ? '1' : null })}
                                            className="size-4 rounded border-[var(--ui-border,#e8e8e8)]"
                                        />
                                        {t(c.label)}
                                    </label>
                                ),
                            )}
                        </Card>
                    )}
                </div>

                {stats.length > 0 && (
                    <div className={cn('mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2', stats.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
                        {stats.map((s, i) => (
                            <StatCard key={s.label} stat={s} index={i} />
                        ))}
                    </div>
                )}

                {stats.length > 0 && <LiveUpdated at={updatedAt} refreshing={refreshing} className="-mt-3 mb-4" />}

                {/* السقف يُقال حين يُبلَغ: جدولٌ مبتورٌ بلا ما يقول ذلك يُقرأ على أنه كلّ ما في المتجر */}
                {truncated && (
                    <Card className="mb-4 border-[#fed7aa] bg-[#fff7ed] p-3 text-[13px] text-[#9a3412]">
                        {t('تُعرض :shown من :total صفًّا. ضيّق بالفترة أو بالمرشّحات لرؤية الباقي.', truncated)}
                    </Card>
                )}

                <p className="mb-3 text-[12px] text-[#9ca3af]">{rangeLabel}</p>

                {note && (
                    <p data-testid="report-note" className="mb-3 text-[12px] text-[#6b7280]">
                        {note}
                    </p>
                )}

                {children}
            </div>
        </AdminLayout>
    );
}

/**
 * حقلُ البحث — يكتب المستخدم، ويُسأل الخادمُ بعد أن يسكت.
 *
 * زيارةٌ مع كل حرفٍ تعني ستّ زياراتٍ لكلمةٍ من ستّة أحرف، تصل نتائجُها بغير
 * ترتيب إرسالها فيرى الباحث نتيجةَ «فات» فوق نتيجة «فاتورة». والمهلةُ تُلغى
 * مع كل حرفٍ جديد، فلا يُسأل الخادم إلا عمّا استقرّت عليه اليد.
 *
 * والقيمةُ الواصلة تُقدَّم على المكتوبة حين تتبدّل من خارج الحقل — زرُّ
 * الرجوع، أو رابطٌ يحمل مُرشِّحه — فلا يبقى في الحقل نصٌّ لا يصف ما تحته.
 */
function SearchFilter({
    label,
    placeholder,
    value,
    onChange,
}: {
    label: string;
    placeholder?: string;
    value: string;
    onChange: (value: string) => void;
}) {
    const t = useTranslate();
    const [draft, setDraft] = useState(value);

    useEffect(() => setDraft(value), [value]);

    useEffect(() => {
        if (draft === value) return;
        const id = setTimeout(() => onChange(draft), 350);

        return () => clearTimeout(id);
        // onChange تُبنى مع كل رسم، فإدراجها يُعيد ضبط المهلة بلا سبب
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [draft, value]);

    return (
        <label className="flex min-w-[10rem] flex-1 flex-col gap-1">
            <span className="text-[12px] text-[#6b7280]">{t(label)}</span>
            <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={placeholder ? t(placeholder) : undefined}
                aria-label={t(label)}
            />
        </label>
    );
}
