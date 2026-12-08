import { usePage } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import PeriodControls, { type PeriodState } from '@/Components/PeriodControls';
import SectionTabs, { CUSTOMER_INVOICE_TABS } from '@/Components/SectionTabs';
import SmartLink from '@/Components/SmartLink';
import StatCard from '@/Components/StatCard';
import DataTable, { type Column, type Filter, type ServerPagination } from '@/Components/DataTable';
import { Button } from '@/Components/ui/button';
import { money, number } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import type { PageProps } from '@/types';

interface Row {
    id: number;
    /** فارغٌ للمسودّة: الرقمُ يُقطع عند الإصدار */
    number: string | null;
    customer: string;
    /** هاتفُ العميل أو رقمُ التواصل — تحت اسمه، يفرّق بين اسمين متشابهين */
    customer_phone?: string | null;
    customer_id: number | null;
    status: string;
    state: string;
    issued_at: string | null;
    due_at: string | null;
    total: number;
    paid: number;
    outstanding: number;
    days_overdue: number;
    po_number: string | null;
}

interface Props {
    invoices: Row[];
    pagination: ServerPagination;
    filters: Record<string, string | undefined>;
    states: string[];
    statuses: string[];
    customers: { id: number; name: string }[];
    totals: { total: number; overdue: number; due_soon: number; credit: number; invoices: number; customers: number };
    /** فترةُ الإصدار — ما يختاره المنتقي ويقرؤه الجدولُ وبطاقاتُه معًا */
    period?: PeriodState;
    /** بطاقاتُ الاستعلام المرشَّح كلِّه (لا الصفحة) — الصادرةُ وحدها */
    stats?: {
        count: number;
        invoiced: number;
        collected: number;
        remaining: number;
        overdue_count: number;
        overdue_amount: number;
        collected_in_period: number;
    };
}

/** حالُ السداد لونًا — والمتأخّرةُ وحدها حمراء */
const tone = (state: string) =>
    state === 'متأخرة' ? 'bg-[#fef2f2] text-[#b91c1c]'
    : state === 'مدفوعة' ? 'bg-[#ecfdf5] text-[#047857]'
    : state === 'ملغاة' ? 'bg-[#f4f4f5] text-[#71717a]'
    : 'bg-[#eff6ff] text-[#1d4ed8]';

/**
 * فواتيرُ العملاء.
 *
 * والفاتورةُ ليست الطلب: الطلبُ تنفيذٌ ومخزون، وهذه التزامٌ ماليٌّ له تاريخُ
 * استحقاقٍ ويُسدَّد على دفعات.
 */
