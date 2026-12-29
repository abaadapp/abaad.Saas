import { useEffect, useMemo, useRef, useState } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import { CalendarCheck, Check, FileText, PackagePlus, Plus, Settings2, ShieldAlert, Trash2, Undo2, Wallet, X } from 'lucide-react';
import BillNatureAtApproval, { natureFields, type ApprovalNature } from '@/Components/BillNatureAtApproval';
import AdminLayout from '@/Layouts/AdminLayout';
import { attemptDone, attemptKey, attemptScope } from '@/lib/collection-attempt';
import PageHeader from '@/Components/PageHeader';
import SectionTabs, { PURCHASE_TABS } from '@/Components/SectionTabs';
import StatCard from '@/Components/StatCard';
import LiveUpdated from '@/Components/LiveUpdated';
import useLiveRefresh from '@/hooks/useLiveRefresh';
import DataTable, { type Column, type Filter, type ServerPagination } from '@/Components/DataTable';
import SmartLink from '@/Components/SmartLink';
import Field, { Select } from '@/Components/Field';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { money, number } from '@/lib/format';
import { useConfirm } from '@/Components/ConfirmDialog';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useTenantLink } from '@/lib/exportLink';
import SupplierBillModeDialog, { type BillMode } from '@/Components/SupplierBillModeDialog';
import StockBillDialog from '@/Components/StockBillDialog';
import { monthLabel, natureLabel, stateLabel, stateVariant } from '@/lib/supplier-bills';
import type { PageProps } from '@/types';

interface Invoice {
    id: number;
    supplier: string;
    supplier_id: number;
    reference: string;
    order: string | null;
    /** مفتاحُ الأمر — به يُفتح، والرقمُ وحده لا يفتح شيئًا */
    order_id: number | null;
    issued_at: string | null;
    due_at: string | null;
    subtotal: number;
    tax: number;
    total: number;
    paid: number;
    outstanding: number;
    status: string;
    approval_status: string;
    match_status: string | null;
    match_notes: string[];
    override_reason: string | null;
    rejection_reason: string | null;
    /** قيمةُ ما وصل فعلًا على أمره — من الاستلامات المعتمَدة وحدها */
    /** اسمُ فاتورة المورّد المرفقة — لا مسارُها */
    attachment: string | null;
    received_value: number | null;
    order_total: number | null;
    overdue: boolean;
    notes: string | null;
    /** ما يقبله الخادم — لا يُعاد اشتقاقُه هنا من الحالة فيفترق عنه */
    can_delete: boolean;
    /** حقولُ الطريقة المختارة — لمتجرٍ اختارها وحده (`SupplierBillView::rows`) */
    bill?: BillFields;
}

export interface BillFields {
    /** الحالةُ المعروضة من مصدرٍ واحد على الخادم (`SupplierBillState`) */
    state: string;
    nature: string | null;
    branch: string | null;
    branch_id: number | null;
    account: string | null;
    paid: number;
    remaining: number;
    approved_at: string | null;
    last_paid_at: string | null;
    settlement: { id: number; month: string; sequence: number; supplementary: boolean } | null;
}

export interface BillPage {
    mode: BillMode;
    since: string | null;
    states: string[];
    natures: { value: string; label: string; available: boolean; note: string | null }[];
    branches: { value: string; label: string }[];
    banks: { value: string; label: string; primary: boolean }[];
    expenseTypes: string[];
    taxRate: number;
    banner: { id: number; month: string; supplementary: boolean; due: number; count: number; needs_approval: boolean } | null;
    canReverse: boolean;
}

/** كما يكتبها الخادم في `SupplierInvoices` — نصٌّ واحد لا نصّان */
const PENDING = 'بانتظار الاعتماد';
const APPROVED = 'معتمد';
const BLOCKED = 'ممنوع';

interface Props {
    invoices: Invoice[];
    pagination: ServerPagination;
    filters: Record<string, string | null | undefined>;
    /** أعمدة يرتّبها الخادم — مصدرها `Sort::keys` في المتحكّم */
    sorts: string[];
    suppliers: { value: number; label: string }[];
    orders: { value: number; label: string; supplier_id: number | null; total: number }[];
    summary: { count: number; outstanding: number; overdue: number; overdue_value: number };
    today: string;
    pendingCount: number;
    canApprove: boolean;
    canOverride: boolean;
    /** والرفضُ فعلٌ غيرُ الاعتماد، والسدادُ ثالثٌ غيرُهما */
    canReject: boolean;
    canCreate: boolean;
    canPay: boolean;
    canSeeAttachment: boolean;
    /** بنوكُ المتجر للاعتماد والسداد — لمتجر سعود وحده (`SaudPurchases`)؛ وغيرُه لا تصله */
    saudPurchases?: { banks: { value: string; label: string; primary: boolean }[] };
    /** لمتجرٍ اختار طريقتَه وحده — وغيرُه لا تصله هذه الخاصّيات فتبقى صفحتُه كما كانت */
    supplierBills?: BillPage;
    /** لمن لم يختر: تُجلب عند فتح «إعدادات المشتريات» وحدها */
    billSettings?: { mode: BillMode | null; since: string | null };
    stockProducts?: { value: string; label: string; cost: number }[];
}

