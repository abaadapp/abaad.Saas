import { useState } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import { Eye, MessageSquareWarning, MoreVertical, Upload, UserPlus } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import SectionTabs, { CUSTOMER_TABS } from '@/Components/SectionTabs';
import StatCard, { type Stat } from '@/Components/StatCard';
import LiveUpdated from '@/Components/LiveUpdated';
import useLiveRefresh from '@/hooks/useLiveRefresh';
import PeriodControls, { type PeriodState } from '@/Components/PeriodControls';
import ExportMenu from '@/Components/ExportMenu';
import DataTable, { type Column, type ServerPagination } from '@/Components/DataTable';
import Field, { Select } from '@/Components/Field';

import LanguageChoice from '@/Components/LanguageChoice';
import { CustomerPhoneReviewBanner, PhoneStatusBadge } from '@/Components/CustomerPhoneReview';
import { PortalButton, type PortalPanel } from '@/Components/RibbonPortal';
import SmartLink from '@/Components/SmartLink';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '@/Components/ui/dropdown-menu';
import { Input } from '@/Components/ui/input';
import { phoneRefusal } from '@/lib/customer-phone';
import { money, number } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import type { PageProps } from '@/types';
import type { Branch, Customer } from '@/types/models';

interface Props {
    customers: Customer[];
    pagination: ServerPagination;
    filters: Record<string, string | null>;
    /** أعمدة يرتّبها الخادم — مصدرها `Sort::keys` في المتحكّم */
    sorts: string[];
    stats: Stat[];
    period?: PeriodState;
    branches: Branch[];
    currentBranchId: number | null;
    /** من سُجّل قبل أن تُسأل لغتُه — جولةُ اللغة تُعرض حتى يصير صفرًا */
    unlanguaged: number;
    /** عملاءُ تحتاج أرقامُهم مراجعة (`CustomerPhone::reviewCount`) */
    phoneReview: number;
    /** «بوابة العملاء» — يصل لمتجرها ومن يشارك فيه وحدهم */
    portal?: PortalPanel;
}

