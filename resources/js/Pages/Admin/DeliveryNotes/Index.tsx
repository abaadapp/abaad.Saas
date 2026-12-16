import { usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import SectionTabs, { B2B_TABS } from '@/Components/SectionTabs';
import SmartLink from '@/Components/SmartLink';
import DataTable, { type Column, type ServerPagination } from '@/Components/DataTable';
import { number } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import { useTenantLink } from '@/lib/exportLink';

interface Row {
    id: number;
    number: string;
    status: string;
    delivered_at: string | null;
    customer: string;
    invoice: { id: number; number: string | null } | null;
    project: { id: number; name: string } | null;
    recipient: string | null;
    driver: string | null;
    quantity: number;
}

/**
 * مذكّراتُ التسليم — ما خرج من المخزن إلى الجهات، ومن أيّ فاتورة.
 *
 * وتُكتب من صفحة الفاتورة لا من هنا: المذكّرةُ تسليمُ ما فُوتر.
 */
export default function DeliveryNotesIndex({ notes, pagination, filters }: { notes: Row[]; pagination: ServerPagination; filters: Record<string, string | undefined> }) {
    // ورابطُ الورقة يحمل نشاطَ الصفحة — تبويبٌ قديمٌ لا يفتح ورقةَ نشاطٍ آخر (`TenantExportGuard`)
    const tenant = useTenantLink();
    usePage();
    const t = useTranslate();

    const columns: Column<Row>[] = [
        {
            key: 'number',
            header: 'رقم المذكرة',
            cell: (n) => (
                <a href={tenant(route('admin.deliveryNotes.pdf', n.id))} target="_blank" rel="noreferrer" className={'font-medium ' + (n.status === 'ملغى' ? 'text-[#9ca3af] line-through' : 'text-[#1d4ed8]')}>
                    {n.number}
                </a>
            ),
        },
        { key: 'delivered_at', header: 'تاريخ التسليم', cell: (n) => <span dir="ltr" className="text-[#6b7280]">{n.delivered_at ?? '—'}</span> },
        { key: 'customer', header: 'العميل', cell: (n) => n.customer },
        {
            key: 'invoice',
            header: 'الفاتورة',
            cell: (n) =>
                n.invoice ? (
                    <SmartLink routeName="admin.customerInvoices.show" href={route('admin.customerInvoices.show', n.invoice.id)} className="text-[#1d4ed8]">
                        {n.invoice.number}
                    </SmartLink>
                ) : (
                    '—'
                ),
        },
        {
            key: 'project',
            header: 'المشروع',
            cell: (n) =>
                n.project ? (
                    <SmartLink routeName="admin.projects.show" href={route('admin.projects.show', n.project.id)} className="text-[#1d4ed8]">
                        {n.project.name}
                    </SmartLink>
                ) : (
                    <span className="text-[#d4d4d8]">—</span>
                ),
        },
        { key: 'driver', header: 'السائق', cell: (n) => n.driver ?? '—' },
        { key: 'quantity', header: 'الكمية', align: 'end', cell: (n) => <span className="tabular-nums">{number(n.quantity, 3).replace(/\.?0+$/, '')}</span> },
        { key: 'status', header: 'الحالة', cell: (n) => <span className="rounded-full bg-[#f4f4f5] px-2 py-1 text-[11px]">{t(n.status)}</span> },
    ];

    return (
        <AdminLayout title={t('مذكرات التسليم')}>
            <PageHeader title={t('مذكرات التسليم')} subtitle={t('ما خرج من المخزن إلى الجهات — تُكتب من صفحة الفاتورة الصادرة، جزئيةً أو كاملة.')} />
            <SectionTabs tabs={B2B_TABS} current="admin.deliveryNotes.index" />
            <DataTable
                rows={notes}
                columns={columns}
                rowKey={(n) => n.id}
                searchPlaceholder="ابحث برقم المذكرة أو الفاتورة أو اسم العميل"
                searchable={() => ''}
                empty="لا مذكرات تسليم بعد"
                server={{ pagination, params: filters }}
            />
        </AdminLayout>
    );
}
