import { Plus } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import SectionTabs, { B2B_TABS } from '@/Components/SectionTabs';
import SmartLink from '@/Components/SmartLink';
import StatCard from '@/Components/StatCard';
import DataTable, { type Column, type Filter, type ServerPagination } from '@/Components/DataTable';
import { Button } from '@/Components/ui/button';
import { money, number } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import { usePage } from '@inertiajs/react';
import type { PageProps } from '@/types';

export interface QuotationRow {
    id: number;
    number: string;
    customer: string;
    customer_id: number | null;
    project: { id: number; name: string } | null;
    subject: string | null;
    status: string;
    /** الحالُ كما تُقرأ — المفتوحُ الذي مضى تاريخُه «منتهي» */
    state: string;
    issued_at: string | null;
    valid_until: string | null;
    total: number;
    invoice_id: number | null;
}

interface Props {
    quotations: QuotationRow[];
    pagination: ServerPagination;
    filters: Record<string, string | undefined>;
    states: string[];
    customers: { id: number; name: string }[];
    projects: { id: number; name: string; number: string }[];
    stats: { count: number; open_count: number; open_amount: number; won_amount: number; win_rate: number | null };
}

/** حالُ العرض لونًا */
export const quotationTone = (state: string) =>
    state === 'مقبول' || state === 'مُفوتر' ? 'bg-[#ecfdf5] text-[#047857]'
    : state === 'مرفوض' ? 'bg-[#fef2f2] text-[#b91c1c]'
    : state === 'منتهي' ? 'bg-[#fff7ed] text-[#c2410c]'
    : state === 'مُرسل' ? 'bg-[#eff6ff] text-[#1d4ed8]'
    : 'bg-[#f4f4f5] text-[#52525b]';

/**
 * عروضُ الأسعار — ما عُرض على الجهات وما صار منه فاتورة.
 */
export default function QuotationsIndex({ quotations, pagination, filters, states, customers, projects, stats }: Props) {
    const { context } = usePage<PageProps>().props;
    const t = useTranslate();
    const m = (v: number) => money(v, context!.currency);

    const columns: Column<QuotationRow>[] = [
        {
            key: 'number',
            header: 'رقم العرض',
            cell: (q) => (
                <>
                    <SmartLink routeName="admin.quotations.show" href={route('admin.quotations.show', q.id)} className="font-medium text-[#1d4ed8]">
                        {q.number}
                    </SmartLink>
                    {q.subject && <div className="text-[11px] text-[#9ca3af]">{q.subject}</div>}
                </>
            ),
        },
        { key: 'customer', header: 'العميل', cell: (q) => q.customer },
        {
            key: 'project',
            header: 'المشروع',
            cell: (q) =>
                q.project ? (
                    <SmartLink routeName="admin.projects.show" href={route('admin.projects.show', q.project.id)} className="text-[#1d4ed8]">
                        {q.project.name}
                    </SmartLink>
                ) : (
                    <span className="text-[#d4d4d8]">—</span>
                ),
        },
        { key: 'issued_at', header: 'التاريخ', cell: (q) => <span dir="ltr" className="text-[#6b7280]">{q.issued_at ?? '—'}</span> },
        { key: 'valid_until', header: 'صالح حتى', cell: (q) => <span dir="ltr" className="text-[#6b7280]">{q.valid_until ?? '—'}</span> },
        { key: 'total', header: 'الإجمالي', align: 'end', cell: (q) => <span className="tabular-nums font-semibold">{m(q.total)}</span> },
        { key: 'state', header: 'الحالة', cell: (q) => <span className={'rounded-full px-2 py-1 text-[11px] ' + quotationTone(q.state)}>{t(q.state)}</span> },
    ];

    const tableFilters: Filter<QuotationRow>[] = [
        { label: 'كل الحالات', asTabs: true, param: 'state', options: states.map((s) => ({ label: s, value: s })) },
        { label: 'العميل', param: 'customer_id', options: customers.map((c) => ({ label: c.name, value: String(c.id) })) },
        { label: 'المشروع', param: 'project_id', options: projects.map((p) => ({ label: `${p.number} — ${p.name}`, value: String(p.id) })) },
    ];

    return (
        <AdminLayout title={t('عروض الأسعار')}>
            <PageHeader
                title={t('عروض الأسعار')}
                subtitle={t('ما يُعرض على الجهات قبل الفاتورة — ويصير فاتورة بضغطة إن قُبل.')}
                actions={
                    <Button asChild>
                        <SmartLink routeName="admin.quotations.create" href={route('admin.quotations.create')}>
                            <Plus />
                            {t('عرض سعر جديد')}
                        </SmartLink>
                    </Button>
                }
            />

            <SectionTabs tabs={B2B_TABS} current="admin.quotations.index" />

            <div className="mb-4 grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-4">
                <StatCard stat={{ label: t('عدد العروض'), value: number(stats.count), icon: 'file-text', color: 'info' }} index={0} />
                <StatCard stat={{ label: t('عروض مفتوحة'), value: `${number(stats.open_count)} · ${m(stats.open_amount)}`, icon: 'clock', color: 'warning' }} index={1} />
                <StatCard stat={{ label: t('قيمة المقبول'), value: m(stats.won_amount), icon: 'circle-check', color: 'success' }} index={2} />
                <StatCard stat={{ label: t('نسبة القبول'), value: stats.win_rate === null ? '—' : `${number(stats.win_rate)}%`, icon: 'trending-up', color: 'primary' }} index={3} />
            </div>

            <DataTable
                rows={quotations}
                columns={columns}
                rowKey={(q) => q.id}
                searchPlaceholder="ابحث برقم العرض أو اسم العميل أو الموضوع"
                searchable={() => ''}
                filters={tableFilters}
                empty="لا عروض أسعار بعد"
                server={{ pagination, params: filters }}
            />
        </AdminLayout>
    );
}