export default function CustomersIndex() {
    const { customers, pagination, filters, sorts, stats, branches, currentBranchId, unlanguaged, phoneReview, portal, context, period } =
        usePage<PageProps<Props>>().props;
    const t = useTranslate();
    // تحديثٌ حيّ للبطاقات والقائمة — لا قوائم الفروع ولا إعدادات البوابة
    const { updatedAt, refreshing } = useLiveRefresh({
        only: ['customers', 'pagination', 'stats', 'unlanguaged', 'phoneReview', 'period', 'filters'],
        interval: 20000,
        boundary: period?.next_boundary ?? null,
    });
    const currency = context!.currency;
    const [adding, setAdding] = useState(false);
    const [importing, setImporting] = useState(false);
    // تنبيهُ الرقم بعد أن يترك الكاتبُ الحقل — لا مع كلّ خانة. والخادمُ هو المرجع
    const [phoneTouched, setPhoneTouched] = useState(false);

    /**
     * حقلُ اسمٍ واحد: يُحفظ كما كُتب، بأيّ لغةٍ وبأيّ خليط، ويُقرأ هو نفسُه
     * بلغتَي الواجهة — انظر `Customers::asEntered`. وكان هنا حقلٌ ثانٍ
     * «بالإنجليزية» يختار بينهما العرضُ بلغة الواجهة، فيُقرأ العميلُ الواحد
     * باسمين.
     */
    const add = useForm({
        name: '',
        phone: '',
        email: '',
        language: '',
        branch_id: currentBranchId ? String(currentBranchId) : '',
    });

    const upload = useForm<{ file: File | null; branch_id: string }>({ file: null, branch_id: '' });

    const branchOptions = branches.map((b) => ({ label: b.name, value: b.id }));

    const submitAdd = (e: React.FormEvent) => {
        e.preventDefault();
        add.post(route('admin.customers.store'), {
            preserveScroll: true,
            onSuccess: () => {
                add.reset();
                setAdding(false);
            },
        });
    };

    const submitImport = (e: React.FormEvent) => {
        e.preventDefault();
        upload.post(route('admin.customers.import.upload'), { forceFormData: true });
    };

    const columns: Column<Customer>[] = [
        {
            key: 'name',
            header: 'العميل',
            cell: (c) => (
                <div className="flex items-center gap-3">
                    {/*
                      * الحرف الأول — لا صورة.
                      *
                      * كان الصفّ يعرض صورةً عشوائيّة من الإنترنت يخترعها الخادم
                      * من رقم العميل. ولا عمودَ صورةٍ للعملاء أصلًا، فالبديل هو
                      * كلّ ما هناك — ودائرةٌ رمادية متساوية في كلّ الصفوف لا
                      * تميّز صفًّا عن صفّ، والحرفُ يميّز.
                      */}
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#f5f3ff] text-[13px] font-bold text-[#6d28d9]">
                        {(c.label || c.name).slice(0, 1)}
                    </span>
                    {/* والاسمُ يفتح سجلَّه — لا زرُّ «عرض» في آخر الصفّ وحده */}
                    <SmartLink
                        routeName="admin.customers.show"
                        href={route('admin.customers.show', c.id)}
                        className="min-w-0 hover:underline"
                        data-testid="customer-open"
                    >
                        <span className="block truncate font-medium text-[#111]">{c.label || c.name}</span>
                        <span className="block font-mono text-[11px] text-[#9ca3af]">#{c.id}</span>
                    </SmartLink>
                </div>
            ),
        },
        {
            key: 'phone',
            header: 'الهاتف',
            cell: (c) => (
                <span className="flex flex-wrap items-center gap-1.5">
                    {c.phone ? <span dir="ltr" className="text-[#4b4b4b]">{c.phone}</span> : '—'}
                    <PhoneStatusBadge status={c.phone_status} />
                </span>
            ),
        },
        {
            key: 'email',
            header: 'البريد',
            cell: (c) => (c.email ? <span dir="ltr" className="text-[#6b7280]">{c.email}</span> : '—'),
        },
        {
            key: 'orders',
            // الطلبُ والفاتورةُ المستقلّة — والفاتورةُ التي تغطّي طلبًا ليست شراءً ثانيًا
            header: 'عدد المشتريات',
            align: 'end',
            cell: (c) => <span className="tabular-nums">{number(c.orders)}</span>,
        },
        {
            key: 'total_spent',
            header: 'إجمالي المشتريات',
            align: 'end',
            cell: (c) => <span className="tabular-nums font-semibold">{money(c.total_spent, currency)}</span>,
        },
        {
            key: 'last_order',
            header: 'آخر شراء',
            /*
                يومُه ثمّ رقمُه وقيمتُه — طلبًا كان أو فاتورةً مستقلّة، ويُفتح
                من هنا. وآخرُ شراءٍ آخرُ بيعة، لا آخرُ دفعة.
            */
            cell: (c) =>
                c.last_purchase ? (
                    <span className="block leading-5" data-testid="customer-last-purchase">
                        <span dir="ltr" className="block text-[#6b7280]">{c.last_purchase.date}</span>
                        <span className="block text-[12px]">
                            <SmartLink
                                routeName={c.last_purchase.kind === 'invoice' ? 'admin.customerInvoices.show' : 'admin.orders.show'}
                                href={c.last_purchase.kind === 'invoice'
                                    ? route('admin.customerInvoices.show', c.last_purchase.id)
                                    : route('admin.orders.show', c.last_purchase.number ?? c.last_purchase.id)}
                                className="font-mono text-[#6d28d9] hover:underline"
                            >
                                {c.last_purchase.number ?? `#${c.last_purchase.id}`}
                            </SmartLink>
                            <span className="ms-1.5 tabular-nums text-[#4b4b4b]">{money(c.last_purchase.amount, currency)}</span>
                        </span>
                    </span>
                ) : (
                    <span className="text-[#9ca3af]">—</span>
                ),
        },
        {
            key: 'points',
            header: 'نقاط الولاء',
            align: 'end',
            cell: (c) => (
                <Badge variant="warning">
                    {number(c.points)} {t('نقطة')}
                </Badge>
            ),
        },
        {
            key: 'language',
            header: 'لغة الرسائل',
            /*
                جولةُ اللغة من الصفّ نفسه: من سُجّل قبل أن يُسأل يرى الزرّين
                في صفّه ويُجاب عنه بنقرة، بلا فتح ملفّه. ومن أُجيب عنه تُعرض
                لغتُه شارةً.
            */
            cell: (c) => <LanguageCell customer={c} />,
        },
        {
            key: 'actions',
            header: 'إجراءات',
            align: 'end',
            /*
                «تعديل» في الصفّ لا في الملفّ وحده: الخطأ في الاسم أو الرقم
                يُلاحَظ وأنت تمرّ على القائمة، فيُصلَح من حيث رُئي.
            */
            cell: (c) => (
                <Button variant="outline" size="sm" asChild>
                    <SmartLink routeName="admin.customers.show" href={route('admin.customers.show', c.id)}>
                        <Eye />
                        {t('عرض')}
                    </SmartLink>
                </Button>
            ),
        },
    ];

    /*
     * ولا فلتر ترتيبٍ هنا.
     *
     * كان الترتيب مُقنَّعًا فلترًا («الأعلى إنفاقًا»، «الأكثر طلبات») لأن
     * الجدول لم يكن يرتّب على الخادم. وقد صار يرتّب، فبقاؤه يعني بابين
     * للشيء نفسه: يختار المستخدم من القائمة ثمّ يضغط رأس العمود فينقض
     * أحدهما الآخر بلا أن يقول أيّهما غلب.
     */
    return (
        <AdminLayout title="العملاء">
            <PageHeader
                title="العملاء"
                subtitle={t('إدارة قاعدة عملاء المحل وسجل مشترياتهم ونقاط ولائهم')}
                actions={
                    <>
                        {/*
                            التصديرُ في قائمته الموحّدة — تقريرُ العملاء كما في الشاشة
                            بحثًا وترتيبًا، وملفُّ الاستيراد بندٌ باسمه.
                        */}
                        <ExportMenu
                            xlsx={route('admin.customers.xlsx')}
                            pdf={route('admin.customers.export.pdf')}
                            csv={route('admin.export.customers')}
                            importXlsx={route('admin.customers.export.xlsx')}
                        />
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline" size="icon" aria-label={t('المزيد')}>
                                    <MoreVertical />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-60">
                                <DropdownMenuLabel>{t('استيراد')}</DropdownMenuLabel>
                                <DropdownMenuItem onSelect={() => setImporting(true)}>
                                    <Upload className="text-[#6d28d9]" />
                                    {t('استيراد من ملف…')}
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>

                        {/* يلتفّ على الشاشة الضيّقة (320px) بدل أن يتجاوز العرض — تنسيقٌ فقط */}
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                            {portal && <PortalButton portal={portal} />}
                            <Button onClick={() => setAdding(true)}>
                                <UserPlus />
                                {t('إضافة عميل')}
                            </Button>
                        </div>
                    </>
                }
            />

            <SectionTabs tabs={CUSTOMER_TABS} current="admin.customers.index" />

            {/* شريطُ الفترة تحت العنوان وقبل البطاقات — «عملاء جدد» تتبعه، والإجماليّات حاليّة */}
            {period && <PeriodControls period={period} params={filters} only={['stats', 'period', 'filters']} />}

            <div className="mb-6 grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 min-[420px]:auto-rows-fr xl:grid-cols-4">
                {stats.map((s, i) => (
                    <StatCard key={s.label} stat={s} index={i} />
                ))}
            </div>
            <LiveUpdated at={updatedAt} refreshing={refreshing} />

            <LanguageRoundBanner unlanguaged={unlanguaged} filtering={filters.missing === 'language'} />
            <CustomerPhoneReviewBanner count={phoneReview ?? 0} filtering={filters.missing === 'phone'} />

            <Card className="overflow-hidden">
                <DataTable
                    rows={customers}
                    columns={columns}
                    rowKey={(c) => c.id}
                    searchPlaceholder="ابحث بالاسم أو رقم الهاتف أو البريد…"
                    searchable={() => ''}
                    empty="لا يوجد عملاء بعد"
                    server={{ pagination, params: filters, sorts }}
                />
            </Card>

            {/* إضافة عميل */}
            <Dialog open={adding} onOpenChange={setAdding}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle>{t('إضافة عميل جديد')}</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={submitAdd} className="space-y-4 px-5 pb-5">
                        <Field
                            label="اسم العميل"
                            required
                            hint="يُحفظ ويظهر كما تكتبه — بالعربية أو بالإنجليزية"
                            error={add.errors.name}
                        >
                            <Input
                                dir="auto"
                                value={add.data.name}
                                onChange={(e) => add.setData('name', e.target.value)}
                                placeholder={t('مثال: محمد سالم')}
                                required
                            />
                        </Field>
                        <Field
                            label="رقم الهاتف"
                            required
                            hint="الرقم العُماني ثماني خانات. والرقم الدولي يُكتب بـ + أو 00 ثمّ مفتاح الدولة، مثل +971501234567"
                            error={add.errors.phone || (phoneTouched && phoneRefusal(add.data.phone) ? t(phoneRefusal(add.data.phone)!) : undefined)}
                        >
                            <Input
                                type="tel"
                                dir="ltr"
                                value={add.data.phone}
                                onBlur={() => setPhoneTouched(true)}
                                onChange={(e) => add.setData('phone', e.target.value)}
                                placeholder="+968 9xxxxxxx"
                                required
                            />
                        </Field>
                        <Field
                            label="البريد الإلكتروني"
                            hint="اختياري — لإرسال الفواتير والعروض"
                            error={add.errors.email}
                        >
                            <Input
                                type="email"
                                dir="ltr"
                                value={add.data.email}
                                onChange={(e) => add.setData('email', e.target.value)}
                                placeholder="name@example.com"
                            />
                        </Field>
                        {/* لغةُ رسائل واتساب: إجباريّةٌ — لا يُحفظ عميلٌ لا يُعرف بأيّ لغةٍ يُراسَل */}
                        <Field label="لغة رسائل واتساب" required hint="بأي لغة تصله إشعارات طلباته وفواتيره" error={add.errors.language}>
                            <LanguageChoice value={add.data.language} onChange={(v) => add.setData('language', v)} />
                        </Field>
                        <Field label="الفرع" hint="اختياري — يُربط العميل بالفرع المحدد." error={add.errors.branch_id}>
                            <Select
                                value={add.data.branch_id}
                                onChange={(e) => add.setData('branch_id', e.target.value)}
                                options={branchOptions}
                                placeholder="بدون فرع (عام)"
                            />
                        </Field>

                        <div className="flex justify-end gap-2 pt-1">
                            <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
                                {t('إلغاء')}
                            </Button>
                            <Button type="submit" loading={add.processing}>
                                {t('حفظ العميل')}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            {/* استيراد العملاء */}
            <Dialog open={importing} onOpenChange={setImporting}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle>{t('استيراد العملاء من ملف')}</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={submitImport} className="space-y-4 px-5 pb-5">
                        <Field
                            label="ملف العملاء"
                            hint="الصيغ المدعومة: CSV، XLS، XLSX، XLSM — الأعمدة: الاسم، الهاتف، البريد، العنوان، الفرع، النقاط، اللغة (العربية/English — إجباريّة)، تاريخ الميلاد (12/03 أو 12/03/1990). يمكنك تصدير ملف ثم تعديله وإعادة استيراده."
                            error={upload.errors.file}
                            required
                        >
                            <Input
                                type="file"
                                accept=".csv,.xls,.xlsx,.xlsm"
                                required
                                onChange={(e) => upload.setData('file', e.target.files?.[0] ?? null)}
                                className="h-auto py-2 file:me-3 file:rounded-lg file:bg-[#111] file:px-4 file:py-2 file:text-white"
                            />
                        </Field>

                        <Field
                            label="الفرع الافتراضي"
                            hint="يُستخدم فقط للصفوف التي لا تحوي عمود «الفرع» في الملف — وإلا يُعتمد فرع الملف."
                            error={upload.errors.branch_id}
                        >
                            <Select
                                value={upload.data.branch_id}
                                onChange={(e) => upload.setData('branch_id', e.target.value)}
                                options={branchOptions}
                                placeholder="بدون فرع (عام)"
                            />
                        </Field>

                        <p className="rounded-[12px] bg-[#f5f3ff] px-3 py-2.5 text-[12px] text-[#6d28d9]">
                            {t('العملاء الموجودون مسبقًا (بنفس الهاتف) يُحدَّثون بدل تكرارهم، مع الحفاظ على فروعهم. وستظهر معاينة كاملة قبل التأكيد.')}
                        </p>

                        <div className="flex justify-end gap-2 pt-1">
                            <Button type="button" variant="ghost" onClick={() => setImporting(false)}>
                                {t('إلغاء')}
                            </Button>
                            <Button type="submit" loading={upload.processing}>
                                <Eye />
                                {t('معاينة الملف')}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>
        </AdminLayout>
    );
}