export default function SupplierInvoices() {
    const { invoices, pagination, filters, sorts, suppliers, orders, summary, today,
        pendingCount, canApprove, canOverride, canReject, canCreate, canPay,
        canSeeAttachment, context, saudPurchases, auth, supplierBills, billSettings, stockProducts, locale } = usePage<PageProps<Props>>().props;
    const t = useTranslate();
    // تحديثٌ حيّ للبطاقات والصفوف — لا قوائمَ الخيارات ولا بنوكَ سعود (تبقى كما هي)
    const { updatedAt, refreshing } = useLiveRefresh({ only: ['invoices', 'pagination', 'summary', 'pendingCount', 'today'], interval: 30000 });
    // وروابطُ الملفّات تحمل نشاطَ هذه الصفحة — انظر `TenantExportGuard`
    const tenant = useTenantLink();
    // نافذةُ التأكيد من النظام لا من المتصفّح — انظر ConfirmDialog
    const [ask, confirmDialog] = useConfirm();
    const m = (v: number) => money(v, context!.currency);

    const [adding, setAdding] = useState(false);
    const [paying, setPaying] = useState<Invoice | null>(null);
    const [deciding, setDeciding] = useState<Invoice | null>(null);
    /*
     * وإلغاءُ المعتمَد نافذةٌ على حدة لا زرٌّ في نافذة المراجعة.
     *
     * المراجعةُ قرارٌ على ورقةٍ تنتظر، والإلغاءُ نقضٌ لقرارٍ وقع وترك قيدًا
     * في الدفتر. وجمعُهما في شاشةٍ واحدة يجعل «ألغِ» مجاورًا لـ«اعتمد».
     */
    const [cancelling, setCancelling] = useState<Invoice | null>(null);
    const cancelForm = useForm({ reason: '' });
    // وما للطريقة المختارة: نافذةُ إعداداتها، وسندُ المشتريات المخزونية
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [stockOpen, setStockOpen] = useState(false);
    const maySetMode = auth?.mayActions?.includes('accountingPolicy.toggle') ?? false;
    const bills = supplierBills;
    // حقولُ الطبيعة والحساب في نموذج السند — لا تُرسل لمتجرٍ لم يختر
    const [billFields, setBillFields] = useState({ purchase_nature: '', expense_type: '', branch_id: '', product_id: '', pay_from: 'bank', bank_account_id: bills?.banks.find((b) => b.primary)?.value ?? bills?.banks[0]?.value ?? '', pay_at: '' });
    const patchBill = (patch: Partial<typeof billFields>) => setBillFields((b) => ({ ...b, ...patch }));
    // أيُحفظ السند فحسب أم يُعتمد (ويُسدَّد في الصرف المباشر) معه
    const intent = useRef<'save' | 'approve'>('save');
    const directPay = bills?.mode === 'direct' && canApprove && canPay;
    // أصنافُ المتجر لاختيار الصنف (حارس «لبطاقته تكلفة») — تُجلب عند فتح النموذج وحدها
    useEffect(() => {
        if (adding && bills && stockProducts === undefined) router.reload({ only: ['stockProducts'] });
    }, [adding, bills, stockProducts]);
    // ورسالةُ الردّ تصل في `approve` — فيُحجَز لها موضعٌ في النموذج
    const decide = useForm({ override_reason: '', reason: '', approve: '' });
    const [nature, setNature] = useState<ApprovalNature>({ purchase_nature: '', expense_type: '' });
    // سندٌ معلَّقٌ بلا طبيعةٍ عند من اختار طريقتَه: يُصنَّف في نافذة المراجعة
    const unclassified = bills !== undefined && deciding !== null && deciding.bill?.nature == null && deciding.order_total === null;

    const form = useForm({
        supplier_id: '',
        purchase_order_id: '',
        supplier_ref: '',
        issued_at: today,
        due_at: '',
        subtotal: '',
        tax: '0',
        notes: '',
    });

    const payForm = useForm({ amount: '', paid_at: today, from: 'cash' });

    // ولمتجر سعود: أيُّ بنكٍ يُخصم منه، وأيُسدَّد عند الاعتماد أم يبقى آجلًا
    const firstBank = saudPurchases?.banks[0]?.value ?? '';
    // وفارغُه = البنكُ المحفوظ على السند عند اعتماده، أو الرئيسيّ — يختاره الخادم (`SaudPurchases::pay`)
    const [payBank, setPayBank] = useState('');
    // وفي «الصرف المباشر» «اعتماد وسداد» هو الافتراضيّ لمن يملك السداد — وغيرُه كما كان
    const [saudApproval, setSaudApproval] = useState({ pay_now: supplierBills?.mode === 'direct' && canPay, pay_from: 'bank', bank_account_id: firstBank });
    const bankOptions = (saudPurchases?.banks ?? []).map((b) => ({ value: b.value, label: b.label }));

    // الإجمالي يُحسب أمام العين: الفرق بين ما يُكتب وما يُحفظ يُكتشف بعد الحفظ
    const total = useMemo(
        () => (parseFloat(form.data.subtotal) || 0) + (parseFloat(form.data.tax) || 0),
        [form.data.subtotal, form.data.tax],
    );

    /** ربط السند بأمرٍ يملأ مورّده ومبلغه — والأمر لا يُفوتَر مرّتين */
    const pickOrder = (id: string) => {
        const order = orders.find((o) => String(o.value) === id);
        form.setData((d) => ({
            ...d,
            purchase_order_id: id,
            supplier_id: order?.supplier_id ? String(order.supplier_id) : d.supplier_id,
            subtotal: order ? String(order.total) : d.subtotal,
        }));
    };

    const columns: Column<Invoice>[] = [
        {
            key: 'reference',
            header: 'رقم سند المورّد',
            cell: (i) => (
                <>
                    {/*
                        ومرجعُ السند يفتح صفحتَه.

                        كان نصًّا لا يُضغط: كلُّ ما يُعرف عن السند هو الأعمدةُ
                        الخمسةُ الظاهرة، وما عداها — من اعتمده، ولمَ رُفض، وما
                        سُدّد منه ومتى — لا موضعَ يقوله. وللسند صفحةٌ الآن.
                    */}
                    <SmartLink
                        routeName="admin.purchases.invoices.show"
                        href={route('admin.purchases.invoices.show', i.id)}
                        className="font-mono text-[12px] font-semibold text-[#4b4b4b] hover:text-[#6d28d9] hover:underline"
                    >
                        {i.reference}
                    </SmartLink>
                    {/*
                        ورقمُ الأمر يفتح أمرَه.

                        كان نصًّا رماديًّا لا يُضغط: من يراجع سندًا لا يطابق
                        مبلغُه أمرَه يحتاج أن يفتح الأمر — فيبحث عنه بالرقم في
                        شاشةٍ أخرى. وللأمر صفحةٌ مفردة (`admin.purchases.show`).
                    */}
                    {/* وفي الجوّال يُخفى عمودُ المورّد فيُقال اسمُه تحت رقم السند */}
                    <span className="block text-[12px] text-[#6b7280] sm:hidden">{i.supplier}</span>
                    {i.order && i.order_id !== null && (
                        <SmartLink
                            routeName="admin.purchases.show"
                            href={route('admin.purchases.show', i.order_id)}
                            className="block font-mono text-[12px] text-[#6b7280] hover:text-[#111] hover:underline"
                        >
                            {i.order}
                        </SmartLink>
                    )}
                </>
            ),
        },
        { key: 'supplier', header: 'المورّد', className: 'hidden sm:table-cell', cell: (i) => i.supplier },
        {
            key: 'issued_at',
            header: 'التاريخ',
            className: 'hidden sm:table-cell',
            cell: (i) => (
                <span dir="ltr" className="text-[#6b7280]">
                    {i.issued_at ?? '—'}
                </span>
            ),
        },
        {
            key: 'due_at',
            header: 'الاستحقاق',
            className: 'hidden sm:table-cell',
            cell: (i) => (
                <span dir="ltr" className={cn('text-[#6b7280]', i.overdue && 'font-semibold text-[#b91c1c]')}>
                    {i.due_at ?? '—'}
                </span>
            ),
        },
        {
            key: 'total',
            header: 'الإجمالي',
            align: 'end',
            cell: (i) => <span className="tabular-nums">{m(i.total)}</span>,
        },
        {
            key: 'outstanding',
            header: 'المستحقّ',
            align: 'end',
            cell: (i) => (
                <span
                    className={cn(
                        'font-semibold tabular-nums',
                        i.outstanding > 0 ? 'text-[#b45309]' : 'text-[#047857]',
                    )}
                >
                    {i.outstanding > 0 ? m(i.outstanding) : '—'}
                </span>
            ),
        },
        ...(bills ? billColumns(m, t, locale) : []),
        ...(bills ? [] : [
        {
            /*
                حالان لا حالٌ واحدة: الاعتمادُ والسداد.
                وخلطُهما يجعل «معتمد» و«مدفوع» في خانةٍ واحدة — فلا يُعرف
                سندٌ اعتُمد ولم يُدفع من سندٍ لم يُعتمد أصلًا.
            */
            key: 'approval',
            header: 'الاعتماد',
            cell: (i) => (
                <div className="flex flex-col items-start gap-1">
                    <Badge
                        variant={
                            i.approval_status === APPROVED ? 'success'
                            : i.approval_status === PENDING ? 'warning'
                            : 'danger'
                        }
                    >
                        {t(i.approval_status)}
                    </Badge>
                    {/* وسببُ المنع يُقال في الصفّ لا خلف نقرة: من يعتمد يريد
                        أن يعرف لماذا مُنع قبل أن يفتح شيئًا */}
                    {i.approval_status === PENDING && i.match_status === BLOCKED && (
                        <span className="text-[11px] text-[#b91c1c]">{i.match_notes[0]}</span>
                    )}
                </div>
            ),
        },
        {
            key: 'status',
            header: 'السداد',
            cell: (i) => (
                <Badge variant={i.status === 'مدفوع' ? 'success' : i.overdue ? 'danger' : 'warning'}>
                    {t(i.overdue ? 'متأخّر' : i.status)}
                </Badge>
            ),
        },
        ] as Column<Invoice>[]),
        {
            key: 'actions',
            header: 'إجراءات',
            align: 'end',
            cell: (i) => (
                <InvoiceRowActions
                    invoice={i}
                    may={{ approve: canApprove, reject: canReject, create: canCreate, pay: canPay }}
                    onReview={() => {
                        decide.clearErrors();
                        decide.setData({ override_reason: '', reason: '' });
                        setNature({ purchase_nature: '', expense_type: '' });
                        setDeciding(i);
                    }}
                    onPay={() => {
                        payForm.clearErrors();
                        payForm.setData({ amount: String(i.outstanding), paid_at: today, from: 'cash' });
                        setPayBank('');
                        setPaying(i);
                    }}
                    onCancel={() => {
                        cancelForm.clearErrors();
                        cancelForm.setData('reason', '');
                        setCancelling(i);
                    }}
                    onDelete={async () => {
                        if (! await ask({ message: 'حذف السند وقيده من الدفتر؟', danger: true, action: 'حذف' })) return;
                        router.delete(route('admin.purchases.invoices.destroy', i.id), { preserveScroll: true });
                    }}
                />
            ),
        },
    ];

    const tableFilters: Filter<Invoice>[] = [
        {
            label: 'كل الحالات',
            asTabs: true,
            param: 'status',
            options: [
                { label: 'غير مدفوع', value: 'غير مدفوع' },
                { label: 'جزئي', value: 'جزئي' },
                { label: 'مدفوع', value: 'مدفوع' },
            ],
        },
        { label: 'كل الموردين', param: 'supplier', options: suppliers.map((s) => ({ label: s.label, value: String(s.value) })) },
        // وللطريقة المختارة: الحالةُ المعروضة والطبيعةُ والفرع — يصفّيها الخادم على كلّ الصفحات
        ...(bills
            ? [
                  { label: 'كل الحالات المعروضة', param: 'state', options: bills.states.map((x) => ({ label: x, value: x })) },
                  { label: 'كل الطبائع', param: 'nature', options: bills.natures.filter((x) => x.available).map((x) => ({ label: x.label, value: x.value })) },
                  { label: 'كل الفروع', param: 'branch', options: bills.branches.map((x) => ({ label: x.label, value: x.value })) },
              ]
            : []),
    ];

    return (
        <AdminLayout title="سندات الموردين">
            <PageHeader
                title="سندات الموردين"
                subtitle={t('فواتير الموردين كما وصلت — وما بقي عليها')}
                actions={
                    <>
                        {(maySetMode || bills) && (
                            <Button variant="outline" onClick={() => setSettingsOpen(true)}>
                                <Settings2 />
                                {t('إعدادات المشتريات')}
                            </Button>
                        )}
                        {bills && (
                            <Button variant="outline" asChild>
                                <SmartLink routeName="admin.purchases.settlements" href={route('admin.purchases.settlements')}>
                                    <CalendarCheck />
                                    {t('التسويات الشهرية')}
                                </SmartLink>
                            </Button>
                        )}
                        {bills && canCreate && (
                            <Button variant="outline" onClick={() => setStockOpen(true)} disabled={suppliers.length === 0}>
                                <PackagePlus />
                                {t('سند مشتريات مخزونية')}
                            </Button>
                        )}
                        {canCreate && (
                            <Button onClick={() => setAdding(true)} disabled={suppliers.length === 0}>
                                <Plus />
                                {t('سند جديد')}
                            </Button>
                        )}
                    </>
                }
            />

            <SectionTabs tabs={PURCHASE_TABS} current="admin.purchases.invoices" />

            {/* وتسويةُ شهرٍ مضى جاهزةٌ للاعتماد أو عليها مستحقّ — فوق كلّ شيء كطابور الاعتماد */}
            {bills?.banner && (
                <Card className="mb-4 flex flex-wrap items-center gap-3 border-[#ddd6fe] bg-[#f5f3ff] p-4" role="status">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#ede9fe] text-[#6d28d9]">
                        <CalendarCheck className="size-5" />
                    </span>
                    <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-[#4c1d95]">
                            {bills.banner.needs_approval
                                ? t('تسوية :month جاهزة للاعتماد', { month: monthLabel(bills.banner.month, locale) })
                                : t('على تسوية :month مستحق للموردين', { month: monthLabel(bills.banner.month, locale) })}
                        </p>
                        <p className="text-[12px] text-[#6d28d9]">
                            {t(':n سند', { n: bills.banner.count })} — {t('المستحق')} {m(bills.banner.due)}
                        </p>
                    </div>
                    <Button variant="outline" size="sm" className="ms-auto" asChild>
                        <SmartLink routeName="admin.purchases.settlements.show" href={route('admin.purchases.settlements.show', bills.banner.id)}>
                            {t('عرض التسوية')}
                        </SmartLink>
                    </Button>
                </Card>
            )}

            {/*
                طابورُ الاعتماد فوق كلّ شيء.

                والذمّةُ لا تنشأ حتى يُعتمد السند — فسندٌ ينتظر يعني دَينًا
                على المتجر لا يقوله الدفتر. ومن لا يعرف أنّه ينتظر لا يعتمده،
                فيصل موعدُ السداد وهو خارج الحساب.
            */}
            {pendingCount > 0 && (
                <Card className="mb-4 flex flex-wrap items-center gap-3 border-[#fed7aa] bg-[#fffbeb] p-4">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#fef3c7] text-[#b45309]">
                        <ShieldAlert className="size-5" />
                    </span>
                    <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-[#92400e]">
                            {t(':n سند بانتظار الاعتماد', { n: pendingCount })}
                        </p>
                        <p className="text-[12px] text-[#b45309]">
                            {t('الذمّة لا تنشأ في الدفتر حتى يُعتمد السند.')}
                        </p>
                    </div>
                    <Button
                        variant="outline"
                        size="sm"
                        className="ms-auto"
                        onClick={() => router.get(route('admin.purchases.invoices'), { approval: PENDING }, { preserveState: true })}
                    >
                        {t('عرض الطابور')}
                    </Button>
                </Card>
            )}

            <div className="mb-6 grid grid-cols-1 sm:auto-rows-fr gap-4 sm:grid-cols-3">
                <StatCard stat={{ label: t('السندات'), value: number(summary.count), icon: 'file-text', color: 'info' }} index={0} />
                <StatCard
                    stat={{
                        label: t('مستحقّ للموردين'),
                        value: m(summary.outstanding),
                        icon: 'truck',
                        color: summary.outstanding > 0 ? 'warning' : 'success',
                        hint: 'رصيد حالي',
                    }}
                    index={1}
                />
                <StatCard
                    stat={{
                        label: t('متأخّر عن استحقاقه'),
                        value: m(summary.overdue_value),
                        icon: 'alert-triangle',
                        color: summary.overdue > 0 ? 'danger' : 'success',
                        trend: summary.overdue > 0 ? t(':n سندًا', { n: summary.overdue }) : undefined,
                        up: false,
                        hint: 'رصيد حالي',
                    }}
                    index={2}
                />
            </div>
            <LiveUpdated at={updatedAt} refreshing={refreshing} />

            {suppliers.length === 0 ? (
                <Card className="px-5 py-16 text-center">
                    <FileText className="mx-auto size-8 text-[#d1d5db]" />
                    <p className="mt-3 font-medium text-[#111]">{t('لا موردين بعد')}</p>
                    <p className="mt-1 text-[13px] text-[#9ca3af]">
                        {t('السند يُحرَّر على مورّد — أضف مورّديك أولًا من قسم المخزون.')}
                    </p>
                </Card>
            ) : (
                <Card className="overflow-hidden">
                    <DataTable
                        rows={invoices}
                        columns={columns}
                        rowKey={(i) => i.id}
                        searchPlaceholder="ابحث برقم السند أو المورّد…"
                        searchable={() => ''}
                        filters={tableFilters}
                        empty="لا سندات بعد"
                        server={{ pagination, params: filters, sorts }}
                    />
                </Card>
            )}

            {/* ===== سند جديد ===== */}
            <Dialog open={adding} onOpenChange={setAdding}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>{t('سند مورّد جديد')}</DialogTitle>
                    </DialogHeader>

                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            // ومن اختار طريقتَه: الطبيعةُ والفرعُ والحسابُ تُرسل — وغيرُه يُرسل ما كان يُرسله حرفًا
                            const scope = attemptScope(auth?.user?.businessId, auth?.user?.id, 'supplier-bill-create');
                            let extra: Record<string, unknown> = {};
                            if (bills) {
                                const approve = intent.current === 'approve';
                                const pay = approve && directPay;
                                extra = {
                                    purchase_nature: billFields.purchase_nature,
                                    ...(billFields.purchase_nature === 'operating' ? { expense_type: billFields.expense_type } : {}),
                                    ...(billFields.branch_id !== '' ? { branch_id: billFields.branch_id } : {}),
                                    ...(billFields.product_id !== '' ? { product_id: billFields.product_id } : {}),
                                    ...(approve ? { approve_now: 1 } : {}),
                                    ...(pay
                                        ? {
                                              pay_now: 1,
                                              pay_from: billFields.pay_from,
                                              ...(billFields.pay_from === 'bank' ? { bank_account_id: billFields.bank_account_id } : {}),
                                              ...(billFields.pay_at !== '' ? { pay_at: billFields.pay_at } : {}),
                                              // المفتاحُ يبقى ما دامت المدخلاتُ كما هي: الإعادةُ بعد ردٍّ ضاع تُجاب بما كُتب
                                              request_key: attemptKey(scope, { ref: form.data.supplier_ref, supplier: form.data.supplier_id, total, from: billFields.pay_from, bank: billFields.bank_account_id, at: billFields.pay_at }),
                                          }
                                        : {}),
                                };
                            }
                            form.transform((d) => ({ ...d, ...extra }));
                            form.post(route('admin.purchases.invoices.store'), {
                                preserveScroll: true,
                                onSuccess: () => {
                                    attemptDone(scope);
                                    setAdding(false);
                                    form.reset();
                                    patchBill({ purchase_nature: '', expense_type: '', branch_id: '', product_id: '', pay_at: '' });
                                },
                            });
                        }}
                        className="space-y-4 px-5 pb-5"
                    >
                        {/* ومن اختار طريقتَه: المخزونيُّ سندٌ ببنوده (زرٌّ مستقلّ)، وغيرُه لا يُربط بأمر شراء */}
                        {!bills && (
                        <Field
                            label="أمر الشراء"
                            hint="الربط يمنع عدّ الشراء مرّتين في قائمة المشتريات"
                            error={form.errors.purchase_order_id}
                        >
                            <Select
                                placeholder="بلا أمر — شراء مباشر"
                                value={form.data.purchase_order_id}
                                onChange={(e) => pickOrder(e.target.value)}
                                options={orders}
                            />
                        </Field>
                        )}

                        {bills && (
                            <div className="space-y-4 rounded-[12px] border border-[var(--ui-border,#e8e8e8)] p-3">
                                <Field label="طبيعة الشراء" htmlFor="nb-nature" required error={(form.errors as Record<string, string>).purchase_nature}>
                                    <Select
                                        id="nb-nature"
                                        placeholder="اختر طبيعة الشراء"
                                        value={billFields.purchase_nature}
                                        onChange={(e) => patchBill({ purchase_nature: e.target.value })}
                                        options={bills.natures
                                            .filter((n) => n.value !== 'stock')
                                            .map((n) => ({ value: n.value, label: n.available ? n.label : `${n.label} — ${n.note ?? ''}`, disabled: !n.available }))}
                                    />
                                </Field>
                                <p className="text-[12px] text-[#6b7280]">
                                    {t('المشتريات المخزونية (بأصنافها وكمياتها) تُسجَّل من زرّ «سند مشتريات مخزونية».')}
                                </p>
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <Field label="الفرع" htmlFor="nb-branch" hint="اختياري" error={(form.errors as Record<string, string>).branch_id}>
                                        <Select
                                            id="nb-branch"
                                            placeholder="بلا فرع"
                                            value={billFields.branch_id}
                                            onChange={(e) => patchBill({ branch_id: e.target.value })}
                                            options={bills.branches}
                                        />
                                    </Field>
                                    {billFields.purchase_nature !== '' && (
                                        <Field label="الصنف" htmlFor="nb-product" hint="اختياري — يمنع تسجيل صنفٍ له تكلفة في بطاقته كمصروف (يُسجَّل مخزونيًّا)">
                                            <Select
                                                id="nb-product"
                                                placeholder="بلا صنف"
                                                value={billFields.product_id}
                                                onChange={(e) => patchBill({ product_id: e.target.value })}
                                                options={stockProducts ?? []}
                                            />
                                        </Field>
                                    )}
                                    {billFields.purchase_nature === 'operating' && (
                                        <Field label="نوع المصروف" htmlFor="nb-expense" required error={(form.errors as Record<string, string>).expense_type}>
                                            {bills.expenseTypes.length > 0 ? (
                                                <Select
                                                    id="nb-expense"
                                                    placeholder="اختر نوع المصروف"
                                                    value={billFields.expense_type}
                                                    onChange={(e) => patchBill({ expense_type: e.target.value })}
                                                    options={bills.expenseTypes.map((x) => ({ value: x, label: x }))}
                                                />
                                            ) : (
                                                <Input id="nb-expense" value={billFields.expense_type} onChange={(e) => patchBill({ expense_type: e.target.value })} />
                                            )}
                                        </Field>
                                    )}
                                </div>
                                {directPay && (
                                    <div className="space-y-3 rounded-[10px] bg-[#fafafa] p-3">
                                        <p className="text-[12px] text-[#6b7280]">
                                            {t('«اعتماد وسداد» يُسجّل السداد فورًا ويُخصم من الحساب المختار داخل النظام (محاسبيًّا — ليس تحويلًا مصرفيًّا).')}
                                        </p>
                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                            <Field label="دُفع من" htmlFor="nb-from">
                                                <Select
                                                    id="nb-from"
                                                    value={billFields.pay_from}
                                                    onChange={(e) => patchBill({ pay_from: e.target.value })}
                                                    options={[{ value: 'bank', label: 'حساب بنكي' }, { value: 'cash', label: 'الصندوق' }]}
                                                />
                                            </Field>
                                            {billFields.pay_from === 'bank' && (
                                                <Field label="الحساب البنكي" htmlFor="nb-bank" error={(form.errors as Record<string, string>).bank_account_id}>
                                                    <Select
                                                        id="nb-bank"
                                                        value={billFields.bank_account_id}
                                                        onChange={(e) => patchBill({ bank_account_id: e.target.value })}
                                                        options={bills.banks.map((b) => ({ value: b.value, label: b.label }))}
                                                    />
                                                </Field>
                                            )}
                                            <Field label="تاريخ السداد" htmlFor="nb-payat" hint="اختياري — اليوم افتراضيًّا">
                                                <Input id="nb-payat" type="date" dir="ltr" value={billFields.pay_at} onChange={(e) => patchBill({ pay_at: e.target.value })} />
                                            </Field>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field label="المورّد" htmlFor="nb-supplier" required error={form.errors.supplier_id}>
                                <Select
                                    id="nb-supplier"
                                    placeholder="اختر المورّد"
                                    value={form.data.supplier_id}
                                    onChange={(e) => form.setData('supplier_id', e.target.value)}
                                    options={suppliers}
                                />
                            </Field>
                            <Field
                                label="رقم سند المورّد"
                                htmlFor="nb-ref"
                                required
                                hint="رقمه عند المورّد كما هو على الورقة"
                                error={form.errors.supplier_ref}
                            >
                                <Input
                                    id="nb-ref"
                                    dir="ltr"
                                    value={form.data.supplier_ref}
                                    onChange={(e) => form.setData('supplier_ref', e.target.value)}
                                />
                            </Field>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field label="تاريخ السند" htmlFor="nb-issued" required error={form.errors.issued_at}>
                                <Input
                                    id="nb-issued"
                                    type="date"
                                    dir="ltr"
                                    value={form.data.issued_at}
                                    onChange={(e) => form.setData('issued_at', e.target.value)}
                                />
                            </Field>
                            <Field label="تاريخ الاستحقاق" htmlFor="nb-due" error={form.errors.due_at}>
                                <Input
                                    id="nb-due"
                                    type="date"
                                    dir="ltr"
                                    value={form.data.due_at}
                                    onChange={(e) => form.setData('due_at', e.target.value)}
                                />
                            </Field>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field label="المبلغ قبل الضريبة" htmlFor="nb-subtotal" required error={form.errors.subtotal}>
                                <Input
                                    id="nb-subtotal"
                                    type="number"
                                    step="0.001"
                                    min="0"
                                    dir="ltr"
                                    value={form.data.subtotal}
                                    onChange={(e) => form.setData('subtotal', e.target.value)}
                                />
                            </Field>
                            <Field label="الضريبة" htmlFor="nb-tax" error={form.errors.tax}>
                                <Input
                                    id="nb-tax"
                                    type="number"
                                    step="0.001"
                                    min="0"
                                    dir="ltr"
                                    value={form.data.tax}
                                    onChange={(e) => form.setData('tax', e.target.value)}
                                />
                            </Field>
                        </div>

                        <div className="flex items-center justify-between rounded-[12px] bg-[#fafafa] px-4 py-3 text-sm">
                            <span className="text-[#6b7280]">{t('الإجمالي')}</span>
                            <span className="font-semibold tabular-nums text-[#111]">{m(total)}</span>
                        </div>

                        <Field label="ملاحظات" htmlFor="nb-notes" error={form.errors.notes}>
                            <Input id="nb-notes" value={form.data.notes} onChange={(e) => form.setData('notes', e.target.value)} />
                        </Field>

                        <div className="flex justify-end gap-2 pt-2">
                            <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
                                {t('إلغاء')}
                            </Button>
                            <Button
                                type="submit"
                                variant={bills && canApprove ? 'outline' : 'primary'}
                                loading={form.processing}
                                disabled={total <= 0 || (bills !== undefined && billFields.purchase_nature === '')}
                                onClick={() => (intent.current = 'save')}
                            >
                                <Check />
                                {t('حفظ')}
                            </Button>
                            {/* واعتمادُ السند فعلٌ مستقلّ: لا يظهر إلا لمن يملكه، و«اعتماد وسداد» لمن يملك السداد أيضًا */}
                            {bills && canApprove && (
                                <Button
                                    type="submit"
                                    loading={form.processing}
                                    disabled={total <= 0 || billFields.purchase_nature === '' || (directPay && billFields.pay_from === 'bank' && billFields.bank_account_id === '')}
                                    onClick={() => (intent.current = 'approve')}
                                >
                                    <Check />
                                    {directPay ? t('اعتماد وسداد') : t('حفظ واعتماد')}
                                </Button>
                            )}
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            {/* ===== سداد ===== */}
            <Dialog open={paying !== null} onOpenChange={(o) => !o && setPaying(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {t('سداد السند')} — {paying?.reference}
                        </DialogTitle>
                    </DialogHeader>

                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            if (!paying) return;
                            // مفتاحُ المحاولة يُرسل خفيًّا ويبقى حتّى يُرى النجاح — فالإعادةُ لا تُكتب مرّتين
                            // ولمتجر سعود وحده: البنكُ المختار يُرسل معه وداخلَ بصمته — وغيرُه يُرسل ما يُرسله main
                            const scope = attemptScope(auth?.user?.businessId, auth?.user?.id, `supplier-pay:${paying.id}`);
                            const bank: Record<string, string | null> = saudPurchases ? { bank_account_id: payForm.data.from === 'bank' && payBank !== '' ? payBank : null } : {};
                            const requestKey = attemptKey(scope, { ...payForm.data, ...bank });
                            payForm.transform((d) => ({ ...d, ...bank, request_key: requestKey }));
                            payForm.post(route('admin.purchases.invoices.pay', paying.id), {
                                preserveScroll: true,
                                onSuccess: () => {
                                    attemptDone(scope);
                                    setPaying(null);
                                },
                            });
                        }}
                        className="space-y-4 px-5 pb-5"
                    >
                        <div className="rounded-[12px] bg-[#fafafa] p-3 text-[13px] text-[#6b7280]">
                            <p className="flex justify-between">
                                <span>{t('المستحقّ')}</span>
                                <span className="font-semibold tabular-nums text-[#111]">
                                    {m(paying?.outstanding ?? 0)}
                                </span>
                            </p>
                            {(paying?.paid ?? 0) > 0 && (
                                <p className="mt-1 flex justify-between text-[12px] text-[#9ca3af]">
                                    <span>{t('سُدّد سابقًا')}</span>
                                    <span className="tabular-nums">{m(paying?.paid ?? 0)}</span>
                                </p>
                            )}
                        </div>

                        <Field label="المبلغ" required error={payForm.errors.amount}>
                            <Input
                                type="number"
                                step="0.001"
                                min="0"
                                dir="ltr"
                                value={payForm.data.amount}
                                onChange={(e) => payForm.setData('amount', e.target.value)}
                            />
                        </Field>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field label="التاريخ" required error={payForm.errors.paid_at}>
                                <Input
                                    type="date"
                                    dir="ltr"
                                    value={payForm.data.paid_at}
                                    onChange={(e) => payForm.setData('paid_at', e.target.value)}
                                />
                            </Field>
                            <Field label="دُفع من" required error={payForm.errors.from}>
                                <Select
                                    value={payForm.data.from}
                                    onChange={(e) => payForm.setData('from', e.target.value)}
                                    options={[
                                        { value: 'cash', label: 'الصندوق' },
                                        { value: 'bank', label: 'البنك' },
                                    ]}
                                />
                            </Field>
                        </div>

                        {saudPurchases && payForm.data.from === 'bank' && (
                            <Field label="الحساب البنكي" required error={(payForm.errors as Record<string, string>).bank_account_id}>
                                <Select
                                    value={payBank}
                                    onChange={(e) => setPayBank(e.target.value)}
                                    placeholder="بنك السند أو الرئيسي"
                                    options={bankOptions}
                                />
                            </Field>
                        )}

                        <div className="flex justify-end gap-2 pt-2">
                            <Button type="button" variant="ghost" onClick={() => setPaying(null)}>
                                {t('إلغاء')}
                            </Button>
                            <Button type="submit" loading={payForm.processing}>
                                <Wallet />
                                {t('تسجيل السداد')}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            {/*
                نافذةُ المراجعة — الأرقامُ الثلاثة معًا ثمّ القرار.

                ما طُلب، وما وصل، وما طُولبنا به. ومن يعتمد رقمًا لا يرى
                جاريه يعتمد على غير علم — وهو ما كان يقع: يُرحَّل السند لحظةَ
                كتابته بلا أن يُقابَل بشيء.
            */}
            <Dialog open={deciding !== null} onOpenChange={(open) => !open && setDeciding(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {t('مراجعة السند')} <span className="font-mono">{deciding?.reference}</span>
                        </DialogTitle>
                    </DialogHeader>

                    {deciding && (
                        /* والحشوُ على الجسم: `DialogContent` بلا حشو — انظر ui/dialog */
                        <div className="space-y-4 px-5 pb-5">
                            <dl className="grid grid-cols-3 gap-3 text-center">
                                <div className="rounded-[10px] bg-[#fafafa] p-3">
                                    <dt className="text-[11px] text-[#9ca3af]">{t('أمر الشراء')}</dt>
                                    <dd className="mt-1 text-[15px] font-bold tabular-nums text-[#111]">
                                        {deciding.order_total === null ? '—' : m(deciding.order_total)}
                                    </dd>
                                </div>
                                <div className="rounded-[10px] bg-[#fafafa] p-3">
                                    <dt className="text-[11px] text-[#9ca3af]">{t('ما وصل واعتُمد')}</dt>
                                    <dd className="mt-1 text-[15px] font-bold tabular-nums text-[#111]">
                                        {deciding.received_value === null ? '—' : m(deciding.received_value)}
                                    </dd>
                                </div>
                                <div className="rounded-[10px] bg-[#fafafa] p-3">
                                    <dt className="text-[11px] text-[#9ca3af]">{t('السند')}</dt>
                                    <dd className="mt-1 text-[15px] font-bold tabular-nums text-[#111]">
                                        {m(deciding.total)}
                                    </dd>
                                </div>
                            </dl>

                            {deciding.match_notes.length > 0 && (
                                <ul
                                    className={cn(
                                        'space-y-1 rounded-[10px] p-3 text-[13px]',
                                        deciding.match_status === BLOCKED
                                            ? 'bg-[#fef2f2] text-[#b91c1c]'
                                            : 'bg-[#fffbeb] text-[#b45309]',
                                    )}
                                >
                                    {deciding.match_notes.map((n) => (
                                        <li key={n}>• {n}</li>
                                    ))}
                                </ul>
                            )}

                            {/*
                                والتجاوزُ بسببٍ يُكتب ويُنسب — ولا يقع صامتًا.
                                ولمن يملكه وحده: الدفعُ عن بضاعةٍ لم تصل قرارُ
                                من يملك المال.
                            */}
                            {deciding.match_status === BLOCKED && (
                                canOverride ? (
                                    <Field label="سبب التجاوز" error={decide.errors.approve}>
                                        <Input
                                            value={decide.data.override_reason}
                                            onChange={(e) => decide.setData('override_reason', e.target.value)}
                                            placeholder={t('مثال: وافقتُ على رفع السعر هاتفيًّا')}
                                        />
                                    </Field>
                                ) : (
                                    <p className="rounded-[10px] bg-[#fef2f2] p-3 text-[12px] text-[#b91c1c]">
                                        {t('هذا السند لا يطابق أمره، وتجاوزُ ذلك ليس من صلاحياتك.')}
                                    </p>
                                )
                            )}

                            {unclassified && canApprove && (
                                <BillNatureAtApproval value={nature} onChange={setNature} expenseTypes={bills?.expenseTypes ?? []} errors={decide.errors as Record<string, string>} />
                            )}

                            {/* ولمتجر سعود: يُسدَّد عند الاعتماد من بنكٍ يُختار، أو يبقى آجلًا بلا خصم */}
                            {saudPurchases && canApprove && bills && !canPay && (
                                <p className="rounded-[10px] bg-[#fffbeb] p-3 text-[12px] text-[#92400e]">
                                    {t('الاعتماد لا يعني السداد: السداد يحتاج صلاحية سداد السندات، ويبقى المستحق على الذمم حتى يُسدَّد.')}
                                </p>
                            )}
                            {saudPurchases && canApprove && (!bills || canPay) && (
                                <div className="space-y-3 rounded-[12px] border border-[var(--ui-border,#e8e8e8)] p-3">
                                    <label className="flex items-center gap-2 text-[13px]">
                                        <input
                                            type="checkbox"
                                            checked={saudApproval.pay_now}
                                            onChange={(e) => setSaudApproval({ ...saudApproval, pay_now: e.target.checked })}
                                        />
                                        <span>{t('دُفع الآن')}</span>
                                    </label>
                                    {!saudApproval.pay_now && (
                                        <p className="text-[12px] text-[#92400e]">
                                            {t('آجل: يبقى مستحقًّا ولا يُخصم من أيّ حسابٍ حتّى يُسدَّد.')}
                                        </p>
                                    )}
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        {saudApproval.pay_now && (
                                            <Field label="دُفع من">
                                                <Select
                                                    value={saudApproval.pay_from}
                                                    onChange={(e) => setSaudApproval({ ...saudApproval, pay_from: e.target.value })}
                                                    options={[
                                                        { value: 'bank', label: 'البنك' },
                                                        { value: 'cash', label: 'الصندوق' },
                                                    ]}
                                                />
                                            </Field>
                                        )}
                                        {(saudApproval.pay_from === 'bank' || !saudApproval.pay_now) && (
                                            <Field label="الحساب البنكي">
                                                <Select
                                                    value={saudApproval.bank_account_id}
                                                    onChange={(e) => setSaudApproval({ ...saudApproval, bank_account_id: e.target.value })}
                                                    placeholder={saudApproval.pay_now ? undefined : 'يُحدَّد عند السداد'}
                                                    options={bankOptions}
                                                />
                                            </Field>
                                        )}
                                    </div>
                                </div>
                            )}

                            {canReject && (
                                <Field label="سبب الرفض" hint="يُكتب إن رفضتَ السند" error={decide.errors.reason}>
                                    <Input
                                        value={decide.data.reason}
                                        onChange={(e) => decide.setData('reason', e.target.value)}
                                    />
                                </Field>
                            )}

                            <div className="flex flex-wrap justify-end gap-2">
                                {/* وورقةُ المورّد تُفتح هنا: من يعتمد يقابل
                                    الرقمَ بما في يده لا بما نُقل عنه */}
                                {deciding.attachment && canSeeAttachment && (
                                    <Button variant="outline" className="me-auto" asChild>
                                        <a
                                            href={tenant(route('admin.purchases.invoices.attachment', deciding.id))}
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            <FileText />
                                            {deciding.attachment}
                                        </a>
                                    </Button>
                                )}
                                {canReject && (
                                    <Button
                                        variant="outline"
                                        disabled={decide.processing}
                                        onClick={() => {
                                            decide.transform((d) => ({ reason: d.reason }));
                                            decide.post(route('admin.purchases.invoices.reject', deciding.id), {
                                                preserveScroll: true,
                                                onSuccess: () => setDeciding(null),
                                            });
                                        }}
                                    >
                                        <X />
                                        {t('رفض')}
                                    </Button>
                                )}
                                {canApprove && (
                                <Button
                                    disabled={decide.processing || (deciding.match_status === BLOCKED && !canOverride) || (unclassified && nature.purchase_nature === '')}
                                    onClick={() => {
                                        const scope = attemptScope(auth?.user?.businessId, auth?.user?.id, `supplier-bill-approve:${deciding.id}`);
                                        // ولمن اختار طريقتَه: مفتاحُ محاولةٍ للسداد عند الاعتماد — الإعادةُ بعد ردٍّ ضاع تُجاب بما كُتب
                                        const key = bills && saudApproval.pay_now && canPay
                                            ? { request_key: attemptKey(scope, { ...saudApproval, total: deciding.total }) }
                                            : {};
                                        decide.transform((d) => ({
                                            override_reason: d.override_reason,
                                            ...(unclassified ? natureFields(nature) : {}),
                                            // ولمتجر سعود وحده: البنكُ والسدادُ عند الاعتماد
                                            ...(saudPurchases ? (bills && !canPay ? { pay_now: false } : saudApproval) : {}),
                                            ...key,
                                        }));
                                        decide.post(route('admin.purchases.invoices.approve', deciding.id), {
                                            preserveScroll: true,
                                            onSuccess: () => {
                                                attemptDone(scope);
                                                setDeciding(null);
                                            },
                                        });
                                    }}
                                >
                                    <Check />
                                    {bills?.mode === 'direct' && saudApproval.pay_now && canPay ? t('اعتماد وسداد') : t('اعتماد السند')}
                                </Button>
                                )}
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* ===== إلغاءُ سندٍ معتمَد ===== */}
            <Dialog open={cancelling !== null} onOpenChange={(open) => !open && setCancelling(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {t('إلغاء السند')} <span className="font-mono">{cancelling?.reference}</span>
                        </DialogTitle>
                        <DialogDescription>
                            {t('يُعكس قيدُ السند في الدفتر ولا يُمحى — والذمّة تسقط عن المتجر.')}
                        </DialogDescription>
                    </DialogHeader>

                    {cancelling && (
                        <div className="space-y-4 px-5 pb-5">
                            <Field label="سبب الإلغاء" error={cancelForm.errors.reason}>
                                <Input
                                    value={cancelForm.data.reason}
                                    onChange={(e) => cancelForm.setData('reason', e.target.value)}
                                    placeholder={t('مثال: أُلغيت الشحنة قبل وصولها')}
                                />
                            </Field>

                            <div className="flex justify-end gap-2">
                                <Button variant="outline" onClick={() => setCancelling(null)}>
                                    {t('تراجع')}
                                </Button>
                                <Button
                                    variant="danger"
                                    disabled={cancelForm.processing}
                                    onClick={() =>
                                        cancelForm.post(route('admin.purchases.invoices.cancel', cancelling.id), {
                                            preserveScroll: true,
                                            onSuccess: () => setCancelling(null),
                                        })
                                    }
                                >
                                    <Undo2 />
                                    {t('إلغاء السند وعكس قيده')}
                                </Button>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            <SupplierBillModeDialog
                open={settingsOpen}
                onOpenChange={setSettingsOpen}
                mode={bills ? bills.mode : billSettings?.mode}
                since={bills ? bills.since : billSettings?.since}
            />
            {bills && (
                <StockBillDialog
                    open={stockOpen}
                    onClose={() => setStockOpen(false)}
                    suppliers={suppliers}
                    branches={bills.branches}
                    products={stockProducts}
                    today={today}
                    taxRate={bills.taxRate}
                />
            )}

            {confirmDialog}
        </AdminLayout>
    );
}


/**
 * أعمدةُ الطريقة المختارة — الحالةُ المعروضة والطبيعةُ والفرعُ والحسابُ والمدفوعُ والتواريخُ ورابطُ التسوية.
 *
 * والحالةُ تأتي من الخادم (`SupplierBillState`) لا تُشتقّ هنا: مصدرٌ واحدٌ للقائمة والصفحة والتصفية.
 */
function billColumns(
    m: (v: number) => string,
    t: (k: string, r?: Record<string, string | number>) => string,
    locale: string,
): Column<Invoice>[] {
    return [
        {
            key: 'bill_state',
            header: 'الحالة',
            cell: (i) =>
                i.bill ? (
                    <div className="flex flex-col items-start gap-1">
                        <Badge variant={stateVariant(i.bill.state)} className="whitespace-normal sm:whitespace-nowrap">{t(stateLabel(i.bill.state))}</Badge>
                        {/* وسببُ المنع يُقال في الصفّ — كما كان */}
                        {i.approval_status === PENDING && i.match_status === BLOCKED && (
                            <span className="text-[11px] text-[#b91c1c] max-sm:max-w-[7rem]">{i.match_notes[0]}</span>
                        )}
                    </div>
                ) : null,
        },
        {
            key: 'bill_nature',
            className: 'hidden sm:table-cell',
            header: 'الطبيعة والفرع',
            cell: (i) => (
                <div className="text-[12px]">
                    <span className="block font-medium text-[#111]">{natureLabel(i.bill?.nature) ? t(natureLabel(i.bill?.nature)!) : '—'}</span>
                    <span className="block text-[#6b7280]">{i.bill?.branch ?? '—'}</span>
                </div>
            ),
        },
        {
            key: 'bill_account',
            className: 'hidden sm:table-cell',
            header: 'الحساب المالي',
            cell: (i) => <span className="text-[12px] text-[#4b4b4b]">{i.bill?.account ?? '—'}</span>,
        },
        {
            key: 'bill_paid',
            header: 'المدفوع',
            align: 'end',
            className: 'hidden sm:table-cell',
            cell: (i) => <span className="tabular-nums text-[#047857]">{(i.bill?.paid ?? 0) > 0 ? m(i.bill!.paid) : '—'}</span>,
        },
        {
            key: 'bill_dates',
            className: 'hidden sm:table-cell',
            header: 'الاعتماد والسداد',
            cell: (i) => (
                <div className="text-[12px] text-[#6b7280]" dir="ltr">
                    <span className="block">{i.bill?.approved_at ?? '—'}</span>
                    <span className="block">{i.bill?.last_paid_at ?? '—'}</span>
                </div>
            ),
        },
        {
            key: 'bill_settlement',
            className: 'hidden sm:table-cell',
            header: 'التسوية',
            cell: (i) =>
                i.bill?.settlement ? (
                    <SmartLink
                        routeName="admin.purchases.settlements.show"
                        href={route('admin.purchases.settlements.show', i.bill.settlement.id)}
                        className="block min-w-[12rem] text-[12px] font-medium text-[#6d28d9] hover:underline"
                    >
                        {t('عرض التسوية الشهرية — :month', { month: monthLabel(i.bill.settlement.month, locale) })}
                    </SmartLink>
                ) : (
                    <span className="text-[#9ca3af]">—</span>
                ),
        },
    ];
}

/**
 * أزرارُ صفّ السند — أربعةٌ لكلٍّ شرطُه.
 *
 * ═══ ولماذا أُفردت ═══
 *
 * لأنّ الخطأ هنا لا يُرى في اختبارات الخادم: زرٌّ يُرسم لمن يردّه الخادمُ
 * عند ضغطه يمرّ من كلّ اختبارٍ يسأل الخادم. وكان «حذف» يُرسم على سندٍ
 * معتمَد — والخادمُ يردّه بـ«سندٌ معتمَد لا يُحذف»، فيظنّ التاجرُ العطبَ
 * في النظام ويعيد المحاولة.
 *
 * وشرطُ كلّ زرٍّ هنا مرآةٌ لشرط الخادم:
 *
 *   مراجعة → ينتظر الاعتماد، ولمن يعتمد أو يرفض
 *   سداد   → معتمَدٌ وعليه باقٍ، ولمن يسدّد
 *   إلغاء  → معتمَدٌ ولم يُدفع منه شيء، ولمن يعتمد (`SupplierInvoices::cancel`)
 *   حذف    → غيرُ معتمَدٍ ولم يُدفع منه شيء، ولمن يكتب
 *
 * والإلغاءُ والحذفُ لا يجتمعان أبدًا: أحدهما لما قبل التوقيع والآخر لما بعده.
 */
export function InvoiceRowActions({
    invoice,
    may,
    onReview,
    onPay,
    onCancel,
    onDelete,
}: {
    invoice: Invoice;
    may: { approve: boolean; reject: boolean; create: boolean; pay: boolean };
    onReview: () => void;
    onPay: () => void;
    onCancel: () => void;
    onDelete: () => void;
}) {
    const t = useTranslate();
    const approved = invoice.approval_status === APPROVED;
    const untouched = invoice.paid === 0;

    return (
        <div className="flex items-center justify-end gap-1">
            {/* والقرارُ قبل السداد: لا يُسدَّد ما لم يُعتمد */}
            {(may.approve || may.reject) && invoice.approval_status === PENDING && (
                <Button variant="ghost" size="sm" onClick={onReview}>
                    <Check />
                    {t('مراجعة')}
                </Button>
            )}

            {may.pay && approved && invoice.outstanding > 0 && (
                <Button variant="ghost" size="sm" onClick={onPay}>
                    <Wallet />
                    {t('سداد')}
                </Button>
            )}

            {/*
                والمعتمَدُ يُلغى بعكس قيده لا يُحذف — والمسارُ كان قائمًا بلا
                مقبض. ولا يُعرض على سندٍ سُدّد منه شيء: عكسُ الذمّة وحدها
                يترك قيدَ السداد يتيمًا، ونقدًا خرج مقابل دَينٍ لا وجود له.
            */}
            {may.approve && approved && untouched && (
                <Button variant="ghost" size="sm" className="text-[#b45309]" onClick={onCancel}>
                    <Undo2 />
                    {t('إلغاء')}
                </Button>
            )}

            {/*
                والحذفُ لما لم يبلغ الدفترَ وحده. كان يُرسم على المعتمَد أيضًا
                والخادمُ يردّه — بابٌ يُعرض ولا يُفتح أسوأ من بابٍ لا يُعرض.

                ثمّ كان يُرسم على الملغى: حالُه ليست «معتمد» ولا سُدّد منه شيء،
                فيمرّ الشرطان — وقيدُه وقيدُ عكسِه في الدفتر. فصار يُسأل الخادمُ
                عن الواقعة (`can_delete`) لا تُشتقّ في الشاشة من الاسم.

                و`!approved` باقيةٌ إلى جانبها لا تكرارًا لها: بها وحدها يستحيل
                أن يجتمع «إلغاء» و«حذف» على صفٍّ واحد مهما قيل للخانة — وهما
                نقيضان، أحدُهما لما قبل التوقيع والآخر لما بعده.
            */}
            {may.create && !approved && invoice.can_delete && (
                <Button variant="ghost" size="sm" className="text-[#b91c1c]" aria-label={t('حذف')} onClick={onDelete}>
                    <Trash2 />
                </Button>
            )}
        </div>
    );
}
