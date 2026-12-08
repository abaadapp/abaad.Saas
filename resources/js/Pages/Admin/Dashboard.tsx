import { router, usePage } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import SmartLink from '@/Components/SmartLink';
import StatGrid, { type CatalogStat } from '@/Components/StatGrid';
import { type Stat } from '@/Components/StatCard';
import AreaChart from '@/Components/charts/AreaChart';
import BarChart from '@/Components/charts/BarChart';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import {
    Table,
    TableBody,
    TableCell,
    TableEmpty,
    TableHead,
    TableHeader,
    TableRow,
} from '@/Components/ui/table';
import useLiveRefresh from '@/hooks/useLiveRefresh';
import LiveUpdated from '@/Components/LiveUpdated';
import PeriodControls, { type PeriodState } from '@/Components/PeriodControls';
import { money, number } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import type { PageProps } from '@/types';
import type { Employee } from '@/types/models';
import { CustomerPhoneReviewBanner } from '@/Components/CustomerPhoneReview';

interface Order {
    id: string;
    customer: string;
    total: number;
    status: string;
    date?: string;
}

/*
 * ونوعُ الموظّف من مصدره — لا نسخةٌ محليّة منه.
 *
 * كانت هنا نسخةٌ تعلن خمسةَ حقولٍ من عشرة، فيُرسل الخادم `achieved` ولا
 * تعرفه الشاشة — فلا يُرسم، ولا يقول المترجمُ شيئًا لأنّ الحقل غيرُ معلَن
 * أصلًا. والنوعُ الواحد يجعل ما يصل وما يُقرأ شيئًا واحدًا.
 *
 * ونوعُ المنتج رُفع: اللوحة لم تعد تعرض صفوفًا من الكتالوج.
 */

/**
 * لا تنبيهات في اللوحة بطلب المالك: كانت تتصدّر الصفحة بما لا يحتاج تدخّلًا
 * فورًا («عميل متعثّر» مثلًا)، فتزاحم الأرقام التي جاء التاجر ليقرأها.
 * المصدر Demo::smartAlertsFor باقٍ لأمر البريد المجدول abaad:smart-alerts.
 */
interface DashboardProps {
    stats: Stat[];
    /** عملاءُ تحتاج أرقامُهم مراجعة — صفرٌ لمن لا يدخل قسم العملاء، ولمن أغلقه في جلسته */
    customerPhoneReview?: number;
    statCatalog: CatalogStat[];
    /** `null` لمن لا يرى الأرقام الماليّة — لا يُحسبان ولا يُرسلان (`DashboardMetrics::snapshot`) */
    salesSeries: { labels: string[]; full: string[]; data: (number | null)[]; counts: (number | null)[] } | null;
    paymentDistribution: { labels: string[]; series: number[] } | null;
    /**
     * «عرض الأرقام المالية في لوحة التحكم» مُطفأٌ لصاحب الشاشة (`Permissions::seesDashboardMoney`).
     *
     * والخادمُ لم يُرسل المال أصلًا: البطاقاتُ أعدادٌ، والرسمان فارغان، والطلباتُ
     * بلا إجماليّها، والأصنافُ والموظّفون بلا مبيعاتهم. وتأتي في النبضة كذلك:
     * من سُحبت منه الصلاحيّةُ واللوحةُ مفتوحة يسقط ما بقي فيها من مال.
     */
    moneyHidden?: boolean;
    /** وبلا مال: بلا `total` (`DashboardController::admin`) */
    recentOrders: (Omit<Order, 'total'> & { total?: number })[];
    /*
     * أفضل الأصناف مبيعًا — لا صفوفٌ من الكتالوج.
     *
     * كانت `Product[]`: أوّلُ خمسةِ أصنافٍ في الجرد بأسعارها. والاسمُ فوقها
     * «أفضل المنتجات» — فتُقرأ صدارةً وهي ترتيبُ تسجيل.
     */
    topProducts: { name: string; cat: string; sold: number; revenue: number }[];
    topEmployees: Employee[];
    /** فترةُ اللوحة — بطاقاتُ النشاط والرسمان يتبعونها (`DashboardMetrics::snapshot`) */
    period?: PeriodState;
}

