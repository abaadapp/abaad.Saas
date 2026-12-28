<?php

namespace App\Support;

use App\Models\ActivityLog;
use App\Models\Addon;
use App\Models\BankAccount;
use App\Models\BankStatementLine;
use App\Models\Boutique;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\BusinessArchive;
use App\Models\Category;
use App\Models\Coupon;
use App\Models\Currency;
use App\Models\CustomAlert;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerDebitNote;
use App\Models\CustomerInvoice;
use App\Models\CustomerPaymentLink;
use App\Models\DismissedNotification;
use App\Models\Expense;
use App\Models\ExpenseType;
use App\Models\FixedAsset;
use App\Models\GoodsReceiptNote;
use App\Models\GoogleBusinessReview;
use App\Models\InventoryMovement;
use App\Models\Invoice;
use App\Models\Order;
use App\Models\OrderEdit;
use App\Models\OrderItem;
use App\Models\OrderItemAddon;
use App\Models\PayrollRun;
use App\Models\Plan;
use App\Models\PlatformDocument;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\PurchaseOrder;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\StorePaymentIntent;
use App\Models\StoreTermsVersion;
use App\Models\Subscription;
use App\Models\Supplier;
use App\Models\SupportConversation;
use App\Models\SupportMessage;
use App\Models\SupportRead;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Addons\AdminGrants;
use App\Support\Lists\SaleCells;
use App\Support\Lists\SelfSignupsList;
use App\Support\Store\GiftCardProduct;
use App\Support\Store\GiftOrders;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * طبقة الوصول للبيانات لواجهات Abad POS.
 *
 * تقرأ الآن من قاعدة البيانات مع مراعاة المستأجر الحالي (business_id)،
 * وتُعيد نفس أشكال المصفوفات التي تعتمد عليها ملفات Blade
 * (لذلك لم تتغيّر الواجهات). المصدر الثابت للبيانات التجريبية في App\Support\SeedData.
 */
class Demo
{
    /* ============================ مساعدات ============================ */

    private static $baseCur = null;

    private static $displayCur = null;

    /**
     * صاحبُ كلّ ذاكرةٍ على حدة — تُعاد قراءتُها إن تغيّر.
     *
     * كان مفتاحًا واحدًا للذاكرتين، وكلٌّ منهما تُملأ وحدها: فمتجرٌ نُسّق له
     * مبلغٌ (فامتلأت ذاكرة العرض باسمه) ثمّ قُرئ لمتجرٍ آخر أساسُه (فتبدّل
     * المفتاح إلى اسم الثاني) — تصير ذاكرةُ العرض الأولى «صالحةً» لصاحبٍ لم
     * تُملأ له، فيُخدَم بعملة جاره.
     *
     * ولا يقع هذا تحت php-fpm — العمليّة تموت مع الطلب — بل تحت عاملِ طابورٍ
     * يعالج متجرين بالتتابع، أو تحت Octane. وهناك لا شاشة تكشفه: ملخّصٌ
     * يوميّ يُرسَل بالبريد بأرقامٍ صحيحة وعملةٍ ليست عملة صاحبه.
     */
    private static ?int $baseBid = null;

    private static ?int $displayBid = null;

    /**
     * تفريغ ذاكرة العملة المؤقّتة.
     *
     * الذاكرة ساكنة (static) وتعيش ما عاش العمليّة. تحت `php artisan serve`
     * تموت مع كل طلب فلا فرق، لكن تحت Octane أو عامل طابور تبقى — فتُخدَم
     * عملة مستأجرٍ لمستأجرٍ آخر. تُستدعى هنا عند تبديل العملة وفي الاختبارات
     * التي تبدّلها داخل العمليّة نفسها.
     */
    public static function flushCurrency(): void
    {
        self::$baseCur = null;
        self::$displayCur = null;
        self::$baseBid = null;
        self::$displayBid = null;
    }

    /** رموز العملات الشائعة في المنطقة — لمن ضبط عملته من الإعدادات بلا جدول عملات */
    /*
     * رموز العملات — عامّةٌ لأنّ لها قارئًا ثانيًا خارج هذا الصنف.
     *
     * `Storefront` تقرأ عملة المتجر من المتجر نفسه لا من الجلسة: صفحةُ
     * المتجر تُفتح بلا حساب، فلا `bid()` ولا جلسةَ يُقرأ منها شيء. ونسخُ
     * الخريطة هناك يعني رمزين لعملةٍ واحدة يفترقان يوم يُصحَّح أحدهما —
     * فيرى الزبون في المتجر غير ما يرى التاجر في لوحته.
     */
    public const SYMBOLS = [
        'OMR' => 'ر.ع', 'AED' => 'د.إ', 'SAR' => 'ر.س', 'KWD' => 'د.ك', 'BHD' => 'د.ب',
        'QAR' => 'ر.ق', 'JOD' => 'د.أ', 'EGP' => 'ج.م', 'USD' => '$', 'EUR' => '€', 'GBP' => '£',
    ];

    /**
     * يُلحق بالعملة كيفيةَ كتابتها كما اختارها التاجر.
     *
     * المنازل كانت مشتقّةً من رمز العملة وحده، وموضع الرمز مثبّتًا بعده —
     * وحقلاهما في الإعدادات يُحفظان ولا يقرؤهما أحد.
     */
    private static function withFormat(array $cur, array $settings): array
    {
        $fallback = in_array($cur['code'], ['OMR', 'KWD', 'BHD'], true) ? 3 : 2;
        $set = $settings['decimals'] ?? null;

        return $cur + [
            'decimals' => $set === null || $set === '' ? $fallback : max(0, min(4, (int) $set)),
            'before' => ($settings['symbol_pos'] ?? 'after') === 'before',
        ];
    }

    /**
     * عملةُ متجرٍ بعينه — لا عملةُ من يقرأ.
     *
     * `baseCurrency` تقرأ من الجلسة، فهي عمياء عن أيّ متجرٍ سوى متجر الداخل.
     * وما يُبنى لمتجرٍ آخر — موقعُه المنشور، أو صفحتُه العامّة التي يفتحها
     * زبونٌ لا حساب له — يحتاج عملتَه هو. ونداءٌ واحدٌ يخدم الاثنين: خريطتان
     * للعملة تفترقان يوم يبدّل التاجر منازلَه العشرية في إحداهما.
     */
    public static function currencyFor(int $businessId): array
    {
        $settings = Setting::where('business_id', $businessId)->pluck('value', 'key')->all();
        $row = Currency::where('business_id', $businessId)->where('is_base', true)->first();

        if ($row) {
            $cur = ['code' => $row->code, 'symbol' => $row->symbol ?: $row->code, 'rate' => (float) $row->rate, 'is_base' => true];
        } else {
            /*
             * رمزٌ من ثلاثة أحرف لاتينية أو لا شيء.
             *
             * في القاعدة صفوفٌ قديمة قيمتها «ريال عماني» — تُقرأ رمزًا فتظهر
             * بجانب كلّ مبلغ كما هي.
             */
            $code = strtoupper(trim((string) ($settings['currency'] ?? '')));
            $code = preg_match('/^[A-Z]{3}$/', $code) ? $code : 'OMR';
            $cur = ['code' => $code, 'symbol' => self::SYMBOLS[$code] ?? $code, 'rate' => 1.0, 'is_base' => true];
        }

        return self::withFormat($cur, $settings);
    }

    /**
     * العملة الأساسية للنشاط.
     *
     * جدول العملات أوّلًا، فإن خلا — وهو حال كل متجرٍ لا يستورد نسخة احتياطية،
     * إذ لا شاشة تملؤه — فإعداد «العملة» في الإعدادات. وكان السقوط على ر.ع
     * مثبّتًا: تاجرٌ في دبي يكتب AED فيرى ر.ع في كل رقمٍ عنده.
     */
    public static function baseCurrency(): array
    {
        // الذاكرة مربوطةٌ بصاحبها: بلا ذلك يُخدَم متجرٌ بعملة متجرٍ سبقه في
        // العمليّة نفسها — تحت Octane أو عامل طابور يعالج متجرين بالتتابع
        if (self::$baseCur !== null && self::$baseBid === self::bid()) {
            return self::$baseCur;
        }
        self::$baseBid = self::bid();
        $s = self::businessSettings();
        $c = Currency::where('business_id', self::bid())->where('is_base', true)->first();

        if ($c) {
            $cur = ['code' => $c->code, 'symbol' => $c->symbol ?: $c->code, 'rate' => (float) $c->rate, 'is_base' => true];
        } else {
            // رمزٌ من ثلاثة أحرف لاتينية أو لا شيء: في القاعدة صفوفٌ قديمة
            // قيمتها «ريال عماني» — تُقرأ رمزًا فيظهر بجانب كلّ مبلغ كما هو
            $code = strtoupper(trim((string) ($s['currency'] ?? '')));
            $code = preg_match('/^[A-Z]{3}$/', $code) ? $code : 'OMR';
            $cur = ['code' => $code, 'symbol' => self::SYMBOLS[$code] ?? $code, 'rate' => 1.0, 'is_base' => true];
        }

        return self::$baseCur = self::withFormat($cur, $s);
    }

    /** عملة العرض المختارة (من الجلسة) أو الأساسية */
    public static function displayCurrency(): array
    {
        if (self::$displayCur !== null && self::$displayBid === self::bid()) {
            return self::$displayCur;
        }
        self::$displayBid = self::bid();
        $code = session('display_currency');
        if ($code) {
            $c = Currency::where('business_id', self::bid())->where('code', $code)->where('active', true)->first();
            if ($c) {
                return self::$displayCur = self::withFormat(
                    ['code' => $c->code, 'symbol' => $c->symbol ?: $c->code, 'rate' => (float) $c->rate, 'is_base' => (bool) $c->is_base],
                    self::businessSettings()
                );
            }
        }

        return self::$displayCur = self::baseCurrency();
    }

    /**
     * الكتابةُ نفسُها في `Money` — وهذه بابُها لمن يقرأ الجلسة.
     *
     * وكانت هنا وحدها، فنسختها الورقةُ وصفحةُ الرابط والمتجرُ لأنّها
     * `private` لا تُنادى من خارج. فصارت أربعَ قواعدَ لقرارٍ واحد، وافترقت:
     * ثلاثُ منازلَ و`ر.ع` مثبَّتتان في الورقة مهما كانت عملةُ التاجر.
     */
    private static function formatMoney(float $value, array $cur): string
    {
        return Money::format($value, $cur);
    }

    /**
     * سببُ مراجعة بيعةٍ وصلت بعد انقطاع — جملةً جملة، بالأرقام (`PosController::reviewOffline`).
     *
     * والمراجعاتُ الأقدم بلا أسباب تُقرأ كما كانت: «خصمٌ لم تغطّه النقاط».
     *
     * @param  array<string, mixed>  $r
     */
    private static function offlineReviewHint(array $r): string
    {
        $money = fn ($v) => self::money((float) $v);
        $lines = [];

        foreach ((array) ($r['reasons'] ?? ['not_covered']) as $reason) {
            $lines[] = match ($reason) {
                'program_off' => __('برنامج النقاط أو الاستبدال مُطفأ حين وصلت فلم تُصرف نقطة.'),
                'balance_short' => __('طُلبت :requested نقطة ولم يكفِ رصيد العميل حين وصلت فصُرفت :spent.', [
                    'requested' => (int) ($r['requested_points'] ?? 0), 'spent' => (int) ($r['spent_points'] ?? 0),
                ]),
                'over_cap' => __('خصم النقاط :discount فوق سقف الاستبدال اليوم :cap.', [
                    'discount' => $money($r['discount'] ?? 0), 'cap' => $money($r['cap'] ?? 0),
                ]),
                'amount_mismatch' => __('قُبض عند الصندوق :collected وكُتبت الفاتورة بـ:recorded.', [
                    'collected' => $money($r['collected'] ?? 0), 'recorded' => $money($r['recorded'] ?? 0),
                ]),
                default => __('خصمٌ بقيمة :gap لم تغطّه نقاط العميل بقواعد اليوم.', ['gap' => $money($r['gap'] ?? 0)]),
            };
        }

        $lines[] = match ($r['context'] ?? null) {
            'rules_changed' => __('السبب: الشاشة حسبت بقواعد استبدالٍ تغيّرت قبل أن تصل البيعة.'),
            'suspected' => __('أرقام الشاشة لا تتّبع حتى القواعد التي قالت إنّها حسبت بها — تحقّق من البيعة مع الكاشير قبل اعتمادها.'),
            'unverified' => __('لم تُرسل الشاشة قواعدها (أو تغيّرت الأسعار معها) فلا يُعرف سبب الفرق.'),
            default => '',
        };
        $lines[] = __('لم يُغيَّر المبلغ المقبوض ولم يُسجَّل دينٌ على العميل.');

        return implode(' ', array_filter($lines));
    }

    /** المبلغ بعملة العرض المختارة (تحويل تلقائي حسب سعر الصرف) */
    public static function money($value): string
    {
        $cur = self::displayCurrency();

        return self::formatMoney((float) $value * $cur['rate'], $cur);
    }

    /** المبلغ بالعملة الأساسية دائمًا (للفواتير والإيصالات وكشوف الحساب) */
    public static function moneyBase($value): string
    {
        return self::formatMoney((float) $value, self::baseCurrency());
    }

    /**
     * الرقمُ وحده بمنازل العملة الأساسية — لعمودٍ يحمل رأسُه العملةَ مرّةً.
     *
     * وكانت هذه الأعمدةُ تكتب `number_format($v, 3)` بيدها: كشفُ الحساب،
     * وقائمةُ المنتجات. فمتجرٌ بالدرهم يرى «12.500» في عمودٍ رأسُه «السعر»،
     * ومنزلةٌ ثالثةٌ لا وجودَ لها في عملته.
     */
    public static function amountBase($value): string
    {
        return Money::amount((float) $value, self::baseCurrency());
    }

    public static function image(string $seed, int $w = 400, int $h = 400): string
    {
        return "https://picsum.photos/seed/{$seed}/{$w}/{$h}";
    }

    /** معرّف المستأجر الحالي (أو النشاط الأساسي احتياطيًا) */
    /**
     * المتجر الذي تجري عليه هذه الطلبية.
     *
     * كان يخمّن حين لا يجد: يُرجع «زهرة مسقط» أو أوّل متجرٍ في القاعدة. وهذا
     * أخطر سطرٍ في الملف — لأنه لا يفشل، بل ينجح على بيانات شخصٍ آخر. أيّ
     * مسارٍ جديد يُكتب خارج حارس RequiresBusiness كان سيعرض متجرَ غيره
     * بلا أن يطلبه أحد، وبلا أي علامةٍ على الشاشة.
     *
     * فصار يُرجع صفرًا: لا يطابق متجرًا، فتخرج الاستعلامات فارغة. الفشل
     * ظاهرٌ ومغلق، لا صامتٌ ومفتوح.
     *
     * ويبقى للطرفية استثناء صريح: أدوات التطوير والبذر تعمل على أوّل متجر
     * عمدًا — ولا يشمل الاستثناءُ الاختبارات، وإلا لخبّأ عنها ما نحرسه.
     */
    public static function bid(): int
    {
        $u = auth()->user();
        if ($u && $u->business_id) {
            return (int) $u->business_id;
        }

        if (app()->runningInConsole() && ! app()->runningUnitTests()) {
            return (int) (Business::min('id') ?? 0);
        }

        return 0;
    }

    /**
     * فرعُ الصندوق في طلبه هو — يضعه `BindPosBranch` على الطلب لا في الجلسة.
     *
     * كان يُكتب في `current_branch`، والجلسةُ واحدةٌ بين تبويب الصندوق وتبويب
     * الإدارة. فيفتح المالكُ الصندوقَ على جهاز الخوير، ثمّ يعود إلى لوحته فيجدها
     * كلَّها على الخوير: مبيعاتُ موظّفي السيب «اختفت» ولم يلمسها أحد (#165).
     *
     * فصار للطلب وحده: كلُّ ما يقرؤه الصندوق — رصيدُ ما يبيع، وفرعُ البيعة،
     * والدرجُ، وقائمةُ طلباته — يقرأ فرعَ الجهاز كما كان، واختيارُ المالك في
     * لوحته يبقى له.
     */
    private const TILL_BRANCH = 'abaad.till_branch';

    public static function bindTillBranch(int $branchId): void
    {
        request()->attributes->set(self::TILL_BRANCH, $branchId);
    }

    /** الفرع الحالي المختار (من الجلسة) — null = كل الفروع */
    /**
     * الفرعُ المختار — إن كان ما يزال فرعًا في هذا المتجر.
     *
     * ═══ ولمَ يُفحص هنا لا في كلّ قارئ ═══
     *
     * الاختيارُ يُحفظ في الجلسة رقمًا، والجلسةُ تعمّر أكثر من الفرع: يُحذف
     * الفرعُ من هذه الشاشة أو من تبويبٍ آخر، ويبقى الرقم.
     *
     * فكان `currentBranchName` تفحص وتقول «كل الفروع»، و`currentBranchId`
     * تُعيد الرقمَ كما هو فيُرشَّح به كلُّ استعلام. فيقرأ التاجرُ ترويسةً
     * تقول «كل الفروع» فوق لوحةٍ فارغة: لا مبيعات ولا مخزون ولا طلبات —
     * لأنّ كلَّ سؤالٍ يُطرح عن فرعٍ لا وجود له. ولا شيءَ يقول ما جرى.
     *
     * والفحصُ هنا لأنّ هذه هي المنبع: منها تُشتقّ `activeBranchId`
     * و`currentBranchName` معًا، فلا يفترق قارئان لسؤالٍ واحد.
     *
     * ويُحصر بالمتجر كذلك: جلسةٌ قديمة تحمل فرعَ متجرٍ آخر لا تُرشِّح به.
     */
    public static function currentBranchId(): ?int
    {
        $id = (int) (request()->attributes->get(self::TILL_BRANCH) ?? session('current_branch'));

        // ولا تحرس هذه سلوكًا — `whereKey(0)` تردّ فارغًا على كلّ حال. تمنع
        // استعلامًا في أكثر الحالات شيوعًا: «كل الفروع»، وهو اللاشيء في الجلسة.
        if ($id <= 0) {
            return null;
        }

        /*
         * ولا ذاكرةَ هنا.
         *
         * `once()` تُفهرس بموضع النداء لا بقيمة `$id`: فلو بُدِّل الفرعُ في
         * الطلب نفسِه لَقرأت جوابَ الفرع الأوّل. وثمنُ الاستعلام لا يُذكر —
         * مفتاحٌ أساسيّ على جدولٍ صفوفُه آحاد — وثمنُ جوابٍ قديمٍ شاشةٌ
         * تُرشَّح بفرعٍ غير الذي اختاره التاجر.
         */
        return Branch::whereKey($id)->where('business_id', self::bid())->exists() ? $id : null;
    }

    /**
     * الفرع الذي تجري عليه العمليات فعليًا.
     *
     * currentBranchId() تُرجع null عند «كل الفروع» — وهو عرضٌ لا موضع بيع.
     * البيع لا بدّ أن يقع في فرعٍ بعينه، فيُختار أوّل فرع حين لا اختيار.
     * كان هذا المنطق مكرّرًا في PosController وProductController بصياغتين،
     * فيمكن أن يعرض أحدهما رصيد فرعٍ ويخصم الآخر من فرعٍ آخر.
     */
    public static function activeBranchId(): ?int
    {
        return self::currentBranchId()
            ?? Branch::where('business_id', self::bid())->orderBy('id')->value('id');
    }

    /**
     * ما تقيسه ورقةٌ بعينها — لا ما يختاره الشريط فوق الشاشة.
     *
     * كانت ترويسة كلّ ملفٍّ تكتب اسم الفرع المختار مهما كان ما تحتها، وأكثر
     * الأوراق لا تعرف الفروع أصلًا: المبيعات والمصروفات والحركة المالية
     * والمنتجات تُجمع على المتجر كلّه. فيُرسَل الملفّ إلى المحاسب بترويسةٍ
     * تنسبه إلى فرعٍ واحد وجدولٍ يحمل ثلاثة — ولا تُكتشف إلا حين تُقارَن
     * أوراق الفروع فيوجد كلٌّ منها يحمل أرقام الشركة نفسها.
     *
     * $perBranch: هل رشّح هذا التقرير بالفرع فعلًا؟
     */
    public static function scopeName(bool $perBranch): string
    {
        return $perBranch ? self::currentBranchName() : __('كل الفروع');
    }

    public static function currentBranchName(): string
    {
        $id = self::currentBranchId();
        if (! $id) {
            return __('كل الفروع');
        }

        // مقيّد بالنشاط: الحارس على مسار التبديل يمنع الدخول أصلًا، لكن قيمة
        // عالقة في جلسة قديمة (أو تغيّر مالك الفرع) كانت تكفي لعرض اسم فرع
        // من متجر آخر في الترويسة.
        return Branch::where('id', $id)
            ->where('business_id', self::bid())
            ->value('name') ?? __('كل الفروع');
    }

    /**
     * اسم النشاط الحالي من سجلّه.
     * (كان مكتوبًا يدويًا في القالب، فكان كل مستأجر يرى اسم المتجر الأول.)
     */
    public static function businessName(): string
    {
        $bid = self::bid();

        // مصدر واحد: جدول businesses. كان إعداد business_name يسبقه فيحجبه،
        // ونموذج الإعدادات لا يكتبه أصلًا — فيتغيّر الاسم في الحقل ولا يتغيّر
        // في الترويسة، أو العكس.
        return Business::where('id', $bid)->value('name')
            ?? __('متجري');
    }

    /**
     * كل إعدادات النشاط كخريطة مفتاح→قيمة.
     * (القوالب كانت تقرأ كل مفتاح باستعلام منفصل، وأغلب الحقول كانت قيمها
     * مكتوبة يدويًا فلا تعرض ما حُفظ فعلًا. هذه تُرجع المحفوظ لتربطه الواجهة.)
     */
    public static function businessSettings(): array
    {
        return Setting::where('business_id', self::bid())
            ->pluck('value', 'key')
            ->all();
    }

    /**
     * موقع النشاط الإلكتروني كرابط صالح للفتح، أو null إن لم يُضبط.
     *
     * التاجر يكتب «abaad.om» بلا بروتوكول عادةً، والمتصفح يقرأ ذلك مسارًا
     * نسبيًا داخل اللوحة فيهبط على صفحة 404 بدل موقعه. وما عدا http/https
     * يُرفض: القيمة تصل من نموذج الإعدادات، وزرٌّ يفتح «javascript:» ثغرة
     * لا ميزة.
     */
    public static function websiteUrl(): ?string
    {
        /*
         * النطاق مصدره شاشة «الموقع الإلكتروني» في أدوات التسويق — وحدها.
         *
         * كان مفتاحان لشيءٍ واحد: حقلٌ في بيانات النشاط ونطاقٌ في شاشة
         * التسويق. فيضبط التاجر نطاقه في أحدهما ويبقى الآخر فارغًا، ولا
         * يعرف أيّهما يقرأ الزرّ — وهو ما كان يجعل الزرّ يقود إلى نطاقٍ
         * قديمٍ نُسي أو إلى لا شيء وقد ضُبط.
         *
         * فبقي واحد: ما يُكتب في شاشة الموقع هو ما يفتحه الزرّ. والقديم
         * نُقل إليه بهجرة، فلم يضع نطاقٌ ضُبط قبل هذه النسخة.
         */
        /*
         * والمُطفأ لا يُفتح — ولو بقي نطاقُه محفوظًا.
         *
         * التفعيل يُقرأ من مصدره الواحد لا من عمود القاعدة مباشرةً، فما
         * تقوله الشاشةُ هو ما يفعله الزرّ (انظر `MarketingSettings`).
         */
        $business = Business::find(self::bid());

        /*
         * ومتجرُ أبعاد يسبق الرابط الخارجيّ.
         *
         * من نشر متجره عندنا فذاك موقعُه: زرٌّ يفتح صفحةً قديمة بينما متجره
         * الحيّ في مكانٍ آخر يُرسل زبونَه إلى الخطأ. والخارجيّ يبقى لمن لم
         * ينشر — أو لمن له موقعٌ آخر ولم يفتح متجرًا هنا.
         *
         * وباقةٌ لا تبيع الموقع لا يُخدم عليها متجرُ أبعاد (`Storefront::serving`)
         * — فلا يقود الزرُّ إلى ٤٠٤.
         */
        if ($business && Storefront::published($business) && PlanFeatures::allows($business, 'website')) {
            /*
             * والعنوانُ ما يُخدَم لا ما يُبنى — `canonical` مصدرُه الواحد.
             *
             * كان `Storefront::url` يبني النطاقَ الفرعيّ دائمًا، ولو كانت
             * النطاقاتُ الفرعيّة مطفأة (`storefront.subdomains`): فيفتح الزرُّ
             * `slug.abaadapp.om` ولا شيءَ يُجيب عليه، والمتجرُ حيٌّ على
             * `/s/{slug}`. و`canonical` يعرف الثلاثة: نطاقَ التاجر النشط،
             * ثمّ الفرعيَّ إن فُعّل، ثمّ `/s/` — وبمعرّف النشاط يُحترم نطاقُه.
             */
            return Storefront::canonical($business->site_slug, (int) $business->id);
        }

        $site = MarketingSettings::group(self::bid(), 'website');

        if (($site['site_on'] ?? '1') !== '1') {
            return null;
        }

        $raw = trim((string) ($site['site_domain'] ?? ''));

        if ($raw === '') {
            return null;
        }

        if (! preg_match('#^https?://#i', $raw)) {
            if (str_contains($raw, ':')) {
                return null;
            }
            $raw = 'https://'.$raw;
        }

        return filter_var($raw, FILTER_VALIDATE_URL) ? $raw : null;
    }

    /** فروع النشاط الحالي */
    /**
     * فروعُ المتجر لمبدّل الفروع في الشريط العلويّ — الاسمُ والعنوان بلا عدّ.
     *
     * `branches()` تعدّ لكلّ فرعٍ طلباتِه وأجهزتَه ليُعرضا في تأكيد حذفه. والشريطُ
     * يُرسم في كلّ صفحةٍ ولا يقرأ العدَّين — فكان كلُّ فتحِ صفحةٍ يعدّ طلباتِ المتجر
     * كلَّها ليرسم قائمةَ أسماء، وعدٌّ يكبر مع كلّ بيع.
     *
     * @return list<array{id: int, name: string, phone: ?string, address: ?string}>
     */
    public static function branchChoices(): array
    {
        return Branch::where('business_id', self::bid())
            ->orderBy('id')->get(['id', 'name', 'phone', 'address'])
            ->map(fn ($b) => ['id' => $b->id, 'name' => $b->name, 'phone' => $b->phone, 'address' => $b->address])
            ->all();
    }

    /**
     * فروع المتجر — ومعها ما يتعلّق بكل فرع.
     *
     * العددان ليسا زينة: زرّ الحذف كان يسأل «حذف هذا الفرع؟» بلا أن يقول إن
     * فيه أربعمئة فاتورة وصندوقَين. وتحذيرٌ يمنع الضغطة أنفع من سلّةٍ
     * تُصلحها بعدها — فمن يقرأ العدد يتوقّف، ومن لا يقرؤه يضغط.
     */
    public static function branches(): array
    {
        return Branch::where('business_id', self::bid())
            ->withCount([
                'orders as orders_count' => fn ($q) => $q->sold(),
                'devices as devices_count',
            ])
            ->orderBy('id')->get()
            ->map(fn ($b) => [
                'id' => $b->id, 'name' => $b->name, 'phone' => $b->phone, 'address' => $b->address,
                'orders' => (int) $b->orders_count,
                'devices' => (int) $b->devices_count,
            ])->all();
    }

    /* ============================ Super Admin ============================ */

    public static function superStats(): array
    {
        $mStart = now()->startOfMonth();
        $lmStart = now()->subMonthNoOverflow()->startOfMonth();
        $yStart = now()->startOfYear();
        $lyStart = now()->subYear()->startOfYear();

        // القيم (إجمالي)
        $total = Business::real()->count();
        $active = Business::real()->where('status', 'نشط')->count();
        /*
         * المستخدمون: كما تعدّهم شاشتهم لا كما يعدّهم الجدول.
         *
         * كان `User::count()` يجمع موظّفي المتجر التجريبيّ الثمانية إلى
         * الحقيقيّين — وقائمةُ «المستخدمون» تستثنيهم. فالبطاقة تقول أحد عشر
         * والقائمة تعرض ثلاثة، والرقمان لشيءٍ واحد.
         */
        $realUsers = fn () => User::whereDoesntHave('business', fn ($w) => $w->where('is_demo', true));
        $users = $realUsers()->count();
        /*
         * المشتركون من صفوف المتاجر لا من جدول الاشتراكات — انظر
         * Business::scopeSubscribed. والجدول يبقى للمال لا للعدّ.
         */
        $subscribed = Business::subscribed()->count();
        $trialing = Business::trialing()->count();

        // اتجاهات حقيقية = نمو التسجيلات (هذا الشهر مقابل الشهر السابق)
        $bizNew = Business::real()->where('starts_at', '>=', $mStart)->count();
        $bizNewLast = Business::real()->where('starts_at', '>=', $lmStart)
            ->where('starts_at', '<', $mStart)->count();
        $activeNew = Business::real()->where('status', 'نشط')->where('starts_at', '>=', $mStart)->count();
        $activeNewLast = Business::real()->where('status', 'نشط')
            ->where('starts_at', '>=', $lmStart)->where('starts_at', '<', $mStart)->count();
        $usersNew = $realUsers()->where('created_at', '>=', $mStart)->count();
        $usersNewLast = $realUsers()->where('created_at', '>=', $lmStart)
            ->where('created_at', '<', $mStart)->count();
        $subsNew = Business::subscribed()->where('starts_at', '>=', $mStart)->count();
        $subsNewLast = Business::subscribed()->where('starts_at', '>=', $lmStart)
            ->where('starts_at', '<', $mStart)->count();

        /*
         * الإيراد الشهري المتكرّر: الاشتراكات السارية منسوبةً إلى الشهر.
         *
         * لا مجموع الفواتير: فاتورةٌ سنوية تُدفع مرّةً واحدة تجعل شهرًا يبدو
         * عظيمًا وأحد عشر شهرًا تبدو خرابًا. والمتكرّر يقيس ما يتكرّر — وهو ما
         * يُبنى عليه قرارٌ في هذا العمل.
         *
         * والقسمة على عدد أشهر الدورة: اشتراك سنوي بـ١٢٠ يساوي ١٠ في الشهر.
         */
        $mrrAt = function ($moment) {
            return (float) Subscription::where('status', 'نشط')
                ->where('starts_at', '<=', $moment)
                ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>=', $moment))
                ->get()
                ->sum(function ($sub) {
                    $months = $sub->starts_at && $sub->ends_at
                        ? max(1, round($sub->starts_at->diffInDays($sub->ends_at) / 30))
                        : 1;

                    return (float) $sub->amount / $months;
                });
        };
        $mrr = $mrrAt(now());
        $mrrLast = $mrrAt($lmStart);

        /*
         * الفاقد: من كان معك أول الشهر وليس معك الآن.
         *
         * يُحسب من الحالة الفعلية لا من عدّاد «الاشتراكات المنتهية» — ذاك يعدّ
         * دوراتٍ قديمة لعملاء جدّدوا، فيقول إنك تخسر وأنت تكسب.
         */
        $churned = Business::real()->where('starts_at', '<', $mStart)
            ->where(fn ($q) => $q->whereIn('status', ['معطل', 'معطّل'])->orWhere('ends_at', '<', now()))
            ->where('updated_at', '>=', $mStart)
            ->count();
        $activeAtStart = max(1, Business::real()->where('starts_at', '<', $mStart)->count());
        $churnRate = round($churned / $activeAtStart * 100);

        /*
         * كم كان في التجربة أوّل الشهر — ليُقاس عليه ما فيها الآن.
         *
         * والفحص «كما كان يومَها» لا كما هو اليوم: من دفع بعد أوّل الشهر كان
         * في التجربة حينها، فعدُّه اليوم خارجَها يجعل الرقم القديم أصغر ممّا
         * كان — فتقول البطاقة إنّ التجربة تنمو وهي تنكمش.
         */
        $trialingAt = fn ($moment) => Business::real()
            ->where('starts_at', '<=', $moment)
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>=', $moment))
            ->whereNotIn('status', ['معطل', 'معطّل'])
            ->whereNotExists(
                fn ($q) => $q->selectRaw('1')->from('invoices')
                    ->whereColumn('invoices.business_id', 'businesses.id')
                    ->where('invoices.status', 'مدفوعة')
                    ->where('invoices.issued_at', '<=', $moment),
            )
            ->count();
        $trialingLast = $trialingAt($mStart);

        // الإيرادات: الشهر مقابل السابق، والسنة مقابل السابقة (فواتير مدفوعة فعليًا)
        $paid = fn () => Invoice::where('status', 'مدفوعة');
        $monthly = (float) $paid()->where('issued_at', '>=', $mStart)->sum('amount');
        // والحدُّ الأعلى مفتوح كما في لوحة التاجر — `issued_at` تاريخٌ بلا ساعة
        $monthlyLast = (float) $paid()->where('issued_at', '>=', $lmStart)
            ->where('issued_at', '<', $mStart)->sum('amount');
        $yearly = (float) $paid()->where('issued_at', '>=', $yStart)->sum('amount');
        $yearlyLast = (float) $paid()->whereBetween('issued_at', [$lyStart, $yStart])->sum('amount');

        return [
            array_merge(['label' => __('إجمالي الشركات'), 'value' => (string) $total, 'icon' => 'building-2', 'color' => 'primary'], self::trend($bizNew, $bizNewLast)),
            array_merge(['label' => __('الشركات النشطة'), 'value' => (string) $active, 'icon' => 'circle-check', 'color' => 'success'], self::trend($activeNew, $activeNewLast)),
            /*
             * الإيراد الشهري المتكرّر والفاقد — لا عدد المستخدمين.
             *
             * «إجمالي الشركات» و«المستخدمون» أرقامٌ ترتفع ولا تُدار: تصعد وأنت
             * تخسر، ولا تقول متى. والمنصّة تُدار برقمين — كم يدخل شهريًّا، وكم
             * خرج ومن.
             */
            array_merge(['label' => __('الإيراد الشهري المتكرّر'), 'value' => self::money($mrr), 'icon' => 'repeat', 'color' => 'primary'], self::trend($mrr, $mrrLast)),
            /*
             * وشكلُها شكلُ أخواتها: رقمٌ واحد في الوسط ونسبةٌ تحته.
             *
             * كانت وحدها تكتب رقمين في خانة القيمة («٢ · ١٥٪»)، ورقمًا ثالثًا
             * في خانة الاتجاه هو عددٌ لا نسبة — بينما كلُّ بطاقةٍ في الشبكة
             * تقول نسبةً. فتُقرأ الشبكةُ صفًّا واحدًا إلّا هي.
             *
             * والنسبة هي نسبةُ الفاقد لا تغيّرَه: هي ما يُدار به، وهي التي
             * كانت محشورةً في القيمة. والسهم أحمرُ نازل ما دام أحدٌ خرج، وأخضرُ
             * حين لا يخرج أحد — ارتفاع الفاقد ليس نموًّا.
             */
            [
                'label' => __('الفاقد هذا الشهر'), 'value' => (string) $churned, 'icon' => 'user-minus',
                'trend' => ($churned > 0 ? '−' : '').$churnRate.'%',
                'up' => $churned === 0,
                'color' => $churned > 0 ? 'danger' : 'success',
            ],
            array_merge(['label' => __('المشتركون'), 'value' => (string) $subscribed, 'icon' => 'badge-check', 'color' => 'success'], self::trend($subsNew, $subsNewLast)),
            /*
             * التجربة بطاقةٌ مستقلّة لا رقمٌ مخلوطٌ بالمشتركين.
             *
             * من دخل بأربعة عشر يومًا مجّانًا ليس إيرادًا ولا مدينًا — وخلطه
             * بمن يدفع يجعلك تقرأ خمسةً وأنت تعرف أن اثنين لم يدفعا ريالًا.
             */
            /*
             * وهذه كانت البطاقة الوحيدة بلا اتجاه: سطرٌ ناقصٌ تحتها يجعلها
             * أقصر من جاراتها في الشبكة، ورقمًا لا يُقاس عليه شيء.
             *
             * والمقياس: كم كان فيها أوّل الشهر. ونموُّ التجربة خيرٌ — فالسهم
             * أخضرُ صاعد حين يزيدون.
             */
            array_merge(
                [
                    'label' => __('في التجربة'), 'value' => (string) $trialing, 'icon' => 'hourglass',
                    'color' => $trialing > 0 ? 'warning' : 'secondary',
                ],
                self::trend($trialing, $trialingLast),
            ),
            array_merge(['label' => __('المستخدمون'), 'value' => (string) $users, 'icon' => 'users', 'color' => 'info'], self::trend($usersNew, $usersNewLast)),
            array_merge(['label' => __('الإيرادات الشهرية'), 'value' => self::money($monthly), 'icon' => 'wallet', 'color' => 'warning'], self::trend($monthly, $monthlyLast)),
            array_merge(['label' => __('الإيرادات السنوية'), 'value' => self::money($yearly), 'icon' => 'trending-up', 'color' => 'primary'], self::trend($yearly, $yearlyLast)),
        ];
    }

    /**
     * صفُّ متجرٍ كما تقرؤه الشاشات وأوراق الطباعة — شكلٌ واحد لا شكلان.
     *
     * @return array<string, mixed>
     */
    public static function businessRow(Business $b): array
    {
        return [
            'id' => $b->id,
            'name' => $b->name,
            'name_en' => $b->name_en,
            'type' => $b->type,
            'owner' => $b->owner_name,
            'phone' => $b->phone,
            'email' => $b->email,
            'plan' => $b->plan?->name ?? '—',
            'status' => $b->status,
            'registered' => optional($b->starts_at)->format('Y-m-d') ?? '—',
            'branches' => $b->branches_count,
            'logo' => $b->logo,
            'city' => $b->city,
            'country' => $b->country,
        ];
    }

    /** قائمة المتاجر في لوحة المنصّة — الحقيقيّة وحدها */
    public static function businesses(): array
    {
        return Business::real()->with('plan')->orderByDesc('id')->get()
            ->map(fn ($b) => self::businessRow($b))->all();
    }

    /**
     * أداء الشركات — لتقرير المنصة.
     *
     * كانت مقصورةً على «محل ورود»: بقيّةٌ من كون النظام محلَّ ورودٍ يومًا.
     * فتقرير المنصة كان يُخرج نوعًا واحدًا ويسقط المخابز والمغاسل والورش —
     * تقريرٌ ناقصٌ لا يقول إنه ناقص.
     */
    public static function businessPerformance(): array
    {
        /*
         * والمتاجر الحقيقية وحدها، والمبيع من الطلبات وحده.
         *
         * كان التقرير يجمع المتجر التجريبيّ إلى التجّار فيتصدّرهم بمبيعاتٍ
         * مخترَعة، ويعدّ الملغى والمعلّق طلبات — فرقمُ «الطلبات» في التقرير
         * يخالف رقمَه في ملفّ المتجر نفسه، وكلاهما عن الشيء ذاته.
         */
        $sold = fn ($q) => $q->sold();

        return Business::real()->with('plan')
            ->withCount(['products', 'users', 'orders as orders_count' => $sold])->get()->map(fn ($b) => [
                'id' => $b->id,
                'name' => $b->name,
                'logo' => $b->logo,
                'owner' => $b->owner_name,
                'city' => $b->city,
                'branches' => $b->branches_count,
                'employees' => (int) $b->users_count,
                'products' => (int) $b->products_count,
                'orders' => (int) $b->orders_count,
                'status' => $b->status,
                'plan' => $b->plan?->name ?? '—',
                'sales' => (float) Order::where('business_id', $b->id)->sold()->sum('total'),
            ])->all();
    }

    public static function plans(): array
    {
        return Plan::orderBy('id')->get()->map(fn ($p) => [
            'name' => $p->name,
            'monthly' => (float) $p->monthly_price,
            'yearly' => (float) $p->yearly_price,
            'color' => $p->color,
            'popular' => (bool) $p->is_popular,
            'features' => $p->features ?? [],
        ])->all();
    }

    public static function subscriptions(): array
    {
        return Subscription::with('business', 'plan')->orderByDesc('id')->get()->map(fn ($s) => [
            'id' => $s->id,
            'business_id' => $s->business_id,
            'plan_id' => $s->plan_id,
            // قطاعُ المتجر — نافذةُ التعديل تعرض باقاتِ قطاعه وحده (`Sectors`)
            'sector_id' => $s->business?->sector_id,
            'business' => $s->business?->name ?? '—',
            'plan' => $s->plan?->name ?? '—',
            'start' => optional($s->starts_at)->format('Y-m-d') ?? '—',
            'end' => optional($s->ends_at)->format('Y-m-d') ?? '—',
            'amount' => (float) $s->amount,
            'payment' => $s->payment_status,
            'status' => $s->status,
            // زرُّ المنحة في نافذة التعديل — لمتجرٍ يُسأل عنها وحده (`AdminGrants::asked`)
            'grantable' => $s->business ? AdminGrants::asked($s->business) : false,
        ])->all();
    }

    public static function invoices(): array
    {
        return Invoice::with('business', 'plan')->orderByDesc('id')->get()->map(fn ($i) => [
            'id' => $i->id,
            'number' => $i->number,
            'business' => $i->business?->name ?? '—',
            /*
             * وعمودُ «الباقة» يقول ما بيعَ لا ما فُقد.
             *
             * فاتورةُ حزمةِ رسائلَ لا باقةَ لها عمدًا (انظر `WhatsAppPacks::approve`)،
             * فكانت تُقرأ «—» في دفتر التحصيل: صفٌّ بمبلغٍ ولا أحدَ يعرف
             * مقابلَ ماذا. و`note` يحمل ما بيعَ بكلماتٍ تُقرأ.
             */
            'plan' => $i->plan?->name ?? ($i->note ?: '—'),
            'amount' => (float) $i->amount,
            'date' => optional($i->issued_at)->format('Y-m-d') ?? '—',
            'status' => $i->status,
        ])->all();
    }

    /** أحدث الأنشطة من سجل النشاط (حسب الدور) */
    public static function activities(int $limit = 8): array
    {
        $u = auth()->user();
        $q = ActivityLog::query()->latest('id');
        if ($u && ! $u->isSuperAdmin()) {
            $q->where('business_id', self::bid());
        }

        /*
         * بطاقة «أحدث الأنشطة» مراقبةٌ لا مرآة.
         *
         * كانت تعرض صاحبَ الشاشة نفسه: يفتح مدير المنصة لوحته فيقرأ «مدير
         * المنصة — سجّل الدخول»، ويفتح التاجر لوحته فيقرأ فعلَه هو قبل قليل.
         * ثمانية أسطر تُدفع فيها أفعالُ من يجب أن يُراقَبوا خارج الشاشة.
         *
         * والسجلّ الكامل (صفحة «سجل النشاط») لا يُمسّ: هو الدليل، ولا يجوز
         * أن يُنقّى — ما يُخفى من بطاقةٍ يبقى في السجلّ.
         */
        $q->whereNotIn('user_id', User::where('role', 'super_admin')->select('id'));

        if ($u && ! $u->isSuperAdmin()) {
            /*
             * ولوحة التاجر تعرض موظفيه وحدهم: لا أفعاله هو، ولا ما جرى عبر
             * انتحال الدعم. والبطاقة تتبع صفحة «سجل النشاط» في الحكم نفسه،
             * فلا يقرأ التاجر في اللوحة سطرًا لا يجده في السجلّ فيحتار.
             */
            $q->whereNotIn('user_id', User::where('business_id', self::bid())
                ->where('role', 'admin')->select('id'))
                ->whereNull('impersonator_id');
        }

        return $q->limit($limit)->get()->map(fn ($a) => [
            // «عبر الدعم» تُلحق بالاسم: السطر الواحد لا يتّسع لشارة
            'text' => $a->user_name
                .($a->impersonator_name ? ' ('.__('عبر الدعم').')' : '')
                .' — '.BoutiqueAccess::activity($a->subject_type, $a->description, $u),
            'time' => optional($a->created_at)?->diffForHumans() ?? '—',
            'icon' => $a->icon,
            'color' => $a->color,
        ])->all();
    }

    /* ============================ Admin ============================ */

    /** ملخّص أداء يوم واحد لنشاط (يُستخدم في الملخّص اليومي التلقائي) */
    public static function dailySummaryFor(int $bid, ?\Illuminate\Support\Carbon $date = null): array
    {
        $date = $date ? $date->copy() : now();
        $start = $date->copy()->startOfDay();
        $end = $date->copy()->endOfDay();

        $orders = fn () => Order::where('business_id', $bid)->sold()
            ->whereBetween('ordered_at', [$start, $end]);
        $ordersSales = (float) $orders()->sum('total');
        $count = $orders()->count();
        // والمتوسّطُ طلباتٌ على طلبات — الفاتورةُ اليدويّة ليست طلبًا (انظر `adminStats`)
        $avg = $count ? $ordersSales / $count : 0;
        // والمبيعاتُ الطلباتُ وفواتيرُ العملاء التي لا طلبَ لها — كبطاقة اللوحة
        $sales = $ordersSales + StandaloneInvoiceSales::total($bid, $start, $start->copy()->addDay());
        $newCustomers = Customer::where('business_id', $bid)->whereBetween('created_at', [$start, $end])->count();
        // المصروفاتُ التشغيليّة من الدفتر — المصدرُ الواحد (`Ledger::operatingExpenses`)
        $expenses = Ledger::operatingExpenses($bid, $start, $start->copy()->addDay());

        /*
         * و«صافي الأرباح» ربحٌ لا «المبيعات − المصروفات».
         *
         * كان إجماليَّ الطلبات بضريبتها ناقصَ المصروف: بلا تكلفةِ بضاعة، وبضريبةٍ
         * تُورَّد داخلَ الربح، وبلا فاتورةٍ يدويّة. فالتعريفُ تعريفُ اللوحة:
         * صافي الإيرادات من الدفتر − تكلفة البضاعة − المصروفات التشغيليّة.
         */
        $revenue = Ledger::netRevenue($bid, $start, $start->copy()->addDay());
        $cogs = self::cogsFor($bid, $start, $start->copy()->addDay());

        $top = OrderItem::whereHas('order', fn ($w) => $w->where('business_id', $bid)->sold()
            ->whereBetween('ordered_at', [$start, $end]))
            ->selectRaw('name, SUM(quantity) as q')->groupBy('name')->orderByDesc('q')->first();

        // مقارنة بأمس (لاتجاه المبيعات)
        $prevSales = (float) Order::where('business_id', $bid)->sold()
            ->whereBetween('ordered_at', [$start->copy()->subDay(), $end->copy()->subDay()])->sum('total')
            + StandaloneInvoiceSales::total($bid, $start->copy()->subDay(), $start);

        return [
            'date' => $start->format('Y-m-d'),
            'sales' => round($sales, 3),
            'orders' => $count,
            'avg' => round($avg, 3),
            'new_customers' => $newCustomers,
            'expenses' => round($expenses, 3),
            'net' => round($revenue - $cogs - $expenses, 3),
            'top_product' => $top?->name,
            'top_qty' => (int) ($top->q ?? 0),
            'trend' => self::trend($sales, $prevSales),
        ];
    }

    /**
     * بطاقاتُ لوحة التحكم.
     *
     * و`$money = false` لمن لا يرى أرقامَها الماليّة (`Permissions::seesDashboardMoney`):
     * ثلاثُ بطاقاتٍ بلا مال — عددُ الطلبات وعددُ العملاء والمنتجاتُ منخفضةُ
     * المخزون — ولا يُحسب قبلها رقمٌ ماليٌّ واحد: الرجوعُ قبل أوّل استعلامِ مال.
     */
    public static function adminStats(bool $money = true, ?ReportingPeriod $period = null): array
    {
        $bid = self::bid();
        /*
         * ═══ وبطاقاتُ النشاط تتبع فترةَ اللوحة (قرار المالك 2026-12-08) ═══
         *
         * المبيعات، وعددُ الطلبات، ومتوسّطُ الطلب، والمصروفات، وصافي الأرباح —
         * للفترة المختارة (`PeriodControls`) مقارنةً بالفترة السابقة المكافئة
         * (`ReportingPeriod::previous`). والافتراضيُّ «هذا الشهر» كما كانت.
         * و«اليوم» نبضٌ يوميٌّ ثابتٌ باسمه، والأرصدةُ (المستحقات، الروابط،
         * العملاء، المخزون) حالُ الآن — لا تتبع الفترة ولا تُصفَّر عند بدايتها.
         *
         * والحدّان `[start, end)` — بلا «كل الفترات» حدٌّ ولا مقارنة.
         */
        $period ??= ReportingPeriod::preset('month');
        $start = $period->start;
        $end = $period->end;
        $prev = $period->previous();
        $inPeriod = fn ($q) => $period->bound($q, 'ordered_at');
        $inPrev = fn ($q) => $q->where('ordered_at', '>=', $prev[0])->where('ordered_at', '<', $prev[1]);
        $trendOf = fn (float $cur, ?float $before) => $before === null ? [] : self::trend($cur, $before);

        $orders = fn () => Order::where('business_id', $bid)->sold()
            ->when(self::currentBranchId(), fn ($q) => $q->where('branch_id', self::currentBranchId()));

        $ordersPeriod = $inPeriod($orders())->count();
        $ordersPrev = $prev ? $inPrev($orders())->count() : null;

        if (! $money) {
            return [
                self::ordersCountCard($ordersPeriod, $ordersPrev),
                self::customersCard($bid, $prev ? [$start, $end, $prev[0], $prev[1]] : null),
                self::lowStockCard($bid),
            ];
        }

        /*
         * المبيعات: اليوم/أمس، والشهر/الشهر السابق — الطلباتُ وفواتيرُ العملاء.
         *
         * كانت الطلباتُ وحدها، ففاتورةُ العميل اليدويّة — ولا طلبَ لها —
         * تغيب عن البطاقتين وتحضر في «صافي الأرباح» تحتهما. فيُجمع إلى الطلبات
         * ما رحّلته الفاتورةُ يومَ صدورها، شاملًا ضريبتَه كما `orders.total`؛
         * والمولودةُ من طلبٍ لا قيدَ لها فلا تُعدّ ثانيةً. انظر
         * `StandaloneInvoiceSales`.
         */
        $branch = self::currentBranchId();
        // «كل الفترات» بلا بداية: الفاتورةُ تُقرأ من أوّل التاريخ
        $invoices = fn (?Carbon $from, ?Carbon $to) => StandaloneInvoiceSales::total($bid, $from ?? Carbon::create(1970, 1, 1), $to, $branch);

        $ordersSalesMonth = (float) $inPeriod($orders())->sum('total');
        $salesMonth = $ordersSalesMonth + $invoices($start, $end);

        /*
         * ═══ وحدُّ الشهرين لا يقع في الشهرين ═══
         *
         * كان الشهرُ الماضي `whereBetween([$lmStart, $mStart])` — و`between`
         * تشمل الطرفين — بينما الشهرُ الجاري `>= $mStart`. فما وقع على الحدّ
         * نفسِه يُحسب في الاثنين.
         *
         * وأثرُه في المصروفات ظاهرٌ لا نادر: `spent_at` عمودُ تاريخٍ بلا ساعة،
         * فمصروفُ اليوم الأوّل من الشهر — وهو يومُ الإيجار والرواتب
         * والاشتراكات — يقع على الحدّ بالضبط. جرّبتُه: إيجارٌ بثلاثمئة يُقرأ
         * ثلاثمئةً هذا الشهر **وثلاثمئةً الشهر الماضي**، فتقول البطاقة عن
         * مصروفٍ جديدٍ كلَّه «لا تغيّر». ويُنفخ به «صافي أرباح» الشهر الماضي
         * فيكذب الاتجاهُ في بطاقتين.
         *
         * فالحدُّ الأعلى مفتوحٌ دائمًا: `>= البداية` و`< بداية التالي`.
         */
        $ordersSalesLastMonth = $prev ? (float) $inPrev($orders())->sum('total') : 0.0;
        $salesLastMonth = $prev ? $ordersSalesLastMonth + $invoices($prev[0], $prev[1]) : null;

        $ordersMonth = $ordersPeriod;
        $ordersLastMonth = $ordersPrev;

        /*
         * متوسط قيمة الطلب: هذا الشهر مقابل السابق — طلباتٌ على طلبات.
         *
         * والفاتورةُ اليدويّة ليست طلبًا ولا تُعدّ في «عدد الطلبات»، فلو قُسم
         * مجموعُها على عدد الطلبات لَنفخت متوسّطًا لا طلبَ وراءه.
         */
        $avg = $ordersMonth ? $ordersSalesMonth / $ordersMonth : 0;
        $avgLast = $prev ? ($ordersLastMonth ? $ordersSalesLastMonth / $ordersLastMonth : 0) : null;

        /*
         * المصروفات وصافي الأرباح: هذا الشهر مقابل السابق — من الدفتر.
         *
         * كانت جدولَ المصروفات المدفوعة وحده: الإيجارُ يُطرح والرواتبُ
         * والإهلاكُ لا. فالرقمُ المصروفاتُ التشغيليّة كلُّها (`Ledger::
         * operatingExpenses`)، وهو نفسُه في التقارير والمالية. ونطاقُه
         * النشاطُ كلُّه كما كان — البطاقةُ لم تكن تُرشَّح بالفرع.
         */
        $expMonth = Ledger::operatingExpenses($bid, $start, $end);
        $expLastMonth = $prev ? Ledger::operatingExpenses($bid, $prev[0], $prev[1]) : null;

        /*
         * ═══ «صافي الأرباح» ربحٌ لا فرقُ طرحٍ بين رقمين ═══
         *
         * كان `مبيعات الشهر − مصروفات الشهر`: بلا تكلفةِ بضاعةٍ أصلًا،
         * وبالضريبة داخلَ الإيراد. فمحلٌّ باع بألفٍ اشتراه بستّمئة وأنفق
         * مئتين يقرأ «صافي ربح ٨٠٠» وربحُه مئتان — أربعةُ أضعاف، على أوّل
         * شاشةٍ يفتحها صاحب المحلّ كلَّ صباح، وفي الملخّص اليوميّ الذي يصله
         * بالبريد.
         *
         * والتعريفُ واحدٌ هنا وفي التقارير والمالية (`reportSummary` و
         * `Profitability`):
         *   صافي الإيرادات − تكلفة البضاعة المباعة − المصروفات التشغيليّة
         *
         * وصافي الإيرادات من الدفتر (`Ledger::netRevenue`) لا من الطلبات: بلا
         * ضريبة — التزامٌ يُورَّد لا إيرادٌ يُملك —، وبفاتورة العميل اليدويّة
         * التي لا طلبَ لها، والفاتورةُ المولودة من طلب لا تُعدّ ثانيةً.
         *
         * والإيرادُ والتكلفةُ يتبعان الفرعَ المختار كما تتبعه المبيعات:
         * بطاقاتُ اللوحة كلُّها مقيَّدةٌ به، ولو بقيت التكلفةُ على المتجر كلِّه
         * لَقرأ صاحبُ فرعٍ صغيرٍ خسارةً من بضاعةٍ باعها غيرُه.
         */
        $revenueMonth = Ledger::netRevenue($bid, $start, $end, $branch);
        $cogsMonth = self::cogsFor($bid, $start, $end, $branch);
        $net = $revenueMonth - $cogsMonth - $expMonth;
        $netLast = $prev
            ? Ledger::netRevenue($bid, $prev[0], $prev[1], $branch) - self::cogsFor($bid, $prev[0], $prev[1], $branch) - $expLastMonth
            : null;

        // اتجاه المصروفات معكوس: زيادتها اتجاه سلبي (أحمر)
        $expTrend = $trendOf($expMonth, $expLastMonth);
        if ($expTrend !== []) {
            $expTrend['up'] = ! $expTrend['up'];
        }

        /*
         * ═══ كلُّ بطاقات النشاط تتبع الفترة — ولا بطاقتان برقمٍ واحد (قرار المالك 2026-12-09) ═══
         *
         * كانت «مبيعات اليوم» و«مقبوضات اليوم» ثابتتين على اليوم بجوار «مبيعات
         * الشهر» — فمن اختار السنة رأى رقمين لليوم بين أرقام السنة، ومن اختار
         * اليوم رأى بطاقتين برقمٍ واحد. فالمبيعاتُ بطاقةٌ واحدة والمقبوضاتُ
         * بطاقةٌ واحدة، وكلتاهما للفترة المختارة، وعنوانُهما باسمها («مبيعات
         * اليوم»، «مبيعات الشهر»…). والتطبيقُ المثبَّت (`todayCards`) يبقى على اليوم.
         *
         * ولكلّ بطاقةٍ مفتاحٌ ثابت (`key`) وعناوينُها القديمة (`aliases`) — فتخصيصُ
         * التاجر المحفوظ بالعنوان ينتقل إلى المفتاح ولا يضيع (`StatGrid`).
         */
        $versus = self::versusNote($period);
        $withVersus = fn (array $trend) => $trend === [] ? [] : $trend + ['versus' => $versus];

        $expTrend = $expTrend === [] ? [] : $expTrend + ['versus' => $versus];

        $cards = [
            self::keyed(array_merge(
                ['label' => self::periodLabel('sales', $period), 'value' => self::money($salesMonth), 'icon' => 'trending-up', 'color' => 'success'],
                $withVersus($trendOf($salesMonth, $salesLastMonth)),
                ['hint' => __('نقدًا وآجلًا، يومَ البيع أو صدور الفاتورة')],
            ), 'sales', [__('مبيعات الشهر'), __('مبيعات الفترة')]),
            self::keyed(array_merge(self::ordersCountCard($ordersMonth, $ordersLastMonth), $ordersLastMonth === null ? [] : ['versus' => $versus]), 'orders'),
            self::keyed(array_merge(['label' => __('متوسط قيمة الطلب'), 'value' => self::money($avg), 'icon' => 'calculator', 'color' => 'secondary'], $withVersus($trendOf($avg, $avgLast))), 'average_order'),
            self::keyed(self::customersCard($bid, $prev ? [$start, $end, $prev[0], $prev[1]] : null, true), 'customers'),
            self::keyed(self::lowStockCard($bid), 'low_stock'),
            self::keyed(array_merge(['label' => __('إجمالي المصروفات'), 'value' => self::money($expMonth), 'icon' => 'arrow-down-circle', 'color' => 'danger'], $expTrend), 'expenses'),
            /*
             * وخسارةٌ لا تُرسم خضراء.
             *
             * كان اللونُ `success` مثبَّتًا مهما كان الرقم: خسارةُ خمسِمئةٍ
             * تُعرض في بطاقةٍ خضراء. واللونُ أوّلُ ما تقرؤه العينُ على لوحةٍ
             * فيها ثماني بطاقات — قبل الرقم وقبل عنوانه.
             */
            self::keyed(array_merge([
                'label' => __('صافي الأرباح'), 'value' => self::money($net), 'icon' => 'piggy-bank',
                'color' => $net < 0 ? 'danger' : 'success',
            ], $withVersus($trendOf($net, $netLast))), 'net_profit'),
        ];

        // والمالُ بجوار البيع لا داخلَه — انظر `moneyCards`؛ والمقبوضاتُ للفترة نفسِها
        array_splice($cards, 1, 0, self::moneyCards($bid, $branch, $period));

        return $cards;
    }

    /** مفتاحٌ ثابتٌ وعناوينُ قديمة — العنوانُ الحاليُّ منها دائمًا (`StatGrid::migrateHidden`) */
    private static function keyed(array $card, string $key, array $aliases = []): array
    {
        return $card + ['key' => $key, 'aliases' => array_values(array_unique([...$aliases, $card['label']]))];
    }

    /**
     * عنوانُ بطاقة النشاط باسم فترتها — «مبيعات اليوم»، «مقبوضات الشهر السابق»…
     *
     * والفترةُ بتاريخٍ معيّن (شهرٌ أو سنةٌ أو نطاقٌ أو مخصّصة) «الفترة»: اسمُها
     * وتاريخاها في شريط الفترة فوق البطاقات.
     */
    public static function periodLabel(string $what, ReportingPeriod $period): string
    {
        $kind = $period->range() ?? $period->kind;

        return match ($what) {
            'sales' => match ($kind) {
                'today' => __('مبيعات اليوم'),
                'yesterday' => __('مبيعات أمس'),
                'week' => __('مبيعات الأسبوع'),
                'previous_week' => __('مبيعات الأسبوع السابق'),
                'month' => $period->range() === 'month' ? __('مبيعات الشهر') : __('مبيعات الفترة'),
                'previous_month' => __('مبيعات الشهر السابق'),
                'year' => $period->range() === 'year' ? __('مبيعات السنة') : __('مبيعات الفترة'),
                'previous_year' => __('مبيعات السنة السابقة'),
                'all' => __('مبيعات كل الفترات'),
                default => __('مبيعات الفترة'),
            },
            default => match ($kind) {
                'today' => __('مقبوضات اليوم'),
                'yesterday' => __('مقبوضات أمس'),
                'week' => __('مقبوضات الأسبوع'),
                'previous_week' => __('مقبوضات الأسبوع السابق'),
                'month' => $period->range() === 'month' ? __('مقبوضات الشهر') : __('مقبوضات الفترة'),
                'previous_month' => __('مقبوضات الشهر السابق'),
                'year' => $period->range() === 'year' ? __('مقبوضات السنة') : __('مقبوضات الفترة'),
                'previous_year' => __('مقبوضات السنة السابقة'),
                'all' => __('مقبوضات كل الفترات'),
                default => __('مقبوضات الفترة'),
            },
        };
    }

    /**
     * ما تُقارَن به الفترة — يُكتب بجوار نسبة المقارنة فلا تُقرأ النسبةُ بلا أساس.
     *
     * الأزرارُ السريعة باسم سابقتها، وغيرُها بتاريخي الفترة السابقة (`ReportingPeriod::previous`).
     */
    public static function versusNote(ReportingPeriod $period): ?string
    {
        $prev = $period->previous();
        if ($prev === null) {
            return null;
        }

        return match ($period->range() ?? $period->kind) {
            'today' => __('مقارنة بأمس'),
            'week' => __('مقارنة بالأسبوع السابق'),
            'month' => $period->range() === 'month' ? __('مقارنة بالشهر السابق') : null,
            'year' => $period->range() === 'year' ? __('مقارنة بالسنة السابقة') : null,
            default => null,
        } ?? __('مقارنة بـ :from – :to', [
            'from' => $prev[0]->toDateString(),
            'to' => $prev[1]->copy()->subDay()->toDateString(),
        ]);
    }

    /**
     * بطاقاتُ اليوم وحدها — للتطبيق المثبَّت (`/app`): مبيعاتُ اليوم ثمّ `moneyCards`.
     *
     * هي البطاقاتُ الأولى في اللوحة بترتيبها ومن الدوالّ نفسِها، فلا يقول
     * الهاتفُ رقمًا غيرَ ما تقوله اللوحة. ولا يُحسب معها ما لا يُعرض: الشهرُ
     * والأرباحُ والمخزونُ تبقى للوحة.
     *
     * ولمن لا يرى المال (`$money = false`): «طلبات اليوم» عددًا، و«عدد العملاء»،
     * و«منتجات منخفضة المخزون» — ولا يُحسب رقمٌ ماليّ.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function todayCards(bool $money = true): array
    {
        $bid = self::bid();
        $branch = self::currentBranchId();

        if (! $money) {
            return [
                self::ordersTodayCard($bid, $branch),
                self::customersCard($bid, [now()->startOfMonth(), now()->startOfMonth()->addMonthNoOverflow(), now()->subMonthNoOverflow()->startOfMonth(), now()->startOfMonth()]),
                self::lowStockCard($bid),
            ];
        }

        // فترةُ «اليوم» نفسُها التي تقرؤها اللوحة على «اليوم» — فالبطاقاتُ هي بطاقاتُها حرفًا ورقمًا
        return [self::salesTodayCard($bid, $branch), ...self::moneyCards($bid, $branch, ReportingPeriod::preset('today'))];
    }

    /** «طلبات اليوم» عددًا مقابل أمس — الطلباتُ المباعة في الفرع المختار، بلا مبالغها */
    private static function ordersTodayCard(int $bid, ?int $branch): array
    {
        $on = fn (Carbon $day) => Order::where('business_id', $bid)->sold()
            ->when($branch, fn ($q) => $q->where('branch_id', $branch))
            ->whereDate('ordered_at', $day)->count();

        $today = $on(today());

        return array_merge(
            ['label' => __('طلبات اليوم'), 'value' => (string) $today, 'icon' => 'receipt', 'color' => 'info'],
            self::trend($today, $on(today()->subDay())),
        );
    }

    /**
     * «عدد الطلبات» في فترة اللوحة، ومقارنتُه بالسابقة اتّجاهًا — عددٌ لا مال.
     *
     * كان قيمتُه عددَ الطلبات منذ البداية واتّجاهُه الشهر: رقمٌ لعمر المتجر فوق سهمٍ
     * لشهر. فصار نشاطَ الفترة كبقيّة بطاقات النشاط (قرار المالك 2026-12-08).
     */
    private static function ordersCountCard(int $inPeriod, ?int $previous): array
    {
        return array_merge(
            ['label' => __('عدد الطلبات'), 'value' => (string) $inPeriod, 'icon' => 'receipt', 'color' => 'info'],
            $previous === null ? [] : self::trend($inPeriod, $previous),
        );
    }

    /**
     * «عدد العملاء»: رصيدٌ حاليٌّ قيمةً (لا يُصفَّر بفترة)، والجددُ في الفترة مقابل السابقة اتّجاهًا.
     *
     * @param  array{0: ?Carbon, 1: ?Carbon, 2: Carbon, 3: Carbon}|null  $bounds  [بداية، نهاية، بداية السابقة، نهايتها]
     */
    private static function customersCard(int $bid, ?array $bounds, bool $sayNew = false): array
    {
        $total = Customer::where('business_id', $bid)->count();
        $card = ['label' => __('عدد العملاء'), 'value' => (string) $total, 'icon' => 'users', 'color' => 'primary', 'hint' => __('رصيد حالي')];

        if ($bounds === null) {
            return $card;
        }

        [$from, $to, $prevFrom, $prevTo] = $bounds;
        $new = Customer::where('business_id', $bid)
            ->when($from, fn ($q) => $q->where('created_at', '>=', $from))
            ->when($to, fn ($q) => $q->where('created_at', '<', $to))->count();
        $before = Customer::where('business_id', $bid)
            ->where('created_at', '>=', $prevFrom)->where('created_at', '<', $prevTo)->count();

        // والعددُ رصيدٌ حاليّ، والجددُ نشاطُ الفترة — يُقالان معًا بلا خلط
        if ($sayNew) {
            $card['hint'] = self::joinHint([__('رصيد حالي'), __('عملاء جدد في الفترة: :n', ['n' => $new])]);
        }

        return array_merge($card, self::trend($new, $before));
    }

    /**
     * «منتجات منخفضة المخزون» — في الفرع المختار.
     *
     * ═══ والمنخفضُ منخفضٌ في الفرع الذي تنظر إليه ═══
     *
     * كانت البطاقة تقيس `products.quantity` — إجماليَّ الشركة — مهما كان
     * الفرعُ المختار، وبقيّةُ البطاقات كلُّها تتبعه. وشاشةُ المخزون تحكم
     * برصيد الفرع (`Demo::inventory` عبر `Product::statusFor`).
     *
     * جرّبتُها: خمسون في مسقط وواحدةٌ في صلالة وحدُّ التنبيه عشرة، والفرعُ
     * المختار صلالة ⇦ **شاشةُ المخزون تقول «منخفض» واللوحةُ تقول «٠»**.
     * سؤالٌ واحد وجوابان على شاشتين يقرؤهما التاجرُ معًا — فلا يصدّق
     * أيًّا منهما.
     *
     * والقاعدةُ من `BranchStock::books` لا من استعلامٍ ثانٍ يُعيد كتابتها:
     * منتجٌ لم يُوزَّع بعدُ رصيدُه كلُّه في الفرع الأوّل.
     *
     * و«كل الفروع» يبقى على الإجماليّ — هو عرضُ الشركة لا موضعُ بيع.
     */
    private static function lowStockCard(int $bid): array
    {
        $lowStock = self::currentBranchId()
            ? self::lowStockInBranch($bid, (int) self::currentBranchId())
            : Product::where('business_id', $bid)->needsStockAlert()->count();

        return ['label' => __('منتجات منخفضة المخزون'), 'value' => (string) $lowStock, 'icon' => 'alert-triangle', 'trend' => __('تنبيه'), 'up' => false, 'color' => 'warning', 'hint' => __('رصيد حالي')];
    }

    /** «مبيعات اليوم» مقابل أمس — الطلباتُ المباعة وفواتيرُ العملاء يومَ صدورها (انظر `adminStats`) */
    private static function salesTodayCard(int $bid, ?int $branch): array
    {
        $on = fn (Carbon $day) => (float) Order::where('business_id', $bid)->sold()
            ->when($branch, fn ($q) => $q->where('branch_id', $branch))
            ->whereDate('ordered_at', $day)->sum('total')
            + StandaloneInvoiceSales::total($bid, $day->copy()->startOfDay(), $day->copy()->startOfDay()->addDay(), $branch);

        $today = $on(today());
        $yesterday = $on(today()->subDay());

        return self::keyed(array_merge(
            ['label' => __('مبيعات اليوم'), 'value' => self::money($today), 'icon' => 'trending-up', 'color' => 'success'],
            self::trend($today, $yesterday),
            ['versus' => __('مقارنة بأمس')],
            ['hint' => __('نقدًا وآجلًا، يومَ البيع أو صدور الفاتورة')],
        ), 'sales', [__('مبيعات الشهر'), __('مبيعات الفترة')]);
    }

    /**
     * ما وصل، وما بقي على العملاء، وما يُنتظر عبر الروابط — بجوار «مبيعات اليوم».
     *
     * ═══ أربعةُ أسئلةٍ لا رقمٌ واحد ═══
     *
     * «كم بعتُ؟» غيرُ «كم وصلني؟». فاتورةٌ آجلةٌ بمئةٍ صدرت اليوم بيعٌ اليوم ولم
     * يصل منها شيء، وتحصيلُ فاتورةِ الشهر الماضي مالٌ وصل ولا بيعَ فيه اليوم،
     * ورابطٌ بلا فاتورةٍ دُفع مقدّمًا مالٌ وصل ولا بيعَ وراءه أصلًا — يبقى رصيدًا
     * للعميل. فلكلّ سؤالٍ بطاقتُه، ومصدرُه الماليّ القائم لا حسابٌ جديد:
     *
     *   - «مقبوضات اليوم» من الدفتر (`Receipts`): كلُّ مالٍ وصل مرّةً، والردُّ يومَ ردّه؛
     *   - «مستحقات العملاء» من الذمم (`Receivables::outstanding`) — ما تقوله شاشةُ الذمم؛
     *   - «روابط بانتظار الدفع» (`PaymentLinks::awaiting`) — مؤشّرٌ لا دَينٌ يُضاف إلى المستحقات.
     *
     * و«مبيعات اليوم» قبلها كما كانت: الطلباتُ وفواتيرُ العملاء يومَ صدورها،
     * والرابطُ لا يغيّر يومَ بيع ولا يصنع بيعًا.
     *
     * وبطاقةُ الروابط لمتجرٍ له Paymob أو رابطٌ حقيقيّ — من لا يستعمله لا يُشغَل
     * بصفرٍ دائم.
     *
     * @return array<int, array<string, mixed>>
     */
    private static function moneyCards(int $bid, ?int $branch, ?ReportingPeriod $period = null): array
    {
        /*
         * المقبوضاتُ لفترة اللوحة مقارنةً بسابقتها — وبلا فترةٍ اليومُ وأمسُ
         * كما كانت (التطبيقُ المثبَّت `todayCards`). و«كل الفترات» من أوّل
         * التاريخ بلا مقارنة.
         */
        $from = $period ? ($period->start ?? Carbon::create(1970, 1, 1)) : today();
        $to = $period ? ($period->end ?? now()->addYears(100)) : today()->addDay();
        $before = $period ? $period->previous() : [today()->subDay(), today()];
        $in = Receipts::between($bid, $from, $to, $branch);
        $inYesterday = $before ? Receipts::between($bid, $before[0], $before[1], $branch)['total'] : null;
        $refunds = PaymobRefunds::awaiting($bid, $branch);
        /*
         * و«غير منسوب لفرع» في «كل الفروع» لمتجرٍ له فروع — ومتجرُ الفرع الواحد
         * لا يُسأل عن فرعٍ آخر: فاتورتُه بلا فرعٍ في فرعه الوحيد معنًى.
         */
        $branches = $branch === null && Branch::where('business_id', $bid)->count() > 1;
        $free = fn (float $amount) => $branches && abs($amount) > 0.0005
            ? __('غير منسوب لفرع :a', ['a' => self::isolatedMoney($amount)]) : null;

        $cards = [
            array_merge(
                ['label' => $period ? self::periodLabel('receipts', $period) : __('مقبوضات اليوم'), 'value' => self::money($in['total']), 'icon' => 'wallet', 'color' => 'success'],
                $inYesterday === null ? [] : self::trend($in['total'], $inYesterday),
                $period && $inYesterday !== null ? ['versus' => self::versusNote($period)] : [],
                ['hint' => self::joinHint([
                    abs($in['paymob']) > 0.0005 ? __('منه عبر Paymob :a', ['a' => self::isolatedMoney($in['paymob'])]) : null,
                    $in['out'] > 0.0005 ? __('بعد ردّ :a', ['a' => self::isolatedMoney($in['out'])]) : null,
                    $free($in['unattributed']),
                    self::refundsHint($refunds),
                ], __('مالٌ وصل فعلًا'))],
                $period ? ['key' => 'receipts', 'aliases' => array_values(array_unique([__('مقبوضات اليوم'), self::periodLabel('receipts', $period)]))] : [],
            ),
        ];

        $credit = $branch === null ? Receivables::credit($bid) : 0.0;
        $cards[] = [
            'key' => 'receivables', 'aliases' => [__('مستحقات العملاء')],
            'label' => __('مستحقات العملاء'), 'value' => self::money(Receivables::outstanding($bid, $branch)),
            'icon' => 'banknote', 'color' => 'warning',
            'hint' => self::joinHint([
                __('رصيد حالي'),
                __('فواتير قائمة وبيع آجل'),
                $credit > 0.0005 ? __('رصيدٌ دائن للعملاء :a لا يُطرح منها', ['a' => self::isolatedMoney($credit)]) : null,
                $branch === null ? $free(Receivables::unattributed($bid)) : null,
            ]),
        ];

        if (PaymentLinks::ready($bid) || DB::table('customer_payment_links')->where('business_id', $bid)->where('is_live', true)->exists()) {
            $wait = PaymentLinks::awaiting($bid, $branch);
            $cards[] = [
                'key' => 'payment_links', 'aliases' => [__('روابط بانتظار الدفع')],
                'label' => __('روابط بانتظار الدفع'), 'value' => self::money($wait['amount']),
                'icon' => 'hourglass', 'color' => 'info',
                'hint' => self::joinHint([
                    __('رصيد حالي'),
                    __('عدد الروابط :n — لا تُجمع مع المستحقات', ['n' => $wait['count']]),
                    $wait['capped'] > 0.0005 ? __('لم يُعدّ :a فوق باقي فواتيرها', ['a' => self::isolatedMoney($wait['capped'])]) : null,
                    $free($wait['unattributed']),
                ]),
            ];
        }

        return $cards;
    }

    /**
     * ردٌّ من Paymob ينتظر التسوية — بمبلغه الموقَّع، وما لا يُعرف مبلغُه بعددِه.
     *
     * انظر `PaymobRefunds`: لا يُقال مبلغُ ردٍّ لم يُوقَّع، فلا يُلغى تحصيلٌ
     * بقي أكثرُه لأنّ البطاقة قالت إنّه رُدّ كلُّه.
     */
    private static function refundsHint(array $refunds): ?string
    {
        if ($refunds['cases'] === 0) {
            return null;
        }

        $amount = self::isolatedMoney($refunds['amount']);

        return match (true) {
            $refunds['unknown'] === 0 => __('استرجاعٌ من Paymob ينتظر التسوية :a', ['a' => $amount]),
            $refunds['amount'] > 0.0005 => __('استرجاعٌ من Paymob ينتظر التسوية :a، و:n بمبلغٍ يُراجَع في Paymob', ['a' => $amount, 'n' => $refunds['unknown']]),
            default => __('استرجاعٌ من Paymob ينتظر التسوية: :n بمبلغٍ يُراجَع في Paymob', ['n' => $refunds['unknown']]),
        };
    }

    /**
     * سطورُ البطاقة الصغيرة — لكلّ معلومةٍ سطرٌ، وما لا يُقال يسقط.
     *
     * كانت تُجمع في سطرٍ واحدٍ بفاصل، فيلتفّ في بطاقةٍ ضيّقة ثلاثَ مرّات ويقع
     * الرقمُ في آخر سطرٍ وعملتُه في أوّل الذي يليه. والسطرُ يُكسر هنا
     * (`StatCard` تعرضه `whitespace-pre-line`)، وحين لا تفصيلَ يُقال المعنى.
     */
    private static function joinHint(array $parts, ?string $otherwise = null): string
    {
        $lines = array_values(array_filter($parts));

        return implode("\n", $lines === [] && $otherwise !== null ? [$otherwise] : $lines);
    }

    /**
     * مبلغٌ داخلَ جملة — وحدةٌ واحدةٌ لا تنقسم ولا تختلط بما حولها.
     *
     * «منه عبر Paymob ١١٥٫٠٠٠ ر.ع» تُقرأ في سطرٍ عربيّ «ر.ع ١١٥٫٠٠٠ Paymob»:
     * الكلمةُ اللاتينيّةُ والرقمُ يصيران مقطعًا واحدًا من اليسار. فيُعزل المبلغ
     * (FSI…PDI) ويُربط رقمُه بعملته بمسافةٍ لا تنكسر.
     */
    public static function isolatedMoney(float $amount): string
    {
        return "\u{2068}".str_replace(' ', "\u{00A0}", self::money($amount))."\u{2069}";
    }

    /**
     * كم صنفًا تحت حدّ تنبيهه في فرعٍ بعينه.
     *
     * والقاعدةُ هي قاعدةُ `Product::statusFor` نفسُها — «أقلُّ من الحدّ» —
     * مطبَّقةً على رصيد الفرع. ولا تُعاد كتابتُها هنا استعلامًا ثالثًا.
     *
     * والمتتبَّعُ وحده كما في الإجماليّ (`needsStockAlert`): خدمةٌ رصيدُها
     * صفرٌ تحت حدٍّ عشرة كانت ترفع العدّاد كلّما اختار التاجرُ فرعًا، و«كل
     * الفروع» لا يعدّها — سؤالٌ واحد بجوابين.
     */
    private static function lowStockInBranch(int $businessId, int $branchId): int
    {
        $books = BranchStock::books($businessId);

        return Product::where('business_id', $businessId)->where('tracks_stock', true)->get(['id', 'alert_qty'])
            ->filter(fn ($p) => (int) ($books[$p->id][$branchId] ?? 0) < (int) $p->alert_qty)
            ->count();
    }

    /**
     * ألوان الأقسام المخزَّنة كأسماء رموز → القيمة السداسية المقابلة من نظام
     * التصميم (الدرجة 600). البذور القديمة تكتب 'primary' ونموذج الإضافة يكتب
     * '#7c3aed'، والواجهة تركّب اللون نصًّا (color + '1a') لتشتقّ خلفية شفافة —
     * فكان الاسم يخرج 'primary1a' وهي قيمة CSS باطلة تُسقَط بلا خطأ، فتظهر
     * أيقونة القسم بلا خلفية. التوحيد هنا لا في الواجهة كي يُصلح كل مستهلك.
     */
    private const CATEGORY_COLORS = [
        'primary' => '#7c3aed',
        'secondary' => '#db2777',
        'success' => '#059669',
        'warning' => '#d97706',
        'danger' => '#dc2626',
        'info' => '#2563eb',
    ];

    /** يمرّر السداسي كما هو ويترجم الاسم؛ وما جهلناه يأخذ لون الأساس */
    public static function categoryColor(?string $color): string
    {
        if ($color && str_starts_with($color, '#')) {
            return $color;
        }

        return self::CATEGORY_COLORS[$color] ?? self::CATEGORY_COLORS['primary'];
    }

    public static function categories(): array
    {
        return Category::where('business_id', self::bid())->withCount('products')->orderBy('id')->get()->map(fn ($c) => [
            'id' => $c->id,
            'name' => $c->name,
            'name_en' => $c->name_en,
            // للعرض بلغة الشاشة — والقيمةُ في المرشّحات `name` كما حُفظ
            'label' => CategoryName::display($c->name, $c->name_en, app()->getLocale()),
            'products' => $c->products_count,
            'icon' => $c->icon,
            'color' => self::categoryColor($c->color),
        ])->all();
    }

    /** الإضافات (خدمات/عناصر تُضاف على المنتج مثل التغليف والبطاقة) */
    public static function addons(): array
    {
        return Addon::where('business_id', self::bid())->orderBy('id')->get()->map(fn ($a) => [
            'id' => $a->id,
            // للشاشة كي تعرف أنّ هذه الإضافة تنقص من الرفّ — لا لتحسبها
            'inventory_product_id' => $a->inventory_product_id,
            'name' => $a->name,
            'name_en' => $a->name_en,
            'label' => self::ln($a->name, $a->name_en),
            'price' => (float) $a->price,
            'icon' => $a->icon,
            /*
             * «تُعرض في الكاشير» — نشطةٌ ومفتوحةٌ لنقطة البيع (`Addon::sellsAtPos`).
             *
             * القائمةُ لشاشة الصندوق وحدَها، وكلُّ موضعٍ فيها يرشّح بهذا العَلَم
             * (`shownAddons`، ونافذةُ الطلب المخصَّص). فإضافةٌ فُتحت للموقع وحده
             * لا تُعرض على الكاشير ليضغطها ثمّ يردّها الخادم.
             */
            'active' => $a->sellsAtPos(),
        ])->all();
    }

    /**
     * @param  int|null  $branchId  رصيد هذا الفرع بدل مجموع الشركة.
     *
     * بلا معرّف فرع تعود الكمية الإجمالية — وهذا ما تريده التقارير والتصدير
     * ولوحة المنتجات. أما نقطة البيع فتبيع من فرعٍ بعينه، فلا يجوز أن تعرض
     * لكاشير صلالة بضاعةً في مسقط.
     */
    /**
     * @param  Request|null  $filter  مُرشِّحات الشاشة — الملفّ يتبعها
     */
    public static function products(?int $branchId = null, ?Request $filter = null): array
    {
        return self::productRows($branchId, $filter, false);
    }

    /**
     * ═══ أصنافُ شاشة الصندوق — ما يقرؤه الصندوقُ وحده ═══
     *
     * الصفُّ نفسُه الذي تبنيه `products()` لكلّ واجهة، وبالاستعلامات نفسِها —
     * ثمّ يُسقط منه ما لا يقرؤه الصندوق (`forTill`). فما بقي فيه هو هو حرفًا:
     * السعرُ والضريبةُ والمخزونُ والمقاساتُ والإضافاتُ وأهليّةُ البيع. والقائمةُ
     * المشتركة (المشتريات، وما يبحث بالمعرّف) كما كانت.
     *
     * @param  int|null  $branchId  الفرعُ الذي يُخصم منه البيع
     */
    /**
     * @param  (\Closure(Builder): mixed)|null  $only  ‏بعضُ الأصناف لا كلُّها — يُضيّق
     *                                                 استعلامَ الأصناف (ومقاساتِها معه)، ولا يغيّر شيئًا في صفّ ما بقي. لمزامنة الكتالوج
     *                                                 على الجهاز (`TillCatalog`): ما تغيّر يُبنى وحده، بالدالّة نفسِها.
     */
    public static function tillProducts(?int $branchId, ?\Closure $only = null): array
    {
        return self::productRows($branchId, null, true, $only);
    }

    /**
     * ‏يُسقط من صفّ الصنف ما لا يقرؤه الصندوق — ولا يغيّر قيمةً فيما يبقى.
     *
     * - `published` و`description_web_enabled`: للموقع. والصندوقُ يقرأ أهليّتَه
     *   من `active` و`pos_enabled`، ونصَّ وصفه من `pos_description` (و`null`
     *   حين لم يُفتح له — `ProductDescription::atPos`)، فلا يحتاج مفتاحَيهما.
     * - `description_pos_enabled`: قرارُه في `pos_description` نفسِه.
     * - `cat_label`: لا يقرؤه الصندوق؛ أقسامُه من `posCategories` وترشيحُه بـ`cat`.
     * - `label` حين يساوي `name` حرفًا بحرف — والصندوقُ يقرأ غائبَه `name`
     *   (`lib/till-products.ts`). لا يُستنتج من قاعدة عرض: يُسقط حيث هو هو فقط.
     *
     * @param  array<string, mixed>  $row
     * @return array<string, mixed>
     */
    public static function forTill(array $row): array
    {
        unset($row['published'], $row['cat_label'], $row['description_pos_enabled'], $row['description_web_enabled']);
        if (array_key_exists('label', $row) && $row['label'] === $row['name']) {
            unset($row['label']);
        }

        return $row;
    }

    /**
     * @param  bool  $till  لشاشة الصندوق (`tillProducts`) — يُسقط ما لا تقرؤه
     * @param  (\Closure(Builder): mixed)|null  $only  ‏بعضُ الأصناف (`tillProducts`)
     */
    private static function productRows(?int $branchId, ?Request $filter, bool $till, ?\Closure $only = null): array
    {
        $available = Stock::availabilityResolver(self::bid(), $branchId);

        /*
         * المقاسات والإضافات المسموحة تُحمَّل مرّةً للشاشة كلّها.
         *
         * استعلامان لا استعلامان في كلّ منتج: شاشةُ بيعٍ فيها مئتا صنف كانت
         * ستُطلق أربعمئة استعلامٍ قبل أن تُرسم.
         */
        $variants = ProductVariant::where('business_id', self::bid())
            ->where('active', true)
            // ‏‏ومقاساتُ الأصناف المطلوبة وحدها حين يُطلب بعضُها — والكلُّ كما كان
            ->when($only !== null, function ($q) use ($only) {
                $owners = Product::where('business_id', self::bid());
                $only($owners);
                $q->whereIn('product_id', $owners->select('id'));
            })
            ->orderBy('sort_order')->orderBy('id')->get()->groupBy('product_id');
        $addonMap = ProductAddons::map(self::bid());
        $allAddons = Addon::where('business_id', self::bid())->orderBy('id')->get();
        $recipeOwners = RecipeItem::where('business_id', self::bid())->distinct()->pluck('product_id')
            ->flip()->all();

        $query = Product::where('business_id', self::bid())->with('category')->orderBy('id');

        // الملفّ يتبع الشاشة: مَن رشّح «نفد المخزون» وصدّر لا يريد الجرد كلّه
        if ($filter) {
            ListFilters::products($query, $filter);
        }

        if ($only) {
            $only($query);
        }

        // ‏وإعدادُ الضريبة يُقرأ مرّةً للقائمة كلِّها — لا لكلّ صنف (`Vat::rateForEach`)
        $taxOf = Vat::rateForEach(self::bid());

        return $query->get()->map(function ($p) use ($branchId, $available, $variants, $addonMap, $allAddons, $recipeOwners, $taxOf, $till) {
            $qty = $branchId ? $available($p->id, (int) $p->quantity) : (int) $p->quantity;

            $row = [
                'id' => $p->id,
                'name' => $p->name,
                'name_en' => $p->name_en,
                'label' => self::ln($p->name, $p->name_en),
                'cat' => $p->category?->name ?? '—',
                // والقسمُ للعرض بلغة الشاشة — `cat` يبقى كما حُفظ لمطابقة النموذج
                'cat_label' => $till ? null : ($p->category ? CategoryName::display($p->category->name, $p->category->name_en, app()->getLocale()) : '—'),
                'price' => (float) $p->price,
                'cost' => (float) $p->cost,
                'qty' => $qty,
                'sku' => $p->sku,
                'barcode' => $p->barcode,
                'image' => $p->image,
                // ‏ومصغّرتُها لشبكة الصندوق — بطاقةٌ بعرض مئتين على هاتف الكاشير طوال اليوم
                'thumb' => ImageVariants::url($p->getRawOriginal('image'), ImageVariants::THUMB),
                'stock_status' => $p->stockStatusAt($qty),
                /* ومن لا يُعدّ على رفٍّ تقوله الشاشةُ فلا تكتب له «المتوفر: ٠» */
                'tracks_stock' => $p->tracksStock(),
                'active' => (bool) $p->active,
                // ما يُعرض في المتجر على الإنترنت — انظر App\Support\Storefront
                'published' => (bool) $p->published,
                // وما يُباع في نقطة البيع — والصندوقُ يعرض النشطَ المتاحَ له وحده (`Product::sellsAtPos`)
                'pos_enabled' => (bool) ($p->pos_enabled ?? true),
                /*
                 * وأين يُعرض الوصف — مفتاحان مستقلّان عن القناتين فوقهما. ونصُّ
                 * الكاشير بلغة شاشته، و`null` حين لا يُعرض له (`ProductDescription::atPos`)
                 * — فلا يصل الصندوقَ وصفٌ لم يُفتح له.
                 */
                'description_pos_enabled' => (bool) ($p->description_pos_enabled ?? false),
                'description_web_enabled' => (bool) ($p->description_web_enabled ?? true),
                'pos_description' => ProductDescription::atPos($p, app()->getLocale()),
                'alert' => $p->alert_qty,
                /*
                 * النسبة الفعليّة من المصدر الذي يحتسب بها الخادم — لا العمود الخام.
                 *
                 * `(float) $p->tax` كانت تكتب صفرًا لصنفٍ لم تُحدَّد نسبتُه،
                 * والخادم يقرأ الفارغ «نسبة المتجر». فتُعطى الشاشة صفرًا حيث
                 * يحتسب الخادم خمسة — ونسبةٌ تُقرأ هنا وتُحتسب هناك لا يجوز
                 * أن تُشتقّ بقاعدتين.
                 */
                'tax' => $taxOf($p),
                /*
                 * المقاسات — الفعّالة منها وحدها.
                 *
                 * منتجٌ له مقاسات لا يدخل السلّة بضغطةٍ واحدة: الخادم يرفضه
                 * بلا مقاس، فالشاشة تسأل قبل أن تُضيف. والقائمة الفارغة تعني
                 * منتجًا بسيطًا يُباع كما كان.
                 */
                'variants' => ($variants[$p->id] ?? collect())->map(fn ($v) => [
                    'id' => $v->id,
                    'name' => $v->name,
                    'label' => self::ln($v->name, $v->name_en),
                    'price' => (float) $v->price,
                    'sku' => $v->sku,
                    // ‏وباركودُه — يمسحه الصندوقُ فيُضيف المقاسَ نفسَه (والموقوفُ لا يُرسل أصلًا)
                    'barcode' => $v->barcode,
                ])->values()->all(),
                /*
                 * معرّفات الإضافات المسموحة — قائمةٌ صريحة لا «فراغٌ يعني الكلّ».
                 *
                 * كانت تُرسل خريطة الربط الخام، وغيابُ الربط يُقرأ في الشاشة
                 * «كلّ إضافات المتجر». وإضافةُ منتجٍ خاصّة لا صفَّ ربطٍ لها،
                 * فكانت تُعرض مع كلّ منتج — عكسُ معناها تمامًا. الخادم كان
                 * يردّها عند الدفع (ProductAddons::allows)، لكنّ الكاشير
                 * يعرضها على الزبون ثمّ يُرفض.
                 *
                 * والقاعدة واحدة للشاشة والخادم: ProductAddons::for.
                 */
                'addon_ids' => ProductAddons::for($p, $allAddons, $addonMap, SaleLines::POS)
                    ->pluck('id')->map(fn ($i) => (int) $i)->all(),
                // ذو الوصفة رصيدُه مكوّناتُه لا عمودُه — تقرؤه الشاشة كي لا
                // تحذّر من نفادِ باقةٍ لا يُخصم رصيدها أصلًا
                'has_recipe' => isset($recipeOwners[$p->id]),
                'discount' => (float) $p->discount,
            ];

            /*
             * ‏وسعرُ البيع للصندوق — بعد خصم الصنف، من الدالّة التي يبيع بها الخادم.
             *
             * كان الصندوقُ يبيع بـ`price` والخادمُ بـ`sellingPrice()`: صنفٌ بـ12.276
             * عليه 15% تقول شاشتُه 12.890 والفاتورةُ 10.957. بالاتّصال يردّ الخادمُ
             * البيعة، وبلا اتّصالٍ يُقبض أكثرُ ممّا يُكتب. ولا يُعاد الحسابُ في
             * المتصفّح: تقريبٌ بقاعدتين يفترق ببيسة. والمقاسُ لا يُخصم عند الخادم
             * (`SaleLines`)، فيبقى بسعره؛ و`price` يبقى السعرَ قبل الخصم لمن يقرؤه
             * (الطلبُ المخصَّص يقترح سعرَه من أسعار الموادّ كما كان). ويُرسل للمخصوم
             * وحده — وغيابُه «سعرُ البيع هو `price`» (`fromTill`).
             */
            if ($till && $p->discountRate() > 0) {
                $row['sale_price'] = $p->sellingPrice();
            }

            return $till ? self::forTill($row) : $row;
        })->all();
    }

    /**
     * فواتير المتجر — بلا مُرشِّح للوحة، وبمُرشِّحات الشاشة للملفّ.
     *
     * وبلا `$filter` تبقى على `sold()` كما كانت: لوحةُ التحكّم تعرض آخر ما
     * بيع لا آخر ما أُلغي. ومع مُرشِّحٍ تصير مرآةَ شاشة «المبيعات» بالضبط —
     * والملغى فيها، لأنّ الشاشة تعرضه وتعدّه.
     *
     * وكان التصدير يقرأ الفرع الأوّل وحده: مَن رشّح الملغاة وصدّر لا يجد
     * ملغاةً واحدة في ملفّه.
     *
     * @param  Request|null  $filter  مُرشِّحات الشاشة
     */
    /**
     * @param  int|null  $limit  أكثر ما يُرجَع — للوحة التي تعرض ستّة لا للقائمة
     */
    public static function orders(?Request $filter = null, ?int $limit = null): array
    {
        $query = Order::where('business_id', self::bid())
            ->when(self::currentBranchId(), fn ($q) => $q->where('branch_id', self::currentBranchId()))
            ->withCount('items')->orderByDesc('ordered_at');

        if ($filter) {
            $query->where('is_held', false);
            ListFilters::orders($query, $filter);
        } else {
            $query->sold();
        }

        /*
         * والحدُّ في القاعدة لا في PHP.
         *
         * كانت اللوحة تقرأ كلَّ طلبٍ مباعٍ في المتجر ثمّ تقتطع ستّةً: ستّمئة
         * نموذجٍ تُبنى في الذاكرة لستّة أسطر، ويكبر الثمن مع كلّ بيعة.
         */
        return $query->when($limit, fn ($q) => $q->limit($limit))->get()->map(fn ($o) => [
            'id' => $o->number,
            'customer' => self::customerLabel($o->customer_name),
            'employee' => $o->sellerForViewer() ?? '—',
            'branch' => $o->branch,
            'items_count' => $o->items_count,
            'total' => (float) $o->total,
            'payment' => $o->payment_method,
            'status' => $o->status,
            'date' => optional($o->ordered_at)->format('Y-m-d H:i') ?? '—',
            /*
             * وموعدُ التسليم في الملفّ كما هو في الشاشة.
             *
             * ثلاثةُ مُرشِّحاتٍ في قائمة المبيعات تقوم على هذا العمود
             * («متأخّر» و«اليوم» و«غدًا» و«قادم»)، والملفُّ يتبع المُرشِّح —
             * فمن رشّح «متأخّر» وصدّر ليُسلّم الورقةَ لسائقه كان يفتح ملفًّا
             * لا يقول متى كان يجب أن يصل أيٌّ منها.
             */
            'scheduled' => optional($o->scheduled_for)->format('Y-m-d H:i') ?? '—',
            'fulfillment' => FlowerOrder::fulfillmentLabel($o->fulfillment_type) ?? '—',
        ])->all();
    }

    /** تفاصيل طلب كامل بأصنافه الحقيقية (حسب رقم الطلب) */
    public static function orderDetails($number): array
    {
        $o = Order::where('business_id', self::bid())->where('number', $number)->with('items.addons')->first();
        if (! $o) {
            return [];
        }

        // أصنافُ الرفوف التي أُخذت منها الإضافات — سؤالٌ واحدٌ للطلب كلّه
        $shelf = Product::where('business_id', self::bid())
            ->whereIn('id', $o->items->flatMap->addons->pluck('inventory_product_id')->filter()->unique()->values())
            ->with('boutique:id,name')->get(['id', 'name', 'name_en', 'boutique_id'])->keyBy('id');

        $items = $o->items->map(fn ($it) => [
            'id' => $it->id,
            'product_id' => $it->product_id,
            'name' => $it->displayName(),
            'price' => (float) $it->price,
            'qty' => (int) $it->quantity,
            'total' => $it->lineTotal(),
            /*
             * وملاحظةُ البند تصل الشاشةَ التي ترسمها.
             *
             * `Pos/OrderDetails` تكتب `it.note` تحت اسم البند منذ أن كُتبت،
             * وهذه الدالّةُ — مصدرُها الوحيد — لم تُرسلها قطّ. فسطرٌ يُرسم
             * لقيمةٍ لا تصل: «بلا سكر» يكتبها الكاشيرُ وتُطبع على الإيصال
             * (`DocumentPaper`) ولا تُقرأ في شاشة الطلب أبدًا.
             */
            'note' => $it->note,
            /*
             * وبندُ كرت الهدية نصُّه رسالةٌ لا ملاحظةُ منتج — تُسمّيه الشاشةُ
             * باسمه ولا تعرض له «تعديل الملاحظة» (`GiftCardProduct::cardLine`).
             */
            'card_line' => GiftCardProduct::cardLine($it, $o),
            // قطعةُ بوتيكٍ خرجت من المحلّ بلا ورقة: نافذةُ التصحيح تسأل عن حال ما ينقص منها (`BoutiqueReturns::asksOnDecrease`)
            'asks_condition' => BoutiqueReturns::asksOnDecrease($o, $it),
            'variant_id' => $it->variant_id,
            'addons' => $it->addons->map(fn ($a) => [
                // باسمها في لغة الشاشة من لقطتها — `name_en` حُفظ معها ساعةَ بيعت
                'name' => self::ln($a->name, $a->name_en),
                'qty' => (int) $a->quantity,
                'unit' => round((float) $a->unit_price, 3),
                'total' => (float) $a->total,
                /*
                 * وللموظّف وحده: الصنفُ الذي تُخصم منه الإضافة، ورفُّ بوتيكه إن
                 * كان له — ليعرف ما يُؤخذ من أين. بلا تكلفةٍ ولا ما للبوتيك:
                 * هذا يُقرأ في كشفه لا في صفحة الطلب، ولا يبلغ ورقةَ الزبون.
                 */
                'from' => ($p = $shelf->get($a->inventory_product_id))
                    ? ['product' => self::ln($p->name, $p->name_en), 'boutique' => $p->boutique?->name]
                    : null,
            ])->all(),
            /*
             * وطريقتُها بقاعدة الورق (`ItemAddons`): المجبيّةُ فوق الثمن تُكتب
             * صفوفًا تحت البند ومبلغُه ثمنُه وحده (`own_total`)، وما داخل الثمن
             * يُسمّى بلا مال. و`total` يبقى ثمنَه وإضافاتِه كما كان لمن يقرؤه.
             */
            'addons_mode' => ItemAddons::of($it)['mode'],
            'addons_total' => round((float) $it->addons_total, 3),
            'own_total' => round((float) ($it->total ?: $it->price * $it->quantity), 3),
            /*
             * ═══ وما اختاره الزبونُ يصل شاشةَ طلبه ═══
             *
             * كان البندُ المخصَّص يصل هذه الشاشةَ سطرًا واحدًا: «طلب مخصص»
             * وسعرُه. واللونُ والمقاسُ واسمُ المُهدى إليه — كلُّ ما سُئل عنه
             * الزبونُ ودُوّن — لا أثرَ له هنا.
             *
             * ويقرؤه **الورقُ** (`DocumentPaper`) و**لوحةُ التجهيز**
             * (`PreparationController`)، وتعمى عنه الشاشةُ التي يفتحها
             * صاحبُ المتجر حين يتّصل الزبون يقول «طلبتُ الأحمر». والبيانُ
             * في القاعدة طَوالَ الوقت.
             *
             * وبقارئ الورق نفسِه (`view`) — لا بحسابٍ ثالثٍ لسؤالٍ واحد.
             * والداخليُّ يظهر هنا خلافًا للورق: هذه شاشةُ صاحب المتجر، وتلك
             * ورقةُ زبونه.
             */
            'custom' => $it->isCustom() ? CustomArrangement::view($it->custom_details) : null,
        ])->all();

        return [
            'id' => $o->number,
            'db_id' => $o->id,
            'customer' => self::customerLabel($o->customer_name),
            /*
             * ولغةُ رسائل واتساب التي ستخرج بها إشعاراتُ هذا الطلب.
             *
             * تُقرأ من بطاقة الزبون لا من الطلب: الشاشةُ تُعلِم الكاشيرَ
             * قبل أن يغيّر الحالةَ بأيّ لغةٍ سيُراسَل الزبون — بلا سؤالٍ
             * ولا نقرة. وفارغُها يعني لغةَ القالب (العربيّة).
             */
            'customer_language' => $o->customer?->language,
            /*
             * والتنبيهُ الداخليّ على الزبون — للموظّف الذي سيراسله من هنا.
             *
             * يُقال عند أزرار «أبلغ الزبون» و«إرسال بواتسابك» لا في نصّ
             * الرسالة: السببُ للموظّف وحده ولا يخرج في ورقةٍ ولا رسالة.
             * والحظرُ يمنع البيعَ لا التواصل.
             */
            'customer_alert' => $o->customer
                ? CustomerFlags::context($o->customer, CustomerFlags::settings(self::bid()))['alert']
                : null,
            'employee' => $o->sellerForViewer() ?? '—',
            'branch' => $o->branch ?? __('الفرع الرئيسي'),
            'status' => $o->status,
            'payment' => $o->payment_method,
            'payment_status' => $o->payment_status ?? 'مدفوع',
            /*
             * وما تعرضه الشاشة: حالُ السداد من تحصيلاته (`OrderPaymentState`).
             *
             * `payment_status` فوقه معناه «بيعةٌ آجلة» للدفتر والتصحيح، ويُكتب يومَ
             * البيع ولا يتغيّر — فطلبٌ قُبضت فاتورتُه كان يُعرض «غير مدفوع». ويبقى
             * لما يسأله التصحيحُ (أتُردّ فروقُه أم تُفوتَر)، والشارةُ من هنا.
             */
            'pay_state' => OrderPaymentState::of($o),
            'date' => optional($o->ordered_at)->format('Y-m-d H:i') ?? '—',
            'subtotal' => (float) $o->subtotal,
            'discount' => (float) $o->discount,
            'tax' => (float) $o->tax,
            'delivery' => (float) $o->delivery_fee,
            'total' => (float) $o->total,
            'notes' => $o->notes,
            /*
             * تفاصيل التنفيذ — تُرسل دائمًا ولو كانت فارغة.
             *
             * الشاشة تُخفي البطاقة حين لا شيء فيها، لكنّ الحقول تُملأ من هذه
             * القيم في نموذج التعديل: لو غابت المفاتيح عن الطلبات القديمة
             * لَبدأ النموذج غير مضبوط، فيصير أوّل حرفٍ يُكتب فيه تحذيرًا في
             * المتصفّح وقيمةً لا تُحفظ.
             */
            'recipient_name' => $o->recipient_name,
            'recipient_phone' => $o->recipient_phone,
            'fulfillment_type' => $o->fulfillment_type,
            'scheduled_for' => optional($o->scheduled_for)->format('Y-m-d\TH:i'),
            'occasion_type' => $o->occasion_type,
            'card_message' => $o->card_message,
            // وترتيبُ النصّ ومرفقُه — يُعرضان ولا يُعدَّلان هنا: هما ما اشتراه الزبون
            'card_align' => $o->card_align,
            'card_file' => filled($o->card_file) ? route('admin.orders.giftcard', $o->id) : null,
            'card_file_name' => $o->card_file_name,
            'sender_name' => $o->sender_name,
            'hide_sender' => (bool) $o->hide_sender,
            /*
             * والهديّةُ لغير مشتريها — شارتُها وطريقةُ موقع مستلِمها، و«أخرى»
             * بنصّها، وزرُّ التواصل معه حين ينتظر الطلبُ موقعَه (`GiftOrders`).
             */
            'is_gift' => (bool) $o->is_gift,
            'recipient_location_mode' => $o->recipient_location_mode,
            'location_label' => GiftOrders::locationLabel($o),
            'awaiting_location' => GiftOrders::awaitingLocation($o),
            'occasion_label' => GiftOrders::occasionLabel($o),
            // ورقمُ المشتري في كتلة الهديّة — لمن يرى العملاءَ وحده (`GiftOrders::buyerPhone`)
            'buyer_phone' => GiftOrders::buyerPhone($o, auth()->user()),
            'delivery_address' => $o->delivery_address,
            'delivery_notes' => $o->delivery_notes,
            'internal_notes' => $o->internal_notes,
            // ما بقي على فاتورةٍ مدفوعة ثمّ زادت ولم يُحصَّل بعد (`OrderCorrection::addLine`)
            'balance_due' => (float) $o->balance_due,
            // ما يجوز الانتقال إليه من الحالة الحالية — لا كلّ الحالات
            // و«ملغي» لمن يملك إلغاءَ الطلب وحده — كما يقبله الخادم (`OrderDetailController::status`)
            'next_statuses' => array_values(array_filter(
                OrderStatus::nextFrom($o->status),
                fn ($s) => $s !== OrderStatus::CANCELLED || (bool) auth()->user()?->may(Permissions::PREPARATION_CANCEL),
            )),
            // قناةُ الطلب — تقرؤها «طباعة تلقائية عند تأكيد طلب الموقع» لتفتح نافذتها في الضغطة
            'channel' => $o->channel,
            /*
             * ومن أكّده أوّلَ مرّةٍ ومتى — غيرُ «الموظف» الذي أنشأه (`OrderTransition::confirms`).
             * و`moment` يومُ التأكيد وساعتُه كاملين: الصفحةُ تقرؤه وحده لا بجوار يوم الطلب.
             */
            'confirmation' => ($c = SaleCells::confirmation($o)) === null ? null : $c + [
                'moment' => $o->confirmed_at !== null ? SaleCells::moment($o->confirmed_at) : null,
            ],
            'occasions' => FlowerOrder::occasionOptions(),
            'fulfillments' => FlowerOrder::fulfillmentOptions(),
            'items' => $items,
            'edits' => self::orderEdits($o->id),
            // ما أذن به التاجر وحده يُعرض في التصحيح — لا يُصحَّح إلى وسيلةٍ مُطفأة
            'payment_methods' => PaymentMethods::enabled(self::businessSettings()),
            /*
             * وموافقةُ زبون الموقع على الشروط — النسخةُ التي وافق عليها ولغتُها ووقتُها،
             * ونصُّها كما رآه. ولا شيء لطلبٍ لم يُسأل صاحبُه (`Store\StoreTerms`).
             */
            'terms' => self::orderTerms($o),
        ];
    }

    /**
     * @return array{version: int, lang: string, at: string, hash: string, text: string}|null
     */
    private static function orderTerms(Order $o): ?array
    {
        if ($o->terms_version_id === null) {
            return null;
        }

        // والنسخةُ من متجر الطلب نفسِه — لا تُقرأ نسخةُ متجرٍ آخر بمعرّفٍ مدسوس
        $v = StoreTermsVersion::where('business_id', $o->business_id)->find($o->terms_version_id);

        if ($v === null) {
            return null;
        }

        return [
            'version' => (int) $v->version,
            'lang' => (string) $o->terms_lang,
            'at' => optional($o->terms_accepted_at)->format('Y-m-d H:i') ?? '',
            'hash' => (string) $o->terms_hash,
            'text' => $v->body((string) $o->terms_lang),
        ];
    }

    /**
     * تصحيحات فاتورةٍ بعينها — تُقرأ في شاشتي الكاشير وصاحب النشاط معًا.
     *
     * فاتورةٌ نقص إجماليّها تُسأل «لماذا؟» في اللحظة نفسها، فالجواب يُعرض
     * تحتها لا في تقريرٍ آخر يُفتح بقصد.
     */
    public static function orderEdits(int $orderId): array
    {
        return OrderEdit::where('order_id', $orderId)->orderBy('id')->get()->map(fn ($e) => [
            'kind' => $e->kind,
            'subject' => $e->subject,
            'qty_before' => $e->qty_before === null ? null : (int) $e->qty_before,
            'qty_after' => $e->qty_after === null ? null : (int) $e->qty_after,
            'value_before' => $e->value_before,
            'value_after' => $e->value_after,
            'total_before' => (float) $e->order_total_before,
            'total_after' => (float) $e->order_total_after,
            'reason' => $e->reason,
            'by' => $e->employee_name ?? '—',
            'at' => optional($e->created_at)->format('Y-m-d H:i') ?? '—',
        ])->all();
    }

    /**
     * @param  Request|null  $filter  بحث الشاشة — الملفّ يتبعه
     */
    public static function customers(?Request $filter = null, ?int $id = null): array
    {
        /*
         * المُباع وحده، وباستعلامٍ واحد.
         *
         * كان الإنفاق وآخر طلبٍ يُسألان لكل عميل على حدة — ثلاثة استعلامات
         * في كل صفّ، فمئتا عميلٍ ستّمئة استعلام — ويجمعان الملغى والمعلّق
         * معًا، فيخالفان صفحة العميل نفسه. وصارت المشترياتُ تعريفَ القائمة
         * نفسَه: الطلبُ والفاتورةُ المستقلّة (`CustomerPurchases`).
         */

        /*
         * وآخرُ فاتورةٍ برقمها لا بتاريخها وحده.
         *
         * الكاشير يُسأل «كم كانت فاتورتي الماضية؟» و«أعطني نسخةً منها» وهو
         * واقفٌ والزبون أمامه. وتاريخٌ بلا رقم لا يفتح شيئًا — يبقى أن يبحث
         * في سجلّ الفواتير بالاسم ويقلّب الصفحات. وهما عمودان في الاستعلام
         * نفسه، فلا استعلامَ لكلّ صفّ.
         */
        $lastSold = fn (string $column) => Order::select($column)
            ->whereColumn('orders.customer_id', 'customers.id')
            ->sold()
            ->orderByDesc('ordered_at')
            ->orderByDesc('id')
            ->limit(1);

        $query = CustomerPurchases::apply(Customer::where('business_id', self::bid())
            ->when($id !== null, fn ($q) => $q->whereKey($id))
            ->select('customers.*')
            ->addSelect([
                'last_invoice' => $lastSold('number'),
                'last_invoice_total' => $lastSold('total'),
            ]))
            ->orderBy('id');

        // الملفّ يتبع بحث الشاشة
        if ($filter) {
            ListFilters::customers($query, $filter);
        }

        return $query->get()->map(fn ($c) => [
            'id' => $c->id,
            'name' => $c->name,
            'name_en' => $c->name_en,
            // الاسمُ كما كُتب، بأيّ لغةٍ كانت الواجهة — انظر Customers::asEntered
            'label' => $c->name,
            'phone' => $c->phone,
            'email' => $c->email,
            'tax_number' => $c->tax_number,
            /*
                 * ما تقرأه صفحة العميل — لا ما يكفي جدولَ القائمة.
                 *
                 * الصفحة تعرض العنوان، وتفتح صندوق الملاحظات على محتواه،
                 * وتحمّل فرعَه في نموذج التعديل. وهذه الثلاثة لم تكن تُرسَل
                 * أصلًا: فالعنوان يظهر فارغًا وإن كان مكتوبًا، والملاحظة
                 * تُكتب وتُحفظ ثمّ يعود الصندوق خاليًا فتُكتب فوقها، والأدهى
                 * أن الفرع يصل إلى النموذج فارغًا دائمًا — فكلّ حفظٍ لبيانات
                 * العميل كان يفصله عن فرعه بصمت. لا رسالة خطأ في شيءٍ من ذلك،
                 * إنما حقولٌ غائبة تُقرأ فراغًا.
                 */
            'address' => $c->address,
            'notes' => $c->notes,
            'branch_id' => $c->branch_id,
            // لغةُ رسائل واتساب — فارغةٌ لمن سُجّل قبل أن تُسأل، والصندوقُ يسألها قبل بيعته
            'language' => $c->language,
            /*
             * الميلادُ والتنبيهُ — للملفّ ولشاشة العملاء. والصندوقُ لا يقرأ
             * هذه الخام: `Pos\PageController::customersWithContext` تنزعها
             * وتُعيد ما أذنت به الإعدادات وحده (CustomerFlags::context).
             */
            'birth_day' => $c->birth_day,
            'birth_month' => $c->birth_month,
            'birth_year' => $c->birth_year,
            'alert_type' => $c->alert_type,
            'alert_reason' => $c->alert_reason,
            // عددُ المشتريات وإجماليُّها وآخرُها — تعريفُ قائمة العملاء نفسُه (`CustomerPurchases`)
            'orders' => CustomerPurchases::count($c),
            'total_spent' => CustomerPurchases::total($c),
            'last_order' => ($last = CustomerPurchases::last($c)) ? $last['date'] : '—',
            'last_purchase' => $last,
            /*
             * و«آخرُ فاتورة» للصندوق آخرُ **طلب**: يفتحها الكاشير برقمها في
             * تفاصيل الطلب (`pos.order-details`) ليطبع نسخةً — والفاتورةُ
             * المستقلّة لا تُفتح هناك.
             */
            'last_invoice' => $c->last_invoice,
            'last_invoice_total' => $c->last_invoice === null ? null : (float) $c->last_invoice_total,
            'points' => $c->points,
        ])->all();
    }

    /** عملات النشاط (مع العملة الأساسية) */
    public static function currencies(): array
    {
        return Currency::where('business_id', self::bid())->orderByDesc('is_base')->orderBy('code')->get()->map(fn ($c) => [
            'id' => $c->id,
            'code' => $c->code,
            'name' => $c->name,
            'symbol' => $c->symbol,
            'rate' => (float) $c->rate,
            'is_base' => (bool) $c->is_base,
            'active' => (bool) $c->active,
        ])->all();
    }

    /**
     * @param  int|null  $branchId  فرعٌ تُحصر فيه مبيعاتُهم — و`null` للمتجر كلِّه
     * @param  ReportingPeriod|null  $period  فترةُ «ما حقّقه» — تمرّرها لوحةُ التحكم لتتبع منتقيها
     *                                        (قرار المالك 2026-12-08)؛ و`null` للشهر الجاري كما كان
     */
    public static function employees(?int $branchId = null, ?ReportingPeriod $period = null): array
    {
        $bid = self::bid();

        /*
         * ═══ وحدُّ الفرع يُطلب ولا يُفترض ═══
         *
         * صفُّ الموظّف نفسُه لا يتبع فرعًا: قسمُ «الموظفين» يعرض من في
         * المتجر كلِّهم، ومبيعاتُهم فيه مبيعاتُهم كلُّها. أمّا **اللوحة**
         * فكلُّ بطاقةٍ فيها تتبع الفرع المختار — حتى «أفضل المنتجات» تُنادى
         * به صراحةً — وكانت «أداء الموظفين» وحدها تقرأ المتجر كلَّه.
         *
         * فيقرأ التاجرُ واقفًا على صلالة: «مبيعات الشهر ٧٠٠» وتحتها مباشرةً
         * «نورة ١٠٠٠». شاشةٌ واحدة وشهرٌ واحد ورقمان. ولا يعرف أيَّهما يصدّق.
         *
         * فصار الحدُّ يُمرَّر: اللوحةُ تُمرّره كما تُمرّره لأفضل المنتجات،
         * وقسمُ الموظفين لا يُمرّره — وكلٌّ منهما متّسقٌ مع جيرانه.
         */
        $scope = fn ($q) => $branchId ? $q->where('branch_id', $branchId) : $q;

        // مبيعات كل موظف خلال الشهر الحالي (من الطلبات المرتبطة به)
        $monthly = $scope(Order::where('business_id', $bid)->sold()
            ->when($period === null, fn ($q) => $q->whereBetween('ordered_at', [now()->startOfMonth(), now()->endOfMonth()]))
            ->when($period !== null, fn ($q) => $period->bound($q, 'ordered_at'))
            ->whereNotNull('user_id'))
            ->selectRaw('user_id, SUM(total) as s')->groupBy('user_id')->pluck('s', 'user_id');

        /*
         * ═══ ومبيعاتُه كلُّها تُحسب ولا تُقرأ من عمودٍ ميّت ═══
         *
         * كان `users.sales_total` — عمودٌ **لا يكتبه شيءٌ في النظام**: لا
         * بيعةٌ تزيده ولا ورديةٌ تُغلقه، ولا يملؤه إلا بذرةُ المتجر التجريبيّ.
         * فيقرأ كلُّ متجرٍ حقيقيّ صفرًا لكلّ موظّفٍ منذ فتح بابه — في بطاقة
         * «أداء الموظفين» على اللوحة، وفي عمود «المبيعات» في الإعدادات، وفي
         * «إجمالي المبيعات» على ملفّ الموظّف، وفي متوسّط الطلب المشتقّ منه.
         *
         * وأربعُ شاشاتٍ تعرض صفرًا لا تُخطئ أحدًا: لا رسالةَ عطبٍ ولا خانةَ
         * فارغة — رقمٌ صحيحُ الشكل كاذبُ المعنى.
         *
         * فصارت تُحسب من الطلبات كما تُحسب مبيعاتُ الشهر — بالتعريف نفسه
         * (`sold`) وفي المسحة نفسها من الجدول.
         */
        $lifetime = $scope(Order::where('business_id', $bid)->sold()
            ->whereNotNull('user_id'))
            ->selectRaw('user_id, SUM(total) as s')->groupBy('user_id')->pluck('s', 'user_id');

        return User::where('business_id', $bid)->where('role', '!=', 'super_admin')
            ->orderBy('id')->get()->map(function ($u) use ($monthly, $lifetime) {
                $achieved = (float) ($monthly[$u->id] ?? 0);
                $target = (float) $u->monthly_target;

                return [
                    'id' => $u->id,
                    'name' => $u->name,
                    // ما رُفع وحده — انظر `EmployeeController::store`
                    'avatar' => $u->avatar,
                    'role' => $u->job_title ?: $u->roleLabel(),
                    'branch' => $u->branch ?? __('الفرع الرئيسي'),
                    'phone' => $u->phone,
                    'email' => $u->email,
                    // ما باعه منذ التحق — لا عمودٌ لا يكتبه شيء
                    'sales' => (float) ($lifetime[$u->id] ?? 0),
                    'status' => $u->status,
                    'joined' => optional($u->created_at)->format('Y-m-d') ?? '—',
                    // مبيعاتُ الشهر — مبلغٌ لا نسبة. يُرتَّب عليه لوحُ الأداء
                    'achieved' => $achieved,
                    // هدفُه الشهريّ كما ضبطه التاجر — صفرٌ يعني «بلا هدف»
                    'target' => $target,
                    /*
                     * ═══ ونسبةُ التحقيق تُحسب هنا — أو لا تُقال ═══
                     *
                     * عمود «تحقيق الهدف» في قائمة الموظفين كان يرسم `achieved`
                     * ويُلحق به علامة `%`: مبلغًا بالريال يُقرأ نسبةً مئوية.
                     * فموظّفٌ باع واحدًا وعشرين ريالًا يُقال عنه «٢١٪»، وآخرُ
                     * باع ألفًا «١٬٠٠٠٪» — رقمٌ صحيحُ الشكل كاذبُ المعنى، ولا
                     * شيء في الشاشة يُخبر التاجر أنّ الوحدة ليست ما يظنّ.
                     *
                     * و`users.monthly_target` — الحقلُ الذي يملؤه التاجر في
                     * ملفّ الموظّف تحت «الهدف الشهري»، وتلميحُه يَعِد بأنّه
                     * «يُحتسب عليه تحقيقُ الهدف في قائمة الموظفين» — **لم يكن
                     * يُقرأ في النظام كلِّه**: يُكتب ويُعرض في نموذجه ثمّ لا
                     * يدخل حسابًا واحدًا. مقبضٌ لا يُدير شيئًا.
                     *
                     * فصار العمود يقول ما يعد به اسمُه. ولا يُقصَّ عند مئة:
                     * من تجاوز هدفه يُقرأ تجاوزُه — والقصُّ يخفي أحسنَ بائع.
                     *
                     * ومن لا هدف له لا نسبةَ له: `null` تُرسم شرطةً، لا صفرًا
                     * يُقرأ تقصيرًا ولا مئةً تُقرأ إنجازًا.
                     */
                    'target_pct' => $target > 0 ? round($achieved / $target * 100, 1) : null,
                    /*
                     * ═══ أيُمسّ حسابُ هذا الموظّف من يدِ من يقرأ القائمة؟ ═══
                     *
                     * بطاقةُ الموظّف تسأل هذا السؤال وتُخفي أزرارَها إن كان
                     * الجواب لا — والقائمةُ كانت ترسم «تعديل» و«تعطيل الحساب»
                     * على كلّ صفّ بلا سؤال. فالمحاسبُ يفتح قائمة موظفيه فيجد
                     * القلمَ على صفّ المالك وعلى صفّ كلّ من يفوقه، ويضغطه
                     * فتُردّ صفحةُ ٤٠٣ — ويجد «تعطيل الحساب» على صفّ نفسِه
                     * وهو فعلٌ لا يقع أبدًا.
                     *
                     * وشاشتان تسألان سؤالًا واحدًا وتجيبان جوابين: إحداهما
                     * تكذب. والسؤالُ يُسأل هنا بالدالّة التي يسأل بها الحارسُ
                     * نفسُه — `Permissions::beyond`.
                     */
                    'may_touch' => Permissions::mayTouch(auth()->user(), $u),
                    // ولا يُعطّل أحدٌ حسابَ نفسِه — الخادمُ يردّها برسالة، فلا تُرسم
                    'is_me' => $u->id === auth()->id(),
                ];
            })->all();
    }

    /**
     * أداء الموظفين في فترةٍ يختارها التاجر — لتقرير الموظفين وحده.
     *
     * ولم تُوسَّع `employees()` بفترة: تقرؤها شاشة الموظفين ولوحة الأداء
     * وبطاقاتُها، وكلُّها تقصد الشهر الجاري. وتغييرُ معناها لأجل تقريرٍ
     * واحد يبدّل أرقامًا في شاشاتٍ لم يطلب أحدٌ تبديلها.
     *
     * والصفوف تُرتَّب بالمبيعات لا بالمعرّف: تقريرُ أداءٍ أوّلُ سطرٍ فيه
     * أقدمُ موظفٍ لا أعلاهم بيعًا لا يُقرأ بنظرة.
     */
    /** أداءُ الموظّفين — في متجرٍ يُسمّى لا يُستنتَج، انظر `topCustomers` */
    public static function staffPerformance(string|ReportingPeriod $range = 'month', ?int $businessId = null): array
    {
        $bid = $businessId ?? self::bid();

        $sold = self::period($range)->bound(Order::where('business_id', $bid)->sold(), 'ordered_at')
            ->whereNotNull('user_id')
            ->selectRaw('user_id, SUM(total) as s, COUNT(*) as c')
            ->groupBy('user_id')->get()->keyBy('user_id');

        return User::where('business_id', $bid)->where('role', '!=', 'super_admin')
            ->orderBy('id')->get()->map(function ($u) use ($sold) {
                $row = $sold->get($u->id);

                return [
                    'id' => $u->id,
                    'name' => $u->name,
                    'role' => $u->job_title ?: $u->roleLabel(),
                    'branch' => $u->branch ?? __('الفرع الرئيسي'),
                    'status' => $u->status,
                    'sales' => round((float) ($row->s ?? 0), 3),
                    'orders' => (int) ($row->c ?? 0),
                ];
            })->sortByDesc('sales')->values()->all();
    }

    /** ترتيب الموظفين حسب مبيعات الشهر (لوحة الأداء) */
    public static function employeeLeaderboard(): array
    {
        $rows = collect(self::employees())
            ->sortByDesc('achieved')->values();

        return $rows->map(function ($e, $i) {
            $e['rank'] = $i + 1;

            return $e;
        })->all();
    }

    /* ============================ المورّدون والمشتريات ============================ */

    public static function suppliers(): array
    {
        return Supplier::where('business_id', self::bid())
            ->withCount(['purchaseOrders', 'invoices'])->orderBy('name')->get()->map(fn ($s) => [
                'id' => $s->id,
                'name' => $s->name,
                'name_en' => $s->name_en,
                // ما يُعرض — ويبقى `name` هو ما يُبحث به ويُطبع في أمر الشراء
                'label' => self::ln($s->name, $s->name_en),
                'phone' => $s->phone,
                'email' => $s->email,
                'contact' => $s->contact_person,
                'notes' => $s->notes,
                'orders_count' => $s->purchase_orders_count,
                /*
             * ومن اشتُري منه مرّةً لا يُحذف — والزرُّ لا يُرسم عليه.
             *
             * القاعدةُ نفسُها التي يقرؤها `SupplierController::destroy`: هناك
             * تُردّ المحاولة برسالة، وهنا لا تُعرض أصلًا.
             */
                'can_delete' => $s->purchase_orders_count === 0 && $s->invoices_count === 0,
            ])->all();
    }

    public static function purchaseOrders(?ReportingPeriod $period = null): array
    {
        $branches = Branch::where('business_id', self::bid())->pluck('name', 'id');

        /*
         * بنود الأوامر المفتوحة وحدها تُرسَل.
         *
         * نافذة الاستلام تحتاج البنود لتعرض ما بقي من كلّ صنف، وأمرٌ اكتمل
         * استلامه لا يُفتح فيها أبدًا. وإرسال بنود الأوامر كلّها يضاعف
         * الحمولة بعدد أصناف كلّ أمرٍ أُغلق منذ سنة.
         *
         * ═══ والمورّدُ يُقرأ مع الصفوف لا صفًّا صفًّا ═══
         *
         * `supplier_name` لقطةٌ تُكتب عند الإنشاء، وصفوفُ ما قبلها فارغةٌ
         * منها — فيسقط السطرُ إلى `$p->supplier` فيفتح استعلامًا لكلّ أمرٍ
         * قديم. لا يظهر في متجرٍ جديد كلُّ صفوفه تحمل الاسم، ويظهر عند من
         * له تاريخ: وهو وحده من عنده ما يكفي من الصفوف ليؤذيَه.
         */
        return PurchaseOrder::where('business_id', self::bid())->withCount('items')
            ->when($period, fn ($q) => $period->bound($q, 'ordered_at', date: true))
            ->with(['items' => fn ($q) => $q->orderBy('id'), 'supplier:id,name'])
            ->orderByDesc('id')->get()->map(fn ($p) => [
                'id' => $p->id,
                'number' => $p->number,
                'items' => $p->status === 'مستلم' ? [] : $p->items->map(fn ($i) => [
                    'id' => $i->id,
                    'name' => $i->name,
                    'quantity' => (int) $i->quantity,
                    'received' => (int) $i->received_quantity,
                    'remaining' => $i->remaining,
                    'cost' => (float) $i->cost,
                ])->all(),
                'branch' => $branches[$p->branch_id] ?? '—',
                'supplier' => $p->supplier_name ?? optional($p->supplier)->name ?? '—',
                'status' => $p->status,
                'total' => (float) $p->total,
                'items_count' => $p->items_count,
                'receipt' => $p->receipt,
                'receipt_name' => $p->receipt_name,
                /*
                 * وهل للأمر إيصالٌ أصلًا — سؤالٌ غيرُ «هل تقرؤه؟».
                 *
                 * المتحكّمُ يُفرّغ `receipt` لمن لا يملك فتحَ المرفقات،
                 * والشاشةُ كانت تقرأ الفراغَ «لا إيصال» فترسم زرَّ الرفع فوق
                 * إيصالٍ موجود — ورفعُ بديلٍ يحذف الأوّل من القرص.
                 */
                'has_receipt' => $p->receipt !== null,
                'ordered' => optional($p->ordered_at)->format('Y-m-d') ?? '—',
                'received' => optional($p->received_at)->format('Y-m-d'),
            ])->all();
    }

    public static function purchaseOrderStats(?ReportingPeriod $period = null): array
    {
        $bid = self::bid();
        $base = PurchaseOrder::where('business_id', $bid);
        /*
         * «إجمالي الأوامر» و«مستلمة» نشاطُ الفترة (`ordered_at`) — و«قيد التنفيذ»
         * و«قيمة قيد الاستلام» رصيدٌ حاليّ: ما ينتظر الآن، مهما كان تاريخُ طلبه.
         */
        $inPeriod = fn () => $period ? $period->bound(clone $base, 'ordered_at', date: true) : clone $base;

        return [
            'total' => $inPeriod()->count(),
            'pending' => (clone $base)->whereIn('status', ['مسودة', 'مُرسل', 'مستلم جزئيًا'])->count(),
            'received' => $inPeriod()->where('status', 'مستلم')->count(),
            'value' => (float) (clone $base)->whereIn('status', ['مسودة', 'مُرسل', 'مستلم جزئيًا'])->sum('total'),
        ];
    }

    /** اقتراح إعادة الطلب: منتجات وصلت حدّ التنبيه (كمية مقترحة تُعيدها لضعف الحدّ) */
    public static function reorderSuggestions(): array
    {
        // ولا يُقترح شراءُ ما لا رفَّ له — خدمةٌ أو رسمٌ أو صنفٌ أُوقف تتبّعُه
        return Product::where('business_id', self::bid())->where('active', true)->where('tracks_stock', true)
            ->whereColumn('quantity', '<=', 'alert_qty')->orderBy('quantity')->get()->map(fn ($p) => [
                'id' => $p->id,
                'name' => $p->name,
                'sku' => $p->sku,
                'qty' => (int) $p->quantity,
                'alert' => (int) $p->alert_qty,
                'suggested' => max(1, (int) $p->alert_qty * 2 - (int) $p->quantity),
                'cost' => (float) $p->cost,
            ])->all();
    }

    /* ============================ التسويق والكوبونات ============================ */

    public static function coupons(): array
    {
        return Coupon::where('business_id', self::bid())->orderByDesc('id')->get()->map(fn ($c) => [
            'id' => $c->id,
            'code' => $c->code,
            'type' => $c->type,
            'value' => (float) $c->value,
            'min_order' => (float) $c->min_order,
            'max_uses' => $c->max_uses,
            /*
             * والحدُّ لكلّ زبون يُرسل صريحًا — لا يُخلط بالعدّاد.
             *
             * «استُخدم ٣» عدٌّ إجماليّ، و«مرّتان لكلّ زبون» حدٌّ لكلّ واحد.
             * وعرضُ أحدهما مكانَ الآخر يجعل التاجر يظنّ كودَه انتهى وهو يعمل.
             */
            'per_customer_limit' => $c->per_customer_limit,
            // ومنذ متى يُحسب — يُقرأ في الشاشة لئلّا يُظنّ الحدُّ ساريًا على ما مضى
            'per_customer_since' => optional($c->per_customer_since)->format('Y-m-d'),
            'used_count' => (int) $c->used_count,
            'expires' => optional($c->expires_at)->format('Y-m-d'),
            // نهاية اليوم لا أوّله — انظر Coupon::endsAt
            'expired' => $c->isExpired(),
            'exhausted' => $c->isExhausted(),
            'active' => (bool) $c->active,
            /*
             * وحُكمٌ واحد يقرؤه الصندوق والشارة.
             *
             * الشاشة كانت تجمعه من `expired` و`active` فتُسقط الشرط الثالث:
             * كودٌ حدُّه خمسون استُخدم خمسين يُقرأ «فعّالًا» ويُردّ عند الدفع.
             */
            'usable' => $c->isValid(),
            'display' => $c->type === 'نسبة' ? rtrim(rtrim(number_format($c->value, 2, '.', ''), '0'), '.').'%' : self::money($c->value),
        ])->all();
    }

    /** الكوبونات الصالحة للاستخدام الآن (مفعّلة، غير منتهية، لم تُستنفد) — لعرضها في نقطة البيع */
    public static function activeCoupons(): array
    {
        return Coupon::where('business_id', self::bid())
            // الشروط الثلاثة في موضعٍ واحد تقرؤه البطاقة معه — انظر scopeUsable
            ->usable()
            ->orderByDesc('id')->get()->map(fn ($c) => [
                'code' => $c->code,
                'min_order' => (float) $c->min_order,
                'display' => $c->type === 'نسبة'
                    ? rtrim(rtrim(number_format($c->value, 2, '.', ''), '0'), '.').'%'
                    : self::money($c->value),
            ])->all();
    }

    public static function couponStats(?ReportingPeriod $period = null): array
    {
        $bid = self::bid();

        /*
         * ═══ «مرات الاستخدام» نشاطٌ يتبع الفترة؛ العددُ والفعّالةُ رصيدٌ حاليّ (قرار المالك 2026-12-09) ═══
         *
         * «كل الفترات» عدّادُ الكوبون نفسُه (`used_count`) كما كان. وغيرُها
         * استعمالاتٌ مكتوبةٌ لطلبٍ بِيع في الفترة — والحجزُ بلا طلب ليس استعمالًا.
         */
        $all = $period === null || ($period->start === null && $period->end === null);

        return [
            'total' => Coupon::where('business_id', $bid)->count(),
            // «فعّالة» تعني «يقبلها الصندوق» — لا «عمودُها مرفوع»
            'active' => Coupon::where('business_id', $bid)->usable()->count(),
            'redemptions' => $all
                ? (int) Coupon::where('business_id', $bid)->sum('used_count')
                : (int) DB::table('coupon_redemptions')
                    ->join('orders', 'orders.id', '=', 'coupon_redemptions.order_id')
                    ->where('coupon_redemptions.business_id', $bid)
                    ->where('orders.business_id', $bid)
                    ->tap(fn ($q) => $period->bound($q, 'orders.ordered_at'))
                    ->count(),
        ];
    }

    /* ============================ ضريبة القيمة المضافة ============================ */

    public static function vatSettings(?int $businessId = null): array
    {
        // ومتجرٌ يُسمّى يُقرأ هو — لمن يرسم ورقةً بلا جلسة (`PdfController::saleHtml`)
        $bid = $businessId ?? self::bid();
        $get = fn ($k, $d) => Setting::where('business_id', $bid)->where('key', $k)->value('value') ?? $d;

        // مطفأةً: النسبة صفرٌ والرقم الضريبي لا يُطبع — ورقةٌ تحمل رقمًا
        // ضريبيًّا لمتجرٍ لا يجبي الضريبة تدّعي تسجيلًا لا يخصّها
        if (! Vat::enabled($bid)) {
            return ['rate' => 0.0, 'number' => ''];
        }

        return [
            'rate' => (float) $get('vat_rate', 5),
            'number' => $get('vat_number', ''),
        ];
    }

    /* ============================ الربحية ============================ */

    /**
     * إيرادُ الإضافات وتكلفتُها — منسوبةً إلى المنتج الذي بيعت معه.
     *
     * الإضافة بيعٌ وشراءٌ لا رسمٌ صافٍ: «زيادة ثلاث وردات» بريالين ونصف
     * تكلّف تسعمئة بيسة. وكانت غائبةً عن الربحية من الطرفين معًا — لا
     * إيرادُها ولا تكلفتُها — بينما تدخل مجموعَ الفاتورة في المالية. فكان
     * صافي الربح يظهر أعلى ممّا هو بمقدار تكلفة كلّ دبٍّ وشوكولاتةٍ بيعت.
     *
     * والقراءة من لقطة البند لا من الإضافة اليوم: تكلفتُها منسوخةٌ لحظة
     * البيع مضروبةً فيما تأكله — انظر AddonStock.
     *
     * @return array<int, array{revenue: float, cost: float}> [معرّف المنتج => ...]
     */
    private static function addonProfitByProduct(int $bid, ?string $start, ?\Illuminate\Support\Carbon $end = null, ?int $branchId = null): array
    {
        $orders = Order::where('business_id', $bid)->sold()
            ->when($start, fn ($q) => $q->where('ordered_at', '>=', $start))
            ->when($end, fn ($q) => $q->where('ordered_at', '<', $end))
            ->when($branchId, fn ($q) => $q->where('branch_id', $branchId))
            ->select('id');

        return OrderItemAddon::query()
            ->join('order_items', 'order_items.id', '=', 'order_item_addons.order_item_id')
            ->whereIn('order_items.order_id', $orders)
            ->groupBy('order_items.product_id')
            ->selectRaw('order_items.product_id as pid, SUM(order_item_addons.total) as revenue, '
                .'SUM(COALESCE(order_item_addons.cost, 0) * order_item_addons.quantity) as cost')
            ->get()
            ->mapWithKeys(fn ($r) => [(int) $r->pid => [
                'revenue' => (float) $r->revenue,
                'cost' => (float) $r->cost,
            ]])->all();
    }

    /**
     * الكميّةُ التي لا تسقط إلى بطاقة الصنف — لقطتُها مكتوبة، أو بندُ بوتيك.
     *
     * ═══ وصفرُ البوتيك ليس صفرًا منسيًّا ═══
     *
     * السقوطُ إلى البطاقة وُضع لبيعاتٍ قديمةٍ سبقت اللقطة، فصفرُها «لم
     * يُكتب». وبضاعةُ البوتيك أمانة: صفرُها حقيقة (`Boutiques::CONSIGNED_COST`).
     * فلو سقطت إلى بطاقتها لَحُمِّل المحلُّ ثمنَ ما لم يشترِه، ثمّ يُدفع
     * ثمنُها ثانيةً يومَ التسوية — ويُقرأ الربحُ أقلَّ بكلّ قطعة.
     *
     * والقاعدةُ هي قاعدةُ `Books` نفسُها (`$fallsBackToCard`): لا يسقط إلّا
     * ما صفرُه وليس له بوتيك. وموضعٌ واحد تقرؤه الدوالُّ الثلاث هنا.
     */
    private const COSTED_QTY = 'SUM(CASE WHEN cost > 0 OR boutique_id IS NOT NULL THEN quantity ELSE 0 END) as costed_qty';

    /** ربح كل منتج = (سعر البيع - التكلفة) × الكمية المباعة، من عناصر الطلبات الفعلية */
    public static function productProfitability(string $range = 'month'): array
    {
        $bid = self::bid();
        $costs = Product::where('business_id', $bid)->pluck('cost', 'id');
        $start = self::rangeStart(self::range($range));

        // التكلفة من لقطة البيع — انظر التعليق في categoryProfitability
        $addons = self::addonProfitByProduct($bid, $start);
        // الصنف الواحد قد يظهر بصفّين لو أُعيدت تسميته بين بيعتين — وإضافاته
        // تُنسب إلى أوّلهما مرّةً واحدة لا إلى كليهما
        $spent = [];

        $rows = OrderItem::whereHas('order', fn ($q) => $q->where('business_id', $bid)->sold()
            ->when($start, fn ($x) => $x->where('ordered_at', '>=', $start)))
            ->selectRaw('product_id, name, SUM(quantity) as qty, SUM(total) as revenue, SUM(cost * quantity) as cost_snapshot, '.self::COSTED_QTY)
            ->groupBy('product_id', 'name')->get()->map(function ($r) use ($costs, $addons, &$spent) {
                $cost = (float) ($costs[$r->product_id] ?? 0);
                $cogs = (float) $r->cost_snapshot + $cost * ((int) $r->qty - (int) $r->costed_qty);
                $revenue = (float) $r->revenue;

                $pid = (int) $r->product_id;
                if (isset($addons[$pid]) && ! isset($spent[$pid])) {
                    $spent[$pid] = true;
                    $revenue += $addons[$pid]['revenue'];
                    $cogs += $addons[$pid]['cost'];
                }

                $profit = $revenue - $cogs;

                return [
                    'name' => $r->name,
                    'qty' => (int) $r->qty,
                    'revenue' => round($revenue, 3),
                    'cost' => round($cogs, 3),
                    'profit' => round($profit, 3),
                    'margin' => $revenue > 0 ? round($profit / $revenue * 100, 1) : 0,
                ];
            })->sortByDesc('profit')->values()->all();

        return $rows;
    }

    public static function categoryProfitability(string $range = 'month'): array
    {
        $bid = self::bid();
        $start = self::rangeStart(self::range($range));
        // خريطة product_id -> [category, cost]
        $products = Product::where('business_id', $bid)->with('category')->get()
            ->keyBy('id')->map(fn ($p) => ['cat' => optional($p->category)->name ?? __('غير مصنّف'), 'cost' => (float) $p->cost]);

        /*
         * التكلفة من لقطة البيع لا من بطاقة المنتج اليوم.
         *
         * `receive` تكتب آخر سعر شراء فوق تكلفة المنتج، فحسابُ الربح من
         * البطاقة يجعل رفعَ المورّد سعرَه اليوم يُنقص ربحَ الشهر الماضي —
         * تقريرٌ ماليّ يتغيّر بأثرٍ رجعيّ كلّما اشتريتَ، ولا يُرى لأن الأرقام
         * تبقى معقولة. و`cost_snapshot` مجموعُ ما التُقط، ويعود إلى البطاقة
         * للبيعات التي سبقت اللقطة (صفرًا) فلا تنقلب أرقام ما مضى.
         */
        $agg = [];
        $addons = self::addonProfitByProduct($bid, $start);
        $items = OrderItem::whereHas('order', fn ($q) => $q->where('business_id', $bid)->sold()
            ->when($start, fn ($x) => $x->where('ordered_at', '>=', $start)))
            ->selectRaw('product_id, SUM(quantity) as qty, SUM(total) as revenue, SUM(cost * quantity) as cost_snapshot, '.self::COSTED_QTY)
            ->groupBy('product_id')->get();
        foreach ($items as $it) {
            $info = $products[$it->product_id] ?? ['cat' => __('غير مصنّف'), 'cost' => 0];
            $cat = $info['cat'];
            $uncosted = (int) $it->qty - (int) $it->costed_qty;
            $agg[$cat] ??= ['revenue' => 0, 'cost' => 0];
            $agg[$cat]['revenue'] += (float) $it->revenue;
            $agg[$cat]['cost'] += (float) $it->cost_snapshot + $info['cost'] * $uncosted;

            $extra = $addons[(int) $it->product_id] ?? null;
            if ($extra) {
                $agg[$cat]['revenue'] += $extra['revenue'];
                $agg[$cat]['cost'] += $extra['cost'];
            }
        }

        $rows = [];
        foreach ($agg as $cat => $v) {
            $profit = $v['revenue'] - $v['cost'];
            $rows[] = [
                'name' => $cat,
                'revenue' => round($v['revenue'], 3),
                'profit' => round($profit, 3),
                'margin' => $v['revenue'] > 0 ? round($profit / $v['revenue'] * 100, 1) : 0,
            ];
        }
        usort($rows, fn ($a, $b) => $b['profit'] <=> $a['profit']);

        return $rows;
    }

    /**
     * تكلفة البضاعة المباعة في فترة — بابٌ واحد يقرؤه كلّ من يقول «ربح».
     *
     * واللقطة أوّلًا وبطاقةُ المنتج بعدها: `receive` تكتب آخر سعر شراء فوق
     * تكلفة المنتج، فحسابُ الربح من البطاقة وحدها يجعل رفعَ المورّد سعرَه
     * اليوم يُنقص ربحَ الشهر الماضي — تقريرٌ يتغيّر بأثرٍ رجعيّ كلّما اشتريت،
     * ولا يُرى لأنّ الأرقام تبقى معقولة. و`cost_snapshot` مجموعُ ما التُقط،
     * ويعود إلى البطاقة لما بيع قبل وجود اللقطة.
     *
     * وتكلفة الإضافات معها: الإيراد يحمل مجموع الفاتورة بإضافاتها، فإغفالُ
     * تكلفتها يجعل كلّ دبٍّ بيع يظهر ربحًا صافيًا وهو مشترًى.
     */
    public static function cogsFor(int $bid, ?\Illuminate\Support\Carbon $start, ?\Illuminate\Support\Carbon $end = null, ?int $branchId = null, ?string $channel = null): float
    {
        // والمجموعُ مجموعُ التقسيم نفسِه — صيغةٌ واحدة، لا اثنتان تفترقان يومًا
        return array_sum(self::cogsByBucket($bid, $start, $end, $branchId, $channel));
    }

    /**
     * تكلفةُ البضاعة المباعة مقسومةً على أعمدة الزمن — أو جملةً واحدة.
     *
     * هي `cogsFor` نفسُها (و`cogsFor` مجموعُها): لقطةُ التكلفة يوم البيع،
     * وبطاقةُ الصنف لما بيع قبل اللقطة، وصفرُ البوتيك حقيقة لا نقص، وتكلفةُ
     * الإضافات معها. والفرقُ وحده أنّ الصفوف تُجمَّع بعمود زمن الطلب حين يُطلب.
     *
     * ═══ ولمَ في استعلامٍ لا عمودًا عمودًا ═══
     *
     * تقرير صافي الربح يرسم الشهر بأيّامه والسنة بأشهرها. ونداءُ `cogsFor` لكلّ
     * يوم واحدٌ وثلاثون نداءً بثلاثة استعلاماتٍ لكلٍّ منها — والتكلفةُ هي هي.
     *
     * @param  string|null  $unit  `hour` أو `day` أو `month` — أو `null` لجملةٍ واحدة
     * @return array<string, float> [مفتاحُ العمود => التكلفة]؛ ومفتاحُ الجملة `all`
     */
    public static function cogsByBucket(int $bid, ?\Illuminate\Support\Carbon $start, ?\Illuminate\Support\Carbon $end = null, ?int $branchId = null, ?string $channel = null, ?string $unit = null): array
    {
        /*
         * والأسعارُ تُقرأ خامًا لا نماذجَ.
         *
         * `Model::pluck` تبني نموذجًا لكلّ صفٍّ قبل أن تلتقط العمود — فمتجرٌ
         * بأربعين صنفًا يبني أربعين نموذجًا في كلّ نداء، ونداءان في اللوحة
         * (هذا الشهر والسابق). و`DB::table` تقرأ العمود وحده.
         */
        $costs = DB::table('products')
            ->where('business_id', $bid)->pluck('cost', 'id');
        $cogs = [];

        // وعمودُ الزمن من الطلب نفسِه — استعلامٌ مضمَّن لا ربطٌ يُربك أسماء الأعمدة
        $bucket = $unit === null
            ? "'all'"
            : '(select '.self::bucketSql('ordered_at', $unit).' from orders where orders.id = order_items.order_id)';

        OrderItem::whereHas('order', function ($q) use ($bid, $start, $end, $branchId, $channel) {
            $q->where('business_id', $bid)->sold()
                ->when($start, fn ($x) => $x->where('ordered_at', '>=', $start))
                // المدى والفرع يُطلبان من اللوحة وحدها — والتقاريرُ تمرّ بلا
                // واحدٍ منهما فتبقى على معناها: من أوّل المدّة إلى الآن، وللمتجر كلِّه
                ->when($end, fn ($x) => $x->where('ordered_at', '<', $end))
                ->when($branchId, fn ($x) => $x->where('branch_id', $branchId));

            /*
             * والقناةُ تُحصر من `SalesChannel::scope` لا بشرطٍ يُكتب هنا:
             * «غير محدّدة» فراغٌ في العمود لا قيمةٌ فيه، ومن أعاد كتابة
             * القاعدة نسيها فردّ صفرًا على قناةٍ فيها مئات.
             */
            SalesChannel::scope($q, $channel);
        })->selectRaw("{$bucket} as bucket, product_id, SUM(quantity) as qty, SUM(cost * quantity) as cost_snapshot, ".self::COSTED_QTY)
            ->groupBy('bucket', 'product_id')->get()
            ->each(function ($r) use (&$cogs, $costs) {
                $key = (string) $r->bucket;
                $cogs[$key] = ($cogs[$key] ?? 0.0) + (float) $r->cost_snapshot
                    + (float) ($costs[$r->product_id] ?? 0) * ((int) $r->qty - (int) $r->costed_qty);
            });

        /*
         * وتكلفةُ الإضافات لا تُقسَم على القنوات — فتُحسب للمتجر كلِّه أو
         * تُترك.
         *
         * `addonProfitByProduct` تقرأ جدولَ الإضافات ولا تعرف الطلبَ الذي
         * جاءت منه، فلا سبيلَ إلى حصرها بقناة. وجمعُها كاملةً على مبيعات
         * قناةٍ واحدة يجعل ربحَها أقلَّ ممّا هو — وهو أسوأ من تركها: رقمٌ
         * يُطمأنّ إليه وهو خطأ.
         *
         * فما لا يُنسب لا يُنسب بالظنّ، ويُقال ذلك في الشاشة.
         */
        if ($channel === null || $channel === '') {
            foreach (self::addonCostByBucket($bid, $start, $end, $branchId, $bucket) as $key => $cost) {
                $cogs[$key] = ($cogs[$key] ?? 0.0) + $cost;
            }

            /*
             * وقطعُ البوتيك داخل باقات فواتير العملاء: لا بندَ طلبٍ لها يحمل تكلفتَها، وقيدُها في
             * الدفتر يومَ الفاتورة (`BoutiqueInvoicePieces`). وفاتورةُ العميل ليست قناةً في
             * `SalesChannel`، فلا تُعدّ لقناةٍ بعينها.
             */
            $entryBucket = $unit === null ? "'all'" : self::bucketSql('journal_entries.entry_date', $unit);
            // وحصّةُ البوتيك المقيَّدةُ يومَ البيع في عرض الأصيل (5110): تكلفةُ بضاعةٍ تُقرأ هنا لا في المصروفات التشغيليّة
            Ledger::consignedCostLines($bid, $start, $end, $branchId)
                ->selectRaw("{$entryBucket} as bucket, SUM(journal_lines.debit - journal_lines.credit) as cost")->groupBy('bucket')->get()
                ->each(function ($r) use (&$cogs) {
                    $cogs[(string) $r->bucket] = ($cogs[(string) $r->bucket] ?? 0.0) + (float) $r->cost;
                });
            BoutiqueInvoicePieces::cost($bid, $start, $end, $branchId)
                ->selectRaw("{$entryBucket} as bucket, SUM(journal_lines.debit - journal_lines.credit) as cost")->groupBy('bucket')->get()
                ->each(function ($r) use (&$cogs) {
                    $cogs[(string) $r->bucket] = ($cogs[(string) $r->bucket] ?? 0.0) + (float) $r->cost;
                });

            /*
             * وما أخرجته فواتيرُ العملاء من الرفّ (`InvoiceStock`): قيدُ تكلفتها وعكسُه — من الموضع
             * الذي كُتب منه القيد، فيقول التقريرُ ما يقوله الدفتر. ومطفأةً لا قيدَ فلا شيء.
             */
            InvoiceStock::cost($bid, $start, $end, $branchId)
                ->selectRaw("{$entryBucket} as bucket, SUM(journal_lines.debit - journal_lines.credit) as cost")->groupBy('bucket')->get()
                ->each(function ($r) use (&$cogs) {
                    $cogs[(string) $r->bucket] = ($cogs[(string) $r->bucket] ?? 0.0) + (float) $r->cost;
                });
        }

        return $cogs;
    }

    /**
     * تكلفةُ الإضافات مقسومةً بعمود الزمن — بشروط `addonProfitByProduct` نفسِها.
     *
     * @return array<string, float>
     */
    private static function addonCostByBucket(int $bid, ?\Illuminate\Support\Carbon $start, ?\Illuminate\Support\Carbon $end, ?int $branchId, string $bucket): array
    {
        $orders = Order::where('business_id', $bid)->sold()
            ->when($start, fn ($q) => $q->where('ordered_at', '>=', $start))
            ->when($end, fn ($q) => $q->where('ordered_at', '<', $end))
            ->when($branchId, fn ($q) => $q->where('branch_id', $branchId))
            ->select('id');

        return OrderItemAddon::query()
            ->join('order_items', 'order_items.id', '=', 'order_item_addons.order_item_id')
            ->whereIn('order_items.order_id', $orders)
            ->selectRaw("{$bucket} as bucket, SUM(COALESCE(order_item_addons.cost, 0) * order_item_addons.quantity) as cost")
            ->groupBy('bucket')
            ->get()
            ->mapWithKeys(fn ($r) => [(string) $r->bucket => (float) $r->cost])->all();
    }

    /**
     * عمودُ الزمن بلغة المحرّك — ساعةً أو يومًا أو شهرًا.
     *
     * `strftime` دالّةُ SQLite وحدها: تنفجر على PostgreSQL وMySQL. والمفاتيحُ
     * بالشكل نفسه على الثلاثة (`H`، `Y-m-d`، `Y-m`) فتُقرأ من PHP بلا تحويل.
     */
    public static function bucketSql(string $column, string $unit): string
    {
        $driver = DB::connection()->getDriverName();

        return match ([$driver === 'mariadb' ? 'mysql' : $driver, $unit]) {
            ['pgsql', 'hour'] => "to_char({$column}, 'HH24')",
            ['pgsql', 'day'] => "to_char({$column}, 'YYYY-MM-DD')",
            ['pgsql', 'month'] => "to_char({$column}, 'YYYY-MM')",
            ['mysql', 'hour'] => "DATE_FORMAT({$column}, '%H')",
            ['mysql', 'day'] => "DATE_FORMAT({$column}, '%Y-%m-%d')",
            ['mysql', 'month'] => "DATE_FORMAT({$column}, '%Y-%m')",
            default => match ($unit) {
                'hour' => "strftime('%H', {$column})",
                'day' => "strftime('%Y-%m-%d', {$column})",
                default => "strftime('%Y-%m', {$column})",
            },
        };
    }

    /**
     * صورة الربح الكاملة لفترة: صافي الإيرادات − تكلفة البضاعة المباعة − المصروفات = صافي الربح.
     * صافي الإيراد من الدفتر (`Ledger::netRevenue`)، والتكلفة من لقطة التكلفة يوم البيع.
     */
    public static function profitStats(string $range = 'month'): array
    {
        $bid = self::bid();
        $start = self::rangeStart($range);

        // صافي الإيرادات (بلا ضريبة) من الدفتر — المصدرُ الواحد في اللوحة والمالية والتقارير
        $netRevenue = Ledger::netRevenue($bid, $start);

        // تكلفة البضاعة المباعة — من الباب الواحد لا بحسابٍ ثانٍ هنا
        $cogs = self::cogsFor($bid, $start);

        // المصروفات التشغيلية في الفترة — من الدفتر
        $expenses = Ledger::operatingExpenses($bid, $start);

        $grossProfit = $netRevenue - $cogs;
        $netProfit = $grossProfit - $expenses;

        return [
            'net_revenue' => round($netRevenue, 3),
            'cogs' => round($cogs, 3),
            'gross_profit' => round($grossProfit, 3),
            'expenses' => round($expenses, 3),
            'net_profit' => round($netProfit, 3),
            'margin' => $netRevenue > 0 ? round($netProfit / $netRevenue * 100, 1) : 0,
        ];
    }

    public static function profitSummary(string $range = 'month'): array
    {
        $prods = self::productProfitability($range);
        $revenue = array_sum(array_column($prods, 'revenue'));
        $cost = array_sum(array_column($prods, 'cost'));
        $profit = $revenue - $cost;

        return [
            'revenue' => round($revenue, 3),
            'cost' => round($cost, 3),
            'profit' => round($profit, 3),
            'margin' => $revenue > 0 ? round($profit / $revenue * 100, 1) : 0,
            'best' => $prods[0] ?? null,
            'worst' => ! empty($prods) ? end($prods) : null,
            'loss_makers' => array_values(array_filter($prods, fn ($p) => $p['profit'] < 0)),
        ];
    }

    /**
     * جدول المخزون — وأرقامه تتبع الفرع المختار حين يكون مختارًا.
     *
     * كانت الكمية والحالة من إجمالي الشركة دائمًا، والبيع يقرأ رصيد الفرع
     * (انظر Support\Stock). فصلالة برصيد صفرٍ ومسقط بخمسين تُقرأ على الشاشة
     * «متوفر»، ولا تنبيه ولا قائمة إعادة طلب — والكاشير في صلالة لا يستطيع
     * البيع. ولا يعلم أحدٌ حتى يقف زبونٌ أمام الصندوق.
     *
     * و«كل الفروع» يبقى إجماليًّا: هو عرضُ الشركة لا موضعُ بيع.
     */
    public static function inventory(): array
    {
        $branchNames = Branch::where('business_id', self::bid())->pluck('name', 'id');
        $stocks = BranchStock::where('business_id', self::bid())->get()->groupBy('product_id');
        $books = BranchStock::books(self::bid());
        $here = self::currentBranchId();

        /*
         * والقيمةُ لما على رفٍّ وحده.
         *
         * صنفٌ أُوقف تتبّعُه تبقى له كميّتُه القديمة — لا تُمحى، فهي ما يعود
         * إن أُعيد التتبّع — وكانت تُضرب في تكلفته فتُحسب بضاعةً في قيمة
         * المخزون. فتبقى الكميّةُ معروضةً كما هي، وقيمتُها صفر.
         *
         * وبضاعةُ البوتيك أمانةٌ يملكها هو حتّى تُباع — «لا تدخل قيمةَ مخزون
         * المحلّ» (`Boutiques::CONSIGNED_COST`). على الرفّ هي فتُعدّ ويُنبَّه
         * بنفادها، ولا قيمةَ لها في مال التاجر.
         */
        $worth = fn (Product $p, int $qty) => $p->tracksStock() && ! $p->boutique_id
            ? round((float) $p->cost * $qty, 3) : 0.0;

        return Product::where('business_id', self::bid())->orderBy('id')->get()->map(fn ($p) => [
            'id' => $p->id,
            'name' => $p->name,
            // واسمُه الإنجليزيّ للبحث، واسمُه بلغة الشاشة للعرض
            'name_en' => $p->name_en,
            'label' => self::ln($p->name, $p->name_en),
            'sku' => $p->sku,
            'qty' => $here ? (int) ($books[$p->id][$here] ?? 0) : $p->quantity,
            // الإجمالي يبقى معروضًا: من يرى فرعه صفرًا يحتاج أن يعرف أن في غيره بضاعة
            'totalQty' => (int) $p->quantity,
            'min' => $p->alert_qty,
            'status' => $here
                ? $p->stockStatusAt((int) ($books[$p->id][$here] ?? 0))
                : $p->stock_status,
            'cost' => (float) $p->cost,
            /*
             * القيمة تقيس ما تقيسه الكمية — الفرع لا الشركة.
             *
             * كانت الكمية من الفرع المختار والقيمة من إجمالي الشركة: سطرٌ
             * واحد نصفُه هنا ونصفُه هناك. والشاشة كانت تُعيد حسابها بنفسها
             * (cost × qty) فتقرأ الصواب، والملفّ يأخذ ما أُرسل — فيختلف
             * الرقم بين ما رآه التاجر وما أرسله إلى محاسبه.
             */
            'value' => $worth($p, $here ? (int) ($books[$p->id][$here] ?? 0) : (int) $p->quantity),
            // وقيمة الشركة تبقى معروضةً باسمها لا تحت اسم الفرع
            'totalValue' => $worth($p, (int) $p->quantity),
            'tracked' => $p->tracksStock(),
            'consigned' => (bool) $p->boutique_id,
            'updated' => optional($p->updated_at)->format('Y-m-d') ?? '—',
            'branches' => ($stocks[$p->id] ?? collect())
                ->map(fn ($s) => ['name' => $branchNames[$s->branch_id] ?? '—', 'qty' => (int) $s->quantity])
                ->filter(fn ($b) => $b['qty'] > 0)->values()->all(),
        ])->all();
    }

    /**
     * حركاتُ المتجر، أو حركاتُ صنفٍ بعينه حين يُعطى `$product`.
     *
     * الصنفُ يُقرأ بمعرّفه لا باسمه: صنفان بالاسم نفسه كانا يريان حركاتِ بعضهما،
     * ومن غيّر اسمَ صنفه اختفت حركاتُه القديمة. والحركةُ التاريخيّةُ بلا معرّفٍ
     * (`product_id` فارغ) تبقى ظاهرةً بالاسم كما كانت — لا يُخفى تاريخٌ كان ظاهرًا.
     */
    public static function movements(?Product $product = null, ?int $limit = null): array
    {
        $branches = Branch::where('business_id', self::bid())->pluck('name', 'id');

        $query = InventoryMovement::where('business_id', self::bid())->orderByDesc('id');

        if ($product) {
            $query->where(fn ($q) => $q->where('product_id', $product->id)
                ->orWhere(fn ($legacy) => $legacy->whereNull('product_id')->where('product_name', $product->name)));
        }

        if ($limit) {
            $query->limit($limit);
        }

        return $query->get()->map(fn ($m) => [
            // المفتاح الحقيقي: الواجهة كانت تركّب مفتاحًا من (الصنف+التاريخ+الكمية)
            // وهو يتكرّر بمجرّد بيع قطعة من الصنف نفسه مرّتين في اليوم
            'id' => $m->id,
            'product' => $m->product_name,
            'sku' => $m->sku,
            'type' => $m->type,
            'qty' => $m->quantity,
            'branch' => $branches[$m->branch_id] ?? '—',
            // مسار التحويل («مسقط ← صلالة») — بلا هذا تُقرأ الحركتان تلفًا ومكسبًا
            'note' => $m->note,
            'employee' => $m->employee_name,
            'date' => optional($m->created_at)->format('Y-m-d') ?? '—',
        ])->all();
    }

    /**
     * مصروفات المتجر — وشهرُ الشاشة معها حين يُصدَّر.
     *
     * الشاشة تفتح على الشهر الجاري، والملفّ كان يخرج بالتاريخ كلّه: يُرشِّح
     * التاجر سبتمبر ويصدّر، فيفتح ملفًّا فيه ثلاث سنوات.
     *
     * @param  Request|null  $filter  مُرشِّحات الشاشة
     */
    public static function expenses(?Request $filter = null): array
    {
        $query = Expense::where('business_id', self::bid())->orderByDesc('spent_at');

        if ($filter) {
            ListFilters::expenses($query, $filter);
        }

        return $query->get()->map(fn ($e) => [
            'type' => $e->type,
            'description' => $e->description,
            'amount' => (float) $e->amount,
            'date' => optional($e->spent_at)->format('Y-m-d') ?? '—',
            'employee' => $e->employee_name,
            'method' => $e->method,
        ])->all();
    }

    /** أنواع المصروفات للنشاط الحالي مع إحصاء الاستخدام */
    public static function expenseTypes(): array
    {
        $bid = self::bid();

        // إجماليات المصروفات حسب النوع (نوع المصروف مخزّن كنص في جدول المصروفات)
        $usage = Expense::where('business_id', $bid)
            ->selectRaw('type, COUNT(*) as cnt, SUM(amount) as total')
            ->groupBy('type')->get()
            ->keyBy('type');

        return ExpenseType::where('business_id', $bid)->orderBy('name')->get()->map(fn ($t) => [
            'id' => $t->id,
            'name' => $t->name,
            'description' => $t->description,
            // الحساب الذي يُرحَّل إليه — فارغًا يعني «يُقرأ من الاسم»
            'account_key' => $t->account_key,
            'count' => (int) ($usage[$t->name]->cnt ?? 0),
            'total' => (float) ($usage[$t->name]->total ?? 0),
        ])->all();
    }

    /* ============================ المالية ============================ */

    /**
     * أوّل أيّام الأسبوع وآخرها — بتقويم عُمان لا بتقويم Carbon.
     *
     * الافتراضيّ في Carbon الاثنين، وأسبوع العمل هنا يبدأ الأحد. فمبيعاتُ
     * الأحد كانت تقع في «الأسبوع الماضي» طوال الأسبوع، ومن يفتح تقرير
     * الأسبوع صباح الاثنين يجد يومَ أمسِه غائبًا عنه ولا شيء يقول لماذا.
     *
     * وموضعٌ واحد لهما: خمسة مواضع كانت تكتب startOfWeek() بيدها، وواحدٌ
     * يُنسى يكفي ليفترق التقرير عن مقارنته.
     */
    public const WEEK_START = CarbonInterface::SUNDAY;

    public const WEEK_END = CarbonInterface::SATURDAY;

    /** بداية الفترة المختارة (اليوم/الأسبوع/الشهر/السنة) — null تعني كل الفترات */
    public static function rangeStart(string $range): ?\Illuminate\Support\Carbon
    {
        return match ($range) {
            'today' => now()->startOfDay(),
            'week' => now()->startOfWeek(self::WEEK_START),
            'year' => now()->startOfYear(),
            'month' => now()->startOfMonth(),
            default => null,
        };
    }

    /** حدود الفترة السابقة المكافئة [البداية، النهاية) — null إذا لا مقارنة (كل الفترات) */
    public static function rangePrev(string $range): ?array
    {
        return match ($range) {
            'today' => [now()->subDay()->startOfDay(), now()->startOfDay()],
            'week' => [now()->subWeek()->startOfWeek(self::WEEK_START), now()->startOfWeek(self::WEEK_START)],
            'year' => [now()->subYear()->startOfYear(), now()->startOfYear()],
            'month' => [now()->subMonthNoOverflow()->startOfMonth(), now()->startOfMonth()],
            default => null,
        };
    }

    /** نسبة اتجاه حقيقية مقارنةً بالفترة السابقة */
    private static function trend(float $curr, float $prev): array
    {
        /*
         * ═══ ولا نسبةَ من أساسٍ غير موجب — والاتّجاهُ لا يكذب ═══
         *
         * كان كلُّ ما ليس موجبًا في الشهر الماضي يُقرأ سهمًا أخضر: `$curr > 0`
         * فـ«+100%»، وإلّا «0%» **صاعدًا**. وذاك يصدُق حين يكون الأساسُ صفرًا،
         * ويكذب حين يكون خسارة.
         *
         * جرّبتُها: خسارةُ مئتين الشهرَ الماضي وخمسِمئة هذا الشهر ⇦ بطاقةُ
         * «صافي الأرباح» تقول **«0%» بسهمٍ أخضر** على خسارةٍ تضاعفت. وهي أوّلُ
         * شاشةٍ يفتحها صاحبُ المحلّ كلَّ صباح. وطمأنينةٌ كاذبة أسوأ من تحذيرٍ
         * كاذب.
         *
         * والنسبةُ المئويّة تبقى نسبةً في نصّها — حارسُ بطاقات المنصّة يقرأ
         * «٪» في كلّ اتجاه — لكنّ السهمَ يتبع الفرقَ نفسَه لا إشارةَ الرقم.
         */
        if ($prev <= 0.0) {
            return [
                'trend' => $curr > $prev ? '+100%' : ($curr < $prev ? '−100%' : '0%'),
                'up' => $curr >= $prev,
            ];
        }
        $pct = ($curr - $prev) / $prev * 100;
        $up = $pct >= 0;

        return ['trend' => ($up ? '+' : '−').round(abs($pct)).'%', 'up' => $up];
    }

    public static function financeStats(string $range = 'month'): array
    {
        $bid = self::bid();
        // الفترة تُردّ إلى المفهوم كما في أخواتها: فترةٌ مجهولة كانت تسقط إلى
        // null فتُقرأ «كل الفترات» بلا أن يقول شيءٌ ذلك
        $start = self::rangeStart(self::range($range));
        /*
         * الإيرادُ وضريبتُه من الدفتر — الرقمُ نفسُه في اللوحة والتقارير.
         *
         * كانت من حركات الدخل: ما قُبض في الدرج. ففاتورةُ العميل اليدويّة —
         * ولا حركةَ لها — تغيب عن «صافي الإيرادات» هنا وتحضر في الميزانيّة.
         * والدفترُ يعدّ كلَّ بيعةٍ مرّةً بقيدها (`Ledger::netRevenue`)،
         * والضريبةَ في القيود نفسِها (`Ledger::outputTax`)، والإلغاءُ عكسٌ
         * يُنقصهما في يومه.
         *
         * و«المدفوعات النقدية» مالٌ دخل الدرج فعلًا: تبقى من الحركة، والملغاةُ
         * لا تُجمع.
         */
        $net = Ledger::netRevenue($bid, $start);
        $tax = Ledger::outputTax($bid, $start);
        // والإجماليُّ لا تنقصه حصصُ البوتيكات المقيَّدةُ يومَ البيع (4190) — ينقص بها صافي الإيراد وحده
        $total = $net + $tax + Ledger::boutiqueShares($bid, $start);
        $cash = (float) Transaction::where('business_id', $bid)->notCancelled()->where('type', 'دخل')
            ->when($start, fn ($q) => $q->where('occurred_at', '>=', $start))
            ->where('method', 'نقدي')->sum('amount');

        // الفترة السابقة المكافئة لحساب الاتجاه الحقيقي
        $prev = self::rangePrev($range);
        $pTotal = $pTax = $pNet = $pCash = 0.0;
        if ($prev) {
            // والفترةُ السابقة تُقاس بالمقياس نفسه، وإلا كان الاتجاهُ فرقَ تعريفين
            $pNet = Ledger::netRevenue($bid, $prev[0], $prev[1]);
            $pTax = Ledger::outputTax($bid, $prev[0], $prev[1]);
            $pTotal = $pNet + $pTax + Ledger::boutiqueShares($bid, $prev[0], $prev[1]);
            $pCash = (float) Transaction::where('business_id', $bid)->notCancelled()->where('type', 'دخل')
                ->whereBetween('occurred_at', $prev)->where('method', 'نقدي')->sum('amount');
        }

        return [
            array_merge(['label' => __('إجمالي المبيعات (شامل الضريبة)'), 'value' => self::money($total), 'icon' => 'wallet', 'color' => 'primary'], self::trend($total, $pTotal)),
            array_merge(['label' => __('صافي الإيرادات (بلا ضريبة)'), 'value' => self::money($net), 'icon' => 'trending-up', 'color' => 'success'], self::trend($net, $pNet)),
            array_merge(['label' => __('ضريبة القيمة المضافة على المبيعات'), 'value' => self::money($tax), 'icon' => 'receipt', 'color' => 'warning'], self::trend($tax, $pTax)),
            array_merge(['label' => __('المدفوعات النقدية'), 'value' => self::money($cash), 'icon' => 'banknote', 'color' => 'info'], self::trend($cash, $pCash)),
        ];
    }

    /**
     * توزيعُ المقبوض على الوسائل.
     *
     * و`$bid` صريحٌ لا مشتقٌّ من الجلسة وحدها: `ReportData::payments` تأخذ
     * المتجرَ في توقيعها وتمرّره إلى كلّ أخواتها، وكانت تمرّره إلى هذه ثمّ
     * تُهمَل فتُقرأ من `auth()`. توقيعٌ يَعِد بما لا يفعل — ومن يستدعيها غدًا
     * من مهمّةٍ في الخلفية أو من شاشة مشرف المنصّة يقرأ متجرًا غير الذي طلب،
     * بلا خطأ يقول شيئًا.
     */
    public static function paymentMethods(string|ReportingPeriod $range = 'month', ?int $businessId = null): array
    {
        $bid = $businessId ?? self::bid();
        // الفترة تُردّ إلى المفهوم كما في أخواتها: فترةٌ مجهولة كانت تسقط إلى
        // null فتُقرأ «كل الفترات» بلا أن يقول شيءٌ ذلك — انظر `period`
        // والملغاة لا تُجمع — كما في `paymentBreakdown` التي تقرأ الطلبات
        $income = self::period($range)->bound(
            Transaction::where('business_id', $bid)->notCancelled()->where('type', 'دخل'),
            'occurred_at',
        );
        $grand = max(0.001, (float) (clone $income)->sum('amount'));
        $defs = [
            ['name' => __('نقدي'), 'key' => 'نقدي', 'icon' => 'banknote', 'color' => 'success'],
            ['name' => __('تحويل بنكي'), 'key' => 'تحويل بنكي', 'icon' => 'landmark', 'color' => 'info'],
            ['name' => __('بطاقة (فيزا)'), 'key' => 'بطاقة', 'icon' => 'credit-card', 'color' => 'primary'],
        ];

        return array_map(function ($d) use ($income, $grand) {
            $total = (float) (clone $income)->where('method', $d['key'])->sum('amount');
            $count = (clone $income)->where('method', $d['key'])->count();

            return array_merge($d, [
                'total' => $total,
                'count' => $count,
                'percent' => (int) round($total / $grand * 100),
            ]);
        }, $defs);
    }

    /**
     * حركات المالية — بسقفٍ لا بلا نهاية.
     *
     * كلّ بيعةٍ تكتب صفًّا هنا، وكانت الصفحة تُحمّل الجدول كلّه منذ أوّل يوم:
     * متجرٌ بعشرة آلاف فاتورة يرسل عشرة آلاف صفٍّ إلى المتصفّح في كل فتح،
     * حتى تعجز الصفحة عن الفتح أصلًا. والسقف هنا لا تصفّحٌ عن قصد: البحث
     * والتصفية في الجدول تعملان على ما وصل، وبترُها إلى صفحاتٍ يجعل البحث
     * يفتّش صفحةً واحدة ويقول «لا نتائج». وللدفتر كاملًا: التصدير.
     */
    public static function transactions(string $range = 'all', ?int $limit = 500): array
    {
        $start = self::rangeStart($range);

        return Transaction::where('business_id', self::bid())
            ->when($start, fn ($q) => $q->where('occurred_at', '>=', $start))
            // والسقف للشاشة وحدها: null يعني الدفتر كاملًا، وهو ما يَعِد به
            // هذا التعليق نفسه منذ كُتب. كان التصدير يقرأ الدالة بسقفها،
            // فيخرج ملفُّ «كل الحركات» بأحدث خمسمئةٍ ولا سطرَ فيه يقول ذلك —
            // ومحاسبٌ يجمع عمودًا مبتورًا لا يعرف أنه مبتور.
            ->when($limit !== null, fn ($q) => $q->limit($limit))
            ->with('order:id,status')
            ->orderByDesc('occurred_at')->get()->map(fn ($t) => [
                // المرجع للعرض، والمفتاح للهوية: مرجعان متطابقان (تصحيح يشير
                // لفاتورة أصلية مثلًا) كانا يجعلان React يُسقط صفًّا من دفتر مالي
                'key' => $t->id,
                'id' => $t->reference,
                'date' => optional($t->occurred_at)->format('Y-m-d H:i') ?? '—',
                'description' => $t->description,
                'method' => $t->method,
                'type' => $t->type,
                'amount' => (float) $t->amount,
                'employee' => $t->employee_name,
                /*
             * والملغاة تُوسم في الملفّ كما تُوسم في الشاشة.
             *
             * الشاشةُ تشطبها وتُخرجها من مجموعها؛ والملفُّ كان يكتبها صفًّا
             * كأيّ صفّ بلا كلمةٍ تقول ما هي. فيقرأ المحاسبُ مؤشّراتِ الورقة
             * — وهي تستثنيها — فوق جدولٍ يجمعها، ويجمع العمودَ بنفسه فيخرج
             * برقمٍ ثالث لا يطابق أيًّا منهما.
             */
                'cancelled' => $t->isCancelled(),
            ])->all();
    }

    /* ============================ بيانات المخططات (من قاعدة البيانات) ============================ */

    private const AR_MONTHS = [1 => 'يناير', 2 => 'فبراير', 3 => 'مارس', 4 => 'أبريل', 5 => 'مايو', 6 => 'يونيو', 7 => 'يوليو', 8 => 'أغسطس', 9 => 'سبتمبر', 10 => 'أكتوبر', 11 => 'نوفمبر', 12 => 'ديسمبر'];

    /**
     * اسم الشهر بلغة الواجهة.
     *
     * كانت ثلاثة مخططات تقرأ AR_MONTHS مباشرةً بلا فحص اللغة، فتظهر «مارس»
     * و«يوليو» على لوحةٍ إنجليزية كاملة — ومن لا يقرأ العربية لا يعرف أيّ
     * عمودٍ أيّ شهر، فيقرأ المخطط بالعكس ولا يشكّ.
     */
    private static function monthLabel(Carbon|\Illuminate\Support\Carbon $m): string
    {
        return app()->getLocale() === 'ar' ? self::AR_MONTHS[$m->month] : $m->translatedFormat('F');
    }

    /**
     * أشهر السنة الجارية: يناير … ديسمبر.
     *
     * كانت المخططات تعرض «آخر ١٢ شهرًا» — نافذةً متدحرجة تبدأ من شهر اليوم
     * فتقرأ سبتمبر · أكتوبر … أغسطس. صحيحةٌ حسابيًّا، لكن العين تقرأ محور
     * الأشهر بترتيبه المعروف، فمن ينظر سريعًا يظن العمود الأول يناير.
     *
     * والثمن مذكورٌ لا مخفيّ: ما قبل يناير يخرج من الرسم — فمقارنة العام
     * بالعام لا تُقرأ من هنا، بل من تقرير الفترات في «تحليلات متقدمة». والأشهر
     * التي لم تأتِ بعد `null` لا صفر — انظر `yearSeries`.
     *
     * startOfMonth ثم setMonth: البناء من يوم اليوم يفيض في ٢٩–٣١ (٣٠ يوليو
     * ← ٣٠ فبراير ← ٢ مارس) فيتكرّر شهر ويسقط آخر.
     *
     * @return array<int, \Illuminate\Support\Carbon>
     */
    private static function yearMonths(): array
    {
        $start = now()->startOfYear();

        return array_map(fn (int $m) => $start->copy()->setMonth($m), range(1, 12));
    }

    /**
     * سلسلةُ السنة التقويميّة من استعلامٍ واحدٍ مجمَّع — يناير … ديسمبر.
     *
     * ═══ واستعلامٌ واحد لا اثنا عشر ═══
     *
     * كانت كلُّ سلسلةٍ تسأل القاعدةَ مرّةً لكلّ شهر. وصارت اللوحاتُ تُحدَّث
     * كلَّ بضع ثوانٍ وهي مفتوحة، فاثنا عشر سؤالًا في كلّ نبضةٍ لكلّ رسمٍ ثمنٌ
     * بلا مقابل. فالتقويمُ من المحرّك كما في `salesTrend`.
     *
     * ═══ والصفرُ غيرُ الفراغ ═══
     *
     * شهرٌ مضى بلا شيءٍ صفرٌ حقيقيّ. وشهرٌ لم يأتِ بعد `null`: لم يُقَس بعدُ
     * ليكون صفرًا — و«٠» عن أكتوبر في سبتمبر خبرٌ كاذبٌ عن الغد. والرسمُ يقول
     * عنه «لم يأتِ بعد» (انظر `AreaChart` و`BarChart`).
     *
     * و`$from`/`$to` يمرّرهما المنادي بشكل عموده: تاريخٌ بلا ساعة لـ`issued_at`
     * و`starts_at`، ولحظةٌ لـ`ordered_at`.
     *
     * @return array{labels: list<string>, data: list<float|int|null>}
     */
    private static function yearSeries($query, string $column, string $aggregate, mixed $from, mixed $to, bool $money = true): array
    {
        $bucket = match (DB::connection()->getDriverName()) {
            'pgsql' => "to_char({$column}, 'YYYY-MM')",
            'mysql', 'mariadb' => "DATE_FORMAT({$column}, '%Y-%m')",
            default => "strftime('%Y-%m', {$column})",
        };

        $values = $query->whereBetween($column, [$from, $to])
            ->selectRaw("{$bucket} as bucket, {$aggregate} as v")
            ->groupBy('bucket')
            ->pluck('v', 'bucket');

        $current = now()->startOfMonth();
        $labels = [];
        $data = [];

        foreach (self::yearMonths() as $m) {
            $labels[] = self::monthLabel($m);
            $v = $values[$m->format('Y-m')] ?? 0;
            $data[] = $m->gt($current) ? null : ($money ? round((float) $v, 3) : (int) $v);
        }

        return ['labels' => $labels, 'data' => $data];
    }

    /** الفترات التي تفهمها التقارير — مصدرٌ واحد يقرأه الخادم والواجهة */
    public const RANGES = ['today', 'week', 'month', 'year', 'all'];

    /** يردّ فترةً مفهومة، ويردّ ما سواها إلى الافتراضي — الرابط مُدخَل لا يُوثق به */
    public static function range(?string $range, string $fallback = 'month'): string
    {
        return in_array($range, self::RANGES, true) ? $range : $fallback;
    }

    /**
     * الفترةُ من زرٍّ سريع أو من `ReportingPeriod` جاهزة.
     *
     * الزرُّ السريع يعطي البدايةَ نفسَها (`rangeStart`) بلا نهاية — ما كانت
     * تقرؤه هذه الدوالّ قبله حرفًا بحرف. والفترةُ الجاهزة تحمل حدّيها.
     */
    public static function period(string|ReportingPeriod $range): ReportingPeriod
    {
        return $range instanceof ReportingPeriod ? $range : ReportingPeriod::preset($range);
    }

    /**
     * وصف الفترة بالكلمات وبتاريخيها — يُطبع في ترويسة كل ملفٍّ يغادر الشاشة.
     *
     * الشاشة يصحّحها المبدّل الذي فوقها، والملفّ لا يصحّحه شيء: يُرسَل إلى
     * المحاسب ويُطبع ويُفتح بعد شهرين، فإن لم يقل أيّ فترةٍ يحمل قُرئ على
     * أنه فترة قارئه.
     */
    public static function rangeLabel(?string $range): string
    {
        [$name, $start] = match (self::range($range)) {
            'today' => [__('اليوم'), now()->startOfDay()],
            'week' => [__('هذا الأسبوع'), now()->startOfWeek(self::WEEK_START)],
            'year' => [__('هذه السنة'), now()->startOfYear()],
            'all' => [__('كل الفترات'), null],
            default => [__('هذا الشهر'), now()->startOfMonth()],
        };

        return $start
            ? $name.' ('.$start->format('Y-m-d').' — '.now()->format('Y-m-d').')'
            : $name;
    }

    /**
     * محور الزمن في مخطّط المبيعات — دقّتُه تتبع الفترة المطلوبة.
     *
     * كان المخطّط يرسم أشهر السنة الجارية دائمًا، مهما كان ما تحته من أرقام.
     * فبطاقات الصفحة تجمع عمر المتجر كلّه والمخطّط يعرض هذه السنة — رقمان
     * لفترتين مختلفتين في شاشةٍ واحدة، وأسوأ من ذلك أن من يختار «اليوم» يرى
     * اثني عشر عمودًا شهريًّا فيظنّ مبيعات اليوم موزّعةً على السنة.
     *
     * والدقّة تتبع المدى: يومٌ يُقرأ بالساعات، وشهرٌ بالأيّام، وسنةٌ بالأشهر.
     * فالفراغات تُملأ أصفارًا: يومٌ بلا بيع فراغٌ في المحور لا سقوطٌ منه، وإلا
     * تقاربت نقطتان بينهما أسبوع فبدا الخطّ متّصلًا وهو منقطع.
     *
     * واستعلامٌ واحد لا استعلامٌ لكل عمود: كان اثنا عشر استعلامًا لرسم سنة،
     * وسيصير واحدًا وثلاثين لرسم شهر بالأيّام.
     *
     * والمحور كاملٌ دائمًا — أربع وعشرون ساعة، أو أيّام الشهر كلّها، أو اثنا
     * عشر شهرًا — ليُقرأ اليومُ في موضعه من فترته: من يرى عمودًا في منتصف
     * محورٍ يعرف أنه في منتصف شهره، ومن يراه في آخره يظنّ الشهر انتهى.
     *
     * لكن ما لم يأتِ بعدُ فراغٌ لا صفر: null لا 0. أيّام لم تُعش ليست أيّامًا
     * بلا بيع، وبرسمها أصفارًا يهوي الخطّ إلى القاع في منتصف كل شهر فيُقرأ
     * انهيارًا وهو تقويمٌ لم يُستهلك. فيبقى المحور كاملًا وينتهي الخطّ عند
     * اليوم.
     *
     * ولكل عمود عدد طلباته إلى جانب مبلغه: مئة ريالٍ من طلبٍ واحد غير مئةٍ من
     * أربعين طلبًا، والمبلغ وحده لا يفرّق بينهما.
     */
    public static function salesTrend(string|ReportingPeriod $range = 'month', ?string $channel = null, ?int $branchId = null, string|Boutique|null $boutique = null): array
    {
        $bid = self::bid();
        $period = self::period($range);
        // الزرُّ السريع باسمه — و«كل الفترات» من المنتقي كزرّها
        $range = $period->range() ?? ($period->kind === 'all' ? 'all' : null);
        $driver = DB::connection()->getDriverName();

        /*
         * ═══ وفترةٌ بحدّين محورُها حدّاها ═══
         *
         * سبتمبرُ ٢٠٢٥ أيّامُه الثلاثون، و٢٠٢٤ أشهرُها الاثنا عشر، ونطاقُ
         * نوفمبر–فبراير أشهرُه الأربعة. والدقّةُ تتبع الطول: يومٌ بالساعات،
         * وما دون شهرين بالأيّام، وما فوقه بالأشهر.
         */
        $bounded = $range === null;
        $span = $bounded ? (int) round($period->start->diffInDays($period->end)) : 0;
        $last = $bounded ? $period->end->copy()->subDay() : null;

        [$unit, $start, $end] = $bounded ? match (true) {
            $span <= 1 => ['hour', $period->start->copy(), $period->start->copy()->endOfDay()],
            $span <= 62 => ['day', $period->start->copy(), $last->copy()->endOfDay()],
            default => ['month', $period->start->copy()->startOfMonth(), $last->copy()->endOfMonth()],
        } : match ($range) {
            'today' => ['hour', now()->startOfDay(), now()->endOfDay()],
            'week' => ['day', now()->startOfWeek(self::WEEK_START), now()->endOfWeek(self::WEEK_END)],
            'year' => ['month', now()->startOfYear(), now()->endOfYear()],
            // الكلّ: آخر اثني عشر شهرًا — عمر المتجر كلّه على محورٍ واحد يصير خطًّا لا يُقرأ
            'all' => ['month', now()->copy()->subMonths(11)->startOfMonth(), now()->endOfMonth()],
            default => ['day', now()->startOfMonth(), now()->endOfMonth()],
        };

        // الاستعلام يقف عند الآن، والمحور لا يقف: ما بعدها فراغٌ يُملأ null
        $cutoff = $end->gt(now()) ? now()->copy() : $end->copy();

        // التقويم من المحرّك لا من PHP: تجميعُ آلاف الصفوف في الذاكرة لرسم
        // اثني عشر عمودًا يقرأ الجدول كلّه بلا سبب
        $format = match ([$driver, $unit]) {
            ['pgsql', 'hour'] => "to_char(ordered_at, 'HH24')",
            ['pgsql', 'day'] => "to_char(ordered_at, 'YYYY-MM-DD')",
            ['pgsql', 'month'] => "to_char(ordered_at, 'YYYY-MM')",
            ['mysql', 'hour'], ['mariadb', 'hour'] => "DATE_FORMAT(ordered_at, '%H')",
            ['mysql', 'day'], ['mariadb', 'day'] => "DATE_FORMAT(ordered_at, '%Y-%m-%d')",
            ['mysql', 'month'], ['mariadb', 'month'] => "DATE_FORMAT(ordered_at, '%Y-%m')",
            default => match ($unit) {
                'hour' => "strftime('%H', ordered_at)",
                'day' => "strftime('%Y-%m-%d', ordered_at)",
                default => "strftime('%Y-%m', ordered_at)",
            },
        };

        /*
         * ونطاقُ البوتيك يُقرأ من البنود لا من الطلبات — انظر `Boutiques::soldLines`.
         *
         * فاتورةٌ فيها صنفُ المحلّ وصنفُ بوتيك لا يُنسب مجموعُها إلى أحدهما،
         * وعددُ العمود طلباتٌ فيها بندٌ من النطاق. وبلا نطاقٍ يبقى الاستعلامُ
         * كما كان حرفًا بحرف.
         */
        $rows = $boutique === null
            ? SalesChannel::scope(
                Order::where('business_id', $bid)->sold()->whereBetween('ordered_at', [$start, $cutoff])
                    ->when($branchId, fn ($q) => $q->where('branch_id', $branchId)),
                $channel,
            )
                ->selectRaw("{$format} as bucket, SUM(total) as s, COUNT(*) as c")
                ->groupBy('bucket')
                ->get()
            : Boutiques::soldLines($bid, $boutique, $start, $cutoff, $branchId, $channel)
                ->join('orders', 'orders.id', '=', 'order_items.order_id')
                ->selectRaw("{$format} as bucket, SUM(order_items.total) as s, COUNT(DISTINCT order_items.order_id) as c")
                ->groupBy('bucket')
                ->get();

        $sums = $rows->pluck('s', 'bucket');
        $counts = $rows->pluck('c', 'bucket');

        /*
         * ونطاقُ البوتيك معه بنودُه في فواتير العملاء بلا طلب — كبطاقته فوق المخطّط
         * (`Boutiques::soldTotals`). مبلغٌ لا طلب: العددُ عددُ الطلبات كما كان.
         */
        if ($boutique instanceof Boutique && ($channel === null || $channel === '')) {
            $at = str_replace('ordered_at', $unit === 'hour' ? 'boutique_invoice_lines.issued_at' : 'customer_invoices.issued_at', $format);
            $invoiced = BoutiqueInvoiceDues::sold($bid, (int) $boutique->id, $start, $cutoff, $branchId)
                ->selectRaw("{$at} as bucket, SUM(boutique_invoice_lines.gross - boutique_invoice_lines.returned_gross) as s")
                ->groupByRaw($at)->toBase()->get()->pluck('s', 'bucket');
            $sums = $sums->map(fn ($v) => (float) $v);
            foreach ($invoiced as $bucket => $sum) {
                $sums[$bucket] = ($sums[$bucket] ?? 0.0) + (float) $sum;
            }
        }

        /*
         * ═══ والمتجرُ كلُّه من الدفتر — كبطاقته ═══
         *
         * بطاقةُ «إجمالي المبيعات» فوق المخطّط تُقرأ من الدفتر للمتجر كلِّه
         * (`reportSummary`): صافي الإيرادات وضريبتُها. والمخطّطُ كان يجمع
         * الطلبات وحدها، فلا تقع فيه فاتورةُ العميل اليدويّة ولا إشعارُ الدائن
         * — وأعمدتُه لا تجمع البطاقةَ التي فوقها.
         *
         * فالمبلغُ هنا ما تقرؤه البطاقة بعينه، مقسومًا على الزمن
         * (`Ledger::creditByBucket`): الفاتورةُ المولودة من طلبٍ لا قيدَ لها
         * فلا تُعدّ مرّتين، والإلغاءُ وإشعارُ الدائن يُنقصان في يومهما. وعددُ
         * العمود طلباتُه كما كان — الفاتورةُ اليدويّة مبلغٌ لا طلب.
         *
         * والقناةُ والبوتيكُ من الطلبات كما كانا: الدفترُ لا يفصلهما.
         */
        if ($boutique === null && ($channel === null || $channel === '')) {
            $through = $cutoff->copy()->startOfDay()->addDay();
            $revenue = Ledger::creditByBucket(Ledger::revenueLines($bid, $start, $through, $branchId), $unit);
            $taxes = Ledger::creditByBucket(Ledger::outputTaxLines($bid, $start, $through, $branchId), $unit);
            $sums = collect(array_keys($revenue + $taxes))
                ->mapWithKeys(fn ($k) => [$k => ($revenue[$k] ?? 0.0) + ($taxes[$k] ?? 0.0)]);
        }

        $labels = [];
        $full = [];
        $data = [];
        $orders = [];
        $cursor = $start->copy();

        while ($cursor->lte($end)) {
            /*
             * تسميتان لكل عمود: قصيرةٌ على المحور لأن واحدًا وثلاثين يومًا
             * لا تتّسع لأكثر من رقم، وكاملةٌ في التلميح لأن «١٠» وحدها لا
             * تقول أيّ شهرٍ ولا أيّ يومٍ من الأسبوع.
             */
            [$key, $label, $detail] = match ($unit) {
                'hour' => [
                    $cursor->format('H'),
                    $cursor->format('H').':00',
                    $cursor->format('H:00').' — '.$cursor->format('H').':59',
                ],
                /*
                 * السنة تُكتب على المحور متى عبَرت النافذةُ رأسَ سنة.
                 *
                 * «آخر ١٢ شهرًا» تبدأ من سبتمبر وتنتهي بأغسطس، فيقرأ الناظر
                 * سبتمبر · أكتوبر · نوفمبر · ديسمبر · يناير — ديسمبر قبل
                 * يناير — فيظنّ الأشهر غير مرتّبة وهي مرتّبة على سنتين.
                 */
                'month' => [
                    $cursor->format('Y-m'),
                    self::monthLabel($cursor).($start->year === $end->year ? '' : ' '.$cursor->format('y')),
                    $cursor->translatedFormat('F Y'),
                ],
                default => [
                    $cursor->format('Y-m-d'),
                    match (true) {
                        $range === 'week' => $cursor->translatedFormat('D'),
                        // فترةٌ تعبر شهرًا: «٣٠/٩ · ١/١٠» لا «٣٠ · ١» فيُظنّ اليومُ الأوّلُ عودًا
                        $bounded && $start->format('Y-m') !== $end->format('Y-m') => $cursor->format('j/n'),
                        default => $cursor->format('j'),
                    },
                    $cursor->translatedFormat($bounded ? 'l j F Y' : 'l j F'),
                ],
            };

            // العمود الجاري ليس مستقبلًا: ساعةٌ نحن فيها أو يومٌ نعيشه يُقرأ
            // بما تحقّق منه حتى الآن
            $future = $cursor->gt($cutoff);

            $labels[] = $label;
            $full[] = $detail;
            $data[] = $future ? null : round((float) ($sums[$key] ?? 0), 3);
            $orders[] = $future ? null : (int) ($counts[$key] ?? 0);

            $cursor = match ($unit) {
                'hour' => $cursor->addHour(),
                'month' => $cursor->addMonthNoOverflow(),
                default => $cursor->addDay(),
            };
        }

        return [
            'labels' => $labels,
            'full' => $full,
            'data' => $data,
            'counts' => $orders,
            'range' => $range,
            'unit' => $unit,
        ];
    }

    /** مبيعات النشاط الحالي في السنة الجارية — يناير … ديسمبر */
    public static function salesSeries(): array
    {
        $bid = self::bid();
        $labels = [];
        $data = [];
        foreach (self::yearMonths() as $m) {
            // اسم الشهر بلغة الواجهة — SetLocale يضبط لغة Carbon لكل طلب
            $labels[] = self::monthLabel($m);
            $data[] = round((float) Order::where('business_id', $bid)->sold()
                ->whereYear('ordered_at', $m->year)->whereMonth('ordered_at', $m->month)->sum('total'), 3);
        }

        return ['labels' => $labels, 'data' => $data];
    }

    /**
     * مبيعات موظف بعينه في السنة الجارية — يناير … ديسمبر.
     *
     * القالب القديم كان يرسم أرقامًا ثابتة مكتوبة يدويًا لكل موظف — فتُظهر
     * لموظف لم يبع شيئًا منحنى صاعدًا. هذه تقرأ طلباته الحقيقية.
     */
    public static function employeeSalesSeries($id): array
    {
        $bid = self::bid();

        /*
         * ═══ والمطابقةُ بالمعرّف لا بالاسم ═══
         *
         * كان المخطّط يجمع الطلبات التي `employee_name` فيها يساوي اسمَ
         * الموظّف اليوم — و`employee_name` **لقطةٌ تُكتب لحظة البيع ولا
         * تتغيّر بعدها**. فتصحيحُ اسمٍ («نورة» ← «نورة العامري») يقطع الصلة
         * بكلّ ما باعته قبله: المخطّط يهبط إلى صفرٍ في الاثني عشر شهرًا
         * كلِّها، و«إجمالي المبيعات» فوقه في البطاقة نفسِها يبقى على رقمه —
         * لأنّه يُجمع بـ`user_id`.
         *
         * رقمان على بطاقةٍ واحدة يجيبان سؤالًا واحدًا بجوابين، وأحدُهما صفر.
         * ولا رسالةَ عطبٍ فيه: مخطّطٌ مسطّحٌ على الصفر يُقرأ «لم يبع شيئًا».
         *
         * فصار يُجمع بما تُجمع به بقيّةُ أرقامه: `user_id` — مرجعٌ لا يتغيّر
         * بتغيّر ما يُكتب في خانة الاسم.
         */
        $exists = User::where('business_id', $bid)->whereKey($id)->exists();

        // ومن ليس من هذا المتجر لا يُسأل عنه — أصفارُ ما مضى وفراغُ ما لم يأتِ
        return self::yearSeries(
            Order::where('business_id', $bid)->sold()->where('user_id', $exists ? $id : 0),
            'ordered_at', 'SUM(total)', now()->startOfYear(), now(),
        );
    }

    /** توزيع المبيعات حسب وسيلة الدفع للنشاط الحالي */
    /** الاسم المعروض لوسيلة الدفع (المفتاح المخزّن في القاعدة يبقى كما هو) */
    /**
     * اسم وسيلة الدفع كما تُعرض.
     *
     * القيمة مخزَّنة عربيةً في عمود الطلب — كتبها نظامنا لا التاجر — فتمريرها
     * على __() يترجمها. وكانت تُرجَع كما هي، فتظهر «نقدي» و«تحويل بنكي» على
     * مخطّطٍ في لوحةٍ إنجليزية كاملة.
     *
     * وما لا مقابل له يعود كما هو: وسيلةٌ سمّاها التاجر بنفسه بياناتُه، وترجمة
     * بياناته ليست إصلاحًا.
     */
    public static function methodLabel(string $key): string
    {
        return __(['بطاقة' => 'بطاقة (فيزا)'][$key] ?? $key);
    }

    /**
     * توزيع المبيعات على وسائل الدفع — بمبلغه وعدد عملياته ونسبته.
     *
     * مصدرٌ واحد يقرؤه مخطّط الشاشة وتقرؤه الملفّات الثلاثة. وكانت الملفّات
     * تأخذ التوزيع من `paymentMethods` — وهي تقرأ دفتر المقبوضات لا الطلبات،
     * فيخرج الملفّ بأرقامٍ غير التي على الشاشة تحت العنوان نفسه. ورقمان
     * لاسمٍ واحد يُبطلان الاثنين: التاجر لا يعرف أيّهما يصدّق.
     *
     * والنسبة تُحسب من مجموع ما هنا لا من دفترٍ آخر، فتجمع مئةً دائمًا.
     */
    public static function paymentBreakdown(string|ReportingPeriod $range = 'month', ?string $channel = null, ?int $branchId = null): array
    {
        $rows = SalesChannel::scope(
            self::period($range)->bound(Order::where('business_id', self::bid())->sold(), 'ordered_at')
                ->when($branchId, fn ($q) => $q->where('branch_id', $branchId)),
            $channel,
        )
            ->selectRaw('payment_method, SUM(total) as s, COUNT(*) as c')
            ->groupBy('payment_method')->orderByDesc('s')->get();

        $grand = (float) $rows->sum('s');

        return $rows->map(fn ($r) => [
            'key' => (string) $r->payment_method,
            'name' => self::methodLabel((string) $r->payment_method),
            'total' => round((float) $r->s, 3),
            'count' => (int) $r->c,
            'percent' => $grand > 0 ? (int) round((float) $r->s / $grand * 100) : 0,
        ])->all();
    }

    /** المخطّط على الشاشة: أسماءٌ ومبالغ من التوزيع نفسه لا من استعلامٍ ثانٍ */
    public static function paymentDistribution(string|ReportingPeriod $range = 'month', ?string $channel = null, ?int $branchId = null): array
    {
        $rows = self::paymentBreakdown($range, $channel, $branchId);

        return [
            'labels' => array_column($rows, 'name'),
            'series' => array_column($rows, 'total'),
        ];
    }

    /** أرقام بطاقات صفحة العملاء — محسوبة فعليًا من قاعدة البيانات (صفر عند فراغها) */
    public static function customerStats(): array
    {
        $bid = self::bid();
        $total = Customer::where('business_id', $bid)->count();
        /*
         * ومشترياتُ من هم في القائمة — لا من حُذف منها.
         *
         * `whereNotNull('customer_id')` كانت تجمع طلباتِ العملاء المحذوفين
         * أيضًا، والعدّادُ فوقها لا يعدّهم (الحذفُ ناعم). فبطاقتان على شاشةٍ
         * واحدة تقرآن جدولين مختلفين: حذفتُ عميلًا أنفق ألفًا من متجرٍ
         * أنفق فيه الاثنان ألفًا ومئتين — فبقيت البطاقة تقول «١٢٠٠» وصار
         * مجموعُ عمود الإنفاق تحتها «٢٠٠»، و**قفز «متوسط الإنفاق» إلى ١٢٠٠**:
         * متوسّطٌ للفرد أكبرُ ممّا أنفقه كلُّ من تعرضهم الشاشة مجتمعين.
         *
         * فتُجمع من صفوف العملاء أنفسِهم، فيسري عليها حذفُ العميل الناعم —
         * فيُقرأ الجدولان من عالمٍ واحد، وبتعريف القائمة (`CustomerPurchases`).
         */
        $totalPurchases = CustomerPurchases::storeTotal($bid);

        return [
            'total' => $total,
            'total_purchases' => $totalPurchases,
            'avg_spend' => $total > 0 ? $totalPurchases / $total : 0,
        ];
    }

    /** إجمالي الكمية المباعة من منتج معيّن (حقيقي) */
    public static function productSold(int $productId): int
    {
        return (int) OrderItem::where('product_id', $productId)
            ->whereHas('order', fn ($q) => $q->sold())->sum('quantity');
    }

    /** عدد طلبات موظف معيّن (حقيقي) */
    public static function employeeOrderCount(int $userId): int
    {
        return (int) Order::where('user_id', $userId)->sold()->count();
    }

    /** أعداد نشاط معيّن للوحة المشرف (حقيقية) */
    public static function businessCounts(int $businessId): array
    {
        return [
            'employees' => User::where('business_id', $businessId)->where('role', '!=', 'super_admin')->count(),
            'products' => Product::where('business_id', $businessId)->count(),
            'orders' => Order::where('business_id', $businessId)->sold()->count(),
        ];
    }

    /* ------------------- بيانات شركة بعينها في لوحة المنصة -------------------
     |
     | مدير المنصة بلا business_id، فـbid() ترجع أول نشاط. لذلك كانت صفحات
     | ملف الشركة ومحل الورود تعرض طلبات وموظفي ومنتجات نشاط آخر تحت اسم
     | الشركة المفتوحة. هذه الدوال تأخذ المعرّف صراحةً فلا تخمّنه.
     */

    /**
     * فروع الشركة الحقيقية — القالب كان يولّدها بحلقة وهمية بأسماء مديرين
     * ثابتة وعدد موظفين من rand().
     *
     * users.branch اسم نصّي لا مفتاح أجنبي، فالعدّ بالاسم؛ ويُجمع في استعلام
     * واحد لا واحد لكل فرع.
     */
    public static function businessBranches(int $businessId): array
    {
        $staff = User::where('business_id', $businessId)->where('role', '!=', 'super_admin')
            ->whereNotNull('branch')
            ->selectRaw('branch, COUNT(*) as c')->groupBy('branch')->pluck('c', 'branch');

        return Branch::where('business_id', $businessId)->orderBy('id')->get()
            ->map(fn ($b) => [
                'id' => $b->id,
                'name' => $b->name,
                'phone' => $b->phone,
                'address' => $b->address,
                'employees' => (int) ($staff[$b->name] ?? 0),
            ])->all();
    }

    /** موظفو الشركة */
    public static function businessEmployees(int $businessId): array
    {
        return User::where('business_id', $businessId)->where('role', '!=', 'super_admin')
            ->orderBy('id')->get()
            ->map(fn ($u) => [
                'id' => $u->id,
                'name' => $u->name,
                'role' => $u->roleLabel(),
                'branch' => $u->branch,
                'phone' => $u->phone,
                'status' => $u->status,
            ])->all();
    }

    /** منتجات الشركة */
    public static function businessProducts(int $businessId, int $limit = 12): array
    {
        return Product::where('business_id', $businessId)->with('category')
            ->orderBy('id')->limit($limit)->get()
            ->map(fn ($p) => [
                'id' => $p->id,
                'name' => $p->name,
                'category' => $p->category?->name ?? '—',
                'price' => (float) $p->price,
                'qty' => (int) $p->quantity,
                'image' => $p->image,
            ])->all();
    }

    /** آخر طلبات الشركة */
    public static function businessOrders(int $businessId, int $limit = 8): array
    {
        return Order::where('business_id', $businessId)->sold()
            ->withCount('items')->orderByDesc('ordered_at')->limit($limit)->get()
            ->map(fn ($o) => [
                'id' => $o->number,
                'customer' => self::customerLabel($o->customer_name),
                'items_count' => (int) $o->items_count,
                'total' => (float) $o->total,
                'payment' => $o->payment_method,
                'status' => $o->status,
                'date' => optional($o->ordered_at)->format('Y-m-d H:i') ?? '—',
            ])->all();
    }

    /** أرقام «نظرة عامة» للشركة — كانت ثلاثة أرقام مكتوبة يدويًا في القالب */
    public static function businessOverview(int $businessId): array
    {
        $q = Order::where('business_id', $businessId)->sold();
        $count = (clone $q)->count();
        $sales = (float) (clone $q)->sum('total');

        return [
            'sales' => $sales,
            'orders' => $count,
            'average' => $count > 0 ? round($sales / $count, 3) : 0.0,
        ];
    }

    /** مبيعات الشركة في السنة الجارية — كانت سلسلة أرقام ثابتة في القالب */
    public static function businessSalesSeries(int $businessId): array
    {
        $labels = [];
        $data = [];
        foreach (self::yearMonths() as $m) {
            $labels[] = self::monthLabel($m);
            $data[] = round((float) Order::where('business_id', $businessId)->sold()
                ->whereYear('ordered_at', $m->year)->whereMonth('ordered_at', $m->month)->sum('total'), 3);
        }

        return ['labels' => $labels, 'data' => $data];
    }

    /** نشاط مستخدم بعينه — صفحة المستخدم كانت تعرض نشاط المنصة كله */
    public static function userActivities(int $userId, int $limit = 10): array
    {
        return ActivityLog::where('user_id', $userId)->latest('id')->limit($limit)->get()
            ->map(fn ($a) => [
                'text' => BoutiqueAccess::activity($a->subject_type, $a->description, auth()->user()),
                'time' => optional($a->created_at)?->diffForHumans() ?? '—',
                'icon' => $a->icon,
                'color' => $a->color,
            ])->all();
    }

    /**
     * أرقام بطاقات الاشتراكات — من صفوف المتاجر لا من جدول الاشتراكات.
     *
     * الجدول يعدّ دوراتٍ لا تجّارًا: من جدّد ثلاث مرّات كان يُحسب اشتراكًا
     * نشطًا وثلاثة منتهية، فتقول الشاشة إنك تخسر وأنت تكسب. والمتجر واحدٌ
     * لا أربعة.
     */
    public static function subscriptionStats(): array
    {
        $subscribed = Business::subscribed()->count();
        $trialing = Business::trialing()->count();
        // المنتهي: تاجرٌ حقيقيّ لم يعد ساريًا — لا دورةٌ قديمة لمن جدّد
        $expired = Business::real()->count() - Business::live()->count();

        // الإيراد المتكرّر من آخر اشتراكٍ لكل متجرٍ مشترك، لا من كل دوراته —
        // ومن دورةٍ مُنحت: تجديدٌ ينتظر سدادَه ليس إيرادًا بعد
        $monthly = (float) Subscription::whereIn('business_id', Business::subscribed()->select('id'))
            ->whereIn('id', Subscription::granted()->selectRaw('MAX(id)')->groupBy('business_id'))
            ->sum('amount');

        return [
            'active' => $subscribed, 'trialing' => $trialing, 'expired' => $expired,
            'monthly_revenue' => $monthly, 'yearly_revenue' => $monthly * 12,
        ];
    }

    /** أرقام بطاقات فواتير الاشتراكات (حقيقية) */
    public static function invoiceStats(): array
    {
        $paid = (float) Invoice::where('status', 'مدفوعة')->sum('amount');
        // «غير مدفوعة» بعينها: الفاتورةُ الملغاة لا تُطالَب ولا تُحسب دَينًا
        $unpaid = (float) Invoice::where('status', 'غير مدفوعة')->sum('amount');

        return ['paid' => $paid, 'unpaid' => $unpaid, 'count' => Invoice::count()];
    }

    /** ملخّص أرقام بطاقات التقارير — كلها محسوبة فعليًا من قاعدة البيانات (صفر عند فراغها) */
    public static function reportSummary(string|ReportingPeriod $range = 'month', ?string $channel = null, ?int $branchId = null): array
    {
        $bid = self::bid();
        /*
         * البطاقات تتبع الفترة كما يتبعها المخطّط.
         *
         * كانت تجمع عمر المتجر كلّه بينما المخطّط تحتها يرسم السنة الجارية —
         * رقمان لفترتين مختلفتين في شاشةٍ واحدة، ولا شيء يقول ذلك.
         *
         * وما لا زمن له يبقى كما هو: عدد المنتجات والموظفين والعملاء حالةٌ
         * الآن لا حصيلةُ فترة، و«منتجات تحت حدّ التنبيه» كذلك.
         */
        /*
         * والحدّان من الفترة: الزرُّ السريع ببدايته وبلا نهايةٍ كما كان،
         * وسبتمبرُ ٢٠٢٥ بحدّيه — والحسابُ تحته هو هو.
         */
        $period = self::period($range);
        $start = $period->start;
        $end = $period->end;
        $ordersQ = SalesChannel::scope(
            $period->bound(Order::where('business_id', $bid)->sold(), 'ordered_at')
                // والفرعُ يُمرَّر ولا يُقرأ من الجلسة هنا: لهذه الدالّة قارئٌ
                // آخر (نظرةُ المالية) يريد المتجر كلَّه — انظر `Reports::salesReport`
                ->when($branchId, fn ($q) => $q->where('branch_id', $branchId)),
            $channel,
        );
        /*
         * ═══ والإيرادُ من الدفتر — إلّا لقناة ═══
         *
         * المتجرُ كلُّه أو فرعٌ: صافي الإيرادات من حسابات الإيراد في الدفتر
         * (`Ledger::netRevenue`)، والضريبةُ من القيود نفسِها، والإجماليُّ
         * مجموعُهما. فتدخل فاتورةُ العميل اليدويّة — ولا طلبَ لها —، ولا
         * تُعدّ الفاتورةُ المولودة من طلبٍ مرّتين، والإلغاءُ وإشعارُ الدائن
         * يُنقصان في يومهما.
         *
         * والقناةُ لا تُقرأ من الدفتر: بيعاتُ الموقع قبل ورقتها (4150) في
         * «إيراد المبيعات» مع الصندوق والفواتير، ولا يفصلها شيء. فتبقى من
         * الطلبات (`orders.channel`) — وتقريرُها مُجملُ ربحٍ لا صافٍ أصلًا.
         */
        $byChannel = $channel !== null && $channel !== '';
        if ($byChannel) {
            $sales = (float) (clone $ordersQ)->sum('total');
            $tax = (float) (clone $ordersQ)->sum('tax');
            $netRevenue = $sales - $tax;
        } else {
            $netRevenue = Ledger::netRevenue($bid, $start, $end, $branchId);
            $tax = Ledger::outputTax($bid, $start, $end, $branchId);
            // والمبيعاتُ إجماليٌّ لا تنقصه حصصُ البوتيكات المقيَّدةُ يومَ البيع (4190): صافي الإيراد ينقص بها والمبيعات لا
            $sales = round($netRevenue + $tax + Ledger::boutiqueShares($bid, $start, $end, $branchId), 3);
        }

        /*
         * ═══ والمصروفاتُ لا تُنسب إلى قناة ═══
         *
         * إيجارُ المحلّ وراتبُ الموظّف وفاتورةُ الكهرباء تُنفَق على المتجر
         * كلِّه، ولا في النظام ما يقول كم منها على المتجر الإلكترونيّ. فلو
         * طُرحت كاملةً من مبيعات قناةٍ واحدة لَقرأ صاحبُها أنّ موقعه خاسرٌ
         * وهو رابح — وهو رقمٌ يُتّخذ عليه قرارُ إغلاق.
         *
         * فحين تُختار قناةٌ لا يُحسب «صافي الربح» أصلًا: يُقال «مُجمل
         * الربح» (المبيعات − الضريبة − تكلفة البضاعة)، وهي القاعدةُ نفسُها
         * في تقرير المواسم (`SeasonSales::report`) — قناةٌ تُقاس بمجمل ربحها
         * لا بصافيه.
         */
        /*
         * والفرعُ كالقناة في هذا بعينه.
         *
         * جدولُ المصروفات لا عمودَ فرعٍ فيه أصلًا: الإيجارُ والرواتبُ
         * والكهرباء تُكتب للمتجر، ولا في النظام ما يقول كم منها على فرع
         * مسقط. فطرحُها كاملةً من مبيعات فرعٍ واحد يجعله خاسرًا وهو رابح —
         * ورقمٌ كهذا يُتّخذ عليه قرارُ إغلاق فرع.
         *
         * فيُقال «مُجمل الربح» حين يُحصر التقريرُ بفرع، كما يُقال حين
         * يُحصر بقناة — والاسمُ يُرسَل مع الرقم (`profit_kind`).
         */
        $whole = ! $byChannel && $branchId === null;

        // المصروفاتُ التشغيليّة من الدفتر — الرقمُ نفسُه في اللوحة والمالية
        $expenses = $whole ? Ledger::operatingExpenses($bid, $start, $end) : 0.0;

        /*
         * «صافي الربح» ربحٌ لا فرقُ طرحٍ بين رقمين.
         *
         * كان `المبيعات − المصروفات`: بلا تكلفةِ بضاعةٍ أصلًا، وبالضريبة
         * داخلَ الإيراد. فمحلٌّ باع بألفٍ اشتراه بستّمئة وأنفق مئتين يقرأ
         * «صافي ربح ٨٠٠» وربحُه مئتان — أربعةُ أضعاف، على بطاقة الصدارة في
         * شاشة التقارير وفي الملفّات الثلاثة التي تخرج منها إلى المحاسب.
         *
         * والتعريف واحدٌ في النظام كلّه (انظر profitStats):
         *   صافي الإيرادات − تكلفة البضاعة المباعة − المصروفات
         *
         * والضريبة تُطرح لأنها التزامٌ يُورَّد لا إيرادٌ يُملك.
         */
        $cogs = self::cogsFor($bid, $start, $end, $branchId, $channel);

        return [
            'sales' => $sales,
            /*
             * ومنها ثمنُ الإضافات — جزءٌ من `sales` لا رقمٌ فوقه.
             *
             * يُقرأ من `AddonSales` على الطلبات نفسِها (المدّة والقناة
             * والفرع) فلا يفترق عن تقرير الإضافات. ولا يدخل ربحًا ولا ضريبةً
             * ولا تكلفة: هو كشفٌ لِما في الإجمالي، والإجماليُّ لا يتغيّر.
             */
            'addons' => AddonSales::totals($ordersQ)['revenue'],
            /*
             * و«الربح» يسمّي نفسَه: صافٍ للمتجر كلِّه، ومُجملٌ لقناةٍ بعينها.
             * والاسمُ يُرسَل مع الرقم (`profit_kind`) فلا تُسمّيه الشاشةُ من
             * عندها ثمّ تفترق عن حسابه.
             */
            'profit' => round($netRevenue - $cogs - $expenses, 3),
            'profit_kind' => $whole ? 'net' : 'gross',
            'net_revenue' => round($netRevenue, 3),
            'cogs' => round($cogs, 3),
            'expenses' => $expenses,
            'tax' => $tax,
            'products' => Product::where('business_id', $bid)->count(),
            'inventory_alerts' => Product::where('business_id', $bid)->needsStockAlert()->count(),
            'employees' => User::where('business_id', $bid)->where('role', '!=', 'super_admin')->count(),
            'customers' => Customer::where('business_id', $bid)->count(),
            'payment_methods' => (int) (clone $ordersQ)->distinct('payment_method')->count('payment_method'),
        ];
    }

    /**
     * أفضل المنتجات مبيعًا (بيانات حقيقية من الطلبات) — مع الفئة ونسبة المبيعات.
     *
     * و`$branchId` للوحة وحدها: بطاقاتُها كلُّها مقيَّدةٌ بالفرع المختار،
     * وقائمةٌ لا تتبعه بينها تقول لصاحب فرعٍ إنّ أفضل ما يبيعه صنفٌ لا يوجد
     * عنده. والتقاريرُ تمرّ بلا فرعٍ فتبقى على معناها: المتجر كلُّه.
     *
     * والتساوي يُفصَل بالاسم: صنفان بالإيراد نفسه كانا يتبادلان الموضع بين
     * فتحةٍ وأخرى بلا سبب، فتُقرأ الصدارةُ تبدّلًا وهي لم تتبدّل.
     */
    public static function topSellingProducts(int $limit = 5, string|ReportingPeriod $range = 'month', ?int $branchId = null, ?string $channel = null, string|Boutique|null $boutique = null): array
    {
        $bid = self::bid();
        $period = self::period($range);
        // ونطاقُ البوتيك من بنوده وحدها — انظر `Boutiques::soldLines`
        $rows = ($boutique === null
            ? OrderItem::whereHas('order', fn ($q) => SalesChannel::scope(
                $period->bound($q->where('business_id', $bid)->sold(), 'ordered_at')
                    ->when($branchId, fn ($x) => $x->where('branch_id', $branchId)),
                $channel,
            ))
            // و`soldLines` تقرأ النهايةَ شاملة: آخرُ ثانيةٍ داخلها لا أوّلُ ما بعدها
            : Boutiques::soldLines($bid, $boutique, $period->start, $period->end?->copy()->subSecond(), $branchId, $channel))
            ->selectRaw('name, SUM(quantity) as sold, SUM(total) as revenue')
            ->groupBy('name')->orderByDesc('revenue')->orderBy('name')
            ->when(! $boutique instanceof Boutique, fn ($q) => $q->limit($limit))->get();

        // وللبوتيك ما بيع منه بفواتير العملاء — بالاسم نفسِه يُجمع
        if ($boutique instanceof Boutique) {
            $invoiced = $channel !== null && $channel !== '' ? collect() : BoutiqueInvoiceDues::sold($bid, (int) $boutique->id, $period->start, $period->end?->copy()->subSecond(), $branchId)
                ->selectRaw('boutique_invoice_lines.name, SUM(boutique_invoice_lines.quantity - returned_quantity) as sold, SUM(boutique_invoice_lines.gross - returned_gross) as revenue')
                ->groupBy('boutique_invoice_lines.name')->toBase()->get();
            $rows = collect($rows->map(fn ($r) => (object) ['name' => $r->name, 'sold' => (float) $r->sold, 'revenue' => (float) $r->revenue]))
                ->concat($invoiced)->groupBy('name')
                ->map(fn ($g, $name) => (object) ['name' => (string) $name, 'sold' => $g->sum(fn ($r) => (float) $r->sold), 'revenue' => $g->sum(fn ($r) => (float) $r->revenue)])
                ->sortBy([['revenue', 'desc'], ['name', 'asc']])->take($limit)->values();
        }
        $totalRev = (float) $rows->sum('revenue');

        return $rows->map(function ($r) use ($bid, $totalRev) {
            $catId = Product::where('business_id', $bid)->where('name', $r->name)->value('category_id');
            // والقسمُ بلغة الشاشة (`CategoryName::display`) — واسمُ البند لقطةُ بيعه كما هو
            $cat = $catId ? Category::where('id', $catId)->first(['name', 'name_en']) : null;
            $catName = $cat ? CategoryName::display($cat->name, $cat->name_en, app()->getLocale()) : '—';

            return [
                'name' => $r->name,
                'cat' => $catName,
                'sold' => (int) $r->sold,
                'revenue' => round((float) $r->revenue, 3),
                'pct' => $totalRev > 0 ? round($r->revenue / $totalRev * 100).'%' : '0%',
            ];
        })->all();
    }

    /** مؤشرات الأهداف (KPI): الهدف الشهري مقابل المحقّق */
    public static function kpi(): array
    {
        $bid = self::bid();
        $target = (float) (Setting::where('business_id', $bid)->where('key', 'monthly_target')->value('value') ?? 0);
        $now = now();
        $achieved = (float) Order::where('business_id', $bid)->sold()
            ->whereBetween('ordered_at', [$now->copy()->startOfMonth(), $now->copy()->endOfMonth()])->sum('total');
        $daysInMonth = $now->daysInMonth;
        $dayNow = max(1, $now->day);
        $projected = $achieved / $dayNow * $daysInMonth;

        return [
            'target' => $target,
            'achieved' => $achieved,
            'pct' => $target > 0 ? min(100, round($achieved / $target * 100, 1)) : 0,
            'remaining' => max(0, $target - $achieved),
            'projected' => $projected,
            'days_left' => $daysInMonth - $now->day,
            'on_track' => $target > 0 ? $projected >= $target : null,
        ];
    }

    /**
     * تنبيهات ذكية لمتجر محدّد: تراجع المبيعات وعملاء غير نشطين.
     * مستقلّة عن الجلسة كي يستخدمها أمر البريد المجدول.
     *
     * كان فيها «منتج راكد» (لم يُبَع خلال 30 يومًا) وأُزيل بطلب المالك: الركود
     * حالة طبيعية في أصناف الموسم والهدايا، فكان يملأ اللوحة بثلاثة تنبيهات
     * دائمة لا تحتاج تدخّلًا. تقرير المخزون يبقى مرجعه لمن أراده.
     */
    public static function smartAlertsFor(int $bid): array
    {
        $alerts = [];

        // تراجع المبيعات: هذا الشهر مقابل السابق
        $sum = fn ($start, $end) => (float) Order::where('business_id', $bid)->sold()
            ->whereBetween('ordered_at', [$start, $end])->sum('total');
        $cur = $sum(now()->startOfMonth(), now()->endOfMonth());
        $prev = $sum(now()->subMonthNoOverflow()->startOfMonth(), now()->subMonthNoOverflow()->endOfMonth());
        if ($prev > 0) {
            $delta = round(($cur - $prev) / $prev * 100, 1);
            if ($delta < 0) {
                $alerts[] = ['type' => __('تراجع المبيعات'), 'text' => __('انخفضت مبيعات هذا الشهر بنسبة :pct% مقارنةً بالشهر السابق', ['pct' => abs($delta)]), 'icon' => 'trending-down', 'color' => 'danger', 'url' => route('admin.orders.index')];
            }
        }

        /*
         * «عميل متعثّر»: آخر شراءٍ فعليّ لا آخر صفٍّ باسمه.
         *
         * كان يُقرأ `max(ordered_at)` من كل طلباته بلا تمييز، فطلبٌ ألغي —
         * أو سلّةٌ عُلّقت ولم تُدفع — يجعله يبدو مشتريًا اليوم فيسقط من
         * التنبيه. والتنبيه الذي لا يُطلق أسوأ من غيابه: صاحبه يظنّ أن لا
         * متعثّر عنده لأن الشاشة ساكتة.
         *
         * وباستعلامٍ واحد: كان يُقرأ صفُّ كل عميلٍ على حدة، فمتجرٌ بألفَي
         * عميل يدفع ألفَي استعلامٍ في مهمّةٍ مجدولة تعمل كل يوم.
         */
        $inactive = Customer::where('business_id', $bid)
            ->withMax(['orders as last_sold_at' => fn ($q) => $q->sold()], 'ordered_at')
            ->get()
            ->filter(fn ($c) => $c->last_sold_at
                && \Illuminate\Support\Carbon::parse($c->last_sold_at)->lt(now()->subDays(60)))
            ->take(3);
        foreach ($inactive as $c) {
            $alerts[] = ['type' => __('عميل متعثّر'), 'text' => __('العميل «:name» لم يشترِ منذ أكثر من 60 يومًا', ['name' => $c->name]), 'icon' => 'user-x', 'color' => 'info', 'url' => route('admin.customers.show', $c->id)];
        }

        return $alerts;
    }

    /**
     * مقارنة الفترة المختارة بالفترة السابقة المكافئة.
     *
     * كانت الشهر بالشهر دائمًا مهما اختار التاجر — فمن يقرأ «اليوم» في بقيّة
     * الشاشة يجد هنا شهرًا، ويظنّ الأرقام متناقضة وهي عن فترتين.
     */
    public static function periodComparison(string $range = 'month'): array
    {
        $bid = self::bid();
        $range = self::range($range);
        $now = now();
        $metric = function ($start, $end) use ($bid) {
            $q = Order::where('business_id', $bid)->sold()->whereBetween('ordered_at', [$start, $end]);
            $sales = (float) (clone $q)->sum('total');
            $orders = (clone $q)->count();

            return ['sales' => $sales, 'orders' => $orders, 'avg' => $orders ? $sales / $orders : 0];
        };
        [$curStart, $curEnd] = match ($range) {
            'today' => [$now->copy()->startOfDay(), $now->copy()->endOfDay()],
            'week' => [$now->copy()->startOfWeek(self::WEEK_START), $now->copy()->endOfWeek(self::WEEK_END)],
            'year' => [$now->copy()->startOfYear(), $now->copy()->endOfYear()],
            // «الكلّ» لا سابقَ له يُقارَن به: يُقرأ شهرًا كي تبقى المقارنة ذات معنى
            default => [$now->copy()->startOfMonth(), $now->copy()->endOfMonth()],
        };

        $prevBounds = self::rangePrev($range === 'all' ? 'month' : $range);

        $cur = $metric($curStart, $curEnd);
        $prev = $prevBounds ? $metric($prevBounds[0], $prevBounds[1]) : ['sales' => 0.0, 'orders' => 0, 'avg' => 0.0];
        $delta = fn ($c, $p) => $p > 0 ? round(($c - $p) / $p * 100, 1) : ($c > 0 ? 100.0 : 0.0);

        $salesLabel = match ($range) {
            'today' => __('مبيعات اليوم'),
            'week' => __('مبيعات الأسبوع'),
            'year' => __('مبيعات السنة'),
            default => __('مبيعات الشهر'),
        };

        return [
            ['label' => $salesLabel, 'cur' => self::money($cur['sales']), 'prev' => self::money($prev['sales']), 'delta' => $delta($cur['sales'], $prev['sales']), 'icon' => 'trending-up'],
            ['label' => __('عدد الطلبات'), 'cur' => (string) $cur['orders'], 'prev' => (string) $prev['orders'], 'delta' => $delta($cur['orders'], $prev['orders']), 'icon' => 'receipt'],
            ['label' => __('متوسط قيمة الطلب'), 'cur' => self::money($cur['avg']), 'prev' => self::money($prev['avg']), 'delta' => $delta($cur['avg'], $prev['avg']), 'icon' => 'calculator'],
        ];
    }

    /**
     * استخراج جزء من تاريخ بلغة المحرّك الحالي.
     *
     * strftime() دالة SQLite وحدها: تنفجر على PostgreSQL وMySQL. وهذا
     * الاستعلام لا يُغطّيه اختبار، فالانتقال كان سيكسر تقريرين بصمت لا
     * يُكتشفان إلا حين يفتحهما التاجر.
     *
     * $part: 'dow' يوم الأسبوع (0=الأحد)، 'hour' الساعة (0-23).
     * النتيجة نصّية في المحرّكات الثلاثة كي يبقى مفتاح pluck موحّدًا.
     */
    private static function datePartSql(string $part, string $column): string
    {
        $driver = DB::connection()->getDriverName();

        return match ($driver) {
            'pgsql' => $part === 'dow'
                // EXTRACT يعيد رقمًا عشريًا — نقصّه ثم نحوّله نصًّا
                ? "LPAD(EXTRACT(DOW FROM {$column})::int::text, 1, '0')"
                : "LPAD(EXTRACT(HOUR FROM {$column})::int::text, 2, '0')",
            'mysql', 'mariadb' => $part === 'dow'
                // DAYOFWEEK يبدأ من 1=الأحد، فنطرح 1 ليوافق strftime
                ? "CAST(DAYOFWEEK({$column}) - 1 AS CHAR)"
                : "LPAD(HOUR({$column}), 2, '0')",
            default => $part === 'dow'
                ? "strftime('%w', {$column})"
                : "strftime('%H', {$column})",
        };
    }

    /** المبيعات حسب أيام الأسبوع */
    public static function salesByWeekday(string $range = 'month'): array
    {
        $labels = [__('الأحد'), __('الاثنين'), __('الثلاثاء'), __('الأربعاء'), __('الخميس'), __('الجمعة'), __('السبت')];
        $expr = self::datePartSql('dow', 'ordered_at');
        $start = self::rangeStart(self::range($range));
        $rows = Order::where('business_id', self::bid())->sold()
            ->when($start, fn ($q) => $q->where('ordered_at', '>=', $start))
            ->selectRaw("{$expr} as w, SUM(total) as s")->groupBy('w')->pluck('s', 'w');
        $data = [];
        for ($i = 0; $i < 7; $i++) {
            $data[] = round((float) ($rows[(string) $i] ?? 0), 3);
        }

        return ['labels' => $labels, 'data' => $data];
    }

    /** المبيعات حسب ساعات اليوم */
    public static function salesByHour(string $range = 'month'): array
    {
        $expr = self::datePartSql('hour', 'ordered_at');
        $start = self::rangeStart(self::range($range));
        $rows = Order::where('business_id', self::bid())->sold()
            ->when($start, fn ($q) => $q->where('ordered_at', '>=', $start))
            ->selectRaw("{$expr} as h, SUM(total) as s")->groupBy('h')->pluck('s', 'h');
        $labels = [];
        $data = [];
        for ($i = 8; $i <= 22; $i++) {
            $labels[] = sprintf('%02d:00', $i);
            $data[] = round((float) ($rows[sprintf('%02d', $i)] ?? 0), 3);
        }

        return ['labels' => $labels, 'data' => $data];
    }

    /** أفضل العملاء إنفاقًا */
    /**
     * أكثرُ الزبائن إنفاقًا — في متجرٍ يُسمّى لا يُستنتَج.
     *
     * والمتجرُ صار معطًى: كان يُقرأ من `self::bid()` وحدَه، فدالّةٌ في
     * `ReportData` تأخذ `$bid` ولا تمرّره كانت تقرأ متجرَ من هو داخلٌ الآن
     * مهما طُلب. ومعطًى يُؤخذ ولا يُستعمل يكذب على من يقرأ التوقيع — ويومَ
     * يُنادى من طابورٍ أو تقريرٍ للمنصّة يردّ صفوفَ متجرٍ آخر أو لا شيء.
     */
    public static function topCustomers(int $limit = 7, string|ReportingPeriod $range = 'month', ?int $bid = null): array
    {
        return array_slice(self::customerSpend($range, $bid ?? self::bid()), 0, $limit);
    }

    /**
     * ما أنفقه كلُّ عميلٍ في الفترة — الطلباتُ وفواتيرُه اليدويّة، ناقصًا ما رُدّ.
     *
     * ═══ ما كان ═══
     *
     * الطلباتُ وحدها. فشركةٌ تُفوتَر بيدٍ — توريدٌ بلا طلبٍ في نقطة البيع —
     * لا تظهر في «الأكثر إنفاقًا» ولو كانت أكبرَ عملاء المتجر، وهي في ذممه
     * وكشف حسابه وفي الدفتر.
     *
     * ═══ وما يُجمع — بلا بيعةٍ مرّتين ═══
     *
     *   - الطلباتُ المباعة (`sold`) كما كانت، بيوم الطلب وباسم عميله.
     *   - والفاتورةُ اليدويّة الصادرة، بيوم إصدارها — وتُعرف بقيدها: هي
     *     التي رحّلت بيعتَها (`CustomerInvoices::post`). المولودةُ من طلبٍ
     *     أو ورقةُ الشهر لا قيدَ لها، وطلباتُها معدودةٌ أعلاه.
     *     والملغاةُ لا تُعدّ — كما لا يُعدّ الطلبُ الملغى.
     *   - ناقصًا إشعارَ الدائن اليدويّ بيومه، على فاتورةٍ غير ملغاة — وهو
     *     ما يُرحَّل مردوداتٍ (`CustomerInvoices::creditNote`). وإشعارُ إلغاء
     *     الطلب لا يُطرح: طلبُه سقط من `sold` أصلًا.
     *
     * ═══ والعميلُ بهويّته لا باسمه ═══
     *
     * عميلان مسجَّلان باسمٍ واحد — «أحمد» و«أحمد» — شخصان: يُجمع كلٌّ
     * بمعرّفه (`customer_id`)، والاسمُ للعرض وحده — اسمُه اليوم في سجلّ
     * العملاء، أو لقطتُه إن حُذف. والطلبُ القديم أو طلبُ الضيف بلا معرّف
     * يُجمع باسمه كما كان، فلا يضيع — ولا يُدمج بعميلٍ مسجَّلٍ يحمل اسمه.
     *
     * و`orders` عددُ المشتريات — الفاتورةُ اليدويّة شراءٌ واحد. والاسمُ
     * البرمجيّ باقٍ لمن يقرؤه، والشاشةُ والملفُّ يسمّيانه «عدد المشتريات».
     *
     * @return list<array{name: string, total: float, orders: int}>
     */
    public static function customerSpend(string|ReportingPeriod $range, int $bid): array
    {
        $period = self::period($range);
        $spend = [];
        $add = function (?int $customerId, ?string $name, float $total, int $count) use (&$spend) {
            $key = $customerId !== null ? 'c'.$customerId : 'n'.$name;
            $spend[$key] ??= ['id' => $customerId, 'name' => (string) $name, 'total' => 0.0, 'orders' => 0];
            $spend[$key]['total'] += $total;
            $spend[$key]['orders'] += $count;
        };

        $period->bound(
            Order::where('business_id', $bid)->sold()
                ->where(fn ($q) => $q->whereNotNull('customer_id')->orWhereNotNull('customer_name')),
            'ordered_at',
        )
            ->selectRaw('customer_id, customer_name, SUM(total) as t, COUNT(*) as c')
            ->groupBy('customer_id', 'customer_name')->get()
            ->each(fn ($r) => $add($r->customer_id !== null ? (int) $r->customer_id : null, $r->customer_name, (float) $r->t, (int) $r->c));

        $period->bound(
            CustomerInvoice::where('business_id', $bid)->where('status', CustomerInvoice::ISSUED)
                // «يدويّة» = رحّلت قيدَها بنفسها (`CustomerInvoices::post`) — لا ما بقي بلا طلبٍ مربوط
                ->where(fn ($q) => $q->whereExists(fn ($q) => $q->selectRaw('1')->from('journal_entries')
                    ->whereColumn('journal_entries.sourceable_id', 'customer_invoices.id')
                    ->where('journal_entries.sourceable_type', CustomerInvoice::class)
                    ->where('journal_entries.source', CustomerInvoices::SOURCE))
                    /*
                     * أو غطّتها نقاطُ العميل كلُّها: إجماليُّها صفرٌ فلا قيدَ لها، وهي
                     * شراءٌ يُعدّ كما تُعدّ بيعةُ الصندوق الصفريّة. والفاتورةُ من طلبٍ
                     * لا تحمل نقاطًا (`fromOrder` يُسقطها)، فلا تُعدّ مرّتين.
                     */
                    ->orWhere(fn ($q) => $q->where('loyalty_points', '>', 0)->where('total', '<=', 0))),
            'issued_at',
            date: true,
        )->get(['id', 'customer_id', 'customer_name', 'total'])
            ->each(fn ($i) => $add((int) $i->customer_id, $i->customer_name, (float) $i->total, 1));

        $period->bound(
            CustomerCreditNote::where('business_id', $bid)->where('source', CustomerInvoices::NOTE_MANUAL)
                ->whereHas('invoice', fn ($q) => $q->where('status', '!=', CustomerInvoice::CANCELLED)),
            'issued_at',
            date: true,
        )->with('invoice:id,customer_id,customer_name')->get(['id', 'customer_invoice_id', 'amount'])
            ->each(fn ($n) => $add((int) $n->invoice->customer_id, $n->invoice->customer_name, -(float) $n->amount, 0));

        // والإشعارُ المدين زيادةٌ على ما اشترى — في يومه، كأخيه الدائن
        $period->bound(
            CustomerDebitNote::where('business_id', $bid)
                ->whereHas('invoice', fn ($q) => $q->where('status', '!=', CustomerInvoice::CANCELLED)),
            'issued_at',
            date: true,
        )->with('invoice:id,customer_id,customer_name')->get(['id', 'customer_invoice_id', 'amount'])
            ->each(fn ($n) => $add((int) $n->invoice->customer_id, $n->invoice->customer_name, (float) $n->amount, 0));

        // الاسمُ المعروض للمسجَّل اسمُه في سجلّ العملاء — من متجره وحده، ومحذوفُه يبقى مقروءًا
        $ids = array_values(array_filter(array_column($spend, 'id')));
        $names = $ids === [] ? [] : Customer::withTrashed()->where('business_id', $bid)
            ->whereIn('id', $ids)->pluck('name', 'id')->all();

        $rows = array_map(fn ($r) => [
            'name' => self::customerLabel(($r['id'] !== null ? ($names[$r['id']] ?? null) : null) ?: $r['name']),
            'total' => round($r['total'], 3),
            'orders' => $r['orders'],
            'key' => $r['id'] !== null ? 'c'.$r['id'] : 'n'.$r['name'],
        ], array_values($spend));

        // والتساوي يُفصل بالاسم ثمّ بالهويّة: صفّان بالمبلغ نفسه لا يتبادلان الموضع بين فتحةٍ وأخرى
        usort($rows, fn ($a, $b) => [$b['total'], $a['name'], $a['key']] <=> [$a['total'], $b['name'], $b['key']]);

        return array_map(fn ($r) => array_diff_key($r, ['key' => 1]), $rows);
    }

    /** المبيعات حسب القسم */
    public static function categorySales(string $range = 'month'): array
    {
        $start = self::rangeStart(self::range($range));
        $rows = DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->leftJoin('products', 'products.id', '=', 'order_items.product_id')
            ->leftJoin('categories', 'categories.id', '=', 'products.category_id')
            // بيدٍ لأنه انضمام — انظر Order::scopeSold
            ->where('orders.business_id', self::bid())->where('orders.is_held', false)
            ->where('orders.status', '!=', Order::CANCELLED)
            ->when($start, fn ($q) => $q->where('orders.ordered_at', '>=', $start))
            // علامة تنصيص مفردة لا مزدوجة: SQLite يتساهل ويعدّ "..." نصًّا،
            // أما PostgreSQL فيعدّها اسم عمود ويفشل بـ«column does not exist».
            // ومربوطة كمعامل لا مدموجة في النص أصلًا.
            ->selectRaw('COALESCE(categories.name, ?) as cat, SUM(order_items.total) as s', [__('غير مصنّف')])
            ->groupBy('cat')->orderByDesc('s')->get();

        return ['labels' => $rows->pluck('cat')->all(), 'series' => $rows->pluck('s')->map(fn ($v) => round((float) $v, 3))->all()];
    }

    /**
     * إيراداتُ المنصّة في السنة الجارية — يناير … ديسمبر.
     *
     * ═══ والإيرادُ ما دُفع ═══
     *
     * كانت تجمع الفواتير كلَّها بتاريخ إصدارها — مدفوعةً وغيرَ مدفوعة. فيقرأ
     * مديرُ المنصّة «الإيرادات» في الرسم رقمًا فيه ما لم يدخل بعد، وبطاقةُ
     * «الإيرادات» فوقه في `superStats` وبطاقةُ «إجمالي إيرادات الاشتراكات» في
     * التقارير تقرآن المدفوعَ وحده. فصار الرسمُ يقرأ ما تقرآنه: الفواتيرُ
     * المدفوعة (`Billing::PAID`) منسوبةً إلى شهر إصدارها — ولا عمودَ تاريخِ
     * سدادٍ في `invoices` يُنسب إليه غيرُه.
     *
     * والحدُّ الأعلى آخرُ السنة لا اليوم، كما في بطاقة الشهر: `issued_at`
     * تاريخٌ بلا ساعة، وفاتورةٌ صدرت لآخر الشهر الجاري من شهره.
     */
    public static function revenueSeries(): array
    {
        return self::yearSeries(
            Invoice::where('status', Billing::PAID),
            'issued_at', 'SUM(amount)', now()->startOfYear()->toDateString(), now()->endOfYear()->toDateString(),
        );
    }

    /** نمو الشركات (عدد التسجيلات الحقيقيّة) في السنة الجارية — يناير … ديسمبر */
    public static function businessesGrowthSeries(): array
    {
        return self::yearSeries(
            Business::real(),
            'starts_at', 'COUNT(*)', now()->startOfYear()->toDateString(), now()->endOfYear()->toDateString(), money: false,
        );
    }

    /**
     * توزيع الشركات على الباقات — الآن، لا شهرًا بشهر.
     *
     * والحقيقيّةُ وحدها (`Business::real`) كسائر أرقام المنصّة: كان يعدّ
     * المتاجرَ التجريبيّة فيقول «الباقة الذهبيّة: ٧» وبطاقةُ «الشركات
     * المسجّلة» بجانبه تقول أربعًا.
     */
    public static function planDistribution(): array
    {
        $rows = Business::real()->with('plan')->get()->groupBy(fn ($b) => $b->plan?->name ?? __('بدون باقة'))->map->count();

        return ['labels' => $rows->keys()->all(), 'series' => $rows->values()->all()];
    }

    /* ============================ باحثات مفردة (حسب المعرّف) ============================ */

    /**
     * السجل المطابق للمعرّف، أو [] إن لم يوجد.
     *
     * لا ترجع أبدًا إلى $rows[0] عند الإخفاق: المستدعون يحرسون بـ abort_if(empty(...), 404)،
     * فالرجوع لأول سجل كان يُبطل كل تلك الحراسات ويعرض سجلًا آخر تحت معرّف غير موجود.
     */
    private static function findById(array $rows, $id, string $key = 'id'): array
    {
        return collect($rows)->firstWhere($key, is_numeric($id) ? (int) $id : $id) ?? [];
    }

    public static function product($id): array
    {
        return self::findById(self::products(), $id);
    }

    public static function order($id): array
    {
        return self::findById(self::orders(), $id);
    }

    public static function customer($id): array
    {
        // صفٌّ واحد بشرطه — لا المتجرُ كلُّه ثمّ يُلتقط منه واحد
        return is_numeric($id) ? (self::customers(null, (int) $id)[0] ?? []) : [];
    }

    public static function employee($id): array
    {
        return self::findById(self::employees(), $id);
    }

    /**
     * متجرٌ بعينه — صفٌّ واحد باستعلامٍ واحد، والتجريبيّ منها.
     *
     * كانت تُنادى `businesses()` فتُحمَّل صفوف المتاجر كلُّها لتُلتقط منها
     * واحدة. والأسوأ من الكلفة أن تلك القائمة مقصورةٌ على `real()`: فمتجرٌ
     * تجريبيّ — أو متجرٌ رُفعت عنه صفة الحقيقة بالخطأ — يُرجَع فارغًا هنا.
     * وأوراقه كلُّها تُطبع حينئذٍ باسم «Abad POS» بدل اسمه: كلّ فاتورة، وكلّ
     * إيصال، وكلّ تصدير — ورمزُ الفاتورة الضريبيّة يحمل بائعًا ليس البائع.
     * ولا رسالةَ خطأ في ذلك كلِّه، إنما اسمٌ آخر مكتوبٌ في مكان الاسم.
     */
    public static function business($id): array
    {
        $business = is_numeric($id) ? Business::with('plan')->find((int) $id) : null;

        return $business ? self::businessRow($business) : [];
    }

    /* ============================ POS ============================ */

    /** الاسم المعروض حسب اللغة: الإنجليزي إن وُجد والواجهة إنجليزية، وإلا العربي */
    public static function ln(?string $ar, ?string $en): string
    {
        return (app()->getLocale() === 'en' && filled($en)) ? $en : (string) $ar;
    }

    /**
     * اسم العميل كما يُعرض — و«عميل نقدي» ليس اسمًا.
     *
     * والاسمُ كما كُتب، لا يختار بين عمودين بلغة الواجهة: العميلُ الواحد
     * يُقرأ باسمٍ واحد في القائمة والطلب والورقة (`Customers::asEntered`).
     *
     * الطلب النقدي يُخزَّن باسمٍ نصّي لا بمرجعٍ إلى عميل، فيصل إلى الشاشة
     * عربيًّا مهما كانت اللغة: كاشيرٌ لا يقرأ العربية يرى أغلبَ صفوف الطلبات
     * بلفظٍ واحد لا يفهمه. وهو وسمٌ من النظام لا اسمُ شخص، فيُترجَم.
     */
    public static function customerLabel(?string $name): string
    {
        $label = (string) $name;

        return ($label === '' || $label === 'عميل نقدي') ? __('عميل نقدي') : $label;
    }

    /**
     * أقسام نقطة البيع: القيمة تبقى الاسم العربي (لمطابقة الفلترة)،
     * والتسمية المعروضة تُترجَم حسب اللغة — `name_en` ثمّ المعجم ثمّ الاسم.
     * انظر `CategoryName`.
     */
    public static function posCategories(): array
    {
        $cats = Category::where('business_id', self::bid())->orderBy('id')->get(['name', 'name_en']);
        $locale = app()->getLocale();
        $list = [['value' => 'الكل', 'label' => __('الكل')]];
        foreach ($cats as $c) {
            $list[] = ['value' => $c->name, 'label' => CategoryName::display($c->name, $c->name_en, $locale)];
        }

        return $list;
    }

    /**
     * الطلبات المعلّقة والمحفوظة — للفرع لا للشخص.
     *
     * كانت تُرشَّح على `employee_name == auth()->user()->name`، وهو ما كان
     * صحيحًا يوم كان اسم الموظف هو اسم الحساب المسجَّل. ثم صار البيع يُنسب
     * إلى الكاشير المختار على الصندوق، فصار الطلب يُحفظ باسم «أحمد» ويُبحث
     * عنه باسم «مالك النشاط» — فيُخزَّن بنجاح، وتظهر رسالة «تم تعليق الطلب»،
     * ولا يظهر في القائمة أبدًا. أسوأ أنواع العطب: يقول لك إنه نجح.
     *
     * والصواب أن تكون للفرع: الطلب المعلّق زبونٌ ينتظر عند الصندوق، فمن يقف
     * عليه حين يعود الزبون هو من يستكمله — لا صاحب الجلسة التي أنشأته.
     */
    public static function heldOrders(): array
    {
        return Order::where('business_id', self::bid())->where('is_held', true)
            ->when(self::currentBranchId(), fn ($q) => $q->where('branch_id', self::currentBranchId()))
            ->withCount('items')->orderByDesc('id')->get()->map(fn ($o) => [
                'order_id' => $o->id,
                'id' => $o->number,
                'customer' => self::customerLabel($o->customer_name),
                'items' => $o->items_count,
                'total' => (float) $o->total,
                'time' => optional($o->ordered_at)->format('H:i') ?? '—',
                // كان الاحتياط اسمًا تجريبيًّا («سارة حسن») يظهر في متجرٍ حقيقي
                'employee' => $o->employee_name ?: __('غير محدّد'),
                'status' => $o->status ?? 'معلّق',
                'saved' => ($o->status ?? '') === 'محفوظ',
            ])->all();
    }

    /**
     * فواتير المتجر. بلا بحث: أحدث $limit فاتورة. مع $search: يبحث في كل الفواتير
     * (بلا حدّ الأحدث) برقم الفاتورة أو اسم العميل أو رقم هاتفه.
     */
    public static function receipts(?string $search = null, int $limit = 30, bool $today = false): array
    {
        $bid = self::bid();
        // خريطة الاسم → الهاتف لعملاء النشاط (لعرض الهاتف والبحث به)
        $phones = Customer::where('business_id', $bid)
            ->whereNotNull('phone')->pluck('phone', 'name');

        $query = Order::where('business_id', $bid)->sold()
            ->when(self::currentBranchId(), fn ($q) => $q->where('branch_id', self::currentBranchId()))
            // يومٌ بعينه: شاشة المقبوضات تسأل «ماذا قُبض اليوم؟» لا «ما آخر ٣٠ بيعة؟»
            ->when($today, fn ($q) => $q->whereDate('ordered_at', today()))
            ->with('items.addons');

        $term = $search !== null ? trim($search) : '';
        if ($term !== '') {
            /*
             * برقم الفاتورة أو اسم العميل بقاعدة البحث الواحدة (`Search::match`):
             * كلُّ كلمةٍ في أحدهما، بلا همزةٍ ولا حالة أحرف. وبهاتفه مطبَّعًا
             * (`Customers::idsByPhone`) — كان يُطابَق كما خُزّن، فلا تجد «91234567»
             * من حُفظ بـ«+968 9123 4567».
             */
            $ids = Customers::idsByPhone($bid, $term);
            $namesByPhone = $ids === [] ? [] : Customer::where('business_id', $bid)->whereIn('id', $ids)->pluck('name')->all();
            $query->where(function ($w) use ($term, $namesByPhone) {
                $w->where(fn ($m) => Search::match($m, ['number', 'customer_name'], $term));
                if ($namesByPhone) {
                    $w->orWhereIn('customer_name', $namesByPhone);
                }
            });
        }

        return $query->orderByDesc('ordered_at')->limit($limit)->get()->map(fn ($o) => [
            'number' => $o->number,
            'customer' => self::customerLabel($o->customer_name),
            'phone' => $phones[$o->customer_name] ?? '',
            'total' => (float) $o->total,
            'subtotal' => (float) $o->subtotal,
            'discount' => (float) $o->discount,
            'tax' => (float) $o->tax,
            'delivery_fee' => (float) $o->delivery_fee,
            'payment' => $o->payment_method,
            'time' => optional($o->ordered_at)->format('Y-m-d H:i') ?? '—',
            'employee' => $o->sellerForViewer() ?? '—',
            'lines' => $o->items->map(fn ($it) => [
                // الاسم بمقاسه من لقطة البند لا من علاقةٍ حيّة: مقاسٌ
                // أُعيد تسميته لا يُغيّر فاتورةً طُبعت — انظر OrderItem::displayName
                'name' => $it->displayName(),
                'qty' => $it->quantity,
                'price' => (float) $it->price,
                'total' => $it->lineTotal(),
                'note' => $it->note,
                'addons' => $it->addons->map(fn ($a) => [
                    'name' => self::ln($a->name, $a->name_en),
                    'qty' => (int) $a->quantity,
                    'total' => (float) $a->total,
                ])->all(),
            ])->all(),
        ])->all();
    }

    /* ============================ الإشعارات والوردية ============================ */

    /** إشعارات حقيقية حسب الدور (مخزون منخفض / طلبات / اشتراكات) */
    /**
     * كم يومًا يبقى التنبيهُ المُخفى مُخفًى.
     *
     * ═══ العطبُ الذي يعالجه ═══
     *
     * كان الإخفاءُ أبديًّا. ومفتاحُ تنبيه المخزون `low-<صنف>` ثابتٌ للصنف
     * نفسِه — فمن أخفى «مخزون منخفض: وردٌ أحمر» مرّةً **لا يُنبَّه عنه
     * أبدًا**: يُعيد التخزين، ينفد بعد شهرين، ويقف أمام زبونٍ يطلبه ولا
     * شيءَ قاله له. وطمأنينةٌ كاذبة أسوأ من تحذيرٍ كاذب.
     *
     * ومفاتيحُ أخرى تنمو بلا سقف — `daily-<تاريخ>` صفٌّ كلَّ يوم،
     * و`order-<رقم>` صفٌّ لكلّ طلبٍ يُخفى — فتُجمع صفوفٌ لا تُقرأ أبدًا.
     *
     * فصار «أخفِه» يعني «ليس الآن» لا «إلى الأبد»: ثلاثون يومًا، فإن بقي
     * السببُ قائمًا عاد التنبيه. وما زال سببُه قائمًا بعد شهرٍ يستحقّ أن
     * يُقال ثانيةً.
     *
     * والمدّةُ تُقاس عند **القراءة** لا عند التنظيف وحده: لو اتُّكل على
     * المجدول لَبقي الصنفُ صامتًا كلَّما تعثّر `trash:purge` ليلةً. والتنظيفُ
     * يمحو الصفوفَ بعدها — نظافةٌ لا سلوك.
     */
    public const DISMISSAL_DAYS = 30;

    /** كم يومًا يبقى «وصلت دفعةٌ عبر رابط الدفع» في الجرس — دون مدّة الإخفاء */
    public const PAID_LINK_DAYS = 7;

    /** مفاتيح التنبيهات التي أخفاها المستخدم الحالي — ما لم تنقضِ مدّتُها */
    public static function dismissedNotificationKeys(): array
    {
        $u = auth()->user();
        if (! $u) {
            return [];
        }

        return DismissedNotification::where('user_id', $u->id)
            ->where('created_at', '>=', now()->subDays(self::DISMISSAL_DAYS))
            ->pluck('notif_key')->all();
    }

    /**
     * يبني قائمة التنبيهات مع مفتاح ثابت لكل تنبيه، بعد استبعاد ما حذفه المستخدم.
     * المفتاح ثابت لكل مصدر (منتج/طلب/اشتراك) حتى يبقى محذوفًا بعد إعادة التحميل.
     *
     * ═══ و`$unfiltered` تسأل سؤالًا آخر: هل ما زال السببُ قائمًا؟ ═══
     *
     * البناءُ العاديُّ يجيب «ما الذي يراه هذا المستخدمُ الآن؟» — فيُسقط ما
     * أخفاه، وما لا يفتح قسمَه، وما لا يملك فعلَه. وهو الصوابُ للعرض.
     *
     * وهو **خطأٌ قاتل** إن قُرئ دليلَ حلّ: موظّفٌ نُزعت منه صلاحيةُ المخزون
     * يختفي تنبيهُ النقص من بنائه، والصنفُ على الرفّ ناقصٌ كما كان. فلو
     * قُرئ غيابُه «حُلّ تلقائيًّا» لَكتب النظامُ في السجلّ أنّ مشكلةً انتهت
     * ولم تنتهِ — وطمأنينةٌ كاذبةٌ أسوأ من تحذيرٍ كاذب.
     *
     * ومثلُه الإخفاءُ القديم: مفتاحٌ في `dismissed_notifications` يختفي من
     * البناء ثلاثين يومًا وسببُه قائم.
     *
     * فحين يُسأل «أزال السبب؟» يُبنى بلا هذين المُرشِّحَين — يُسأل المصدرُ
     * نفسُه لا شاشةُ المستخدم. انظر `Notifications::sift`.
     */
    /**
     * ═══ أوّلُ الشهر: ما يحمله الشهرُ الماضي ولم يُقيَّد بعد ═══
     *
     * ربحُ الشهر لا يحمل رواتبه حتى تُعتمد مسيرتُه، ولا إهلاكَه حتى يُرحَّل —
     * ولا شيءَ في أبعاد كان يذكّر بهما. فشهرٌ يُقرأ رابحًا وهو مدينٌ برواتبه،
     * ثمّ يتغيّر رقمُه بعد أن قُرئ. والموظّفُ الذي انضمّ في منتصف الشهر يُحسب
     * له شهرٌ كامل، ومن عُطّل حسابُه يخرج من المسيرة بلا أثر.
     *
     * فثلاثةُ تنبيهاتٍ في الجرس، مشتقّةٌ من الحال كأخواتها لا مخزَّنة: تظهر
     * ما دام الأمرُ معلَّقًا وتختفي وحدها حين يُعتمد أو يُرحَّل. لا قيدَ يُكتب،
     * ولا رقمَ يتغيّر، ولا شاشةَ جديدة — تذكيرٌ فقط، والتاجرُ يقرّر.
     *
     * والمسيرةُ لا يُنبَّه بها متجرٌ لم يستعمل الرواتب قبل الشهر الماضي: من لا
     * مسيرةَ له لا يُقال له «لم تُعتمد».
     */
    private static function monthStartReminders(int $bid, ?User $u, bool $unfiltered, callable $add): void
    {
        $from = now()->subMonthNoOverflow()->startOfMonth();
        $to = $from->copy()->endOfMonth();
        $label = $from->format('Y-m');

        if ($unfiltered || ($u && $u->may(Permissions::PAYROLL_APPROVE))) {
            // بين بدايته ونهايته لا بتاريخه: SQLite تخزّن التاريخ بوقته فيفوت تطابقُ اليوم
            $run = PayrollRun::where('business_id', $bid)->whereBetween('period', [$from, $to])->first();
            $usedBefore = PayrollRun::where('business_id', $bid)->where('period', '<', $from)->exists();
            $approved = $run && $run->status !== 'مسودة';

            if (! $approved && ($run || $usedBefore)) {
                $add('month-payroll-'.$label.'-'.($run ? 'draft' : 'none'), [
                    'text' => $run
                        ? __('مسيرة رواتب :m لم تُعتمد بعد — ربح الشهر لا يحمل رواتبه حتى تُعتمد.', ['m' => $label])
                        : __('لم تُفتح مسيرة رواتب :m بعد — ربح الشهر لا يحمل رواتبه حتى تُفتح وتُعتمد.', ['m' => $label]),
                    'time' => __('أول الشهر'),
                    'section' => 'employees',
                    'icon' => 'wallet', 'color' => 'warning',
                    'url' => route('admin.payroll.index'),
                ]);
            }

            // ومن انضمّ أو عُطّل خلال الشهر — ما دامت مسيرتُه لم تُعتمد
            if (! $approved && ($run || $usedBefore)) {
                $salaried = fn ($q) => $q->where('basic_salary', '>', 0)->orWhere('allowances', '>', 0);

                $joined = User::where('business_id', $bid)->where('status', 'نشط')->where($salaried)
                    ->where('created_at', '>', $from->copy()->endOfDay())->where('created_at', '<=', $to)
                    ->orderBy('id')->limit(5)->get();
                foreach ($joined as $e) {
                    $add('month-joined-'.$label.'-'.$e->id, [
                        'text' => __('انضمّ :n في :d — مسيرة :m تحسب له راتب شهر كامل، فراجع سطره قبل الاعتماد.', [
                            'n' => $e->name, 'd' => $e->created_at->format('Y-m-d'), 'm' => $label,
                        ]),
                        'time' => __('أول الشهر'),
                        'section' => 'employees',
                        'icon' => 'user-plus', 'color' => 'info',
                        'url' => route('admin.payroll.index'),
                    ]);
                }

                $left = User::where('business_id', $bid)->where('status', '!=', 'نشط')->where($salaried)
                    ->whereBetween('updated_at', [$from, $to])
                    ->orderBy('id')->limit(5)->get();
                foreach ($left as $e) {
                    $add('month-left-'.$label.'-'.$e->id, [
                        'text' => __('عُطّل حساب :n خلال :m — المسيرة لا تُدرج من عُطّل، فإن كان له مستحقّ عن أيّام عمله فراجعه قبل الاعتماد.', [
                            'n' => $e->name, 'm' => $label,
                        ]),
                        'time' => __('أول الشهر'),
                        'section' => 'employees',
                        'icon' => 'user-minus', 'color' => 'info',
                        'url' => route('admin.payroll.index'),
                    ]);
                }
            }
        }

        $due = round((float) FixedAsset::where('business_id', $bid)->where('status', 'نشط')->get()
            ->sum(fn (FixedAsset $a) => $a->dueThrough($to)), 3);
        if ($due > 0) {
            $add('month-depreciation-'.$label, [
                'text' => __('إهلاك مستحقّ حتى نهاية :m لم يُرحَّل بعد (:a) — ربح الشهر لا يحمله حتى يُرحَّل.', [
                    'm' => $label, 'a' => self::money($due),
                ]),
                'time' => __('أول الشهر'),
                'section' => 'finance',
                'icon' => 'building-2', 'color' => 'warning',
                'url' => route('admin.finance.assets'),
            ]);
        }
    }

    private static function buildNotifications(int $limit, bool $unfiltered = false, ?array $dismissed = null): array
    {
        $u = auth()->user();
        $dismissed = $unfiltered ? [] : ($dismissed ?? self::dismissedNotificationKeys());
        $items = [];

        /*
         * ═══ ولا يُنبَّه أحدٌ بما لا يفتحه ═══
         *
         * القاعدةُ كانت مكتوبةً في موضعين من هذا الملفّ — عند الأرشيف وعند
         * سند الاستلام — ومطبَّقةً فيهما وحدهما. وبقيّةُ المصادر تصل كلَّ من
         * يدخل اللوحة أيًّا كان ما مُنح.
         *
         * قِسناه على موظّفٍ يملك «المبيعات» وحدها: أربعةُ صفوفٍ في جرسه،
         * **ثلاثةٌ منها تردّه بـ٤٠٣**. ولم يكن الردُّ أسوأ ما فيه — الصفوفُ
         * نفسُها تحمل ما لا يملك قراءته: اسمَ صنفٍ نفد، واسمَ زبونٍ راكد،
         * ومبيعاتِ اليوم **وصافيَ ربحه** لمن لا تُفتح له لوحةٌ ولا تقرير.
         *
         * فصار القيدُ في موضعٍ واحد: كلُّ صفٍّ يحمل قسمَه، ومن لا يفتح القسمَ
         * لا يصله الصفّ. والقسمُ هو قسمُ الوجهة نفسِها — فلا يُقاس الإذنُ
         * بشيءٍ ويُفتح شيءٌ آخر.
         *
         * و`null` تعني «لا قسمَ يحرسه»: ردُّ الدعم يقود إلى شاشةٍ من هيكل
         * اللوحة (`Permissions::isShell`) تُفتح لكلّ من دخل.
         */
        $add = function (string $key, array $item) use (&$items, $dismissed, $u, $unfiltered) {
            if (in_array($key, $dismissed, true)) {
                return;
            }

            $section = $item['section'] ?? null;
            unset($item['section']);

            if (! $unfiltered && $section !== null && $u && ! $u->allows($section)) {
                return;
            }

            /*
             * وفعلٌ فوق القسم لمن أراد صفًّا أضيق.
             *
             * القسمُ يقول «يفتح هذه الشاشة»، وهو صوابٌ للصفّ الذي يقود
             * إليها. لكنّ صفًّا يوقظ أحدًا في الليل سؤالُه آخر: «هل هذا
             * عملُه؟». ومتجرٌ فيه عشرةٌ يفتحون «المبيعات» لا يريد عشرةَ
             * أجراسٍ تدقّ لطلبٍ واحد.
             *
             * والغيابُ يعني «لا فعلَ يحرسه» — فتبقى المصادرُ الاثنا عشر
             * كما كانت، ولا يُضيَّق على أحدٍ ما كان يصله.
             */
            $action = $item['action'] ?? null;
            unset($item['action']);

            if (! $unfiltered && $action !== null && $u && ! $u->may($action)) {
                return;
            }

            $items[] = array_merge(['key' => $key], $item);
        };

        /*
         * طلباتُ «تواصل معنا» من الموقع التي لم يقرأها هذا الموظّف — صفٌّ لكلّ عميل.
         *
         * مشتقٌّ من `CrmWebsiteInquiries::unreadMap` كما الشارةُ، فيختفي حين يُفتح
         * الملفّ. ويعمل بلا قالب ميتا ولا واتساب: الطلبُ في الدفتر قبل أيّ إرسال.
         * والبابُ `canSee` نفسُه: لا تاجرَ ولا موظّفَ متجرٍ يصله طلبُ منصّة.
         * ودالّةٌ واحدةٌ لجرسَين — مدير المنصّة وموظّف مبيعاتها — فالمفتاحُ واحد.
         */
        $crmInquiries = function () use ($u, $limit, $add) {
            foreach (CrmWebsiteInquiries::unreadLeads($u, $limit) as $lead) {
                $add('crm-inquiry-'.$lead->id.'-'.$lead->latest_inquiry_note, [
                    'text' => implode(' · ', array_filter([
                        __('طلب تواصل جديد من الموقع: :name', ['name' => $lead->displayName()]),
                        __('المرحلة: :s', ['s' => Crm::stageLabel($lead->stage)]),
                        $lead->assignee
                            ? __('المسؤول: :n', ['n' => $lead->assignee->name])
                            : __('بلا مسؤول'),
                        $lead->next_task_due
                            ? __('المهمة التالية: :d', ['d' => \Illuminate\Support\Carbon::parse($lead->next_task_due)->format('Y-m-d H:i')])
                            : null,
                    ])),
                    'time' => __('غير مقروء'),
                    'icon' => 'globe', 'color' => 'info',
                    'url' => route('super-admin.crm.leads.show', $lead->id),
                ]);
            }
        };

        /*
         * وموظّفُ مبيعات المنصّة — جرسُه طلباتُ الموقع وحدها.
         *
         * لا متجرَ له، ولا يبلغ من لوحة المنصّة إلّا CRM: فلا دعمَ ولا اشتراكاتٍ
         * ولا نسخًا احتياطيّة. ويردّ هنا قبل فرع التاجر — فلا يُقرأ له صفُّ متجر.
         */
        if ($u && $u->isPlatformSales()) {
            $crmInquiries();

            return $items;
        }

        if ($u && $u->isSuperAdmin()) {
            /*
             * محادثاتُ الدعم التي تنتظر — قبل الاشتراكات.
             *
             * تاجرٌ ينتظر جوابًا أعجلُ من اشتراكٍ ينتهي بعد ثلاثين يومًا.
             * والمعيّنةُ لهذا القارئ أوّلًا: من عُيّنت إليه محادثةٌ يُنبَّه
             * إليها هو، ولا تُدفَع نسخةٌ منها إلى كلّ مدير في المنصّة.
             */
            $waiting = SupportConversation::with('business')
                ->whereIn('status', Support::LIVE)
                ->where(fn ($q) => $q->where('assigned_to', $u->id)->orWhereNull('assigned_to'))
                ->orderByRaw('case when assigned_to is null then 1 else 0 end')
                ->orderByDesc('last_message_at')
                ->limit($limit)->get();

            /*
             * ═══ والقراءةُ تُسأل مرّةً لا مرّةً لكلّ محادثة ═══
             *
             * كان `Support::unreadFor` يُنادى في الحلقة، وهي استعلامان لكلّ
             * صفّ. ولم يكن ذلك ظاهرًا حين كانت خاصّيّةُ الجرس تُسقَط عن مدير
             * المنصّة: الفرعُ لا يُشغَّل أصلًا. فلمّا صار جرسُه يُرسم، صار
             * الفرعُ يجري في **كلّ صفحةٍ** يفتحها — فأسقط حارسَ الكلفة في
             * `AShopSpeaksToAbaadTest::test_a_longer_page_does_not_cost_a_query_per_row`
             * بعشرين استعلامًا زائدًا.
             *
             * والقاعدةُ هي هي: «غيرُ مقروءٍ» = ثمَّ رسالةٌ من متجرٍ رقمُها فوق
             * آخرِ ما قرأه هذا المدير. فتُسأل مرّةً لكلّ المحادثات المرشَّحة:
             * مؤشّراتُ القراءة في استعلام، وآخرُ رقمِ رسالةٍ من متجرٍ في
             * استعلام. فالكلفةُ ثابتةٌ لا تنمو بعدد المحادثات.
             */
            $ids = $waiting->pluck('id');

            $read = SupportRead::whereIn('conversation_id', $ids)
                ->where('user_id', $u->id)
                ->pluck('last_read_message_id', 'conversation_id');

            $said = SupportMessage::whereIn('conversation_id', $ids)
                ->where('sender_scope', 'business')
                ->groupBy('conversation_id')
                ->selectRaw('conversation_id, max(id) as last_id')
                ->pluck('last_id', 'conversation_id');

            foreach ($waiting as $c) {
                // ولا رسالةَ متجرٍ فيها، أو كلُّها مقروءة — فليست ممّا ينتظر
                if ((int) ($said[$c->id] ?? 0) <= (int) ($read[$c->id] ?? 0)) {
                    continue;
                }

                $add('support-'.$c->id.'-'.$c->last_message_at?->timestamp, [
                    'text' => __('رسالة جديدة من :name', ['name' => $c->business?->name ?? '—']),
                    'time' => optional($c->last_message_at)->diffForHumans(),
                    'icon' => 'message-square', 'color' => 'info',
                    /* والرابطُ يفتح المحادثةَ بعينها لا القائمة */
                    'url' => route('super-admin.conversations.index', ['conversation' => $c->id]),
                ]);
            }

            /*
             * ومن فتح متجرَه بنفسه من الموقع — خبرٌ لكلّ مديرٍ في المنصّة.
             *
             * من الختم (`registration_source`) لا من السجلّ: الشركةُ التي
             * يُضيفها مديرٌ من لوحته لا تُقرأ «تسجيلًا من الموقع». والمفتاحُ
             * رقمُ الشركة لا اسمُها: يبقى مخفيًّا لمن أخفاه وإن تبدّل الاسم.
             *
             * وأيّامُه أقلُّ من عمر الإخفاء (`DISMISSAL_DAYS`): صفٌّ أُخفي لا
             * يعود وسببُه ما زال في نافذته.
             */
            $signups = Business::selfSignup()
                ->with('plan:id,name')
                ->where('created_at', '>=', now()->subDays(SelfSignupsList::BELL_DAYS))
                ->orderByDesc('id')->limit($limit)->get();

            foreach ($signups as $b) {
                $add('self-signup-business-'.$b->id, [
                    'text' => __('تسجيل جديد من الموقع: :shop — :owner', [
                        'shop' => $b->name,
                        'owner' => $b->owner_name ?: '—',
                    ]),
                    'time' => implode(' · ', array_filter([
                        $b->created_at?->diffForHumans(),
                        // اسمُ الباقة بلغة القارئ — كما تترجمه الواجهةُ في جدول الشركات
                        $b->plan ? __($b->plan->name) : null,
                        $b->ends_at ? __('تجربة حتى :date', ['date' => $b->ends_at->format('d-m-Y')]) : null,
                    ])),
                    'icon' => 'user-plus', 'color' => 'success',
                    'url' => route('super-admin.businesses.show', $b->id),
                ]);
            }

            /*
             * النسخُ الاحتياطيّ اليوميّ لا ينجح — لمدير المنصّة وحدَه.
             *
             * يُبنى من ملفّ حالةٍ يقرؤه التطبيقُ فقط (`BackupHealth`)، فلا صلاحيّةَ
             * جديدةً ولا تنفيذَ على الخادم. والمفتاحُ يحمل يومَ آخر نجاح: يوقفه
             * من أخفاه حتى تنجح نسخةٌ ثمّ يفشل بعدها فيُنبَّه من جديد.
             */
            if ($backup = BackupHealth::problem()) {
                $add('backup-stale-'.preg_replace('/\D/', '', (string) $backup['last_ok']), [
                    'text' => $backup['reason'] === 'failed'
                        ? __('لا نسخة احتياطية ناجحة منذ أكثر من 36 ساعة، وآخر محاولة فشلت (:step).', ['step' => $backup['detail']])
                        : __('لا نسخة احتياطية ناجحة منذ أكثر من 36 ساعة — لم تُسجَّل محاولة جديدة.'),
                    'time' => $backup['last_ok'] ? __('آخر نجاح: :t (UTC)', ['t' => $backup['last_ok']]) : __('لم يُسجَّل نجاح'),
                    'icon' => 'alert-triangle', 'color' => 'danger',
                    'url' => route('super-admin.businesses.index'),
                ]);
            }

            /*
             * والنصفُ الآخر من الزوج اليوميّ: نسخةُ مستندات المنصّة. تُنبَّه وحدَها حين تنجح نسخةُ القاعدة
             * وتفشل هي أو ينقصها ملفّ — فلا يُقرأ «النسخُ سليم» والفواتيرُ الأصليّة بلا نسخة.
             */
            if ($docs = BackupHealth::documents()) {
                $add('backup-docs-'.preg_replace('/\D/', '', (string) $docs['at']), [
                    'text' => $docs['state'] === 'inconsistent'
                        ? __('نسخة مستندات المنصّة ناقصة: ملفٌّ تذكره قاعدة البيانات غير موجود أو تغيّر محتواه.')
                        : __('نسخة مستندات المنصّة (الفواتير الأصلية والاتفاقيات الموقّعة) لم تكتمل، ونسخة قاعدة البيانات سليمة.'),
                    'time' => $docs['at'] ? __('آخر محاولة: :t (UTC)', ['t' => $docs['at']]) : '',
                    'icon' => 'alert-triangle', 'color' => 'danger',
                    'url' => route('super-admin.businesses.index'),
                ]);
            }

            /*
             * وعقدٌ وقّعه عميلُه — خبرٌ لكلّ مديرٍ في المنصّة، أسبوعًا.
             *
             * لا يُرسله أحد: الجرسُ يُبنى من حال المستندات، فيظهر السطرُ في
             * الاستطلاع التالي أيًّا كانت الطريقُ التي وصل بها الرابطُ إلى العميل.
             * والمفتاحُ رقمُ المستند: من أخفاه لا يعود إليه.
             */
            $signed = PlatformDocument::where('status', PlatformDocument::SIGNED)
                ->where('signed_at', '>=', now()->subDays(7))
                ->orderByDesc('signed_at')->limit($limit)->get();
            foreach ($signed as $d) {
                $add('document-signed-'.$d->id, [
                    'text' => __('وقّع :client المستند :number', [
                        'client' => $d->client['biz'] ?? $d->client['name'] ?? '—',
                        'number' => $d->number,
                    ]),
                    'time' => optional($d->signed_at)->diffForHumans(),
                    'icon' => 'badge-check', 'color' => 'success',
                    'url' => route('super-admin.documents.show', $d->id),
                ]);
            }

            // طلباتُ الموقع غيرُ المقروءة — الدالّةُ نفسُها التي يقرؤها جرسُ موظّف المبيعات
            $crmInquiries();

            /*
             * ‏‏ومتجرٌ ربط رقمَه من رابطٍ أرسله الفريق — من أرسله ينتظر الخبر (`WhatsAppClientLinks`).
             */
            /*
             * ‏‏ورقمُ متجرٍ صار رقمَ إرساله وحده، أو رُبط وما زال ينتظر، أو تعطّل وهو يُرسل منه
             * (`WhatsAppSender`) — لا تُنقل رسائلُه إلى رقم أبعاد، فيعرف الفريقُ قبل أن يسأل التاجر.
             */
            $senders = WhatsAppSender::bell($limit, null, ['merchant', 'abaad']);
            foreach ($senders['broken'] as $b) {
                $add('wa-sender-down-'.$b['connection']->id, [
                    'text' => __('رسائل واتساب «:shop» لا تخرج: :why', [
                        'shop' => $b['business']->name, 'why' => WhatsAppSender::say($b['problem']['code'], $b['problem']['params'])['text'],
                    ]),
                    'time' => $b['problem']['since'] ?? __('الآن'),
                    'icon' => 'message-circle', 'color' => 'danger',
                    'url' => route('super-admin.businesses.show', $b['business']->id),
                ]);
            }
            foreach ($senders['waiting'] as $r) {
                $add('wa-sender-wait-'.$r->id, [
                    'text' => __('رقم واتساب «:shop» مربوط ولم يصر رقم إرساله بعد: :why', [
                        'shop' => $r->business?->name ?? '—', 'why' => WhatsAppSender::waitingFor($r)['text'],
                    ]),
                    'time' => optional($r->created_at)->diffForHumans(),
                    'icon' => 'message-circle', 'color' => 'warning',
                    'url' => route('super-admin.businesses.show', $r->business_id),
                ]);
            }
            foreach ($senders['adopted'] as $r) {
                $add('wa-sender-on-'.$r->id, [
                    'text' => __('رسائل «:shop» تخرج من رقمه :phone — اعتُمد تلقائيًّا', ['shop' => $r->business?->name ?? '—', 'phone' => $r->phone ?: '—']),
                    'time' => optional($r->adopted_at)->diffForHumans(),
                    'icon' => 'message-circle', 'color' => 'success',
                    'url' => route('super-admin.businesses.show', $r->business_id),
                ]);
            }

            foreach (WhatsAppClientLinks::recent($limit) as $l) {
                $add('wa-client-link-'.$l->id, [
                    'text' => __('ربط «:shop» رقم واتساب :phone من الرابط الذي أُرسل له', [
                        'shop' => $l->business?->name ?? '—', 'phone' => $l->connected_phone ?: '—',
                    ]),
                    'time' => optional($l->connected_at)->diffForHumans(),
                    'icon' => 'message-circle', 'color' => 'success',
                    'url' => route('super-admin.businesses.show', $l->business_id),
                ]);
            }

            $subs = Subscription::with('business')
                ->whereNotNull('ends_at')->whereDate('ends_at', '>=', now())
                ->whereDate('ends_at', '<=', now()->addDays(30))
                ->orderBy('ends_at')->limit($limit)->get();
            foreach ($subs as $s) {
                $add('sub-'.$s->id, [
                    'text' => __('اشتراك «:name» ينتهي قريبًا', ['name' => $s->business?->name ?? '—']),
                    'time' => optional($s->ends_at)->format('Y-m-d'),
                    'icon' => 'badge-x', 'color' => 'warning',
                    'url' => route('super-admin.subscriptions.index'),
                ]);
            }

            return $items;
        }

        $bid = self::bid();

        /*
         * وردُّ أبعادٍ لم يُقرأ — أعلى ما يعني التاجر في جرسه.
         *
         * والملاحظاتُ الداخليّة لا تُعدّ ولا تُذكر: `businessBadge` تُرشّحها،
         * ومن ينبّه بها يُخرج كلامَ الفريق إلى صاحب المتجر بلا أن يفتحه أحد.
         */
        if ($u) {
            /* وردٌّ على محادثةٍ لم يفتحها الموظّفُ لا يبلغه — `Support::visibleTo` */
            $replies = Support::visibleTo($u)
                ->orderByDesc('last_message_at')->limit($limit)->get();

            foreach ($replies as $c) {
                if (Support::unreadFor($c, $u) === 0) {
                    continue;
                }

                $add('support-reply-'.$c->id.'-'.$c->last_message_at?->timestamp, [
                    'text' => __('لديك رد جديد من دعم أبعاد'),
                    'time' => optional($c->last_message_at)->diffForHumans(),
                    'icon' => 'message-square', 'color' => 'info',
                    'url' => route('admin.help.show', $c->id),
                ]);
            }
        }

        /*
         * تقييماتُ Google — الجديدُ منها والمنخفض.
         *
         * ═══ ولمَ «الجديد» يُقاس بأوّل مرّةٍ وصلنا فيها ═══
         *
         * لو قِيس بتاريخ Google لَانهال على التاجر مئةُ إشعارٍ يومَ يربط
         * ملفَّه أوّلَ مرّة — تقييماتُ سنتين تصير كلُّها «جديدة».
         *
         * ═══ والمنخفضُ يُقال منخفضًا ═══
         *
         * تقييمٌ بنجمةٍ يُترك يومين يقرؤه كلُّ من يفتح ملفَّ المحلّ. وردٌّ في
         * ساعته يقلب أثرَه.
         *
         * ولا يُنبَّه مديرُ المنصّة بتقييمِ متجرٍ: شأنُ صاحبه لا شأنُنا.
         */
        $googleSettings = MarketingSettings::group($bid, 'google');

        /* ولا يصل مديرَ المنصّة وهو داخلٌ باسم التاجر، والمقيَّدُ بفرعٍ يُنبَّه بفرعه */
        if (($googleSettings['gbp_alerts_enabled'] ?? '1') === '1' && ! session()->has('impersonator_id')) {
            $threshold = (int) ($googleSettings['gbp_low_rating'] ?? 2);

            $fresh = GoogleBusinessReview::live()
                ->whereIn('branch_id', CostsAndLosses::allowedBranches($bid, auth()->user())
                    ?? Branch::where('business_id', $bid)->pluck('id'))
                ->where('first_seen_at', '>=', now()->subDays(14))
                ->with('branch:id,name')
                ->orderByDesc('reviewed_at')
                ->limit($limit)->get();

            foreach ($fresh as $review) {
                $low = $review->rating > 0 && $review->rating <= $threshold;

                $add('gbp-review-'.$review->id, [
                    'text' => $low
                        ? __('تقييم منخفض ⭐:n على :branch', [
                            'n' => $review->rating, 'branch' => $review->branch?->name ?? '—',
                        ])
                        : __('تقييم Google جديد ⭐:n على :branch', [
                            'n' => $review->rating, 'branch' => $review->branch?->name ?? '—',
                        ]),
                    'time' => optional($review->reviewed_at)->diffForHumans(),
                    'section' => 'integrations',
                    'icon' => 'star',
                    /* واللونُ يفرّق: المنخفضُ يُقرأ قبل أن يُقرأ نصُّه */
                    'color' => $low ? 'danger' : 'info',
                    'url' => route('admin.integrations.googleBusiness'),
                ]);
            }
        }

        /*
         * ═══ رسائلُ واتساب لم تصل ═══
         *
         * وهذا أصمتُ عطبٍ في اللوحة كلِّها: البيعُ يتمّ، والإشعارُ يُطلب،
         * وتردّه Meta، ويُكتب `failed` في جدولٍ لا تفتحه شاشة. فينتظر الزبون
         * رسالةً لا تأتي، ويظنّ التاجر أنّها وصلت — **ولا شيء يقول العكس**.
         *
         * فيصل إلى الجرس: من لا يفتح شاشة واتساب يراه، ومن يقرأ اللوحة مرّةً
         * في اليوم يعرف.
         *
         * والنصُّ يفرّق بين ما يُصلحه وما ننتظره نحن: «راجع أرقام زبائنك»
         * لتاجرٍ تطبيقُنا محجوب لومٌ في غير محلّه، ويجعله يلاحق ما لا يملك.
         */
        $waDelivery = WhatsAppHealth::delivery($bid);
        $waAlert = WhatsAppHealth::alertFor($waDelivery);

        /*
         * وعميلٌ لا يستقبل رقمُه والربطُ يعمل يُقال تنبيهًا لا عطبًا: يعرفه
         * التاجر ليتّصل بزبونه، ولا يظنّ واتساب انقطع.
         */
        /*
         * ‏‏ورقمُ المتجر نفسُه متعطّل؟ يُقال بسببه وما يُصلحه — لا «رسائل لم تصل» فوقه بسببٍ آخر
         * (`WhatsAppSender`). ولا تخرج رسائلُه من رقم أبعاد بدلًا منه.
         */
        $waSender = WhatsAppSender::bell($limit, $bid, ['merchant']);

        foreach ($waSender['broken'] as $b) {
            $add('wa-sender-down-'.$b['connection']->id, [
                'text' => __('رسائل واتساب متجرك لا تخرج: :why', ['why' => WhatsAppSender::say($b['problem']['code'], $b['problem']['params'])['text']]),
                'time' => $b['problem']['since'] ?? __('الآن'),
                'section' => 'integrations',
                'icon' => 'message-circle',
                'color' => 'danger',
                'url' => WhatsAppBusinessApp::urlFor($b['connection']),
            ]);
        }

        foreach ($waSender['waiting'] as $r) {
            $add('wa-sender-wait-'.$r->id, [
                'text' => __('رقمك مربوط ولم يصر رقم إرسال متجرك بعد: :why', ['why' => WhatsAppSender::waitingFor($r)['text']]),
                'time' => optional($r->created_at)->format('Y-m-d H:i'),
                'section' => 'integrations',
                'icon' => 'message-circle',
                'color' => 'warning',
                'url' => WhatsAppBusinessApp::urlFor($r->connection),
            ]);
        }

        if ($waSender['broken'] === [] && ($waAlert !== null || $waDelivery['state'] === WhatsAppHealth::PARTIAL)) {
            $add('wa-delivery', [
                'text' => match (true) {
                    $waAlert === null => __('لم تصل :n رسالة واتساب إلى :c عميل — واتساب يعمل، فتحقّق من أرقامهم', [
                        'n' => $waDelivery['failed'], 'c' => $waDelivery['customers'],
                    ]),
                    $waAlert['ours'] => __('لم تصل :n رسالة واتساب إلى زبائنك — العطب عندنا ونعالجه', ['n' => $waAlert['count']]),
                    default => __('لم تصل :n رسالة واتساب إلى زبائنك — راجع أرقامهم', ['n' => $waAlert['count']]),
                },
                'time' => __('آخر يوم'),
                'section' => 'marketing',
                'icon' => 'message-circle',
                'color' => $waAlert === null ? 'warning' : 'danger',
                /*
                 * ويقود إلى الصفوف نفسِها لا إلى شاشة الربط.
                 *
                 * كان يقود إلى «التطبيقات التكاملية ‹ واتساب» — وهي شاشةٌ
                 * تقول إنّ الرقم مربوطٌ وحصّتَك باقية، ولا تعرف أيَّ الثلاث
                 * فشلت ولا لمن ولا لماذا. فيُقال للتاجر إنّ شيئًا انكسر ولا
                 * يُقال ماذا، وبابٌ معروضٌ لا يُفتح أسوأ من بابٍ لا يُعرض.
                 */
                'url' => route('admin.marketing.whatsapp.log', ['filter' => 'failed']),
            ]);
        }

        /*
         * ولا تذكيرَ موسمٍ في الجرس — تنبيهُ الموسم في قسمه وحدَه.
         *
         * كان الجرسُ يعرضها، فصار للتاجر بابان لتنبيهٍ واحد: يُخفيه من الجرس
         * فيبقى في القسم، ويقرؤه في القسم فيبقى في الجرس. وموضعُ الاستعدادِ
         * للموسم شاشةُ المواسم لا قائمةٌ تجمع نقصَ المخزون وفشلَ الرسائل.
         *
         * فـ`Seasons::due` تُقرأ من `SeasonController::index` وحدَه، وبقيّةُ
         * سكّان الجرس على حالهم.
         */

        /*
         * ملخّص اليوم (بطاقة في الجرس) — يظهر فقط إذا كان مفعّلًا في الإعدادات وهناك نشاط اليوم.
         *
         * وهو أرقامُ اللوحة الماليّة نفسُها (مبيعاتُ اليوم وصافيه) في الجرس، والجرسُ
         * في كلّ صفحة: فمن لا يرى مالَ اللوحة (`Permissions::seesDashboardMoney`)
         * لا يُحسب له — وإلّا عاد الرقمُ من بابٍ آخر.
         */
        $dailyPref = Setting::where('business_id', $bid)->where('key', 'notify_daily_summary')->value('value');
        if ($dailyPref !== '0' && ($unfiltered || ! $u || Permissions::seesDashboardMoney($u))) {
            $sum = self::dailySummaryFor($bid);
            if ($sum['orders'] > 0 || $sum['sales'] > 0) {
                $add('daily-'.$sum['date'], [
                    'text' => __('ملخّص اليوم: :sales · :orders طلب · صافي :net', [
                        'sales' => self::money($sum['sales']),
                        'orders' => $sum['orders'],
                        'net' => self::money($sum['net']),
                    ]),
                    'time' => __('ملخّص اليوم'),
                    'section' => 'dashboard',
                    'icon' => 'bar-chart-3', 'color' => 'success',
                    'url' => route('admin.dashboard'),
                ]);
            }
        }

        /*
         * ═══ أرشيفُ شهرٍ صار جاهزًا — والإشعارُ مشتقٌّ لا مخزَّن ═══
         *
         * ولا جدولَ إشعاراتٍ في هذا النظام: الجرسُ يُحسب من البيانات الحيّة
         * في كلّ استطلاع. فبناءُ نظام إشعاراتٍ ثانٍ لأجل الأرشيف يعني موضعين
         * يقولان «ما الجديد؟» ويفترقان.
         *
         * وصفُّ الأرشيف نفسُه هو الإشعار: صار «جاهزًا» فظهر، ومضت مدّتُه أو
         * أخفاه صاحبُه فاختفى. ولا شيءَ يحتاج أن يُمحى بعد أن يُقرأ.
         *
         * ولمن يملك تنزيله وحده: من لا يقدر على الفعل لا يُنبَّه به — وإلّا
         * قاد الجرسُ موظّفًا إلى بابٍ يردّه بـ٤٠٣.
         *
         * والفاشلُ يُقال كذلك: تقريرُ حالٍ كاذب أسوأ من غياب التقرير، وصمتٌ
         * عن أرشيفٍ سقط يجعل التاجر يظنّه في الطريق شهرًا كاملًا.
         */
        if ($unfiltered || ($u && $u->may(Permissions::BUSINESS_EXPORT))) {
            $archives = BusinessArchive::where('business_id', $bid)
                ->whereIn('status', [
                    BusinessArchive::READY,
                    BusinessArchive::FAILED,
                ])
                ->orderByDesc('completed_at')
                /*
                 * وأربعةٌ لا ثلاثة: صار للأرشيف نوعان.
                 *
                 * ثلاثةٌ كانت تكفي حين كان شهريًّا وحدَه. ومع الأسبوعيّ تصدر
                 * أربعُ ورقاتٍ في الشهر الواحد — فثلاثةٌ تُخرج الشهريَّ من
                 * الجرس في أوّل أسبوعٍ من الشهر، وهو أهمُّهما.
                 */
                ->limit(4)->get();

            foreach ($archives as $archive) {
                $ready = $archive->status === BusinessArchive::READY;

                /* والجاهزُ المنتهي لا يُنبَّه به: بابُه مغلقٌ فلا يُدعى إليه */
                if ($ready && ! $archive->downloadable()) {
                    continue;
                }

                $period = $archive->periodLabel();
                $weekly = $archive->isWeekly();

                /*
                 * ═══ والإشعارُ مشتقٌّ من الصفّ لا مكتوبٌ عند نجاح الوظيفة ═══
                 *
                 * لا جدولَ إشعاراتٍ في هذا النظام، وهو ما يجعل «لا تُرسل
                 * مرّتين» مسألةَ بنيةٍ لا مسألةَ حارس: الإشعارُ **هو** حالةُ
                 * الصفّ مقروءةً الآن. فوظيفةٌ أُعيدت ثلاثَ مرّاتٍ لا تُنتج
                 * ثلاثةَ أسطر — الصفُّ واحد، والسطرُ واحد.
                 *
                 * والمفتاحُ يحمل الحالة: من أخفى «فشل» ثمّ نجح البناءُ يرى
                 * «جاهز» — لأنّه خبرٌ آخر. ومن أخفى «جاهز» لا يعود يراه.
                 */
                $add('archive-'.$archive->id.'-'.$archive->status, [
                    'text' => match (true) {
                        $ready && $weekly => __('تم تجهيز الأرشيف الأسبوعي :period — يمكنك تحميله الآن.', ['period' => $period]),
                        $ready => __('تم تجهيز الأرشيف الشهري :period — يمكنك تحميله الآن.', ['period' => $period]),
                        $weekly => __('تعذّر تجهيز الأرشيف الأسبوعي :period.', ['period' => $period]),
                        default => __('تعذّر تجهيز الأرشيف الشهري :period.', ['period' => $period]),
                    },
                    'time' => optional($archive->completed_at)->diffForHumans() ?? '—',
                    'section' => 'settings',
                    'icon' => $ready ? 'archive' : 'triangle-alert',
                    'color' => $ready ? 'success' : 'warning',
                    /*
                     * والرابطُ يقود إلى الأرشيف بعينه لا إلى الإعدادات.
                     *
                     * `?section=backup` هو ما يقرؤه الخادمُ ليبني القائمة —
                     * ومرساةٌ وحدها لا تصله، فتُفتح الإعدادات بلا أرشيف.
                     * و`archive` تقرؤه الشاشةُ فتُبرز صفَّه: ستّةَ عشرَ صفًّا
                     * أسبوعيًّا فوق أربعةٍ وعشرين شهريًّا تجعل «أيُّها الذي
                     * جهُز؟» سؤالًا حقيقيًّا.
                     */
                    'url' => route('admin.settings.index', [
                        'section' => 'backup',
                        'archive' => $archive->id,
                    ]),
                ]);

                /*
                 * وأرشيفٌ جاهزٌ كُتبت في مداه قيودٌ بعد تجهيزه يُقال عنه ذلك
                 * (`BusinessArchive::changedSinceBuilt`): رواتبُ الشهر تُعتمد عادةً
                 * بعد بنائه، فيبقى الملفُّ بلاها ولا شيءَ يدلّ. لا يُعاد بناؤه
                 * ولا يُمسّ — يُقال فقط، ومن شاء طلب نسخةً جديدة.
                 */
                if ($ready && $archive->changedSinceBuilt()) {
                    $add('archive-changed-'.$archive->id, [
                        'text' => $weekly
                            ? __('الأرشيف الأسبوعي :period تغيّر بعد تجهيزه — سُجّلت قيود بتاريخ داخله بعد بنائه، فالملف لا يحملها.', ['period' => $period])
                            : __('الأرشيف الشهري :period تغيّر بعد تجهيزه — سُجّلت قيود بتاريخ داخله بعد بنائه، فالملف لا يحملها.', ['period' => $period]),
                        'time' => optional($archive->completed_at)->diffForHumans() ?? '—',
                        'section' => 'settings',
                        'icon' => 'triangle-alert',
                        'color' => 'warning',
                        'url' => route('admin.settings.index', [
                            'section' => 'backup',
                            'archive' => $archive->id,
                        ]),
                    ]);
                }
            }
        }

        /*
         * استلامٌ ينتظر الاعتماد — ولا يُشترى بضاعةً على الرفّ حتى يُعتمد.
         *
         * والتنبيهُ مشتقٌّ لا مخزَّن كأخواته: يظهر ما دامت الورقةُ معلَّقة،
         * ويختفي وحدَه ساعةَ تُعتمد أو تُرفض. وجدولُ إشعاراتٍ يُكتب فيه صفٌّ
         * عند الطلب يحتاج من يمحوه عند الاعتماد — ويُنسى، فيبقى الجرسُ
         * يقول «ينتظر» عن شيءٍ فُرغ منه أمس.
         *
         * ولمن يملك الاعتماد وحده: من لا يقدر على الفعل لا يُنبَّه به.
         *
         * والقراءةُ معه: الرابطُ يقود إلى شاشة الإشعارات، وهي تُحرَس بفعلها.
         * فمن مُنح الاعتماد ولم يُمنح القراءة كان الجرسُ يقوده إلى ٤٠٣.
         */
        if ($unfiltered || ($u && $u->may(Permissions::RECEIPT_APPROVE) && $u->may(Permissions::RECEIPT_VIEW))) {
            $waiting = GoodsReceiptNote::where('business_id', $bid)
                ->where('status', GoodsReceipts::PENDING)
                ->with('supplier')->orderBy('id')->limit($limit)->get();

            foreach ($waiting as $note) {
                $add('grn-'.$note->id, [
                    'text' => __('استلام شحنة بانتظار الاعتماد: :n — :s', [
                        'n' => $note->number,
                        's' => $note->supplier?->name ?? __('بلا مورّد'),
                    ]),
                    'time' => optional($note->received_at)->format('Y-m-d'),
                    'section' => 'inventory',
                    'icon' => 'package-plus', 'color' => 'warning',
                    'url' => route('admin.inventory.receipts', ['status' => GoodsReceipts::PENDING]),
                ]);
            }
        }

        // وأوّلُ الشهر: ما يحمله الشهرُ الماضي ولم يُقيَّد بعد (`monthStartReminders`)
        self::monthStartReminders($bid, $u, $unfiltered, $add);

        $low = Product::where('business_id', $bid)->needsStockAlert()
            ->orderBy('quantity')->limit($limit)->get();
        foreach ($low as $p) {
            $add('low-'.$p->id, [
                'text' => $p->quantity <= 0
                    ? __('نفد المخزون: :name (:qty متبقٍ)', ['name' => $p->name, 'qty' => $p->quantity])
                    : __('مخزون منخفض: :name (:qty متبقٍ)', ['name' => $p->name, 'qty' => $p->quantity]),
                'time' => __('تنبيه مخزون'),
                'section' => 'inventory',
                'icon' => 'alert-triangle', 'color' => $p->quantity <= 0 ? 'danger' : 'warning',
                'url' => route('admin.inventory.index'),
            ]);
        }

        /*
         * ═══ وصندوقٌ لن يخرج منه إيصالُه ═══
         *
         * طابعةٌ بقيت على صندوقٍ ملغى وخلفُه بلا طابعة، وطابعتان ولا طابعةَ
         * إيصال، وعنوانٌ يرفضه التطبيق — ما **ثبت** وحده (`TillHealth::CONFIRMED`)،
         * صفٌّ لكلّ صندوق، لمن يملك الإعدادات. ويغيب وحده حين يُصلَح.
         *
         * وخلف مفتاح (`pos.till_health_bell`، مطفأٌ افتراضًا): يُشعَل بعد أن
         * يُقرأ تقريرُ التدقيق على الإنتاج، لا يوم النشر — فلا يدقّ جرسُ كلّ
         * تاجرٍ في صباحٍ واحد بما لم يُراجَع.
         */
        if (config('pos.till_health_bell') && ($unfiltered || ($u && $u->allows('settings')))) {
            foreach (TillHealth::bellItems((int) $bid) as $key => $item) {
                $add($key, $item + ['section' => 'settings']);
            }
        }

        /*
         * ═══ ومبيعاتُ بوتيكٍ لم تُسوَّ ═══
         *
         * لمن يُصدر الكشفَ بفعله وحده (`BoutiqueAccess::issue`)، ولمتجرٍ يستضيف بوتيكات.
         * تذكيرٌ يُقرأ ولا يُصدر شيئًا ولا يقيّد قيدًا — انظر `BoutiqueReminders`.
         */
        if ($unfiltered || ($u && BoutiqueAccess::issue($u))) {
            foreach (BoutiqueReminders::bellItems((int) $bid) as $key => $item) {
                $add($key, $item + ['section' => 'products']);
            }
        }

        /*
         * ═══ وتنبيهاتُ الفروع — للمؤسسات ═══
         *
         * طلباتُ التزويد والنقل المعلّقة، والتحويلاتُ المتأخّرة، وفروقُ
         * الاستلام، ونقصُ الصنف في فرعٍ بعينه — لمن يخصّه كلٌّ منها
         * (`BranchAlerts`). وبالقدرة وحدها: باقةٌ لا تملكها لا يُبنى لها شيء.
         */
        if ($u && $u->business && PlanFeatures::allows($u->business, 'enterprise_alerts')) {
            foreach (BranchAlerts::for($u, $limit) as $key => $item) {
                $add($key, $item);
            }
        }
        /*
         * العميل الراكد: اشترى يومًا ثم انقطع. من لم يشترِ قطّ ليس راكدًا بل
         * لم يبدأ — انظر AlertMetrics::dormantCustomers. المدّة تُضبط من
         * الإعدادات (dormant_customer_days) وافتراضها ٦٠ يومًا.
         */
        $dormantPref = Setting::where('business_id', $bid)
            ->where('key', 'notify_dormant_customers')->value('value');
        if ($dormantPref !== '0') {
            $days = AlertMetrics::dormantDays($bid);
            foreach (AlertMetrics::dormantCustomers($bid, $days)->take($limit) as $c) {
                $since = \Illuminate\Support\Carbon::parse($c->last_at);
                $add('dormant-'.$c->id, [
                    'text' => __('عميل راكد: :name — آخر شراء قبل :days يومًا', [
                        'name' => $c->name,
                        // وعددُ الأيّام صحيحٌ لا كسر: `diffInDays` تردّ عائمًا
                        // في Carbon 3، فيُقرأ «منذ 200.000002702 يومًا».
                        'days' => (int) $since->diffInDays(now()),
                    ]),
                    'time' => $since->format('Y-m-d'),
                    'section' => 'customers',
                    'icon' => 'user-x', 'color' => 'warning',
                    'url' => route('admin.customers.show', $c->id),
                ]);
            }
        }

        // تنبيهات عرّفها صاحب النشاط بنفسه — قواعد تُفحص الآن، وتذكيرات بموعد
        foreach (CustomAlert::where('business_id', $bid)->where('active', true)->get() as $alert) {
            $due = $alert->type === 'reminder'
                ? ($alert->due_at !== null && $alert->due_at->lte(now()))
                : AlertMetrics::triggered($alert, $bid);

            if (! $due) {
                continue;
            }

            $add('custom-'.$alert->id, [
                'text' => $alert->message,
                /*
                 * وقاعدةٌ تُقاس ليست تذكيرًا بموعد.
                 *
                 * القاعدةُ يسألها النظامُ فتُجيب (`AlertMetrics::triggered`)،
                 * فزوالُها دليلُ حلٍّ يُقرأ. والتذكيرُ موعدٌ حان ولا سجلَّ
                 * يقول إنّه نُفِّذ — فيُصدَّق صاحبُه ويُسجَّل اسمُه ووقتُه.
                 */
                'resolve' => $alert->type === 'reminder' ? Notifications::MANUAL : Notifications::AUTO,
                'time' => $alert->type === 'reminder'
                    ? optional($alert->due_at)->format('Y-m-d')
                    : __('تنبيه مخصّص'),
                'section' => $alert->section,
                'icon' => $alert->type === 'reminder' ? 'bell-ring' : 'target',
                'color' => $alert->color ?: 'warning',
                'url' => $alert->url(),
            ]);
        }

        /*
         * ═══ ومالٌ وصل ولم يجد طلبًا يحمله ═══
         *
         * ينفد الصنفُ بين لحظةِ الدفع ولحظةِ تصديق البنك، فيُردّ إنشاءُ
         * الطلب والمالُ مقبوض. ولا يُحلّ في كود: يردُّ صاحبُ المحلّ المالَ
         * أو يجهّز بديلًا، وكلاهما قرارُه.
         *
         * وبلا هذا الصفّ لا يعرف أنّ شيئًا وقع: لا طلبَ في القائمة، ولا
         * زبونَ يعرف بمن يتّصل — ومالٌ في حسابه لا يقابله شيء.
         */
        $stray = StorePaymentIntent::where('business_id', $bid)
            ->where('status', StorePaymentIntent::PAID)
            ->whereNull('order_id')
            /*
             * وما رُدّ من نفسه لا يُوقظه: المسألةُ أُغلقت والزبونُ استعاد
             * مالَه (انظر `Paymob::refund`). وجرسٌ يرنّ لما انتهى يُدرَّب
             * الناظرُ على تخطّيه — ثمّ يتخطّى ما لم ينتهِ معه.
             *
             * وما فشل ردُّه يبقى يرنّ: مالٌ محتجزٌ لا طلبَ له ولا رُدّ.
             */
            ->where(fn ($q) => $q->whereNull('refund_status')
                ->orWhere('refund_status', '!=', StorePaymentIntent::REFUND_SENT))
            ->orderByDesc('id')->limit($limit)->get();

        foreach ($stray as $s) {
            /*
             * ═══ وصفٌّ يقول ما على مدير المتجر أن يفعله ═══
             *
             * «دفعةٌ وصلت ولم يُنشأ لها طلب» يقرؤها فلا يعرف: أينتظر؟ أيجهّز
             * بديلًا؟ أيردّ المال؟ والجوابُ يفترق بالسبب:
             *
             *   تبدّل المبلغُ بعد الدفع ⇒ **يلزم ردٌّ** بالمبلغ كلِّه: الزبونُ
             *   وافق على سعرٍ ولا طلبَ له به. فيُقال صريحًا، ويُقال المبلغُ،
             *   ويُشار إلى لوحة Paymob لأنّ الردَّ يقع هناك لا عندنا.
             *
             *   وما عدا ذلك — نفدَ صنفٌ مثلًا — يبقى قرارَه هو كما كان.
             */
            $needsRefund = $s->refund_status === StorePaymentIntent::REFUND_PENDING
                || $s->refund_status === StorePaymentIntent::REFUND_FAILED;

            if ($needsRefund) {
                $add('refund-due-'.$s->id, [
                    'text' => __('دفعةٌ تحتاج ردًّا للزبون — :amount · لم يُنشأ لها طلب', ['amount' => $s->amount]),
                    'hint' => __('رُدَّها من لوحة Paymob، فالمبلغ الذي وافق عليه الزبون لم يصر طلبًا.'),
                    'time' => optional($s->paid_at)->format('Y-m-d H:i'),
                    'section' => 'orders',
                    'icon' => 'credit-card',
                    'color' => 'danger',
                    'url' => route('admin.orders.index'),
                ]);

                continue;
            }

            $add('stray-payment-'.$s->id, [
                'text' => __('دفعةٌ وصلت ولم يُنشأ لها طلب — :amount', ['amount' => $s->amount]),
                'time' => optional($s->paid_at)->format('Y-m-d H:i'),
                'section' => 'orders',
                'icon' => 'credit-card',
                'color' => 'danger',
                'url' => route('admin.orders.index'),
            ]);
        }

        /*
         * ═══ وطلبٌ استُرجعت دفعتُه ═══
         *
         * المالُ عاد إلى الزبون والطلبُ ما زال قائمًا في لوحة التجهيز. ولا
         * يُلغى من نفسه: الإلغاءُ يُعيد البضاعةَ إلى الرفّ ويسحب النقاط
         * ويردّ فرصةَ الكوبون — وقد يكون الطلبُ سُلِّم. فيُقرَّر بيد صاحبه،
         * وإلغاؤه هو الطريقُ الواحدُ الذي تعود منه الفرصةُ والعدّادُ معًا.
         */
        $refunded = StorePaymentIntent::where('business_id', $bid)
            ->whereNotNull('order_id')
            ->where('refund_status', StorePaymentIntent::REFUND_SENT)
            ->with('order')
            ->orderByDesc('id')->limit($limit)->get();

        foreach ($refunded as $r) {
            if ($r->order === null || $r->order->status === OrderStatus::CANCELLED) {
                continue;
            }

            $add('refunded-order-'.$r->id, [
                'text' => __('استُرجعت دفعةُ الطلب :number — والطلبُ ما زال قائمًا', ['number' => $r->order->number]),
                'hint' => __('ألغِ الطلب إن لم يُسلَّم — فيعود المخزون وفرصة الكوبون معًا.'),
                'time' => optional($r->refunded_at)->format('Y-m-d H:i'),
                'section' => 'orders',
                'icon' => 'credit-card',
                'color' => 'warning',
                'url' => route('admin.orders.index'),
            ]);
        }

        /*
         * ═══ وبيعةٌ وصلت بعد انقطاع وخصمُ نقاطها يحتاج مراجعة ═══
         *
         * اكتملت عند الصندوق بخصم نقاط، ثمّ وجدت حين وصلت رصيدًا لا يغطّيه —
         * صُرف في صندوقٍ آخر، أو تغيّرت القواعد، أو أُطفئ البرنامج. فلم تُردّ
         * ولم يُغيَّر مبلغُها، وصُرف من الرصيد ما وُجد فيه لا أكثر. والقرارُ
         * لصاحب المحلّ: يقبل الفرقَ أو يتحدّث إلى الزبون.
         */
        $reviews = Order::where('business_id', $bid)
            ->whereNotNull('loyalty_review')
            // وبيعةٌ أُلغيت عادت نقاطُها المصروفة وانتهت مسألتُها (`OrderCorrection::reverseLoyalty`)
            ->where('status', '!=', OrderStatus::CANCELLED)
            ->orderByDesc('id')->limit($limit)->get(['id', 'number', 'loyalty_review', 'ordered_at', 'created_at']);

        foreach ($reviews as $o) {
            $r = (array) $o->loyalty_review;
            $suspected = ($r['context'] ?? null) === 'suspected';

            $add('loyalty-review-'.$o->id, [
                'text' => $suspected
                    ? __('بيعة :number وصلت بعد انقطاع وأرقامُ خصمها لا تتّبع أيَّ قواعد — لا تُعتمد قبل التحقّق', ['number' => $o->number])
                    : __('بيعة :number وصلت بعد انقطاع وفيها مخالفةٌ ماليّة تحتاج مراجعة', ['number' => $o->number]),
                'hint' => self::offlineReviewHint($r),
                'time' => optional($o->ordered_at ?? $o->created_at)->format('Y-m-d H:i'),
                'section' => 'orders',
                'icon' => 'star',
                'color' => $suspected ? 'danger' : 'warning',
                'url' => route('admin.orders.show', $o->number),
            ]);
        }

        /*
         * ═══ ورابطُ دفعٍ دُفع ═══
         *
         * العميلُ يدفع من هاتفه، وإشعارُ Paymob يسجّل التحصيلَ ويُقفل الفاتورة
         * بلا يدٍ (`PaymentLinks::settle`). وكان ذلك كلُّه يقع في صمت: صاحبُ
         * المحلّ لا يعرف أنّ المال وصل حتّى يفتح الفاتورة — فيُذكّر عميلًا
         * دفع، أو يؤخّر طلبًا ينتظر دفعتَه.
         *
         * وخبرٌ لا إجراء: يُقرأ ويُخفى. ومدّتُه أيّامٌ تحت مدّة الإخفاء
         * (`DISMISSAL_DAYS`) — فما أُخفي لا يعود بعد أن ينقضي إخفاؤه.
         *
         * ولمن يفتح «المالية»: بابُ الروابط هناك. ويقود إلى الفاتورة نفسِها
         * لمن يفتح قسمَها، وإلى صفحة الروابط لمن لا يفتحه.
         *
         * ودفعةُ التجربة ليست مالًا وصل — تُرى في صفحة الروابط بوسمها لا هنا.
         */
        $paidLinks = CustomerPaymentLink::where('business_id', $bid)
            ->where('status', CustomerPaymentLink::PAID)
            ->where('is_live', true)
            ->where('paid_at', '>=', now()->subDays(self::PAID_LINK_DAYS))
            ->with(['customer:id,name,name_en', 'invoice:id,number'])
            ->orderByDesc('paid_at')->limit($limit)->get();

        foreach ($paidLinks as $link) {
            $name = $link->customer?->name ?: '—';
            $amount = self::money((float) $link->amount);
            $toInvoice = $link->invoice !== null && ($unfiltered || ($u && $u->allows('orders')));

            $add('link-paid-'.$link->id, [
                'text' => $link->invoice !== null
                    ? __('وصلت دفعة :amount من :name عبر رابط الدفع — فاتورة :invoice', [
                        'amount' => $amount, 'name' => $name, 'invoice' => $link->invoice->number,
                    ])
                    : __('وصلت دفعة :amount من :name عبر رابط الدفع', ['amount' => $amount, 'name' => $name]),
                'time' => optional($link->paid_at)->format('Y-m-d H:i'),
                'section' => 'finance',
                'icon' => 'credit-card',
                'color' => 'success',
                'url' => $toInvoice
                    ? route('admin.customerInvoices.show', $link->customer_invoice_id)
                    : route('admin.finance.paymentLinks'),
            ]);
        }

        /*
         * ‏‏ورقمٌ رُبط بالمتجر من رابطٍ أرسله فريقُ أبعاد — من ربطه لم يدخل الحساب، فيُقال لصاحبه
         * ليعرفه، أو ليفصله إن لم يكن منه (`WhatsAppClientLinks`).
         */
        foreach ($waSender['adopted'] as $r) {
            $add('wa-sender-on-'.$r->id, [
                'text' => __('رسائل متجرك تخرج الآن من رقمك :phone', ['phone' => $r->phone ?: '—']),
                'time' => optional($r->adopted_at)->format('Y-m-d H:i'),
                'section' => 'integrations',
                'icon' => 'message-circle',
                'color' => 'success',
                'url' => WhatsAppBusinessApp::urlFor($r->connection),
            ]);
        }

        foreach (WhatsAppClientLinks::recent($limit, $bid) as $l) {
            $add('wa-client-link-'.$l->id, [
                'text' => __('رُبط رقم واتساب :phone بمتجرك من رابطٍ أرسله فريق أبعاد — إن لم يكن منك فافصله وراسلنا', [
                    'phone' => $l->connected_phone ?: '—',
                ]),
                'time' => optional($l->connected_at)->format('Y-m-d H:i'),
                'section' => 'integrations',
                'icon' => 'message-circle',
                'color' => 'info',
                'url' => WhatsAppBusinessApp::urlFor($l->connection),
            ]);
        }

        /*
         * ═══ وردٌّ أبلغت به Paymob على رابطٍ مدفوع — ينتظر التسوية ═══
         *
         * لا يُعكس شيءٌ تلقائيًّا (`PaymobRefunds`): المالُ في المقبوض كما
         * يقوله الدفتر حتّى يُسوّيه صاحبُه. فيُقال له الردُّ بمبلغه الموقَّع —
         * كاملًا أو جزءًا — أو «يُراجَع في Paymob» حين لا يُعرف كم. وإجراءٌ لا
         * خبر: يبقى ما بقي التحصيلُ قائمًا، والمفتاحُ بمبلغه فردٌّ ثانٍ يُقال ثانيةً.
         */
        foreach (PaymobRefunds::linkCases($bid, $limit) as $case) {
            $name = $case['customer'] ?: '—';
            $toInvoice = $case['invoice_id'] !== null && ($unfiltered || ($u && $u->allows('orders')));
            $refunded = $case['refunded'];

            $add('link-refund-'.$case['id'].'-'.(int) round(($refunded ?? 0) * 1000), [
                'text' => match (true) {
                    $refunded === null => __('أبلغت Paymob باسترجاعٍ من دفعة :name عبر رابط الدفع — المبلغ يُراجَع في Paymob', ['name' => $name]),
                    $refunded >= $case['amount'] => __('أبلغت Paymob بردّ :amount كاملًا من دفعة :name عبر رابط الدفع — التحصيل :payment قائمٌ حتى يُسوّى', [
                        'amount' => self::money($refunded), 'name' => $name, 'payment' => $case['payment'],
                    ]),
                    default => __('أبلغت Paymob بردّ :amount من :total دفعها :name عبر رابط الدفع — التحصيل :payment قائمٌ حتى يُسوّى', [
                        'amount' => self::money($refunded), 'total' => self::money($case['amount']), 'name' => $name, 'payment' => $case['payment'],
                    ]),
                },
                'hint' => match (true) {
                    $refunded === null => __('لا يُعكس شيءٌ تلقائيًّا. راجع المبلغ في لوحة Paymob قبل التسوية.'),
                    $refunded >= $case['amount'] => __('لا يُعكس شيءٌ تلقائيًّا. الردُّ الكامل يُسوّى بإلغاء التحصيل من المالية.'),
                    default => __('ردٌّ جزئيّ — لا تُلغِ التحصيل كلَّه.'),
                },
                'section' => 'finance',
                'icon' => 'credit-card',
                'color' => 'warning',
                'url' => $toInvoice
                    ? route('admin.customerInvoices.show', $case['invoice_id'])
                    : route('admin.finance.paymentLinks'),
            ]);
        }

        $pending = Order::where('business_id', $bid)->sold()
            ->whereIn('status', ['جديد', 'قيد التجهيز'])->orderByDesc('id')->limit($limit)->get();
        /*
         * ═══ وطلبُ الموقع يُقال إنّه من الموقع ═══
         *
         * كان الصفُّ واحدًا لكلّ ما ينتظر التجهيز — فطلبٌ أتمّه زبونٌ بنفسه
         * في الثانية بعد منتصف الليل يُقرأ بنصّ الطلب الذي كتبه الكاشير على
         * المنضدة قبل قليل: «طلب ١٠٤٢ بانتظار التجهيز». ولا شيء في الجرس
         * يقول إنّ أحدًا دفع من بيته وينتظر.
         *
         * والفرقُ ليس زينةً: بيعةُ المنضدة وقعت بحضور بائعها، وبيعةُ الموقع
         * تقع بلا أحد — فهي وحدها التي تحتاج أن تُوقظ من يجهّزها.
         *
         * وهي وحدها التي تُحرس بالفعل: بيعةُ الصندوق تبقى لكلّ من يفتح
         * «المبيعات» كما كانت، فلا يُقطع عن أحدٍ شيءٌ كان يصله.
         */
        foreach ($pending as $o) {
            $web = $o->channel === SalesChannel::WEBSITE;

            $add('order-'.$o->number, [
                'text' => $web
                    ? __('طلبٌ جديد من الموقع الإلكتروني: :number', ['number' => $o->number])
                    : __('طلب :number بانتظار التجهيز', ['number' => $o->number]),
                'time' => optional($o->ordered_at)->format('Y-m-d H:i'),
                'section' => 'orders',
                'action' => $web ? Permissions::ORDER_WEBSITE_NOTIFY : null,
                'icon' => $web ? 'globe' : 'receipt',
                'color' => $web ? 'success' : 'info',
                'url' => route('admin.orders.show', $o->number),
            ]);
        }

        return $items;
    }

    public static function notifications(): array
    {
        return self::buildNotifications(6);
    }

    public static function notificationsCount(): int
    {
        return count(self::notifications());
    }

    /**
     * كم صفًّا يعرض الجرس — وهو ما يقصّه `Topbar` بنفسه (`slice(0, 6)`).
     *
     * ورقمان يقولان الشيء نفسه يفترقان يومًا، فيحرسهما
     * `TheBellIsBuiltOnceAndSaysTheTruthTest` على الشاشة نفسِها.
     */
    public const BELL_ROWS = 6;

    /**
     * أعلى عددٍ تكتبه الشارةُ رقمًا — وفوقه تكتب «9+».
     *
     * وعليه يُبنى حدُّ العدّ: عشرةٌ من كلّ مصدر.
     *
     * ═══ ولمَ عشرةٌ بالضبط ═══
     *
     * كان الحدُّ ستًّا، فيُعدّ من كلّ مصدرٍ ستٌّ لا أكثر. ومتجرٌ فيه ثمانيةُ
     * أصنافٍ نفدت من مصدرٍ واحد كانت شارتُه تقول «٦» وعنده ثمانية — رقمٌ
     * يُقرأ دقيقًا وهو ناقص.
     *
     * وبعشرةٍ يصدق الرقمُ في كلّ حال: إن كانت الجملةُ تسعًا فما دون، فكلُّ
     * مصدرٍ دونها فيُعدّ كاملًا؛ وإن بلغت عشرًا فصاعدًا بلغ العدُّ عشرًا
     * فكتبت الشارةُ «9+» — وهو الصدق. والثمنُ ثلاثةُ أجزاءٍ من الألف من
     * الثانية، مقيسةً على الإنتاج.
     *
     * والبناءُ الكامل (١٠٠) كان يكلّف ثمانيةً وثلاثين جزءًا في كلّ صفحة
     * ليقول ما تقوله العشرةُ نفسُها للقارئ.
     */
    public const BELL_COUNT_CEILING = 9;

    /**
     * تغذيةُ الجرس — الصفوفُ والعدّاد من بناءٍ واحد.
     *
     * ═══ العطبُ الذي تعالجه ═══
     *
     * كان كلُّ موضعٍ يسأل سؤالين: `notifications()` للصفوف،
     * و`notificationsCount()` للعدّاد — وهذه تنادي تلك من جديد. فتُبنى
     * التغذيةُ **مرّتين في كلّ طلب**: واحدٌ وعشرون استعلامًا زائدةً وثمانٍ
     * وأربعون جزءًا من الثانية، في كلّ صفحةٍ يفتحها كلُّ مستخدم — وفي كلّ
     * نبضةٍ يستطلع بها الجرسُ نفسُه.
     *
     * وليس فيها ذاكرةٌ ساكنة: مخزنٌ ساكنٌ يبقى بين طلبٍ وطلب في الاختبارات
     * والطابور، فيُخفى تنبيهٌ ثمّ يُقرأ من نسخةٍ قديمة.
     *
     * ═══ وتُحفظ عشرين ثانيةً بمفتاحٍ يتبدّل — لا بإبطالٍ يُنسى ═══
     *
     * التغذيةُ تسعةٌ وأربعون استعلامًا، وكانت تُبنى مع كلّ صفحةٍ يفتحها كلُّ
     * مستخدم: نحو نصف كلفة صفحة القائمة. والتبويبُ المفتوح يستطلعها كلَّ
     * ثلاثين ثانيةً أصلًا، فحفظُها عشرين لا يؤخّر ما لم يكن يتأخّر.
     *
     * والمفتاحُ يحمل كلَّ ما تتبدّل به: ختمَ المتجر (`LiveStamp` — كلُّ بيعٍ
     * وتحصيلٍ ومخزونٍ وقيدٍ يحرّكه)، وما أجّله المستخدمُ أو أنهاه أو أخفاه
     * بمحتواه، وفرعَه ولغتَه. فما تبدّل منها صار المفتاحُ غيرَه وبُنيت من
     * جديد — ولا موضعَ يُنسى فيه الإبطال. وطلبٌ كتب لتوّه لا يحفظ ولا يقرأ
     * المحفوظ (`LiveStamp::pending`).
     *
     * وما لا يحرّك الختمَ (ردُّ الدعم، حالُ واتساب، ما يحين بمرور الوقت) يتأخّر
     * عشرين ثانيةً على الأكثر. ومديرُ المنصّة — لا متجرَ له ولا ختم — لا يُحفظ له.
     *
     * ═══ والصفوفُ ستٌّ لا عشرون ═══
     *
     * `buildNotifications(6)` تأخذ ستًّا **من كلّ مصدر** — والمصادرُ اثنا
     * عشر، فيخرج عشرون صفًّا أو أكثر. والجرسُ يعرض ستًّا (`slice(0, 6)`)
     * ويرمي الباقي، وقد عبَرت الشبكةَ في كلّ صفحة.
     *
     * والعدّادُ يبقى على الجملة لا على المعروض: شارةٌ تقول «٦» وتحتها
     * مئتان تُطمئن كذبًا. فيُقصّ المعروضُ ويُعدُّ الكلّ.
     *
     * @return array{items: list<array<string, mixed>>, count: int}
     */
    public static function notificationFeed(): array
    {
        $u = auth()->user();
        $bid = (int) ($u?->business_id ?? 0);

        if (! $u || $bid === 0 || LiveStamp::pending($bid)) {
            return self::buildNotificationFeed();
        }

        /*
         * ما أخفاه المستخدمُ وما أجّله أو أنهاه: يُقرآن مرّةً هنا، فيدخلان المفتاحَ بمحتواهما
         * ثمّ يُسلَّمان للبناء — فلا يزيد البناءُ استعلامًا، والمحفوظُ يكلّف هذين وحدهما.
         * وجدولاهما لا يحرّكان ختمَ المتجر (`LiveStamp::QUIET`)، فلولاهما في المفتاح لَبقي
         * ما أُخفي ظاهرًا عشرين ثانية.
         */
        $dismissed = self::dismissedNotificationKeys();
        $states = Notifications::openStates($u, $bid);

        try {
            $key = 'bell-feed:'.sha1(json_encode([
                $u->id, $bid, (int) self::currentBranchId(), app()->getLocale(),
                session()->has('impersonator_id'),
                // مفتاحُ ميزةٍ يُشعَل من المنصّة يظهر أثرُه في الجرس حالًا
                (bool) config('pos.till_health_bell'),
                LiveStamp::current($bid),
                $dismissed,
                $states->map(fn ($state) => $state->getAttributes())->values()->all(),
            ]));
            $kept = Cache::get($key);
        } catch (\Throwable) {
            // كاشٌ معطّل لا يُسقط صفحة — تُبنى كما كانت تُبنى
            return self::buildNotificationFeed($dismissed, $states);
        }

        if (is_array($kept)) {
            return $kept;
        }

        $feed = self::buildNotificationFeed($dismissed, $states);

        // والبناءُ نفسُه قد يكتب (حالةٌ زال سببُها تُغلق): ما كُتب في أثنائه لا يُحفظ بمفتاحٍ سبقه
        if (! LiveStamp::pending($bid)) {
            try {
                Cache::put($key, $feed, self::BELL_SECONDS);
            } catch (\Throwable) {
            }
        }

        return $feed;
    }

    /** كم ثانيةً تُحفظ تغذيةُ الجرس — دون دورة استطلاعه (ثلاثون) */
    public const BELL_SECONDS = 20;

    /**
     * @param  list<string>|null  $dismissed  ما أخفاه المستخدم إن قُرئ من قبل
     * @param  \Illuminate\Support\Collection<string, \App\Models\NotificationState>|null  $states  حالاتُه المفتوحة إن قُرئت من قبل
     * @return array{items: list<array<string, mixed>>, count: int}
     */
    private static function buildNotificationFeed(?array $dismissed = null, ?\Illuminate\Support\Collection $states = null): array
    {
        $all = self::buildNotifications(self::BELL_COUNT_CEILING + 1, false, $dismissed);

        /*
         * ═══ والمؤجَّلُ والمنجَزُ لا يُعدّان نشطَين ═══
         *
         * الفرزُ استعلامٌ واحدٌ فوق البناء — صفوفُ هذا المستخدم المفتوحة
         * (`Notifications::STATE_QUERIES`). ومن لا حالةَ له يخرج من أوّل
         * سطرٍ فيه بلا عملٍ إضافيّ، وهو حالُ أكثرِ من يفتح اللوحة.
         *
         * والبناءُ الكاملُ يُمرَّر دالّةً لا قيمة: لا يُستدعى إلّا حين يغيب
         * مفتاحٌ متتبَّع، وهو انتقالٌ يقع مرّةً في الدورة لا في كلّ استطلاع.
         */
        $u = auth()->user();

        $sift = Notifications::sift(
            $all,
            /* والشاهدُ على الزوال بناءٌ غيرُ مرشَّح — لا شاشةُ المستخدم */
            fn () => self::buildNotifications(100, true),
            $u,
            $u?->business_id,
            $states,
        );

        return [
            'items' => array_slice($sift['active'], 0, self::BELL_ROWS),
            'count' => count($sift['active']),
            'snoozed' => $sift['snoozed'],
            'done' => $sift['done'],
            /*
             * وعنوانُ الأبواب يُسلَّم جاهزًا — لا يُبنى في الواجهة.
             *
             * أبوابُ الجرس ثمانيةٌ، ولمدير المنصّة نسخةٌ منها في مجموعته
             * (انظر `routes/web.php`). فلو اختار الشريطُ بينهما بنفسه لصارت
             * معرفةُ «أيُّ لوحةٍ تنادي أيَّ باب» في موضعين يفترقان عند أوّل
             * بابٍ يُضاف. وهو المبدأُ نفسُه الذي يُسلّم به زرُّ «تراجع»
             * رابطَه جاهزًا — انظر `Toast.undo`.
             */
            'at' => self::bellDoor($u),
        ];
    }

    /**
     * قاعدةُ أبواب الجرس لهذا القارئ — تُشتقّ من المسار نفسِه لا تُكتب نصًّا.
     *
     * ومديرُ المنصّة لا متجرَ له: `RequiresBusiness` يسوقه عن أبواب اللوحة،
     * فأبوابُه في مجموعة `super-admin` بحرسها (`role:super_admin`).
     */
    private static function bellDoor(?User $u): string
    {
        $name = match (true) {
            $u && ! $u->business_id && $u->isSuperAdmin() => 'super-admin.notifications.feed',
            // وموظّفُ مبيعات المنصّة أبوابُه داخل CRM — لا يبلغ أبوابَ مدير المنصّة
            $u && ! $u->business_id && $u->isPlatformSales() => 'super-admin.crm.notifications.feed',
            default => 'admin.notifications.feed',
        };

        $feed = route($name, absolute: false);

        return substr($feed, 0, (int) strrpos($feed, '/'));
    }

    /**
     * كامل قائمة التنبيهات المرسلة (بلا اختصار) — لعرضها في الإعدادات.
     *
     * وتحمل تصنيفَ كلّ صفّ (خبرٌ أم إجراء) كما يحمله الجرس: شاشةُ الإعدادات
     * تعرض زرَّ حذفٍ لكلّ صفّ، والخادمُ يردّ حذفَ الإجراءات. فلولا التصنيفُ
     * لَعُرض زرٌّ يُردّ كلَّ مرّة.
     */
    public static function allNotifications(): array
    {
        return Notifications::describe(self::buildNotifications(100));
    }

    /* ============================ الحساب البنكي وكشف الحساب ============================ */

    /**
     * بيانات حسابٍ بنكيّ للنشاط — المطلوب، وإلا الرئيسيّ.
     *
     * صار للنشاط أكثر من حساب، فمن يقرأ بلا تحديد يقرأ الرئيسيّ لا «أوّل ما
     * يوجد»: الأوّل يتبدّل بترتيب الصفوف فيتبدّل الكشف بلا أن يمسّه أحد.
     */
    public static function bankAccount(?int $accountId = null): array
    {
        $a = $accountId
            ? BankAccount::where('business_id', self::bid())->find($accountId)
            : null;
        $a ??= Bank::current(self::bid());

        // ولا يُخترع حسابٌ ليُعرض: متجرٌ بلا حساب بنكيّ يُقرأ فارغًا
        if (! $a) {
            return [
                'id' => null, 'label' => __('حساب بنكي'), 'bank_name' => null,
                'account_name' => null, 'iban' => null,
                'opening_balance' => 0.0, 'opening_date' => null,
            ];
        }

        return [
            'id' => $a->id,
            'label' => $a->displayName(),
            'bank_name' => $a->bank_name,
            'account_name' => $a->account_name,
            'iban' => $a->iban,
            'opening_balance' => (float) $a->opening_balance,
            'opening_date' => optional($a->opening_date)->format('Y-m-d'),
        ];
    }

    /**
     * كشف حساب من دفتر الأستاذ برصيد تراكمي.
     *
     * سطورُ ورقة الحساب بعد تاريخ رصيده الافتتاحي — انظر `Bank::statement`.
     * فالرصيدُ الختاميّ رصيدُ الورقة منذ ذلك التاريخ، لا رقمٌ يُحسب من جدولٍ
     * آخر فيفترق عنه. و«مدين» في الكشف ما خرج من البنك و«دائن» ما دخله،
     * كما يقرأ صاحبُ الحساب كشفَ مصرفه.
     */
    public static function bankStatement(?int $accountId = null): array
    {
        $acc = self::bankAccount($accountId);
        $opening = (float) $acc['opening_balance'];
        $account = $acc['id'] ? BankAccount::where('business_id', self::bid())->find($acc['id']) : null;
        $book = $account
            ? Bank::statement(self::bid(), $account)
            : ['rows' => [], 'before_opening' => ['count' => 0, 'net' => 0.0], 'ledger_balance' => 0.0];

        $balance = $opening;
        $rows = array_map(function (array $l) use (&$balance) {
            $balance += $l['in'] - $l['out'];

            return [
                'id' => $l['id'],
                'reference' => $l['reference'],
                'date' => $l['date'],
                'description' => $l['description'],
                'source' => $l['source'],
                'debit' => $l['out'],
                'credit' => $l['in'],
                'balance' => round($balance, 3),
            ];
        }, $book['rows']);

        return [
            'opening' => $opening,
            'rows' => $rows,
            'closing' => round($balance, 3),
            'before_opening' => $book['before_opening'],
            'ledger_balance' => $book['ledger_balance'],
        ];
    }

    /** أسطر كشف البنك المستوردة مع حالة المطابقة — لحسابٍ واحد */
    public static function bankLines(?int $accountId = null): array
    {
        return BankStatementLine::where('business_id', self::bid())
            ->when($accountId, fn ($q) => $q->where(fn ($w) => $w
                ->where('bank_account_id', $accountId)->orWhereNull('bank_account_id')))
            ->with('transaction')->orderBy('date')->get()->map(fn ($l) => [
                'id' => $l->id,
                'date' => optional($l->date)->format('Y-m-d') ?? '—',
                'description' => $l->description ?: '—',
                'reference' => $l->reference ?: '—',
                'amount' => (float) $l->amount,
                'status' => $l->match_status,
                'matched' => $l->match_status === BankStatementLine::MATCHED,
                'transaction' => $l->transaction?->reference,
            ])->all();
    }

    /** ملخّص المطابقة: الفروقات بين البنك والنظام */
    public static function reconciliationSummary(?int $accountId = null): array
    {
        $bid = self::bid();
        $lines = BankStatementLine::where('business_id', $bid)
            ->when($accountId, fn ($q) => $q->where(fn ($w) => $w
                ->where('bank_account_id', $accountId)->orWhereNull('bank_account_id')))
            ->get();
        $matchedIds = $lines->whereNotNull('transaction_id')->pluck('transaction_id')->all();

        /*
         * «غير مطابق في النظام» داخل مدى الكشف وحده.
         *
         * كان يعدّ عمر المتجر كلّه: تستورد كشف شهرٍ فيقول إنّ معاملات الأشهر
         * السابقة «ناقصة من البنك» — وهي في كشوفها هي. رقمٌ يخيف بلا سبب،
         * ويُفقد الرقمَ معناه حين يكبر.
         */
        $unmatchedSystem = Bank::transactions($bid, $accountId)
            ->when($matchedIds, fn ($q) => $q->whereNotIn('id', $matchedIds))
            ->when($lines->count(), fn ($q) => $q
                ->whereBetween('occurred_at', [
                    $lines->min('date')->copy()->startOfDay(),
                    $lines->max('date')->copy()->endOfDay(),
                ]))
            ->count();

        return [
            'lines' => $lines->count(),
            'matched' => $lines->where('match_status', BankStatementLine::MATCHED)->count(),
            'unmatched_bank' => $lines->where('match_status', '!=', BankStatementLine::MATCHED)->count(),
            'unmatched_system' => $lines->count() ? $unmatchedSystem : 0,
            'bank_total' => round((float) $lines->sum('amount'), 3),
        ];
    }
}