/**
 * لغةُ رسائل العميل في صفّه — شارةٌ لمن أُجيب عنه، وزرّان لمن لم يُجَب.
 *
 * جولةُ اللغة من الصفّ نفسه: من سُجّل قبل أن يُسأل يُجاب عنه بنقرةٍ بلا
 * فتح ملفّه. مُصدَّرٌ ليُقاس وحدَه — انظر tests/js.
 */
export function LanguageCell({ customer }: { customer: Pick<Customer, 'id' | 'language'> }) {
    const t = useTranslate();

    if (customer.language) {
        return (
            <Badge variant={customer.language === 'en' ? 'info' : 'neutral'}>
                {customer.language === 'en' ? 'English' : t('العربية')}
            </Badge>
        );
    }

    return (
        <LanguageChoice
            value=""
            className="w-40 gap-1 [&>button]:h-8 [&>button]:text-xs"
            onChange={(v) =>
                router.post(route('admin.customers.language', customer.id), { language: v }, { preserveScroll: true, preserveState: true })
            }
        />
    );
}

/** شريطُ الجولة — يبقى حتى يُجاب عن آخرهم، ويحوّل القائمةَ إليهم */
export function LanguageRoundBanner({ unlanguaged, filtering }: { unlanguaged: number; filtering: boolean }) {
    const t = useTranslate();

    if (unlanguaged <= 0) return null;

    return (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-sm text-[#92400e]">
            <span className="flex items-center gap-2">
                <MessageSquareWarning className="size-5 shrink-0" />
                {t(':n من العملاء لم تُحدَّد لغة رسائل واتساب لهم — يُراسَلون بالعربيّة حتى تُحدَّد', { n: number(unlanguaged) })}
            </span>
            {filtering ? (
                <Button variant="outline" size="sm" onClick={() => router.get(route('admin.customers.index'), {}, { preserveState: false })}>
                    {t('عرض الكل')}
                </Button>
            ) : (
                <Button size="sm" onClick={() => router.get(route('admin.customers.index'), { missing: 'language' }, { preserveState: false })}>
                    {t('حدّدها الآن')}
                </Button>
            )}
        </div>
    );
}