export default function Dashboard() {
    const server = usePage<PageProps<DashboardProps>>().props;
    const { statCatalog, recentOrders, topProducts, topEmployees, context } = server;

    const t = useTranslate();
    const currency = context!.currency;
    const fmt = (value: number) => money(value, currency);

    /*
     * والرسمان يتحدّثان مع البطاقات — من نبضةٍ واحدة.
     *
     * كانت النبضةُ تحمل البطاقات وحدها، فبيعةٌ بعد فتح اللوحة ترفع «مبيعات
     * اليوم» ولا تمسّ عمودَ الشهر ولا توزيعَ الدفع تحتها. والنبضةُ نفسُها
     * تتوقّف واللسانُ مخفيّ، وتعود إلى خصائص الخادم بعد كلّ تنقّل — فتبديلُ
     * الفرع يرسم الفرعَ الجديد لا لقطةً قديمة من غيره.
     *
     * وصارت النبضةُ الآليّةَ الموحّدة (`useLiveRefresh`): تُعاد خصائصُ الصفحة نفسُها
     * بالفترة والفرع كما هما، فتأتي الأرقامُ والرسمان وأفضلُ الأصناف من حسابٍ واحد.
     */
    const { period } = server;
    const { updatedAt, refreshing } = useLiveRefresh({
        only: ['stats', 'salesSeries', 'paymentDistribution', 'moneyHidden', 'period', 'statCatalog', 'recentOrders', 'topProducts', 'topEmployees'],
        interval: 15000,
        boundary: period?.next_boundary ?? null,
    });
    const { stats: liveStats, salesSeries, paymentDistribution } = server;
    // والأحدثُ يحكم: نبضةٌ بعد سحب الصلاحيّة تُسقط ما أُرسل قبله، ونبضةٌ بعد منحها لا تُظهر ما لم يُرسل
    const moneyHidden = server.moneyHidden === true || !salesSeries || !paymentDistribution;

    /*
     * إغلاقُ التنبيه: يختفي لحظتَه، والخادمُ يحفظه في الجلسة ويردّ اللوحةَ بما حفظ
     * — ولا شيءَ في المتصفّح. وإن لم يُحفظ (انقطاع، جلسةٌ انتهت) عاد كما كان.
     *
     * و`replaceProp` تكتبه في سجلّ المتصفّح كذلك: من غادر قبل الردّ ثمّ رجع
     * بزرّ «رجوع» يقرأ ما في السجلّ لا ما في الخادم. وبها يُردّ أيضًا: كتابتُها
     * مؤجَّلة، فتراجعٌ من غير طابورها يسبقها فتطمسه.
     *
     * ويُعاد السؤالُ إن ردّ الخادمُ به: نبضةٌ بدأت قبل الضغط تكتب الجلسةَ كما
     * قرأتها فتمحو ما كُتب أثناءها — وقد انتهت حين وصل الردّ.
     */
    const dismissPhoneReview = (tries = 3) => {
        const restore = () => {
            router.replaceProp('customerPhoneReview', server.customerPhoneReview ?? 0);

            return false;
        };

        router
            .optimistic<DashboardProps>(() => ({ customerPhoneReview: 0 }))
            .post(route('admin.dashboard.phoneReview.dismiss'), {}, {
                preserveScroll: true,
                showProgress: false,
                onSuccess: ({ props }) => {
                    if (tries > 1 && Number(props.customerPhoneReview ?? 0) > 0) dismissPhoneReview(tries - 1);
                },
                onHttpException: restore,
                onNetworkError: restore,
            });
        router.replaceProp('customerPhoneReview', 0);
    };

    return (
        <AdminLayout title="لوحة التحكم">
            {/* زرّا «نقطة البيع» و«الموقع الإلكتروني» انتقلا إلى الهيدر ثابتين
                على كل الصفحات، فرُفعا من ترويسة اللوحة كي لا يتكرّرا. */}
            <PageHeader
                title="لوحة التحكم"
                subtitle={t('نظرة عامة على أداء :name', { name: context?.businessName ?? t('متجرك') })}
            />

            {/* تنبيهُ بيانات العملاء — في الصفحة لا في الجرس، ويختفي بلا أرقامٍ ناقصة */}
            <CustomerPhoneReviewBanner count={server.customerPhoneReview ?? 0} onDismiss={() => dismissPhoneReview()} />

            {/* فترةُ بطاقات النشاط والرسمَين — والأرصدةُ الحاليّة موسومةٌ ولا تتبعها */}
            {period && <PeriodControls period={period} />}

            <StatGrid stats={liveStats} storageKey="admin" catalog={statCatalog} />
            <LiveUpdated at={updatedAt} refreshing={refreshing} />

            {moneyHidden && (
                <p className="mt-4 rounded-[10px] border border-dashed border-[#e5e7eb] px-4 py-3 text-[13px] text-[#6b7280]" data-testid="dashboard-money-hidden">
                    {t('الأرقام المالية في لوحة التحكم يمنحها صاحب النشاط — تظهر لك البطاقات غير المالية.')}
                </p>
            )}

            {!moneyHidden && salesSeries && paymentDistribution && (
            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                    <CardHeader>
                        <CardTitle>{period && period.range !== 'year' ? `${t('المبيعات')} — ${period.label}` : t('مبيعات هذه السنة حسب الشهر')}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <AreaChart
                            labels={salesSeries.labels}
                            fullLabels={salesSeries.full}
                            counts={salesSeries.counts}
                            data={salesSeries.data}
                            format={(v) => number(v, 0)}
                        />
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex-row items-center justify-between">
                        <CardTitle>{t('طرق الدفع')}</CardTitle>
                        {/* فترتُه تُقال: فترةُ اللوحة */}
                        <span className="text-[12px] text-[#9ca3af]">{period ? period.label : t('هذا الشهر')}</span>
                    </CardHeader>
                    <CardContent>
                        <BarChart
                            labels={paymentDistribution.labels}
                            series={paymentDistribution.series}
                            format={fmt}
                        />
                    </CardContent>
                </Card>
            </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
                <Card className={moneyHidden ? 'lg:col-span-3' : 'lg:col-span-2'}>
                    <CardHeader className="flex-row items-center justify-between">
                        <CardTitle>{t('أحدث الطلبات')}</CardTitle>
                        <Button variant="ghost" size="sm" asChild>
                            <SmartLink routeName={'admin.orders.index'} href={route('admin.orders.index')}>
                                {t('الكل')}
                                {/* يقلب في LTR ليشير للأمام في الاتجاهين */}
                                <ArrowLeft className="size-4 ltr:rotate-180" />
                            </SmartLink>
                        </Button>
                    </CardHeader>
                    <CardContent className="px-0">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>{t('الطلب')}</TableHead>
                                    <TableHead>{t('العميل')}</TableHead>
                                    <TableHead>{t('الحالة')}</TableHead>
                                    {!moneyHidden && <TableHead className="text-end">{t('الإجمالي')}</TableHead>}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {recentOrders.length === 0 ? (
                                    <TableEmpty colSpan={moneyHidden ? 3 : 4}>{t('لا توجد طلبات بعد')}</TableEmpty>
                                ) : (
                                    recentOrders.map((order) => (
                                        <TableRow key={order.id}>
                                            <TableCell className="font-medium">
                                                <SmartLink routeName={'admin.orders.show'} href={route('admin.orders.show', order.id)}
                                                    className="hover:underline"
                                                >
                                                    {order.id}
                                                </SmartLink>
                                            </TableCell>
                                            <TableCell className="text-[#6b7280]">{order.customer}</TableCell>
                                            <TableCell>
                                                <Badge status={order.status} />
                                            </TableCell>
                                            {!moneyHidden && (
                                                <TableCell className="text-end tabular-nums">
                                                    {order.total === undefined ? '—' : fmt(order.total)}
                                                </TableCell>
                                            )}
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>

                {/* أفضلُ الأصناف وأداءُ الموظّفين مبيعاتٌ بالمال — لا تُرسل لمن لا يراه */}
                {!moneyHidden && (
                <div className="flex flex-col gap-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>{t('أفضل المنتجات')}</CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-3">
                            {topProducts.length === 0 ? (
                                <p className="py-6 text-center text-[13px] text-[#9ca3af]">
                                    {t('لا توجد منتجات بعد')}
                                </p>
                            ) : (
                                topProducts.map((product) => (
                                    <div key={product.name} className="flex items-center justify-between gap-3">
                                        <span className="min-w-0">
                                            <span className="block truncate text-[13px] text-[#111]">
                                                {product.name}
                                            </span>
                                            {/* الكميّة تقول لماذا تصدّر — والسعر لا يقول شيئًا عن البيع */}
                                            <span className="block text-[11px] text-[#9ca3af]">
                                                {t(':n مبيعًا', { n: product.sold })}
                                            </span>
                                        </span>
                                        <span className="shrink-0 text-[12px] tabular-nums text-[#6b7280]">
                                            {fmt(product.revenue)}
                                        </span>
                                    </div>
                                ))
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex-row items-center justify-between">
                            <CardTitle>{t('أداء الموظفين')}</CardTitle>
                            {/* فترتُه فترةُ اللوحة — كطرق الدفع بجانبه */}
                            <span className="text-[12px] text-[#9ca3af]">{period ? period.label : t('هذا الشهر')}</span>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-3">
                            {topEmployees.length === 0 ? (
                                <p className="py-6 text-center text-[13px] text-[#9ca3af]">
                                    {t('لا يوجد موظفون بعد')}
                                </p>
                            ) : (
                                topEmployees.map((employee) => (
                                    <div key={employee.id} className="flex items-center justify-between gap-3">
                                        <span className="min-w-0">
                                            <span className="block truncate text-[13px] text-[#111]">
                                                {employee.name}
                                            </span>
                                            <span className="block text-[11px] text-[#9ca3af]">
                                                {t(employee.role)}
                                            </span>
                                        </span>
                                        {/* ما حقّقه في فترة اللوحة — لا عمودٌ لا يكتبه شيء */}
                                        <span className="shrink-0 text-[12px] tabular-nums text-[#6b7280]">
                                            {fmt(employee.achieved)}
                                        </span>
                                    </div>
                                ))
                            )}
                        </CardContent>
                    </Card>
                </div>
                )}
            </div>
        </AdminLayout>
    );
}