export default function CustomerInvoicesIndex({
    invoices,
    pagination,
    filters,
    states,
    statuses,
    customers,
    totals,
    period,
    stats,
}: Props) {
    const { context, auth, pendingCorrections } = usePage<PageProps<{ pendingCorrections?: number | null }>>().props;
    // طلباتُ التصحيح الماليّ — لمن يعتمدها ولمن يقرأ سجلّ التعديلات (`FinancialCorrectionController::index`)
    const readsCorrections = ['financialCorrection.approve', 'customerInvoice.history'].some((a) => auth?.mayActions?.includes(a) ?? false);
    const t = useTranslate();
    const m = (v: number) => money(v, context!.currency);

    const columns: Column<Row>[] = [
        {
            key: 'number',
            header: 'رقم الفاتورة',
            cell: (i) => (
                <>
                    {/*
                        والمسارُ من سجلّ المسارات لا مكتوبًا بالحرف.

                        `/admin/customer-invoices/${id}` عنوانٌ مكتوبٌ باليد:
                        يوم يتغيّر المسارُ في `routes/web.php` يبقى هذا كما هو
                        ويقود إلى ٤٠٤ — ولا اختبارَ يمسكه، لأنّه نصٌّ لا نداء.
                    */}
                    <SmartLink
                        routeName="admin.customerInvoices.show"
                        href={route('admin.customerInvoices.show', i.id)}
                        className="font-medium text-[#1d4ed8]"
                    >
                        {/* ومسودّةٌ بلا رقم تُعرف بمعرّفها — لا بفراغ */}
                        {i.number ?? `${t('مسودة')} #${i.id}`}
                    </SmartLink>
                    {i.po_number && <div className="text-[11px] text-[#9ca3af]">{i.po_number}</div>}
                </>
            ),
        },
        {
            key: 'customer',
            header: 'العميل',
            cell: (i) => (
                <>
                    {i.customer}
                    {i.customer_phone && (
                        <div className="text-[11px] text-[#9ca3af]" data-testid="invoice-customer-phone">
                            <bdi dir="ltr">{i.customer_phone}</bdi>
                        </div>
                    )}
                </>
            ),
        },
        {
            key: 'issued_at',
            header: 'تاريخ الإصدار',
            cell: (i) => <span dir="ltr" className="text-[#6b7280]">{i.issued_at ?? '—'}</span>,
        },
        {
            key: 'due_at',
            header: 'تاريخ الاستحقاق',
            cell: (i) => <span dir="ltr" className="text-[#6b7280]">{i.due_at ?? '—'}</span>,
        },
        { key: 'total', header: 'الإجمالي', align: 'end', cell: (i) => <span className="tabular-nums">{m(i.total)}</span> },
        {
            key: 'paid',
            header: 'المدفوع',
            align: 'end',
            cell: (i) => <span className="tabular-nums text-[#047857]">{m(i.paid)}</span>,
        },
        {
            key: 'outstanding',
            header: 'المتبقي',
            align: 'end',
            cell: (i) => <span className="tabular-nums font-semibold">{m(i.outstanding)}</span>,
        },
        {
            key: 'state',
            header: 'الحالة',
            cell: (i) => <span className={'rounded-full px-2 py-1 text-[11px] ' + tone(i.state)}>{t(i.state)}</span>,
        },
        {
            key: 'days_overdue',
            header: 'أيام التأخير',
            align: 'end',
            cell: (i) =>
                i.days_overdue > 0 ? (
                    <span className="tabular-nums font-medium text-[#b91c1c]">{number(i.days_overdue)}</span>
                ) : (
                    <span className="text-[#d4d4d8]">—</span>
                ),
        },
    ];

    /*
     * والمرشِّحاتُ كلُّها خادميّة.
     *
     * ترشيحُ صفحةٍ بعد جلبها يعني ترشيحَ عشرين صفًّا من أربعمئة — فتقول
     * الشاشة «لا متأخّرات» ولها عشرون في الصفحة الثالثة. فكلُّ مرشِّحٍ هنا
     * يحمل `param` يبلغ القاعدة.
     */
    const tableFilters: Filter<Row>[] = [
        {
            label: 'كل الحالات',
            asTabs: true,
            param: 'state',
            options: states.map((s) => ({ label: s, value: s })),
        },
        {
            label: 'حالة المستند',
            param: 'status',
            options: statuses.map((s) => ({ label: s, value: s })),
        },
        {
            label: 'العميل',
            param: 'customer_id',
            options: customers.map((c) => ({ label: c.name, value: String(c.id) })),
        },
        { label: 'تستحق من', type: 'date', param: 'due_from' },
        { label: 'تستحق إلى', type: 'date', param: 'due_to' },
        {
            label: 'عدد الصفوف',
            param: 'per_page',
            options: [20, 50, 100].map((n) => ({ label: String(n), value: String(n) })),
        },
    ];

    return (
        <AdminLayout title={t('فواتير العملاء')}>
            <PageHeader
                title={t('فواتير العملاء')}
                subtitle={t('الفواتير الصادرة على الشركات والجهات، وما بقي منها.')}
                actions={
                    <>
                        {readsCorrections && (
                            <Button variant="outline" asChild>
                                <SmartLink
                                    routeName="admin.customerInvoices.corrections.index"
                                    href={route('admin.customerInvoices.corrections.index')}
                                    data-testid="corrections-link"
                                >
                                    {t('طلبات التصحيح')}
                                    {(pendingCorrections ?? 0) > 0 && (
                                        <span
                                            className="ms-1.5 inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#b45309] px-1.5 text-[11px] font-bold text-white"
                                            data-testid="corrections-pending"
                                            aria-label={t('بانتظار اعتمادك: :n', { n: String(pendingCorrections) })}
                                        >
                                            {pendingCorrections}
                                        </span>
                                    )}
                                </SmartLink>
                            </Button>
                        )}
                        <Button asChild>
                            <SmartLink
                                routeName="admin.customerInvoices.create"
                                href={route('admin.customerInvoices.create')}
                            >
                                <Plus />
                                {t('إنشاء فاتورة')}
                            </SmartLink>
                        </Button>
                    </>
                }
            />

            <SectionTabs tabs={CUSTOMER_INVOICE_TABS} current="admin.customerInvoices.index" />

            {period && <PeriodControls period={period} params={filters} />}

            {stats && (
                <>
                    <div className="mb-2 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6" data-testid="invoice-stats">
                        <StatCard stat={{ label: t('عدد الفواتير'), value: number(stats.count), icon: 'file-text', color: 'info' }} index={0} />
                        <StatCard stat={{ label: t('إجمالي الفواتير'), value: m(stats.invoiced), icon: 'receipt', color: 'primary' }} index={1} />
                        <StatCard stat={{ label: t('المحصّل'), value: m(stats.collected), icon: 'banknote', color: 'success' }} index={2} />
                        <StatCard stat={{ label: t('المتبقي'), value: m(stats.remaining), icon: 'wallet', color: 'warning' }} index={3} />
                        <StatCard stat={{ label: t('عدد المتأخرة'), value: number(stats.overdue_count), icon: 'clock', color: 'danger' }} index={4} />
                        <StatCard stat={{ label: t('مبلغ المتأخر'), value: m(stats.overdue_amount), icon: 'alert-triangle', color: 'danger' }} index={5} />
                    </div>
                    <p className="mb-4 text-[12px] leading-5 text-[#6b7280]" data-testid="invoice-stats-note">
                        {t('الأرقام أعلاه للفواتير الصادرة في الفترة وبحسب المرشِّحات (بلا المسودّات والملغاة)، والمحصّل ما خُصّص لها من دفعات حتى اليوم.')}{' '}
                        {t('المقبوض في الفترة (دفعات قُبضت فيها على أيّ فاتورة مطابقة): :v', { v: m(stats.collected_in_period) })}
                    </p>
                </>
            )}

            <div className="mb-1 text-[12px] text-[#9ca3af]">{t('الذمم الحالية للمتجر كلّه (لا تتبع الفترة ولا المرشِّحات)')}</div>
            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard stat={{ label: t('إجمالي الذمم'), value: m(totals.total), icon: 'wallet', color: 'primary' }} index={0} />
                <StatCard stat={{ label: t('المتأخر'), value: m(totals.overdue), icon: 'alert-triangle', color: 'danger' }} index={1} />
                <StatCard stat={{ label: t('يستحق خلال ٧ أيام'), value: m(totals.due_soon), icon: 'calendar', color: 'warning' }} index={2} />
                <StatCard stat={{ label: t('رصيد دائن للعملاء'), value: m(totals.credit), icon: 'coins', color: 'success' }} index={3} />
            </div>

            <DataTable
                rows={invoices}
                columns={columns}
                rowKey={(i) => i.id}
                searchPlaceholder="ابحث برقم الفاتورة أو اسم العميل أو رقم هاتفه أو أمر الشراء"
                searchable={() => ''}
                filters={tableFilters}
                empty="لا فواتير بعد"
                server={{ pagination, params: filters }}
            />
        </AdminLayout>
    );
}
