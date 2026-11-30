<?php

namespace App\Support;

use App\Models\User;

/**
 * الموظف الذي يقف على الصندوق الآن.
 *
 * قبل هذا كانت كل بيعة تُنسب إلى `auth()->user()` — أي إلى صاحب النشاط إن
 * كان هو من فتح الشاشة، مهما كان الواقف عليها. الصندوق في المحل جهازٌ واحد
 * يتناوب عليه الموظفون بحساب واحد، فنسبة البيع إلى صاحب الحساب تجعل تقارير
 * أداء الموظفين بلا معنى.
 *
 * الاختيار يُحفظ في الجلسة لا في الحساب: تبديل الموظف لا يُخرج أحدًا ولا
 * يغيّر الصلاحيات — الصلاحيات تبقى للمستخدم المسجَّل دخوله. هذا اختيارُ
 * «من يُنسب إليه البيع» فقط، وليس دخولًا.
 *
 * ولا يُسأل أحدٌ قبل أن يبيع: من فتح الصندوق بحسابه تُنسب إليه البيعة،
 * وشاشةُ الاختيار بابٌ يُطرق عند الحاجة لا حاجزٌ يُعبَر كلَّ صباح.
 */
class PosCashier
{
    private const KEY = 'pos_cashier_id';

    /**
     * ‏بائعُ بيعةٍ وصلت من الطابور — يُكتب باسمه ما تكتبه هذه البيعة وحدها.
     *
     * `null`: لا بيعةَ تُنسب الآن، فالواقفُ على الصندوق هو البائع كما كان.
     * و`['user' => null]`: بيعةٌ لا يُعرف بائعُها (`TillTicket::UNVERIFIED`) —
     * لا تُنسب إلى المرسل ولا إلى غيره. انظر `attributeTo`.
     */
    private static ?array $as = null;

    /**
     * الموظف الواقف على الصندوق الآن — والافتراض أنّه الداخل بحسابه.
     *
     * لا تُسأل الشاشة «من على الصندوق؟» عند كل فتح: من فتح الصندوق بحسابه
     * هو الواقف عليه حتى يقول غيرَ ذلك. وسؤالُه قبل كل بيعةٍ خطوةٌ زائدة
     * على أكثر المحلّات — واحدٌ يبيع بحسابه — ومن يتناوب عليه موظفوه
     * يبدّل باسمٍ واحد من الترويسة.
     *
     * والتحقّق من business_id في كل قراءة مقصود: جلسة قديمة قد تحمل معرّف
     * موظف نُقل أو حُذف أو يخصّ متجرًا آخر، فلا يكفي أن نثق بما في الجلسة.
     */
    public static function current(): ?User
    {
        if (self::$as !== null) {
            return self::$as['user'];
        }

        $id = session(self::KEY);

        if ($id) {
            $user = self::selectable()->firstWhere('id', (int) $id);

            if ($user) {
                return $user;
            }

            session()->forget(self::KEY);
        }

        return self::loggedIn();
    }

    /**
     * الداخل بحسابه — إن كان من هذا المتجر.
     *
     * الشرط ليس زينة: عاملُ الطابور والأمرُ المجدول لا جلسة لهما، ومديرُ
     * المنصّة المنتحِلُ حسابَ تاجرٍ ليس من موظفيه. ومن ليس من المتجر لا
     * يُكتب اسمُه على بيعةٍ فيه.
     */
    private static function loggedIn(): ?User
    {
        $user = auth()->user();

        return $user && (int) $user->business_id === Demo::bid() ? $user : null;
    }

    /** يضبط الموظف الحالي، ويرفض من ليس من موظفي هذا المتجر */
    public static function set(int $id): ?User
    {
        $user = self::selectable()->firstWhere('id', $id);

        if ($user) {
            // ‏تبديلُ الكاشير يُنهي تذكرةَ من قبله: ما يُتمّ بعده لا يُشهد له (`TillTicket`)
            TillTicket::revokeSession('cashier_switch');
            session([self::KEY => $user->id]);
        }

        return $user;
    }

    public static function forget(): void
    {
        TillTicket::revokeSession('cashier_switch');
        session()->forget(self::KEY);
    }

    /**
     * ‏تُكتب هذه البيعةُ وحدها باسم بائعها — لا باسم من أرسلها من الطابور.
     *
     * كلُّ ما يكتبه البيعُ من اسمٍ ومعرّف (الطلب، وحركةُ المخزون، والمعاملة)
     * يقرأ `current()` و`name()` و`id()`، فيقرأ البائعَ هنا. والصلاحيّاتُ تبقى
     * لمن أرسل: `auth()->user()` لا يتغيّر. و`null`: بائعٌ لا يُعرف.
     */
    public static function attributeTo(?User $creator, callable $fn): mixed
    {
        $previous = self::$as;
        self::$as = ['user' => $creator];

        try {
            return $fn();
        } finally {
            self::$as = $previous;
        }
    }

    /** ‏هل البيعةُ الجارية تُكتب ببائعٍ لا يُعرف — لا يُستبدل به اسمُ المرسل */
    public static function unknown(): bool
    {
        return self::$as !== null && self::$as['user'] === null;
    }

    /**
     * من يظهر في قائمة الاختيار: موظفو هذا المتجر النشطون.
     *
     * يُستبعد مدير المنصّة وصاحب النشاط/المدير — لأن الغرض من الشاشة أصلًا
     * ألّا تُنسب المبيعات إلى صاحب النشاط. وإن لم يكن في المتجر موظفٌ بعد،
     * ترجع القائمة فارغة وتتكفّل الشاشة بإرشاده إلى إضافة موظف.
     */
    public static function selectable()
    {
        return User::where('business_id', Demo::bid())
            ->whereNotIn('role', ['super_admin', 'admin'])
            ->where('status', 'نشط')
            ->orderBy('name')
            ->get();
    }

    /** الاسم الذي يُكتب على الطلب والحركة والمعاملة */
    public static function name(): string
    {
        /*
         * بلا مستخدمٍ مسجَّل يبقى اسمٌ محايد لا خطأ فادح.
         *
         * كانت تقرأ `auth()->user()->name` مباشرةً، فأيّ استدعاءٍ من أمرٍ
         * مجدول أو عاملِ طابور — لا جلسة فيه — يُسقط العملية كلّها بـ«قراءة
         * خاصيّة من null» بدل أن يكتب اسمًا مجهولًا في سطرٍ واحد.
         */
        /*
         * ‏وبيعةٌ بلا بائعٍ يُكتب لها اسمٌ محايد — لا عبارةُ المراجعة: الاسمُ يُنسخ إلى الطلب
         * والحركة والمعاملة ويُطبع على مستندات العميل، وعبارةُ «للمراجعة» لصاحب النشاط وحده
         * (موجز المالك Y §1.7 — `Order::sellerForViewer`).
         */
        if (self::unknown()) {
            return '—';
        }

        return self::current()?->name ?? auth()->user()?->name ?? __('غير معروف');
    }

    /** معرّف الموظف للطلب — يُبنى عليه تقرير أداء الموظفين */
    public static function id(): ?int
    {
        // ‏بائعٌ لا يُعرف لا يُكتب مكانَه المرسل
        if (self::unknown()) {
            return null;
        }

        return self::current()?->id ?? auth()->id();
    }
}
