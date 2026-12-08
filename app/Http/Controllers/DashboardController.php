<?php

namespace App\Http\Controllers;

use App\Support\AlertMetrics;
use App\Support\CustomerPhone;
use App\Support\DashboardMetrics;
use App\Support\Demo;
use App\Support\Permissions;
use App\Support\PlatformMetrics;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Inertia\Inertia;

/**
 * لوحات التحكم: صفحات Inertia + نقاط نهاية JSON لتحديث البطاقات والرسوم لحظيًا.
 */
class DashboardController extends Controller
{
    public function adminStats()
    {
        /*
         * البطاقاتُ والرسمان معًا — انظر `DashboardMetrics::snapshot`.
         *
         * والنبضةُ تسأل «يرى المال؟» في كلّ دورة: من سُحبت منه الصلاحيّةُ واللوحةُ
         * مفتوحة لا يصله رقمٌ جديد من الطلب التالي، و`moneyHidden` تُسقط ما بقي.
         */
        return response()->json(DashboardMetrics::snapshot(Permissions::seesDashboardMoney(auth()->user())) + [
            'updated_at' => now()->format('H:i:s'),
        ]);
    }

    /**
     * أزرارُ التطبيق — أكثرُ ما يفتحه صاحبُ المتجر من هاتفه، بترتيبها.
     *
     * والمفتاحُ للواجهة (أيقونتُه)، والاسمُ يُترجم هنا.
     */
    private const APP_LINKS = [
        ['key' => 'orders', 'route' => 'admin.orders.index', 'label' => 'الطلبات'],
        ['key' => 'customers', 'route' => 'admin.customers.index', 'label' => 'العملاء'],
        ['key' => 'paymentLink', 'route' => 'admin.finance.paymentLinks', 'label' => 'رابط دفع'],
        ['key' => 'sales', 'route' => 'admin.customerInvoices.sales', 'label' => 'المبيعات'],
    ];

    /**
     * أبعاد تطبيقًا (`/app`) — أرقامُ اليوم وأزرارٌ قليلة، والباقي في اللوحة.
     *
     * البطاقاتُ أوّلُ بطاقات اللوحة ومن دوالّها (`Demo::todayCards`)، للفرع
     * المختار كما في اللوحة. والزرُّ لا يُرسل لمن لا يفتح صفحتَه: يُسأل عنه
     * ما يسأله `CheckAbility` — الفعلُ إن حرسه فعل، وإلّا قسمُه — فلا يُعرض
     * بابٌ يردّ بـ403 في تطبيقٍ لا شريطَ رجوعٍ فيه.
     */
    public function app(Request $request)
    {
        $user = $request->user();

        /*
         * من لا يرى اللوحة يُحوَّل إلى صفحته — لا ٤٠٣.
         *
         * وهو سؤالُ الوسيطين `panel` و`ability` على هذا الاسم بالحرف: يدخل
         * اللوحةَ بأقسامه، ويملك قسمَ «لوحة التحكم». و`homeFor` لا يردّه إلى
         * هنا أبدًا: لا يعطي اللوحةَ إلّا لمن اجتاز هذا الشرط. وحسابٌ بلا
         * وجهةٍ (`homeFor` = الدخول) يُرفض بدل أن يدور بين بابين.
         */
        if (! Permissions::entersBySections($user) || ! $user->allows('dashboard')) {
            $home = Permissions::homeFor($user);
            abort_if($home === route('login'), 403, __('ليس لديك صلاحية الوصول إلى هذه الصفحة.'));

            return redirect()->to($home);
        }

        $opens = fn (string $route) => ($action = Permissions::routeAction($route)) !== null
            ? $user->may($action)
            : $user->allows(Permissions::sectionFromRoute($route));

        // ومن لا يرى مالَ اللوحة: بطاقاتٌ بلا مال، لا تُحسب أرقامُها (`Permissions::seesDashboardMoney`)
        $money = Permissions::seesDashboardMoney($user);

        return Inertia::render('Admin/AppHome', [
            'cards' => Demo::todayCards($money),
            'moneyHidden' => ! $money,
            'links' => collect(self::APP_LINKS)
                ->filter(fn (array $link) => $opens($link['route']))
                ->map(fn (array $link) => ['key' => $link['key'], 'label' => __($link['label']), 'url' => route($link['route'])])
                ->values()
                ->all(),
            'fullUrl' => route('admin.dashboard'),
        ]);
    }

