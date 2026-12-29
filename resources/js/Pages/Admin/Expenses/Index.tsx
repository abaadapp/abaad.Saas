import { useEffect, useState } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import { attemptDone, attemptKey, attemptScope } from '@/lib/collection-attempt';
import { AlertTriangle, Check, CheckCircle2, FolderOpen, GitBranch, Paperclip, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import SectionTabs, { FINANCE_TABS } from '@/Components/SectionTabs';
import Tabs from '@/Components/Tabs';
import ExportMenu from '@/Components/ExportMenu';
import PeriodControls, { withPeriod, type PeriodState } from '@/Components/PeriodControls';
import DataTable, { type Column, type Filter, type ServerPagination } from '@/Components/DataTable';
import RowActions from '@/Components/RowActions';
import PeriodCorrection, { EMPTY_CORRECTION, correctionReady, type Correction, type CorrectionValue } from '@/Components/PeriodCorrection';
import Field, { Select } from '@/Components/Field';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { money, number } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import LiveUpdated from '@/Components/LiveUpdated';
import useLiveRefresh from '@/hooks/useLiveRefresh';
import type { PageProps } from '@/types';
import SupplierPurchases, { type SupplierPurchasesData } from './SupplierPurchases';
import ScopeFields, { EMPTY_SCOPE, scopeMovesTheEntry, scopeReady, type BranchOption, type ExpenseScopeKind, type ScopeValue } from './ScopeFields';

interface ExpenseRow {
    id: number;
    reference: string | null;
    due_date: string | null;
    type: string;
    amount: number;
    status: string;
    /** ورقةُ بوتيكٍ لا يملك الجالسُ سدادَها — الخادمُ يردّه، فلا يُرسم الزرّ */
    payable?: boolean;
    /** راتبُ موظّف (مرآةٌ للمسيرة) — لمن يقرأ الرواتب وحده؛ يُصرف من شاشة الرواتب لا من هنا */
    payroll?: {
        employee: string | null;
        period: string | null;
        expected: boolean;
        run_id: number | null;
        run_number: string | null;
        run_status: string | null;
        basic: number;
        allowances: number;
        deductions: number;
        net: number;
        paid: number;
        remaining: number;
        pay_url: string | null;
    } | null;
    /** أُلغي تحصيلُ بعض ورقة البوتيك: ما يبقى معلَّقًا وما يخرج الآن (`BoutiqueHolds`) */
    hold?: { held: number; now: number } | null;
    /** طريقةُ الدفع كما كُتبت — يفتح بها سؤالُ «تسجيل السداد» */
    method: string | null;
    attachment: string | null;
    attachment_name: string | null;
    description: string | null;
    /** لمن يُحسب في ربح الفروع — انظر `ExpenseScope` */
    scope: ExpenseScopeKind;
    branch_id: number | null;
    branch: string | null;
    allocations: { branch_id: number; branch: string | null; amount: number }[];
    /** هل يعبر تصحيحُه حدَّ شهر؟ — انظر `BooksPeriod::describe` */
    correction: Correction;
}

interface ExpenseType {
    id: number;
    name: string;
    description: string | null;
    /** الحساب الذي يُرحَّل إليه — فارغًا يعني «يُقرأ من الاسم» */
    account_key: string | null;
    count: number;
    total: number;
}

interface Props {
    expenses: ExpenseRow[];
    pagination: ServerPagination;
    types: ExpenseType[];
    /** الحسابات التي يجوز الربط بها — مصدرها الخادم، وهو نفسه ما يقبله التحقّق */
    accountOptions: { key: string; label: string }[];
    filters: Record<string, string | null>;
    /** أعمدة يرتّبها الخادم — مصدرها `Sort::keys` في المتحكّم */
    sorts: string[];
    totalAmount: number;
    totalCount: number;
    unpaidAmount: number;
    unpaidCount: number;
    dueSoonCount: number;
    overdueCount: number;
    /** الشهر المعروض (Y-m) — فارغًا يعني كل الشهور */
    month: string;
    /** الفترةُ (`ListFilters::expensePeriod`) — شهرٌ أو نطاقُ أشهرٍ أو سنةٌ أو فترةٌ أو الكلّ */
    period?: PeriodState;
    /** مجموع الشهر المعروض — يُحسب على الشهر كلّه لا على صفحته */
    monthTotal: number | null;
    monthUnpaid: number | null;
    /** رواتبُ الشهر — منفصلةً عن المجاميع، لمن يقرأ الرواتب وحده */
    payrollSummary?: { count: number; due: number; paid: number; remaining: number; open?: number } | null;
    monthCount: number | null;
    /** الشهور التي فيها مصروفٌ فعلًا — أحدثها أوّلًا */
    months: string[];
    today: string;
    /** مفتاح «المصروف المقدَّم» — يُظهر حقلَ عدد الأشهر */
    prepaidOn?: boolean;
    /** بنوكُ المتجر — تُرسَل بمفتاح «اختيار البنك» فقط؛ null = الأساسيّ كما كان */
    bankChoice?: { value: string; label: string }[] | null;
    /** فروعُ المتجر — خياراتُ «فرع محدد» و«موزع على عدة فروع» */
    branches: BranchOption[];
    /** مشترياتُ الموردين — لمتجر سعود وحده (`SaudPurchases`)؛ وغيرُه لا تصله فتبقى الشاشة كما كانت */
    supplierPurchases?: SupplierPurchasesData;
    /** السنداتُ المشتبه بتغطية المصروف لها — تصل مرّةً بعد تنبيهٍ لم يُقرَّ، لمتجرٍ اختار طريقتَه */
    overlapSuspects?: OverlapSuspects;
    locale?: string;
}

interface OverlapSuspects {
    message: string;
    reason: string;
    /** مطابقةٌ تامّة: لا تمضي إلّا بصلاحيةٍ وسببٍ مكتوب */
    strict?: boolean;
    invoices: { id: number; reference: string; supplier: string | null; issued_at: string | null; total: number; remaining: number; url: string }[];
}

export default function ExpensesIndex() {
    const { expenses, pagination, types, accountOptions, filters, sorts, totalAmount, totalCount, unpaidAmount, unpaidCount,
        dueSoonCount, overdueCount, month, monthTotal, monthUnpaid, payrollSummary, monthCount, months, today, prepaidOn, bankChoice, branches, period, context, auth, supplierPurchases, overlapSuspects, locale } =
        usePage<PageProps<Props>>().props;
    // التحديثُ الحيّ: الخصائصُ المسمّاة وحدها تُعاد — وتُرجأ الدورةُ ما دامت نافذةٌ مفتوحة
    const { updatedAt, refreshing } = useLiveRefresh({
        // ومعها الشهرُ واليومُ والمرشّحات: عند انتقال الشهر يتبدّل العنوانُ والتاريخ مع الأرقام لا الأرقامُ وحدها
        only: ['expenses', 'pagination', 'totalAmount', 'totalCount', 'unpaidAmount', 'unpaidCount', 'dueSoonCount', 'overdueCount', 'monthTotal', 'monthUnpaid', 'monthCount', 'payrollSummary', 'period', 'supplierPurchases', 'overlapSuspects', 'month', 'months', 'today', 'filters'],
        interval: 20000,
        boundary: period?.next_boundary ?? null,
    });
    const t = useTranslate();
    // حذفُ المصروف فعلٌ باسمه — كما يقبله الخادم (`may:expense.delete`)
    const mayDelete = (auth?.mayActions ?? []).includes('expense.delete');
    const currency = context!.currency;
    const m = (v: number) => money(v, currency);

    const [tab, setTab] = useState<'expenses' | 'types'>(filters.tab === 'types' ? 'types' : 'expenses');
    const [addingExpense, setAddingExpense] = useState(false);
    const [addingType, setAddingType] = useState(false);

    const expense = useForm<{
        type: string;
        amount: string;
        description: string;
        spent_at: string;
        due_date: string;
        prepaid_months: string;
        method: string;
        bank_account_id?: string;
        status: string;
        attachment: File | null;
    } & ScopeValue>({
        type: '',
        amount: '',
        description: '',
        spent_at: today,
        due_date: '',
        prepaid_months: '',
        method: 'نقدي',
        status: 'مدفوع',
        attachment: null,
        // للنشاط كلِّه افتراضًا — لا يتبع فرعَ الجلسة: إيجارُ المتجر لا يصير مصروفَ فرع الكاشير
        ...EMPTY_SCOPE,
    });

    /** المصروفُ الذي يُعاد نطاقُه — ونموذجُه وحده: لا مبلغَ فيه ولا تاريخ */
    const [scoping, setScoping] = useState<ExpenseRow | null>(null);
    const scopeForm = useForm<ScopeValue & CorrectionValue>({ ...EMPTY_SCOPE, ...EMPTY_CORRECTION });

    const openScope = (row: ExpenseRow) => {
        scopeForm.setData({
            scope: row.scope,
            branch_id: row.branch_id ? String(row.branch_id) : '',
            allocations: row.allocations.map((a) => ({ branch_id: String(a.branch_id), amount: String(a.amount) })),
            ...EMPTY_CORRECTION,
        });
        scopeForm.clearErrors();
        setScoping(row);
    };

    /*
     * حذفُ مصروفٍ قيدُه من شهرٍ آخر — يُسأل قبله أين يُسجَّل عكسُه ولماذا.
     * وما كان في الشهر الجاري يُحذف بتأكيد «حذف» العاديّ كما كان.
     */
    const [deleting, setDeleting] = useState<ExpenseRow | null>(null);
    const deleteForm = useForm<CorrectionValue>(EMPTY_CORRECTION);

    const openDelete = (row: ExpenseRow) => {
        deleteForm.setData(EMPTY_CORRECTION);
        deleteForm.clearErrors();
        setDeleting(row);
    };

    const submitDelete = (e: React.FormEvent) => {
        e.preventDefault();
        if (!deleting) return;
        deleteForm.delete(route('admin.expenses.destroy', deleting.id), {
            preserveScroll: true,
            onSuccess: () => setDeleting(null),
        });
    };

    /*
     * تسجيلُ سدادِ مصروفٍ غير مدفوع — ويُسأل من أين خرج المال.
     *
     * كان الزرُّ يرسل طلبًا فارغًا فيبقى ما كُتب، وورقةُ البوتيك تُكتب «نقدي»:
     * تسويةٌ حُوّلت من البنك تُقيَّد من الصندوق. والسؤالُ يفتح على ما كُتب.
     */
    const [paying, setPaying] = useState<ExpenseRow | null>(null);
    const payForm = useForm<{ method: string; bank_account_id?: string }>({ method: PAY_METHODS[0].value });

    const openPay = (row: ExpenseRow) => {
        payForm.setData('method', payMethodFor(row.method));
        payForm.clearErrors();
        setPaying(row);
    };

    const submitPay = (e: React.FormEvent) => {
        e.preventDefault();
        if (!paying) return;
        payForm.post(route('admin.expenses.paid', paying.id), {
            preserveScroll: true,
            onSuccess: () => setPaying(null),
        });
    };

    const submitScope = (e: React.FormEvent) => {
        e.preventDefault();
        if (!scoping) return;
        scopeForm.put(route('admin.expenses.scope', scoping.id), {
            preserveScroll: true,
            onSuccess: () => setScoping(null),
        });
    };

    const typeForm = useForm({ name: '', description: '', account_key: '' });
    /** النوع الجاري تعديله — وnull يعني «نوعٌ جديد»، والنموذج واحد للحالتين */
    const [editingType, setEditingType] = useState<ExpenseType | null>(null);

    // يومٌ جديدٌ والصفحةُ مفتوحة: تاريخُ المصروف الجديد اليومُ الجديد — إلّا أن يكون المستخدمُ يكتب واحدًا الآن
    useEffect(() => {
        expense.setDefaults('spent_at', today);
        if (!addingExpense) expense.setData('spent_at', today);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [today]);

    // تنبيهُ التكرار: يصل الخادمُ بالسندات المشتبه بها فيُفتح الحوار — والإصرارُ يعيد الإرسالَ بالإقرار وبالملفّ نفسِه
    const [overlapOpen, setOverlapOpen] = useState(false);
    const [overlapShown, setOverlapShown] = useState(false);
    const [overlapReason, setOverlapReason] = useState('');
    useEffect(() => {
        if (overlapSuspects) {
            setOverlapOpen(true);
            setOverlapShown(false);
        }
    }, [overlapSuspects]);

    const sendExpense = (acknowledge: boolean) => {
        // مفتاحُ المحاولة يُرسل خفيًّا ويبقى حتّى يُرى النجاح — فالضغطةُ الثانية وإعادةُ الإرسال بعد انقطاعٍ لا تكتبان مصروفًا ثانيًا،
        // ومصروفٌ جديدٌ بعد النجاح (ولو بالبيانات نفسِها) يحمل مفتاحًا جديدًا فيُكتب. والإصرارُ بعد تنبيه التكرار يحمل المفتاحَ نفسَه:
        // حقلا الإقرار خارج بصمته (هنا وفي الخادم)، والتنبيهُ المرفوض لم يكتب شيئًا فلم يحجز المفتاح
        const { attachment, allocations, ...fields } = expense.data;
        const scope = attemptScope(auth?.user?.businessId, auth?.user?.id, 'expense-create');
        const requestKey = attemptKey(scope, { ...fields, allocations: JSON.stringify(allocations), attachment: attachment ? `${attachment.name}:${attachment.size}` : null });
        expense.transform((d) => ({ ...d, request_key: requestKey, ...(acknowledge ? { acknowledge_overlap: 1, overlap_reason: overlapReason } : {}) }));
        expense.post(route('admin.expenses.store'), {
            forceFormData: true,
            onSuccess: () => {
                expense.reset();
                setAddingExpense(false);
                setOverlapOpen(false);
                setOverlapReason('');
                attemptDone(scope);
            },
            onFinish: () => expense.transform((d) => d),
        });
    };

    const submitExpense = (e: React.FormEvent) => {
        e.preventDefault();
        sendExpense(false);
    };

    const submitType = (e: React.FormEvent) => {
        e.preventDefault();
        const done = () => {
            typeForm.reset();
            setAddingType(false);
            setEditingType(null);
        };

        if (editingType) {
            typeForm.put(route('admin.expenseTypes.update', editingType.id), { onSuccess: done });
        } else {
            typeForm.post(route('admin.expenseTypes.store'), { onSuccess: done });
        }
    };

    const openType = (x: ExpenseType | null) => {
        setEditingType(x);
        typeForm.setData({
            name: x?.name ?? '',
            description: x?.description ?? '',
            account_key: x?.account_key ?? '',
        });
        typeForm.clearErrors();
        setAddingType(true);
    };

    const typeOptions = types.map((x) => ({ label: x.name, value: x.name }));

    const expenseColumns: Column<ExpenseRow>[] = [
        {
            key: 'reference',
            header: 'الرقم المرجعي',
            cell: (e) => <span className="font-mono font-medium text-[#111]">{e.reference || '—'}</span>,
        },
        {
            key: 'due_date',
            header: 'تاريخ الإستحقاق',
            cell: (e) => <span dir="ltr" className="text-[#6b7280]">{e.due_date || '—'}</span>,
        },
        { key: 'type', header: 'أنواع المصروفات', cell: (e) => <Badge variant="primary">{e.type}</Badge> },
        {
            key: 'scope',
            header: 'نطاق المصروف',
            cell: (e) => (
                <span className="text-[12.5px] text-[#4b4b4b]">
                    {e.scope === 'branch'
                        ? e.branch
                        : e.scope === 'split'
                          ? `${t('موزع على عدة فروع')} (${e.allocations.length})`
                          : t('النشاط بالكامل')}
                </span>
            ),
        },
        {
            key: 'amount',
            header: 'المبلغ',
            align: 'end',
            cell: (e) => <span className="tabular-nums font-semibold">{m(e.amount)}</span>,
        },
        { key: 'status', header: 'الحالة', cell: (e) => <Badge status={e.status}>{t(e.status)}</Badge> },
        {
            key: 'attachment',
            header: 'المرفق',
            cell: (e) =>
                e.attachment ? (
                    <a
                        href={e.attachment}
                        target="_blank"
                        rel="noreferrer"
                        title={e.attachment_name ?? ''}
                        className="inline-flex items-center gap-1.5 text-sm text-[#4b4b4b] hover:underline"
                    >
                        <Paperclip className="size-4 text-[#9ca3af]" />
                        {t('عرض')}
                    </a>
                ) : (
                    <span className="text-[#d1d5db]">—</span>
                ),
        },
        {
            key: 'description',
            header: 'ملاحظات',
            cell: (e) =>
                e.payroll ? (
                    <div className="text-xs leading-5 text-[#4b4b4b]">
                        <div>{e.description}</div>
                        <div>
                            {t('الأساسي')} {m(e.payroll.basic)} + {t('البدلات')} {m(e.payroll.allowances)} − {t('الخصومات')} {m(e.payroll.deductions)} = {t('الصافي')}{' '}
                            <span className="font-semibold">{m(e.payroll.net)}</span>
                        </div>
                        <div>
                            {t('المدفوع')} {m(e.payroll.paid)} — {t('المتبقي')} <span className="font-semibold text-[#b45309]">{m(e.payroll.remaining)}</span>
                            {e.payroll.pay_url && (
                                <>
                                    {' — '}
                                    <a href={e.payroll.pay_url} className="text-[var(--primary,#1d4ed8)] hover:underline">
                                        {t('صرف الرواتب')}
                                    </a>
                                </>
                            )}
                        </div>
                    </div>
                ) : (
                    e.description || '—'
                ),
        },
        {
            key: 'actions',
            header: '',
            align: 'end',
            cell: (e) => (
                <RowActions
                    destroy={e.correction.crosses || !mayDelete ? undefined : { url: route('admin.expenses.destroy', e.id), message: 'حذف هذا المصروف؟' }}
                    extra={[
                        ...(e.correction.crosses && mayDelete
                            ? [{ label: 'حذف…', icon: <Trash2 className="size-4" />, danger: true, onSelect: () => openDelete(e) }]
                            : []),
                        {
                            label: 'نطاق المصروف',
                            icon: <GitBranch className="size-4" />,
                            onSelect: () => openScope(e),
                        },
                        ...(e.status === 'مدفوع' || e.payable === false
                            ? []
                            : [
                                  {
                                      // لحظة خروج المال هي لحظة قيده في الدفتر
                                      label: 'تسجيل السداد',
                                      icon: <CheckCircle2 className="size-4" />,
                                      onSelect: () => openPay(e),
                                  },
                              ]),
                    ]}
                />
            ),
        },
    ];

    const expenseFilters: Filter<ExpenseRow>[] = [
        { label: 'كل الأنواع', param: 'type', options: typeOptions },
        {
            label: 'كل الحالات',
            asTabs: true,
            param: 'status',
            options: [
                { label: 'مدفوع', value: 'مدفوع' },
                { label: 'غير مدفوع', value: 'غير مدفوع' },
            ],
        },
    ];

    const typeColumns: Column<ExpenseType>[] = [
        { key: 'name', header: 'الاسم', sortable: true, value: (x) => x.name },
        { key: 'description', header: 'الوصف', cell: (x) => x.description || '—' },
        {
            key: 'account',
            header: 'يُرحَّل إلى',
            /*
             * الحساب يُعرض في القائمة لا في نافذةٍ تُفتح.
             *
             * التاجر يفتح هذه الشاشة ليعرف أين تذهب مصروفاتُه؛ وعمودٌ يقول
             * «مصروفات أخرى» في سبعة أسطر يجيبه من نظرةٍ واحدة.
             */
            cell: (x) => {
                const chosen = accountOptions.find((a) => a.key === x.account_key);

                return chosen ? (
                    <span className="text-[#4b4b4b]">{t(chosen.label)}</span>
                ) : (
                    <span className="text-[#9ca3af]">{t('مصروفات أخرى')}</span>
                );
            },
        },
        {
            key: 'count',
            header: 'الاستخدام',
            cell: (x) => (
                <span className="text-[#4b4b4b]">
                    {number(x.count)} {t('مصروف')}
                    {x.total > 0 && <span className="text-[#9ca3af]"> — {m(x.total)}</span>}
                </span>
            ),
        },
        {
            key: 'actions',
            header: '',
            align: 'end',
            cell: (x) => (
                <RowActions
                    extra={[{ label: 'تعديل', icon: <Pencil className="size-4" />, onSelect: () => openType(x) }]}
                    destroy={{
                        url: route('admin.expenseTypes.destroy', x.id),
                        message: `حذف نوع «${x.name}»؟ لن تتأثر المصروفات المسجّلة سابقًا.`,
                    }}
                />
            ),
        },
    ];

    return (
        <AdminLayout title="مصاريف شهرية">
            <PageHeader
                title="مصاريف شهرية"
                subtitle={t('المصروفات المسجلة من هذه الشاشة في الشهر المعروض — وأنواعها')}
                actions={
                    <>
                        {/*
                            الشهر يُختار هنا لا في شريط التصفية: هو محور الشاشة
                            كلّها — العنوان والمجاميع والقائمة تتبعه، لا عمودٌ
                            من أعمدة الترشيح.
                        */}
                        <Select
                            value={month}
                            aria-label={t('الشهر')}
                            className="w-40"
                            // ولنطاقٍ أو سنةٍ اسمُهما — لا «كل الشهور» وهما أضيق منه
                            placeholder={period && period.kind !== 'all' && !month ? period.label : 'كل الشهور'}
                            onChange={(e) =>
                                router.get(
                                    route('admin.expenses.index'),
                                    // والشهرُ يمحو فترةً قبله — نطاقًا أو سنة — لا يتنازعان الرابط
                                    withPeriod(filters, { month: e.target.value || 'all' }),
                                    { preserveState: true, preserveScroll: true, replace: true },
                                )
                            }
                            options={months.map((x) => ({ value: x, label: x }))}
                        />
                        <Button onClick={() => setAddingExpense(true)}>
                            <Plus />
                            {t('مصروف جديد')}
                        </Button>
                    </>
                }
            />

            <SectionTabs tabs={FINANCE_TABS} current="admin.expenses.index" />

            {/* وما وراء الشهر: نطاقُ أشهرٍ أو سنةٌ أو فترةٌ مخصّصة — والملفُّ يتبعها */}
            {period && <PeriodControls period={period} params={filters} />}
            <LiveUpdated at={updatedAt} refreshing={refreshing} className="mb-3" />

            {/*
                ما يستحقّ يُرى قبل أن يفوت لا بعده — والفائت أوّلًا.
                ولا يظهر الشريط حين لا يكون له ما يقوله.
            */}
            {(overdueCount > 0 || dueSoonCount > 0) && (
                <button
                    type="button"
                    onClick={() => router.get(route('admin.expenses.index'), { status: 'غير مدفوع' }, {
                        preserveScroll: true,
                        preserveState: true,
                    })}
                    className={cn(
                        'mb-4 flex w-full items-center gap-2 rounded-[12px] border px-4 py-3 text-start text-[13px] transition-colors',
                        overdueCount > 0
                            ? 'border-[#fecaca] bg-[#fef2f2] text-[#b91c1c] hover:bg-[#fee2e2]'
                            : 'border-[#fde68a] bg-[#fffbeb] text-[#b45309] hover:bg-[#fef3c7]',
                    )}
                >
                    <AlertTriangle className="size-4 shrink-0" />
                    <span className="font-medium">
                        {overdueCount > 0
                            ? t(':n فاتورة تجاوزت استحقاقها', { n: String(overdueCount) })
                            : t(':n فاتورة تستحقّ خلال أسبوع', { n: String(dueSoonCount) })}
                    </span>
                    <span className="flex-1" />
                    <span className="text-[12px] underline">{t('عرضها')}</span>
                </button>
            )}

            {/* تبويبات داخل الصفحة: تبدّل جزءًا منها ولا تنقل إلى مسار.
                وشكلها شكل شريط القسم فوقها — يفصل بينهما التباعد لا اختلاف
                الشريط، منذ صار للنظام شكل تبويبٍ واحد. */}
            <Tabs
                tabs={[
                    { key: 'expenses', label: 'المصروفات المسجلة' },
                    { key: 'types', label: 'أنواع المصروفات' },
                ]}
                current={tab}
                onChange={(k) => setTab(k as 'expenses' | 'types')}
            />

            {tab === 'expenses' ? (
                expenses.length === 0 && !filters.q && !filters.type && !filters.status && !month && (!period || period.kind === 'all') ? (
                    <Card className="px-5 py-16 text-center">
                        <FolderOpen className="mx-auto size-8 text-[#d1d5db]" />
                        <p className="mt-3 font-medium text-[#111]">{t('لا توجد مصروفات')}</p>
                        <p className="mt-1 text-[13px] text-[#9ca3af]">{t('أنشئ أول مصروف')}</p>
                        <Button className="mt-5" onClick={() => setAddingExpense(true)}>
                            <Plus />
                            {t('مصروف جديد')}
                        </Button>
                    </Card>
                ) : (
                    <Card className="overflow-hidden">
                        <DataTable
                            rows={expenses}
                            columns={expenseColumns}
                            rowKey={(e) => e.id}
                            searchPlaceholder="البحث بالمرجع"
                            searchable={() => ''}
                            filters={expenseFilters}
                            empty="لا توجد مصروفات"
                            server={{ pagination, params: filters, sorts }}
                            toolbar={
                                <ExportMenu
                                    xlsx={route('admin.expenses.xlsx')}
                                    pdf={route('admin.expenses.exportPdf')}
                                    csv={route('admin.export.expenses')}
                                />
                            }
                        />
                        {/*
                            مجموع الشهر أوّلًا ومجموع العمر بعده.
                            السؤال المطروح على شاشةٍ شهرية هو «كم أنفقتُ هذا
                            الشهر؟» — ورقمُ العمر كلّه يجيب سؤالًا آخر، فيبقى
                            معروضًا ولا يتصدّر.
                        */}
                        {month && monthTotal !== null && (
                            <div className="border-t border-[var(--ui-border,#e8e8e8)] bg-[#fafafa] px-4 py-3 text-sm text-[#374151]">
                                <span className="font-medium">{month}</span> — {t('إجمالي المصروفات المسجلة والمدفوعة')}:{' '}
                                <span className="font-semibold text-[#111]">{m(monthTotal)}</span>
                                {(monthUnpaid ?? 0) > 0 && (
                                    <>
                                        {' — '}
                                        {t('مستحقّ عليك')}:{' '}
                                        <span className="font-semibold text-[#b45309]">{m(monthUnpaid ?? 0)}</span>
                                    </>
                                )}
                                <span className="text-[#9ca3af]"> ({number(monthCount ?? 0)})</span>
                            </div>
                        )}
                        {month && supplierPurchases?.mode && supplierPurchases.totals.stock && supplierPurchases.totals.stock.count > 0 && (
                            <div data-testid="month-stock-purchases" className="border-t border-[var(--ui-border,#e8e8e8)] bg-[#fafafa] px-4 py-3 text-sm text-[#374151]">
                                {t('مشتريات مخزونية (لا تدخل الربح حتى البيع)')} ({number(supplierPurchases.totals.stock.count)}) — {t('الإجمالي')}:{' '}
                                <span className="font-semibold">{m(supplierPurchases.totals.stock.total)}</span> — {t('المدفوع')}:{' '}
                                <span className="font-semibold">{m(supplierPurchases.totals.stock.paid)}</span> — {t('المتبقّي')}:{' '}
                                <span className="font-semibold text-[#b45309]">{m(supplierPurchases.totals.stock.outstanding)}</span>
                                <span className="text-[#9ca3af]"> — {t('خارج الإجماليات أعلاه: ثمنها مخزونٌ يصير تكلفةً عند البيع')}</span>
                            </div>
                        )}
                        {month && payrollSummary && payrollSummary.count > 0 && (
                            <div className="border-t border-[var(--ui-border,#e8e8e8)] bg-[#fafafa] px-4 py-3 text-sm text-[#374151]">
                                {t('رواتب الموظفين')} ({number(payrollSummary.count)}) — {t('المستحق')}:{' '}
                                <span className="font-semibold">{m(payrollSummary.due)}</span> — {t('المدفوع')}:{' '}
                                <span className="font-semibold">{m(payrollSummary.paid)}</span> — {t('المتبقي')}:{' '}
                                <span className="font-semibold text-[#b45309]">{m(payrollSummary.remaining)}</span>
                                <span className="text-[#9ca3af]"> — {t('داخل المجاميع أعلاه للعرض؛ والربح والقيود من المسيرة المعتمدة مرة واحدة')}</span>
                            </div>
                        )}
                        <div className="border-t border-[var(--ui-border,#e8e8e8)] px-4 py-3 text-sm text-[#6b7280]">
                            {t('كل الشهور')}: {number(totalCount)} — {t('إجمالي المصروفات المسجلة والمدفوعة')}:{' '}
                            <span className="font-semibold text-[#111]">{m(totalAmount)}</span>
                            {/* المستحقّ لا يُجمع مع المدفوع: الأول التزامٌ عليك والثاني نقدٌ خرج */}
                            {unpaidCount > 0 && (
                                <>
                                    {' — '}
                                    {t('مستحقّ عليك')}:{' '}
                                    <span className="font-semibold text-[#b45309]">{m(unpaidAmount)}</span>
                                    <span className="text-[#9ca3af]"> ({number(unpaidCount)})</span>
                                </>
                            )}
                        </div>
                        {/*
                            وهذا سجلُّ الشاشة لا مصروفاتُ النشاط كلُّها: الرواتبُ والإهلاكُ
                            تُرحَّل إلى الدفتر من بابها، ولا صفَّ لها هنا. فيُقال أين تُقرأ
                            جملتُها — لا يُظنّ مجموعُ الجدول «كلَّ ما أنفقتُه».
                        */}
                        <p className="border-t border-[var(--ui-border,#e8e8e8)] px-4 py-2.5 text-[12px] text-[#9ca3af]" data-testid="expenses-ledger-note">
                            {t('هذا مجموع ما سُجّل من هذه الشاشة. الرواتب والإهلاك تدخل في «المصروفات التشغيلية» في لوحة التحكم والتقارير.')}
                        </p>
                    </Card>
                )
            ) : types.length === 0 ? (
                <Card className="px-5 py-16 text-center">
                    <Tags className="mx-auto size-8 text-[#d1d5db]" />
                    <p className="mt-3 font-medium text-[#111]">{t('لا توجد أنواع')}</p>
                    <p className="mt-1 text-[13px] text-[#9ca3af]">{t('أضف أول نوع مصروف')}</p>
                    <Button className="mt-5" onClick={() => openType(null)}>
                        <Plus />
                        {t('إضافة نوع')}
                    </Button>
                </Card>
            ) : (
                <Card className="overflow-hidden">
                    <DataTable
                        rows={types}
                        columns={typeColumns}
                        rowKey={(x) => x.id}
                        searchPlaceholder="بحث"
                        searchable={(x) => `${x.name} ${x.description ?? ''}`}
                        empty="لا توجد أنواع"
                        toolbar={
                            <Button onClick={() => openType(null)}>
                                <Plus />
                                {t('إضافة نوع')}
                            </Button>
                        }
                    />
                    <div className="border-t border-[var(--ui-border,#e8e8e8)] px-4 py-3 text-sm text-[#6b7280]">
                        {t('أنواع المصروفات')}: {number(types.length)}
                    </div>
                </Card>
            )}

            {tab === 'expenses' && supplierPurchases && <SupplierPurchases data={supplierPurchases} currency={currency} locale={locale} />}

            {/* تنبيهُ التكرار: غيرُ مانع — اعرضها أو سجّل رغم ذلك */}
            <Dialog open={overlapOpen && !!overlapSuspects} onOpenChange={setOverlapOpen}>
                <DialogContent className="max-w-lg" data-testid="overlap-dialog">
                    <DialogHeader>
                        <DialogTitle>{t('قد يكون هذا المصروف مكررًا')}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-3 px-5 pb-5 text-sm">
                        <p className="flex items-start gap-2 text-[#92400e]">
                            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                            {t(overlapSuspects?.message ?? '')}
                        </p>
                        <p className="text-[#374151]">
                            {t(':n سند', { n: overlapSuspects?.invoices.length ?? 0 })}
                        </p>
                        {overlapShown && (
                            <ul className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-[#e5e7eb] p-2" data-testid="overlap-list">
                                {overlapSuspects?.invoices.map((i) => (
                                    <li key={i.id} className="flex items-center justify-between gap-2">
                                        <a href={i.url} className="font-mono text-[12px] text-[#2563eb] hover:underline">
                                            {i.reference}
                                        </a>
                                        <span>{i.supplier ?? '—'}</span>
                                        <span className="tabular-nums">{m(i.total)}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                        <Field label={overlapSuspects?.strict ? 'سبب المتابعة' : 'سبب التسجيل رغم التنبيه (اختياري)'} required={overlapSuspects?.strict}>
                            <Input value={overlapReason} onChange={(e) => setOverlapReason(e.target.value)} maxLength={255} />
                        </Field>
                        <div className="flex justify-end gap-2 pt-1">
                            <Button type="button" variant="outline" onClick={() => setOverlapShown(true)}>
                                {t('اعرضها')}
                            </Button>
                            <Button type="button" loading={expense.processing} onClick={() => sendExpense(true)}>
                                {t('سجّل رغم ذلك')}
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* مصروف جديد */}
            <Dialog open={addingExpense} onOpenChange={setAddingExpense}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle>{t('مصروف جديد')}</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={submitExpense} className="space-y-4 px-5 pb-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field label="نوع المصروف" required error={expense.errors.type}>
                                <Select
                                    value={expense.data.type}
                                    onChange={(e) => expense.setData('type', e.target.value)}
                                    options={typeOptions}
                                    placeholder="اختر النوع…"
                                    required
                                />
                            </Field>
                            <Field label={`${t('المبلغ')} (${currency.symbol || currency.code})`} required error={expense.errors.amount}>
                                <Input
                                    type="number"
                                    step="0.001"
                                    dir="ltr"
                                    value={expense.data.amount}
                                    onChange={(e) => expense.setData('amount', e.target.value)}
                                    placeholder="0.000"
                                    required
                                />
                            </Field>
                        </div>

                        <Field label="ملاحظات" error={expense.errors.description}>
                            <Input
                                value={expense.data.description}
                                onChange={(e) => expense.setData('description', e.target.value)}
                                placeholder={t('مثال: إيجار المحل لشهر يوليو')}
                            />
                        </Field>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field label="تاريخ الصرف" required error={expense.errors.spent_at}>
                                <Input
                                    type="date"
                                    value={expense.data.spent_at}
                                    onChange={(e) => expense.setData('spent_at', e.target.value)}
                                    required
                                />
                            </Field>
                            <Field label="طريقة الدفع" error={expense.errors.method}>
                                <Select
                                    value={expense.data.method}
                                    onChange={(e) => expense.setData('method', e.target.value)}
                                    options={PAY_METHODS}
                                />
                            </Field>
                            {bankChoice && bankChoice.length > 1 && expense.data.method !== 'نقدي' && (
                                <Field label="من أي بنك" error={expense.errors.bank_account_id}>
                                    <Select
                                        value={expense.data.bank_account_id ?? ''}
                                        onChange={(e) => expense.setData('bank_account_id', e.target.value)}
                                        options={[{ label: 'البنك الأساسي', value: '' }, ...bankChoice]}
                                    />
                                </Field>
                            )}
                        </div>

                        <ScopeFields
                            value={{ scope: expense.data.scope, branch_id: expense.data.branch_id, allocations: expense.data.allocations }}
                            onChange={(v) => expense.setData((d) => ({ ...d, ...v }))}
                            amount={expense.data.amount}
                            branches={branches}
                            currency={currency}
                            errors={expense.errors as Record<string, string | undefined>}
                        />

                        <Field
                            label="الحالة"
                            hint="«غير مدفوع» التزامٌ عليك لا نقدٌ خرج — لا يُخصم من الربح حتى تسدّده"
                            error={expense.errors.status}
                        >
                            <Select
                                value={expense.data.status}
                                onChange={(e) => expense.setData('status', e.target.value)}
                                options={[
                                    { label: 'مدفوع', value: 'مدفوع' },
                                    { label: 'غير مدفوع', value: 'غير مدفوع' },
                                ]}
                            />
                        </Field>

                        {/* مدفوعٌ مقدّمًا: يغطّي أشهرًا قادمة فيُحرَّر عليها — بمفتاحه ولمصروفٍ مدفوع فقط */}
                        {prepaidOn && expense.data.status === 'مدفوع' && (
                            <Field label="يغطّي عدد أشهر" hint="اختياري — إيجارٌ سنوي مثلًا: 12. يُحمَّل على أشهره بدل شهر الدفع" error={expense.errors.prepaid_months}>
                                <Input
                                    type="number"
                                    min={2}
                                    max={60}
                                    dir="ltr"
                                    value={expense.data.prepaid_months}
                                    onChange={(e) => expense.setData('prepaid_months', e.target.value)}
                                />
                            </Field>
                        )}

                        {/* تاريخ الاستحقاق لا معنى له على فاتورةٍ سُدِّدت */}
                        {expense.data.status !== 'مدفوع' && (
                            <Field label="تاريخ الاستحقاق" error={expense.errors.due_date}>
                                <Input
                                    type="date"
                                    value={expense.data.due_date}
                                    onChange={(e) => expense.setData('due_date', e.target.value)}
                                />
                            </Field>
                        )}

                        <Field
                            label="المرفق"
                            hint="الصيغ المدعومة: JPG، PNG، PDF، WEBP، HEIC — بحد أقصى 10 ميجابايت."
                            error={expense.errors.attachment}
                        >
                            <Input
                                type="file"
                                accept=".jpg,.jpeg,.png,.pdf,.webp,.heic"
                                onChange={(e) => expense.setData('attachment', e.target.files?.[0] ?? null)}
                                className="h-auto py-2 file:me-3 file:rounded-lg file:bg-[#111] file:px-4 file:py-2 file:text-white"
                            />
                        </Field>

                        <div className="flex justify-end gap-2 pt-1">
                            <Button type="button" variant="ghost" onClick={() => setAddingExpense(false)}>
                                {t('إلغاء')}
                            </Button>
                            <Button
                                type="submit"
                                loading={expense.processing}
                                disabled={!scopeReady(expense.data, expense.data.amount)}
                            >
                                <Check />
                                {t('حفظ المصروف')}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            {/* نطاقُ مصروفٍ قائم — لمن يُحسب، لا مبلغُه */}
            <Dialog open={scoping !== null} onOpenChange={(open) => !open && setScoping(null)}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle>
                            {t('نطاق المصروف')} — {scoping?.reference ?? ''}
                        </DialogTitle>
                    </DialogHeader>
                    <form onSubmit={submitScope} className="space-y-4 px-5 pb-5" data-testid="scope-dialog">
                        <p className="text-[12.5px] text-[#6b7280]">
                            {t('يغيّر لمن يُحسب المصروف في ربح الفروع وحده — المبلغ والتاريخ والحالة لا تتغيّر.')}
                        </p>
                        {/*
                         * يُدمَج النطاقُ في النموذج ولا يحلّ محلَّه: النموذجُ يحمل اختيارَ
                         * تصحيح الفترة وسببَه أيضًا، والاستبدالُ كان يُسقطهما فتنهار
                         * الشاشةُ عند أوّل فرعٍ يُختار لمصروفٍ من شهرٍ مضى.
                         */}
                        <ScopeFields
                            value={scopeForm.data}
                            onChange={(v) => scopeForm.setData((d) => ({ ...d, ...v }))}
                            amount={scoping?.amount ?? 0}
                            branches={branches}
                            currency={currency}
                            errors={scopeForm.errors as Record<string, string | undefined>}
                        />
                        {scoping && scopeMovesTheEntry(scoping.branch_id, scopeForm.data) && (
                            <PeriodCorrection
                                correction={scoping.correction}
                                value={scopeForm.data}
                                onChange={(v) => scopeForm.setData({ ...scopeForm.data, ...v })}
                                errors={scopeForm.errors as Record<string, string | undefined>}
                            />
                        )}
                        <div className="flex justify-end gap-2 pt-1">
                            <Button type="button" variant="ghost" onClick={() => setScoping(null)}>
                                {t('إلغاء')}
                            </Button>
                            <Button
                                type="submit"
                                loading={scopeForm.processing}
                                disabled={
                                    !scopeReady(scopeForm.data, scoping?.amount ?? 0) ||
                                    (scoping !== null &&
                                        scopeMovesTheEntry(scoping.branch_id, scopeForm.data) &&
                                        !correctionReady(scoping.correction, scopeForm.data))
                                }
                            >
                                <Check />
                                {t('حفظ النطاق')}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            {/* تسجيلُ السداد — من أين خرج المال */}
            <Dialog open={paying !== null} onOpenChange={(open) => !open && setPaying(null)}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {t('تسجيل السداد')} — {paying?.reference ?? ''}
                        </DialogTitle>
                    </DialogHeader>
                    <form onSubmit={submitPay} className="space-y-4 px-5 pb-5" data-testid="pay-dialog">
                        {paying?.hold && (
                            <p className="rounded-md bg-[#fffbeb] px-3 py-2 text-[13px] leading-6 text-[#92400e]" data-testid="pay-hold">
                                {t('يُسدَّد الآن :now من :amount. ومعلّق :held: أُلغي تحصيل فاتورته، ويبقى للمراجعة في شاشة البوتيك.', {
                                    now: m(paying.hold.now), amount: m(paying.amount), held: m(paying.hold.held),
                                })}
                            </p>
                        )}
                        <PayMethodField
                            value={payForm.data.method}
                            onChange={(v) => payForm.setData('method', v)}
                            error={payForm.errors.method}
                        />
                        {bankChoice && bankChoice.length > 1 && payForm.data.method !== 'نقدي' && (
                            <Field label="من أي بنك" error={payForm.errors.bank_account_id}>
                                <Select
                                    value={payForm.data.bank_account_id ?? ''}
                                    onChange={(e) => payForm.setData('bank_account_id', e.target.value)}
                                    options={[{ label: 'البنك الأساسي', value: '' }, ...bankChoice]}
                                />
                            </Field>
                        )}
                        <div className="flex justify-end gap-2 pt-1">
                            <Button type="button" variant="ghost" onClick={() => setPaying(null)}>
                                {t('إلغاء')}
                            </Button>
                            <Button type="submit" loading={payForm.processing}>
                                <CheckCircle2 />
                                {t('تسجيل السداد')}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            {/* حذفُ مصروفٍ قيدُه من شهرٍ آخر — أين يُسجَّل العكسُ ولماذا */}
            <Dialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle>
                            {t('حذف مصروفٍ من شهرٍ آخر')} — {deleting?.reference ?? ''}
                        </DialogTitle>
                    </DialogHeader>
                    <form onSubmit={submitDelete} className="space-y-4 px-5 pb-5" data-testid="delete-dialog">
                        {deleting && (
                            <PeriodCorrection
                                correction={deleting.correction}
                                value={deleteForm.data}
                                onChange={(v) => deleteForm.setData(v)}
                                errors={deleteForm.errors as Record<string, string | undefined>}
                            />
                        )}
                        <div className="flex justify-end gap-2 pt-1">
                            <Button type="button" variant="ghost" onClick={() => setDeleting(null)}>
                                {t('إلغاء')}
                            </Button>
                            <Button
                                type="submit"
                                variant="danger"
                                loading={deleteForm.processing}
                                disabled={!correctionReady(deleting?.correction, deleteForm.data)}
                            >
                                <Trash2 />
                                {t('حذف')}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            {/* نوع مصروف جديد */}
            <Dialog
                open={addingType}
                onOpenChange={(open) => {
                    setAddingType(open);
                    if (! open) setEditingType(null);
                }}
            >
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>{t(editingType ? 'تعديل نوع مصروف' : 'إضافة نوع مصروف')}</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={submitType} className="space-y-4 px-5 pb-5">
                        <Field label="الاسم" required error={typeForm.errors.name}>
                            <Input
                                value={typeForm.data.name}
                                onChange={(e) => typeForm.setData('name', e.target.value)}
                                placeholder={t('مثال: اشتراكات وبرمجيات')}
                                required
                            />
                        </Field>
                        <Field label="الوصف" error={typeForm.errors.description}>
                            <Input
                                value={typeForm.data.description}
                                onChange={(e) => typeForm.setData('description', e.target.value)}
                                placeholder={t('وصف مختصر للنوع')}
                            />
                        </Field>
                        {/*
                          * إلى أيّ حسابٍ يُرحَّل هذا النوع في دفتر الأستاذ.
                          *
                          * والقائمة مغلقة على حسابات المصروف وحدها: ربطُ مصروفٍ
                          * بحساب إيرادٍ يقلب القيد فيتوازن الدفتر ويكذب.
                          */}
                        <Field
                            label="يُرحَّل إلى"
                            hint={t('اتركه فارغًا ليُقرأ من الاسم — وما لا يُعرف يقع في «مصروفات أخرى»')}
                            error={typeForm.errors.account_key}
                        >
                            <Select
                                value={typeForm.data.account_key}
                                onChange={(e) => typeForm.setData('account_key', e.target.value)}
                                options={[
                                    { label: t('حسب الاسم'), value: '' },
                                    ...accountOptions.map((a) => ({ label: t(a.label), value: a.key })),
                                ]}
                            />
                        </Field>
                        <div className="flex justify-end gap-2 pt-1">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => {
                                    setAddingType(false);
                                    setEditingType(null);
                                }}
                            >
                                {t('إلغاء')}
                            </Button>
                            <Button type="submit" loading={typeForm.processing}>
                                <Check />
                                {t('حفظ')}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>
        </AdminLayout>
    );
}

/** طرقُ الدفع — نفسُها في «مصروف جديد» و«تسجيل السداد» (`PaymentMethods::ALL` في الخادم) */
export const PAY_METHODS = [
    { label: 'نقدي', value: 'نقدي' },
    { label: 'بطاقة', value: 'بطاقة' },
    { label: 'تحويل بنكي', value: 'تحويل بنكي' },
];

/** ما يُفتح عليه سؤالُ السداد: ما كُتب إن كان من الثلاث، وإلّا النقد */
export function payMethodFor(method: string | null | undefined): string {
    return PAY_METHODS.some((o) => o.value === method) ? (method as string) : PAY_METHODS[0].value;
}

/**
 * من أين خرج المال — والجوابُ يقرّر الحساب: النقدُ على الصندوق، والبطاقةُ
 * والتحويلُ على البنك.
 */
export function PayMethodField({
    value,
    onChange,
    error,
}: {
    value: string;
    onChange: (v: string) => void;
    error?: string;
}) {
    const t = useTranslate();

    return (
        <Field label="من أين خرج المال؟" error={error}>
            <Select value={value} onChange={(e) => onChange(e.target.value)} options={PAY_METHODS} />
            <p className="mt-1.5 text-[12px] text-[#6b7280]">
                {t('النقد يُقيَّد على الصندوق، والبطاقة والتحويل على البنك.')}
            </p>
        </Field>
    );
}
