import { useMemo, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import SectionTabs, { FINANCE_TABS } from '@/Components/SectionTabs';
import StatCard from '@/Components/StatCard';
import { Badge } from '@/Components/ui/badge';
import { Card } from '@/Components/ui/card';
import { money } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import LiveUpdated from '@/Components/LiveUpdated';
import useLiveRefresh from '@/hooks/useLiveRefresh';
import type { PageProps } from '@/types';

export type UncollectedStatus = 'unpaid' | 'partial' | 'cheque_pending' | 'cod_awaiting';

export interface UncollectedRow {
    key: string;
    kind: 'invoice' | 'order';
    id: number;
    number: string;
    customer: string;
    date: string | null;
    due_at: string | null;
    age_days: number;
    days_overdue: number;
    bucket: string;
    total: number;
    paid: number;
    credited: number;
    remaining: number;
    cheque_pending: number;
    status: UncollectedStatus;
    source: string;
    orders: string[];
    link_pending: number | null;
    /** روابطُ الشاشات التي يقع فيها الفعل — `null` لمن لا يقبله بابُه (من الخادم) */
    actions: { open: string | null; collect: string | null; edit: string | null; cancel: string | null };
}

interface Flag {
    invoice_id: number;
    invoice: string;
    customer: string;
    reference: string;
    amount: number;
}

interface Props {
    rows: UncollectedRow[];
    totals: {
        remaining: number;
        cheques: number;
        count: number;
        by_status: Record<UncollectedStatus, { count: number; remaining: number }>;
        credit: number | null;
    };
    flags: { open_link_on_paid: Flag[]; late_paid_link_unprepared: Flag[] };
    statuses: Record<UncollectedStatus, string>;
    sources: Record<string, string>;
    buckets: Record<string, string>;
    scope: string | null;
}

const TONE: Record<UncollectedStatus, 'danger' | 'warning' | 'info' | 'primary'> = {
    unpaid: 'danger',
    partial: 'warning',
    cheque_pending: 'info',
    cod_awaiting: 'primary',
};

/** الصفوفُ بحالٍ مختارة — ترشيحٌ في الشاشة لا سؤالٌ ثانٍ للخادم */
export function rowsOf(rows: UncollectedRow[], status: UncollectedStatus | 'all'): UncollectedRow[] {
    return status === 'all' ? rows : rows.filter((r) => r.status === status);
}

/**
 * «الطلبات والفواتير غير المحصّلة» — تُقرأ ولا تكتب.
 *
 * المتبقّي هنا «مستحقات العملاء» نفسُها (`Receivables::outstanding`)، والطلبُ المفوتَرُ
 * يظهر في فاتورته وحدها. والشيكُ تحت التحصيل يُقال بجوار الباقي ولا يُطرح منه ثانيةً.
 * وكلُّ زرٍّ يفتح شاشةَ فعله، ولا يُرسم إلّا لمن يقبله بابُه — والخادمُ يقرّر ذلك.
 */
export default function Uncollected({ rows, totals, flags, statuses, sources, buckets, scope }: Props) {
    const { context } = usePage<PageProps>().props;
    // التحديثُ الحيّ: الخصائصُ المسمّاة وحدها تُعاد — وتُرجأ الدورةُ ما دامت نافذةٌ مفتوحة
    const { updatedAt, refreshing } = useLiveRefresh({
        only: ['rows', 'totals', 'flags'],
        interval: 30000,
    });
    const t = useTranslate();
    const m = (v: number) => money(v, context!.currency);
    const [status, setStatus] = useState<UncollectedStatus | 'all'>('all');
    const shown = useMemo(() => rowsOf(rows, status), [rows, status]);
    const flagged = flags.open_link_on_paid.length + flags.late_paid_link_unprepared.length;

    return (
        <AdminLayout title={t('الطلبات والفواتير غير المحصّلة')}>
            <PageHeader
                title={t('الطلبات والفواتير غير المحصّلة')}
                subtitle={t('للقراءة فقط — ما بقي على عملائك، وحال تحصيله ومصدره.')}
            />
            <SectionTabs tabs={FINANCE_TABS} current="admin.finance.uncollected" />

            <div className="mb-4 grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 min-[420px]:auto-rows-fr xl:grid-cols-3">
                <div className="h-full" data-testid="uc-total-remaining">
                    <StatCard stat={{ label: t('المتبقي على العملاء'), value: m(totals.remaining), hint: 'رصيد حالي', icon: 'wallet', color: 'warning' }} index={0} />
                </div>
                <div className="h-full" data-testid="uc-total-cheques">
                    <StatCard stat={{ label: t('شيكات تحت التحصيل'), value: m(totals.cheques), hint: 'رصيد حالي', icon: 'hourglass', color: 'info' }} index={1} />
                </div>
                <div className="h-full" data-testid="uc-total-count">
                    <StatCard stat={{ label: t('عدد العمليات'), value: String(totals.count), hint: 'رصيد حالي', icon: 'file-text', color: 'primary' }} index={2} />
                </div>
            </div>
            <LiveUpdated at={updatedAt} refreshing={refreshing} className="-mt-2 mb-4" />

            <Card className="mb-4 p-3 text-[13px] text-[#4b4b4b]" data-testid="uc-explain">
                <p>{t('المتبقي هنا هو «مستحقات العملاء» نفسها. الطلب الذي صدرت له فاتورة يظهر في فاتورته وحدها فلا يُعدّ مرتين.')}</p>
                <p className="mt-1">{t('الشيك تحت التحصيل تقرؤه الفاتورة مسدّدًا، ويُعرض مبلغه بجوارها ولا يُطرح من المتبقي مرة ثانية.')}</p>
                {scope && <p className="mt-1">{t('الفرع: :b', { b: scope })}</p>}
                {totals.credit !== null && totals.credit > 0.0005 && (
                    <p className="mt-1" data-testid="uc-credit">
                        {t('رصيدٌ دائن للعملاء :a لا يُطرح منها', { a: m(totals.credit) })}
                    </p>
                )}
            </Card>

            <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label={t('حالة التحصيل')}>
                {(['all', 'unpaid', 'partial', 'cheque_pending', 'cod_awaiting'] as const).map((s) => (
                    <button
                        key={s}
                        type="button"
                        aria-pressed={status === s}
                        data-testid={`uc-filter-${s}`}
                        onClick={() => setStatus(s)}
                        className={
                            'rounded-full border px-3 py-1 text-[12px] ' +
                            (status === s
                                ? 'border-[#6d28d9] bg-[#f5f3ff] text-[#6d28d9]'
                                : 'border-[var(--ui-border,#e8e8e8)] text-[#4b4b4b]')
                        }
                    >
                        {s === 'all' ? t('الكل') : statuses[s]} ({s === 'all' ? totals.count : totals.by_status[s].count})
                    </button>
                ))}
            </div>

            <Card className="mb-4 overflow-x-auto no-scrollbar p-0">
                <table className="w-full min-w-[920px] text-[13px]" data-testid="uc-table">
                    <thead>
                        <tr className="text-start text-[12px] text-[#71717a]">
                            <th className="p-3 text-start font-medium">{t('المستند')}</th>
                            <th className="p-3 text-start font-medium">{t('العميل')}</th>
                            <th className="p-3 text-start font-medium">{t('المصدر')}</th>
                            <th className="p-3 text-start font-medium">{t('الحالة')}</th>
                            <th className="p-3 text-end font-medium">{t('الإجمالي')}</th>
                            <th className="p-3 text-end font-medium">{t('المدفوع')}</th>
                            <th className="p-3 text-end font-medium">{t('المتبقي')}</th>
                            <th className="p-3 text-start font-medium">{t('العمر')}</th>
                            <th className="p-3 text-start font-medium">{t('الإجراءات')}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {shown.map((r) => (
                            <tr key={r.key} className="border-t border-[var(--ui-border,#e8e8e8)] align-top" data-testid={`uc-row-${r.key}`}>
                                <td className="p-3">
                                    {r.actions.open ? (
                                        <Link href={r.actions.open} className="text-[#1d4ed8]">
                                            {r.number}
                                        </Link>
                                    ) : (
                                        <span>{r.number}</span>
                                    )}
                                    <div className="text-[11px] text-[#9ca3af]" dir="ltr">{r.date ?? '—'}</div>
                                    {r.orders.length > 0 && (
                                        <div className="text-[11px] text-[#9ca3af]">{t('تغطي: :list', { list: r.orders.join('، ') })}</div>
                                    )}
                                </td>
                                <td className="p-3">{r.customer}</td>
                                <td className="p-3">
                                    <div>{sources[r.source] ?? r.source}</div>
                                    {r.link_pending !== null && (
                                        <div className="text-[11px] text-[#2563eb]" data-testid="uc-link-pending">
                                            {t('رابط دفع بانتظار الدفع :a', { a: m(r.link_pending) })}
                                        </div>
                                    )}
                                </td>
                                <td className="p-3">
                                    <Badge variant={TONE[r.status]} data-testid="uc-status">{statuses[r.status]}</Badge>
                                    {r.cheque_pending > 0.0005 && (
                                        <div className="mt-1 text-[11px] text-[#2563eb]" data-testid="uc-cheque">
                                            {t('منه بشيك تحت التحصيل :a', { a: m(r.cheque_pending) })}
                                        </div>
                                    )}
                                </td>
                                <td className="p-3 text-end">{m(r.total)}</td>
                                <td className="p-3 text-end">
                                    {m(r.paid)}
                                    {r.credited > 0.0005 && (
                                        <div className="text-[11px] text-[#9ca3af]">{t('إشعار دائن :a', { a: m(r.credited) })}</div>
                                    )}
                                </td>
                                <td className="p-3 text-end font-medium" data-testid="uc-remaining">{m(r.remaining)}</td>
                                <td className="p-3">
                                    <div className={r.days_overdue > 0 ? 'text-[#b91c1c]' : ''}>{buckets[r.bucket] ?? r.bucket}</div>
                                    <div className="text-[11px] text-[#9ca3af]">{t('منذ :n يومًا', { n: r.age_days })}</div>
                                </td>
                                <td className="p-3">
                                    <div className="flex flex-wrap gap-1.5">
                                        {r.actions.collect && (
                                            <Link href={r.actions.collect} data-testid="uc-collect" className={ACTION}>
                                                {t('تحصيل')}
                                            </Link>
                                        )}
                                        {r.actions.edit && (
                                            <Link href={r.actions.edit} data-testid="uc-edit" className={ACTION}>
                                                {r.kind === 'invoice' ? t('إشعار دائن') : t('تعديل')}
                                            </Link>
                                        )}
                                        {r.actions.cancel && (
                                            <Link href={r.actions.cancel} data-testid="uc-cancel" className={ACTION}>
                                                {t('إلغاء')}
                                            </Link>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}
                        {shown.length === 0 && (
                            <tr>
                                <td colSpan={9} className="p-8 text-center text-[#9ca3af]">
                                    {t('لا طلبات ولا فواتير غير محصّلة')}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </Card>

            {flagged > 0 && (
                <Card className="p-4" data-testid="uc-flags">
                    <h3 className="mb-2 text-[13px] font-bold">{t('للمراجعة')}</h3>
                    {flags.open_link_on_paid.map((f) => (
                        <p key={`open-${f.reference}`} className="text-[12px]" data-testid="uc-flag-open-link">
                            {t('رابط الدفع :ref ما زال مفتوحًا على الفاتورة :n وقد سُدّدت', { ref: f.reference, n: f.invoice })}
                        </p>
                    ))}
                    {flags.late_paid_link_unprepared.map((f) => (
                        <p key={`late-${f.reference}`} className="text-[12px]" data-testid="uc-flag-late-link">
                            {t('رابط الدفع :ref دُفع بعد انتهاء مهلته ولم تُرسل مهمة تجهيز الفاتورة :n', { ref: f.reference, n: f.invoice })}
                        </p>
                    ))}
                </Card>
            )}
        </AdminLayout>
    );
}

const ACTION = 'rounded-md border border-[var(--ui-border,#e8e8e8)] px-2 py-1 text-[12px] text-[#4b4b4b] hover:bg-[#f7f7f5]';