    /**
     * لوحة صاحب المتجر — كان جلب البيانات داخل القالب، فنُقل إلى هنا
     * لأن Inertia يمرّر البيانات من الخادم لا من داخل العرض.
     */
    public function admin()
    {
        /*
         * «عرض الأرقام المالية في لوحة التحكم» — يُسأل مرّةً ويُطبَّق على كلّ ما يخرج:
         * البطاقاتُ والرسمان (`snapshot`)، والبطاقاتُ الاختياريّة، وإجماليّاتُ
         * أحدث الطلبات، ومبيعاتُ الأصناف والموظّفين. ومن لا يراها لا تُحسب له،
         * وما يبقى عددٌ لا مال. انظر `Permissions::seesDashboardMoney`.
         */
        $money = Permissions::seesDashboardMoney(auth()->user());
        // فترةُ اللوحة من الرابط (`PeriodControls`) — والافتراضيُّ «هذا الشهر»
        $period = DashboardMetrics::period();

        return Inertia::render('Admin/Dashboard', DashboardMetrics::snapshot($money, $period) + [
            // بطاقات اختيارية من مقاييس التقارير — تُرسل كاملةً وتختار الواجهة
            // منها: سبعة تجميعات خفيفة، وطلبُ الخادم عند كل إضافة أثقل منها
            'statCatalog' => AlertMetrics::catalog(Demo::bid(), $money),
            /*
             * تنبيهُ بيانات العملاء — عددُ من تحتاج أرقامُهم مراجعة، من متجره وحده.
             *
             * هادئٌ في الصفحة لا في الجرس، ولمن يدخل قسم العملاء وحده: زرُّه
             * يفتح قائمتَهم، ومن لا يدخلها لا يُدعى إليها. والعددُ محفوظٌ عشر
             * دقائق ويُمحى بحفظ أيّ عميل (`CustomerPhone::reviewCount`).
             *
             * ومن أغلقه في جلسته هذه لا يُرسل إليه حتّى يخرج ويدخل (`dismissPhoneReview`).
             */
            'customerPhoneReview' => auth()->user()?->allows('customers') && ! session()->has(self::phoneReviewKey())
                ? CustomerPhone::reviewCount(Demo::bid())
                : 0,
            // والبطاقاتُ والرسمان في اللقطة أعلاه: تتبع الفرعَ المختار كأحدث
            // الطلبات، وتتحدّث معًا في نبضة `adminStats`. والتقارير العامة
            // تبقى مستقلة عن هذا العقد ولا نغيّر معناها هنا.
            /*
             * أحدث ستّة طلباتٍ وأفضل خمسة أصنافٍ وأعلى خمسةِ موظّفين.
             *
             * والثلاثةُ كانت تُقتطع في PHP من جداولَ تُحمَّل كاملة: كلُّ طلبٍ
             * مباعٍ في المتجر ليُعرض ستّة، وكلُّ صنفٍ بمقاساته وإضافاته
             * ووصفاته ليُعرض خمسة.
             *
             * وأسوأُ من ثمنِها أنّ اثنتين منها لم تكونا ما يقول اسمُهما:
             * «أفضل المنتجات» كانت أقدمَ خمسةِ أصنافٍ بالمعرّف — لا تُرتَّب
             * ببيعٍ ولا تُذكر فيها كميّة — و«أداء الموظفين» أقدمَ خمسةِ
             * موظّفين. ودالّةُ الأفضل مبيعًا موجودةٌ في النظام تخدم التقارير
             * منذ بُنيت، ولم تكن اللوحة تناديها.
             */
            // وبلا مال: الطلباتُ بلا إجماليّها، والأصنافُ والموظّفون بمبيعاتهم لا يُحسبون أصلًا
            'recentOrders' => $money
                ? Demo::orders(null, 6)
                : array_map(fn (array $order) => Arr::except($order, ['total']), Demo::orders(null, 6)),
            // وأفضلُ الأصناف في فترة اللوحة نفسِها
            'topProducts' => $money ? Demo::topSellingProducts(5, $period, Demo::currentBranchId()) : [],
            /*
             * والترتيبُ بما حقّقه هذا الشهر — **في الفرع المختار**.
             *
             * كانت تقرأ المتجر كلَّه بينما بطاقةُ «مبيعات الشهر» فوقها تقرأ
             * الفرع، و«أفضل المنتجات» بجانبها تُنادى بالفرع صراحةً. فتقول
             * الشاشةُ الواحدة رقمين لشهرٍ واحد — ولا شيء فيها يقول أيُّهما
             * على أيّ نطاق.
             */
            'topEmployees' => $money
                ? collect(Demo::employees(Demo::currentBranchId(), $period))->sortByDesc('achieved')->take(5)->values()->all()
                : [],
        ]);
    }

    /**
     * إغلاقُ تنبيه بيانات العملاء من لوحة التحكم — إلى أن تنتهي هذه الجلسة.
     *
     * في الجلسة لا في القاعدة: الخروجُ يُبطلها (`LoginController::logout`)
     * فيعود التنبيهُ مع الدخول التالي ما بقي من يحتاج مراجعة. وهو لوحة التحكم
     * وحدها: قسمُ العملاء يقول العددَ نفسَه كما كان.
     */
    public function dismissPhoneReview(Request $request): RedirectResponse
    {
        // بابُ من يُعرض له التنبيهُ نفسُه — وقسمُ اللوحة يسأله `CheckAbility` قبله
        abort_unless($request->user()->allows('customers'), 403);

        $request->session()->put(self::phoneReviewKey(), true);

        return to_route('admin.dashboard');
    }

    /** لصاحبه في متجره: من تبدّل حسابُه أو متجرُه في الجلسة نفسِها لا يرث إغلاقَ غيره */
    private static function phoneReviewKey(): string
    {
        return 'phone_review_dismissed.'.Demo::bid().'.'.auth()->id();
    }

    public function superStats()
    {
        // البطاقاتُ والرسمان معًا — انظر `PlatformMetrics::dashboard`
        return response()->json(PlatformMetrics::dashboard() + [
            'updated_at' => now()->format('H:i:s'),
        ]);
    }
}
