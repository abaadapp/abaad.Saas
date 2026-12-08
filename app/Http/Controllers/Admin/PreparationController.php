<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Controllers\PdfController;
use App\Models\ActivityLog;
use App\Models\CustomerInvoice;
use App\Models\CustomerInvoicePreparation;
use App\Models\PrintJob;
use App\Models\Order;
use App\Support\Activity;
use App\Support\BoutiqueReturns;
use App\Support\CustomArrangement;
use App\Support\CollectOnDelivery;
use App\Support\CustomerInvoicePreparations;
use App\Support\DeliveryPaper;
use App\Support\Demo;
use App\Support\OrderPaymentState;
use App\Support\FlowerOrder;
use App\Support\OrderStatus;
use App\Support\OrderTransition;
use App\Support\Permissions;
use App\Support\PrepChecklist;
use App\Support\PrepSheet;
use App\Support\PreparationScope;
use App\Support\PrintJobs;
use App\Support\Store\GiftCardProduct;
use App\Support\Store\GiftOrders;
use App\Support\WebsiteConfirmPrint;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

/**
 * لوحة التجهيز — شاشةُ من يصنع الباقة ويسلّمها، لا من يحاسب عليها.
 *
 * العامل يقف أمام الطاولة ويسأل سؤالين: ما التالي؟ وما الذي فيه؟ فتُعرض
 * الطلبات مرتّبةً بموعدها، ويُعرض في كلٍّ منها ما يُصنَع به: الأصناف
 * وكمّياتها، والمناسبة، ونصّ البطاقة، وإلى أين تذهب ومتى.
 *
 * ويُعرض ما يدفعه الزبون: إجماليُّ الطلب وحالُ دفعه ووسيلتُه وسعرُ كلّ بندٍ
 * كما بيع — من يجهّز يسلّم، ويُسأل عند التسليم (قرارُ المالك 2026-10-02،
 * انظر `card`). ولا تُعرض تكلفةٌ ولا ربحٌ ولا هامش: ليست شاشة محاسبة، ومن
 * يجهّز الورد لا يحتاج أن يعرف هامش المحلّ — وعرضُه يعني أنّ كلّ من يقف
 * عند الطاولة يقرأ أرباح صاحبه.
 *
 * وصلاحيّتها قسمٌ مستقلّ: «المبيعات» تفتح الفواتير والإجماليّات ومجموع
 * المرشَّح، وهي أوسع بكثير ممّا يحتاجه من يجهّز. فيُمنح التجهيز وحده.
 */
class PreparationController extends Controller
{
    /** أقصى ما يُرسم على اللوحة دفعةً واحدة — وما زاد يُقال عددُه لا يُبتلع */
    private const BOARD_LIMIT = 200;

    /**
     * وسقفُ «عرض المزيد» — ما يحمله متصفّحٌ على جهاز طاولة ويستطلعه كلّ عشرين ثانية.
     *
     * وليس سقفَ ما يُبلغ: ما بعده نوافذُ بطوله (`from`)، «التالي» و«السابق» —
     * فلا طلبَ ينتظر لا يصل إليه من يجهّز مهما كثرت.
     */
    public const BOARD_MAX = 1000;

    /**
     * أعمدةُ اللوحة — تجميعُ حالاتٍ قائمة، لا حالاتٌ جديدة.
     *
     * ═══ ولمَ ليست في `OrderStatus` ═══
     *
     * هذا تجميعُ عرضٍ تخصّ هذه الشاشة: «جديد» و«مؤكّد» عمودٌ واحد هنا لأنّ من
     * يقف عند الطاولة لا يفرّق بينهما — كلاهما لم يُبدأ بعد. وشاشةُ المبيعات
     * تفرّقهما وتحتاج ذلك. فمصدرُ الحالات واحدٌ، وطريقةُ قراءتها تخصّ قارئها.
     *
     * ═══ والتغطيةُ محروسة ═══
     *
     * كلُّ حالةٍ حيّة (ما ليس في `OrderStatus::CLOSED`) لها عمودٌ واحدٌ لا
     * أكثر. وإلّا اختفت بطاقتُها من العرض العموديّ بلا كلمة — «تعذّر التوصيل»
     * بالذات: طلبٌ رجع من الطريق هو أحوجُ ما على اللوحة إلى أن يُرى، وهو أوّل
     * ما يسقط من قائمةٍ تُكتب بالحدس. انظر `ThePrepBoardStandsInColumnsTest`.
     *
     * وما لا عمودَ له — حالٌ قديمةٌ في القاعدة لا يعرفها هذا الملفّ — يُجمع في
     * «أخرى» ولا يُبتلع: `canMove` نفسُها تحتمل مثلَ ذلك ولا تحبسه.
     *
     * @var array<string, list<string>>
     */
    public const COLUMNS = [
        'waiting' => [OrderStatus::PENDING, OrderStatus::CONFIRMED],
        'preparing' => [OrderStatus::PREPARING],
        'ready' => [OrderStatus::READY],
        'out' => [OrderStatus::OUT_FOR_DELIVERY],
        'failed' => [OrderStatus::DELIVERY_FAILED],
    ];

    private function bid(): int
    {
        return auth()->user()->business_id ?? Demo::bid();
    }

    public function index(Request $request)
    {
        $filter = $request->query('when');

        /*
         * مرشّح التنفيذ — بُعدٌ ثانٍ لا صفٌّ ثانٍ من التبويبات.
         *
         * ضربُه في النوافذ الأربع يعني ثمانية تبويباتٍ على شاشةٍ واحدة، ولا
         * أحد يقرأ ثمانية. فيبقى الزمن تبويبات ويصير التنفيذ مبدّلًا بجانبها،
         * والاثنان يعملان معًا: «توصيل اليوم» اختيارٌ واحد من كلٍّ منهما.
         *
         * والمجهول يعني «الكلّ»: عنوانٌ يُكتب بيدٍ لا يُفرغ اللوحة بلا سبب.
         */
        $type = in_array($request->query('type'), FlowerOrder::FULFILLMENT, true)
            ? $request->query('type')
            : null;

        /*
         * ونطاقُ اللوحة صلاحيّةٌ لا جلسة — انظر `PreparationScope`.
         *
         * كلُّ ما يُجهَّز في فروعه، أيًّا كان من أنشأه أو قبض ثمنَه. والفرعُ
         * المختار مُرشِّحٌ في العنوان كأخويه (`?branch=`): يُكتب فوق اللوحة
         * ويُلغى منها، ولا يبقى في جلسةٍ تُخفي طلبًا بعد شهر.
         */
        $own = $this->scope();
        $scope = $own->filtered($request->query('branch'));

        // و«عرض المزيد» في العنوان كذلك: الاستطلاعُ يسأل عنه بما فيه فلا ترتدّ اللوحةُ إلى سقفها
        $limit = max(self::BOARD_LIMIT, min(self::BOARD_MAX, (int) $request->query('show')));

        /*
         * الاستعلام لا يحمل تاريخًا لا يلزم.
         *
         * `awaitingPreparation` يستبعد المغلق والمعلَّق وبيعةَ المنضدة، فلا
         * تُحمَّل ستّمئة فاتورةٍ أُغلقت منذ شهور. والفهرس المركّب
         * [business_id, scheduled_for] يخدم الترشيح والترتيب معًا.
         */
        $q = $this->base($scope)->when($type, fn ($w) => $w->where('fulfillment_type', $type));
        $this->applyWindow($q, $filter);

        $tasks = null;
        if ($this->invoicesOn()) {
            $tasks = $this->invoiceBase($scope)->when($type, fn ($w) => $w->where('fulfillment_type', $type));
            $this->applyWindow($tasks, $filter);
        }

        /*
         * السقف يبقى، والصمتُ عنه لا يبقى.
         *
         * مئتا بطاقةٍ على شاشةٍ واحدة حدٌّ معقول — لكنّ اللوحة كانت تقطع عندها
         * بلا كلمة: العدّاد فوقها يقول «٢٥٠» والقائمة تحته تنتهي عند المئتين،
         * فيظنّ من يجهّز أنّه أنهى ما عليه وخمسون طلبًا لم تُعرض له أصلًا.
         *
         * والترتيب بالموعد يُخفي الأبعد لا الأقرب — وهو أرحم ممّا لو كان
         * عشوائيًّا، لكنّ الطلب المؤجَّل يصير متأخّرًا بعد يومين، فيظهر حينها
         * وقد فات موعدُه. وباقةٌ لا تصل صاحبها في يومها ليست سطرًا ناقصًا في
         * شاشة.
         *
         * فيُقال العدد صراحةً ويُدلّ على المرشّح الذي يُظهر الباقي — والعدّ
         * على الاستعلام نفسه بنافذته ومرشّحه، لا على «الكلّ» فوقه. ويُبلغ
         * كلُّه: «عرض المزيد» يرفع السقفَ في العنوان (`show`) حتّى `BOARD_MAX`،
         * وما بعده نوافذُ بطوله (`from`).
         */
        $total = (clone $q)->count() + ($tasks ? (clone $tasks)->count() : 0);

        // ونافذةٌ خلت — سُلّم ما فيها — تردّ إلى آخر نافذةٍ فيها شيء، لا إلى لوحةٍ فارغة
        $from = max(0, (int) $request->query('from'));
        $from = min(intdiv($from, $limit), intdiv(max(0, $total - 1), $limit)) * $limit;

        [$orderIds, $taskIds, $place] = $this->boardPage($q, $tasks, $from, $limit);

        /*
         * و`with('items')` لا حلقةٌ على الطلبات: بدونها استعلامٌ لكل طلب —
         * عشرون طلبًا على اللوحة تعني واحدًا وعشرين استعلامًا.
         */
        $orders = Order::where('business_id', $this->bid())->whereKey($orderIds)
            ->with([
                // `variant_name` في الانتقاء وإلّا عاد الاسم بلا مقاسه:
                // عمودٌ لم يُنتقَ يُقرأ فارغًا لا مفقودًا، فيصمت العطب
                'items:id,order_id,name,variant_name,quantity,note,product_id,custom_details,price,total',
                // موادُّ الطلب المخصَّص — تُحمَّل مع البنود لا باستعلامٍ لكلّ بطاقة
                'items.components',
                // الصورة من المنتج — لا سعرَه اليوم ولا تكلفتَه: سعرُ البيع على البند
                // والعلامةُ والمتجرُ معها: بندُ الكرت يُعرف بها بلا سؤالٍ لكلّ بند (`GiftCardProduct::cardLine`)
                'items.product:id,business_id,image,is_gift_card,tracks_stock',
                'items.addons',
                // وهاتفُ صاحب الطلب — من سجلّ العميل، فالطلبُ لا يحمله
                'customer:id,phone',
            ])->get();

        /*
         * والعلاماتُ تُقرأ دفعةً واحدة.
         *
         * اللوحة تُعرض مئتين، وتستطلع نفسَها كلَّ عشرين ثانية. فقراءةُ علامات
         * كلّ بطاقةٍ على حدة تعني مئتي استعلامٍ ثلاثَ مرّاتٍ في الدقيقة — على
         * شاشةٍ مفتوحةٍ طولَ اليوم أمام الطاولة.
         */
        $checks = PrepChecklist::forOrders($orders->pluck('id')->all());
        $mayCancel = (bool) auth()->user()?->may(Permissions::PREPARATION_CANCEL);
        // ومفتاحُ سند الشريط يُقرأ مرّةً للوحة كلّها — لا مرّةً لكلّ بطاقة
        $thermal = DeliveryPaper::thermalOn($this->bid());
        // وحالُ السداد من تحصيلاتها دفعةً واحدة — لا «غير مدفوع» عن طلبٍ قُبضت فاتورتُه (`OrderPaymentState`)
        $paid = OrderPaymentState::forOrders($this->bid(), $orders->pluck('id')->all());

        /*
         * ═══ وفواتيرُ العملاء المسدَّدة بين الطلبات — بموعدها ═══
         *
         * بطاقةٌ لكلّ مهمّة، بمفتاحٍ مصنَّف (`customer-invoice:{id}`) لا برقم:
         * فلا تتصادم بطلبٍ. وتُرتَّب مع الطلبات بموعدها كأنّها منها، والسقفُ
         * سقفُ اللوحة كلّها (`boardPage`). ولمتجرٍ لم يُفتح له: الطلباتُ وحدها.
         */
        $cards = [];
        foreach ($orders as $o) {
            $cards[$place['o'.$o->id]] = $this->card($o, $checks[$o->id] ?? [], $mayCancel, $thermal, $paid[$o->id] ?? null);
        }
        foreach ($taskIds === [] ? [] : $this->invoiceCards($taskIds) as $id => $card) {
            $cards[$place['t'.$id]] = $card;
        }
        ksort($cards);
        $cards = array_values($cards);

        // وما لا فرعَ له لا يراه من قُيِّد بفروع — فيُقال عددُه لمن يراه (`PreparationScope`)
        $mine = $own->branches();
        $unassigned = $scope->allowed === null && $scope->chosen === null && count($mine) > 1
            ? array_sum($this->summed($scope, fn ($base) => ['n' => $base->whereNull('branch_id')->count()]))
            : 0;

        return Inertia::render('Admin/Preparation/Index', [
            'orders' => $cards,
            // ووسائلُ «قبض عند التسليم» مرّةً للوحة — لا لكلّ بطاقة، ولا إن لم تُعرض بطاقةٌ بها
            'collectOptions' => collect($cards)->contains(fn ($c) => ! empty($c['collect_on_delivery'])) ? CollectOnDelivery::options($this->bid()) : null,
            'filters' => [
                'when' => $filter,
                'type' => $type,
                'branch' => $scope->chosen,
                'show' => $limit > self::BOARD_LIMIT ? $limit : null,
                'from' => $from > 0 ? $from : null,
            ],
            // والمُرشِّحُ لمن له أكثرُ من فرع — فرعٌ واحدٌ لا يُرشَّح به شيء
            'branches' => count($mine) > 1 ? $mine : [],
            // ومن قُيِّد بفروعٍ يُقال له ما تعرضه لوحتُه — لا لوحةٌ ناقصةٌ بلا سبب
            'limited' => $own->limits($mine),
            'unassigned' => $unassigned,
            'counts' => $this->counts($scope, $type),
            'typeCounts' => $this->typeCounts($scope, $filter),
            'columnCounts' => $this->columnCounts($scope, $filter, $type),
            /*
             * وخريطةُ الأعمدة تصل من الخادم لا تُكتب في الشاشة.
             *
             * لو كُتبت هناك لَافترقت عن `COLUMNS` عند أوّل حالةٍ تُضاف: يُضاف
             * العمودُ في الخادم فتُعدّ بطاقاتُه ولا تُرسم، أو يُضاف في الشاشة
             * فيُرسم عمودٌ عدّادُه صفرٌ أبدًا.
             */
            'columns' => self::COLUMNS,
            'truncated' => $total > count($cards)
                ? [
                    'shown' => count($cards),
                    'total' => $total,
                    'from' => $from,
                    // «عرض المزيد» حتّى السقف، ثمّ نوافذُ بطوله — حتّى آخر بطاقة
                    'more' => $from === 0 && $limit < self::BOARD_MAX ? min(self::BOARD_MAX, $limit + self::BOARD_LIMIT) : null,
                    'next' => ($from > 0 || $limit >= self::BOARD_MAX) && $from + $limit < $total ? $from + $limit : null,
                    'prev' => $from > 0 ? max(0, $from - $limit) : null,
                ]
                : null,
            /*
             * وختمُ القراءة — به تقيس الشاشةُ عمرَ ما تعرض.
             *
             * رقمٌ يتحرّك بلا أن يُعرف عمرُه يُقرأ لحظيًّا: فيقف من يجهّز أمام
             * لوحةٍ توقّف استطلاعُها منذ عشر دقائق وهو لا يعلم.
             */
            'fetchedAt' => now()->toIso8601String(),
            /*
             * «تعديل تفاصيل التسليم» لمهمّة الفاتورة — لمن يملك الفعلَ باسمه.
             * والفروعُ فروعُه وحدها: لا يُعرض فرعٌ يردّه الخادمُ عنه.
             */
            'invoiceDetails' => $this->invoicesOn() && $this->mayEditDetails()
                ? ['options' => CustomerInvoicePreparations::options($this->bid(), auth()->user())]
                : null,
        ]);
    }

    /**
     * أيعدّل هذا المستخدمُ بيانات التسليم؟
     *
     * يُسأل في كلّ طلبٍ ولا يُحفظ على المتحكّم: المتحكّمُ نفسُه قد يخدم طلبين
     * لمستخدمين — فيصل جوابُ الأوّل إلى الثاني.
     */
    private function mayEditDetails(): bool
    {
        return (bool) auth()->user()?->may(Permissions::CUSTOMER_INVOICE_PREPARATION_EDIT);
    }

    /**
     * أعدادُ الأعمدة — تحت المرشّحين القائمين، في استعلامٍ واحد.
     *
     * ═══ ولمَ تُعدّ في الخادم لا تُحصى من البطاقات ═══
     *
     * البطاقاتُ مقصوصةٌ عند `BOARD_LIMIT`. فإحصاؤها في الشاشة يجعل رأسَ العمود
     * يقول «١٢» وتحته مئةٌ لم تُحمَّل — وهو الكذبُ الذي وُضع شريطُ الاقتطاع
     * أصلًا ليمنعه.
     *
     * فالرأسُ يحمل الرقمين حين تُقصّ اللوحة: المعروض من الكلّ.
     *
     * @return array<string, int>
     */
    private function columnCounts(PreparationScope $scope, ?string $when, ?string $type): array
    {
        return $this->summed($scope, fn ($base) => $this->columnCountsOf($base, $when, $type));
    }

    private function columnCountsOf($base, ?string $when, ?string $type): array
    {
        $q = $base->when($type, fn ($w) => $w->where('fulfillment_type', $type));
        $this->applyWindow($q, $when);

        $select = ['count(*) as all_count'];
        $bind = [];

        foreach (self::COLUMNS as $key => $statuses) {
            $in = implode(', ', array_fill(0, count($statuses), '?'));
            $select[] = "sum(case when status in ({$in}) then 1 else 0 end) as {$key}_count";
            $bind = array_merge($bind, $statuses);
        }

        $row = $q->selectRaw(implode(', ', $select), $bind)->first();

        $out = [];
        $known = 0;
        foreach (array_keys(self::COLUMNS) as $key) {
            $out[$key] = (int) ($row->{$key.'_count'} ?? 0);
            $known += $out[$key];
        }

        // وما لا عمودَ له يُقال عددُه — حالٌ قديمةٌ في القاعدة لا تُبتلع
        $out['other'] = max(0, (int) ($row->all_count ?? 0) - $known);

        return $out;
    }

    /** نطاقُ هذا المستخدم على اللوحة — متجرُه وفروعُه، بلا ترشيح (`PreparationScope`) */
    private function scope(): PreparationScope
    {
        return PreparationScope::of(auth()->user(), $this->bid());
    }

    /**
     * ما تنتظره اللوحة: متجرُ المستخدم، وفروعُه، وما لم يُغلق بعد.
     *
     * وبلا نطاقٍ مُمرَّرٍ فهو نطاقُه كلُّه: النقلُ والعلامةُ والورقةُ والسجلُّ
     * تبلغ كلَّ ما يراه، والترشيحُ عرضٌ لا باب.
     */
    private function base(?PreparationScope $scope = null)
    {
        return ($scope ?? $this->scope())->orders()->awaitingPreparation();
    }

    /**
     * مهامُّ فواتير العملاء — في متجره وفروعه، بالنطاق نفسِه.
     *
     * ظهرت بسدادٍ كاملٍ ولم تُغلق (`CustomerInvoicePreparations::board`). وأعمدتُها
     * بأسماء أعمدة الطلب (`status` و`scheduled_for` و`fulfillment_type`): فالعدُّ
     * والنوافذُ والتبويبات تُقرأ بالدوالّ نفسِها لا بنسخةٍ ثانية.
     */
    private function invoiceBase(?PreparationScope $scope = null)
    {
        return CustomerInvoicePreparations::board($this->bid(), $scope ?? $this->scope());
    }

    private ?bool $invoicesOn = null;

    /** أفُتح التجهيزُ بعد السداد لهذا المتجر؟ — يُقرأ مرّةً للطلب */
    private function invoicesOn(): bool
    {
        return $this->invoicesOn ??= CustomerInvoicePreparations::on($this->bid());
    }

    /**
     * العدُّ للطلبات، ثمّ لمهامّ الفواتير إن فُتح لها — مجموعين.
     *
     * ولمتجرٍ لم يُفتح له: استعلامُ الطلبات وحده كما كان، لا استعلامَ زائد.
     *
     * @param  callable(mixed): array<string, int>  $count
     * @return array<string, int>
     */
    private function summed(PreparationScope $scope, callable $count): array
    {
        $out = $count($this->base($scope));

        if ($this->invoicesOn()) {
            foreach ($count($this->invoiceBase($scope)) as $k => $v) {
                $out[$k] = ($out[$k] ?? 0) + $v;
            }
        }

        return $out;
    }

    /** نافذة الوقت المطلوبة — والمجهول يعني «الكلّ» لا يعني خطأً */
    private function applyWindow($q, ?string $when): void
    {
        match ($when) {
            'overdue' => $q->where('scheduled_for', '<', now()),
            'today' => $q->whereBetween('scheduled_for', [now()->startOfDay(), now()->endOfDay()]),
            'tomorrow' => $q->whereBetween('scheduled_for', [
                now()->addDay()->startOfDay(), now()->addDay()->endOfDay(),
            ]),
            // «قادم» ما بعد الغد: النوافذ الأربع تقسم اللوحة ولا تتداخل،
            // فطلبُ الغد يُعدّ مرّةً في تبويبه لا مرّتين
            'upcoming' => $q->where('scheduled_for', '>', now()->addDay()->endOfDay()),
            default => null,
        };
    }

    /**
     * أعداد التبويبات — استعلامٌ واحد لا أربعة.
     *
     * أربع عدّاتٍ منفصلة تمسح الفهرس نفسه أربع مرّات لتُجيب عن سؤالٍ واحد.
     * والجمع الشرطيّ يفعلها في مسحةٍ واحدة، ويعمل على PostgreSQL وSQLite معًا
     * (`case when` قياسيّ، خلافًا لـ`FILTER` التي لا يعرفها الثاني).
     *
     * وتُعدّ تحت مرشّح التنفيذ المختار: رقمٌ على تبويبٍ يجب أن يكون عدد ما
     * يظهر عند الضغط عليه، لا عدد ما كان يظهر قبل مرشّحٍ آخر.
     *
     * @return array<string, int>
     */
    private function counts(PreparationScope $scope, ?string $type): array
    {
        return $this->summed($scope, fn ($base) => $this->countsOf($base, $type));
    }

    private function countsOf($base, ?string $type): array
    {
        $when = fn (string $expr) => "sum(case when {$expr} then 1 else 0 end)";

        $row = $base
            ->when($type, fn ($w) => $w->where('fulfillment_type', $type))
            ->selectRaw(
                'count(*) as all_count, '
                .$when('scheduled_for < ?').' as overdue_count, '
                .$when('scheduled_for between ? and ?').' as today_count, '
                .$when('scheduled_for between ? and ?').' as tomorrow_count',
                [
                    now(),
                    now()->startOfDay(), now()->endOfDay(),
                    now()->addDay()->startOfDay(), now()->addDay()->endOfDay(),
                ]
            )->first();

        return [
            'all' => (int) ($row->all_count ?? 0),
            'overdue' => (int) ($row->overdue_count ?? 0),
            'today' => (int) ($row->today_count ?? 0),
            'tomorrow' => (int) ($row->tomorrow_count ?? 0),
        ];
    }

    /**
     * أعداد مبدّل التنفيذ — تحت النافذة الزمنية المختارة، للسبب نفسه.
     *
     * و«الكلّ» ليس مجموع الاثنين: طلبٌ له موعدٌ ولم يُحدَّد تنفيذه ليس
     * توصيلًا ولا استلامًا، فيسقط من كليهما ويبقى في «الكلّ» وحده — وهو
     * الموضع الذي يُرى فيه أنّ في اللوحة ما ينقصه شيء.
     *
     * @return array<string, int>
     */
    private function typeCounts(PreparationScope $scope, ?string $when): array
    {
        return $this->summed($scope, fn ($base) => $this->typeCountsOf($base, $when));
    }

    private function typeCountsOf($base, ?string $when): array
    {
        $q = $base;
        $this->applyWindow($q, $when);

        // قيمتان ثابتتان، ومع ذلك تُربَط لا تُدمَج: راويةُ SQL لا تُفتح لعادة
        $case = 'sum(case when fulfillment_type = ? then 1 else 0 end)';

        $row = $q->selectRaw(
            'count(*) as all_count, '
            .$case.' as delivery_count, '
            .$case.' as pickup_count',
            [FlowerOrder::DELIVERY, FlowerOrder::PICKUP]
        )->first();

        return [
            'all' => (int) ($row->all_count ?? 0),
            'delivery' => (int) ($row->delivery_count ?? 0),
            'pickup' => (int) ($row->pickup_count ?? 0),
        ];
    }

    /**
     * بطاقة الطلب على اللوحة — ما يُصنَع به، وما يُسلَّم به.
     *
     * ═══ والمبلغُ صار عليها — والتكلفةُ لا ═══
     *
     * كانت بلا سعرٍ ولا إجمالي: «شاشةُ من يصنع لا من يحاسب». لكنّ من يجهّز
     * هو غالبًا من يسلّم — فيقف أمام الزبون عند الاستلام لا يعرف أمدفوعٌ
     * الطلبُ أم يُحصَّل، ولا كم. فصار عليها إجماليُّ الطلب وحالُ دفعه ووسيلتُه
     * وسعرُ كلّ بند (قرارُ المالك 2026-10-02). والتكلفةُ والربحُ لا يُرسلان:
     * ما يدفعه الزبون يُقال له، وما اشتراه المتجر به لا يُقال لأحد هنا.
     */
    private function card(Order $o, array $checks = [], bool $mayCancel = false, bool $thermal = false, ?array $paid = null): array
    {
        $paid ??= OrderPaymentState::of($o);

        return [
            // المفتاحُ مصنَّفًا — طلبٌ أم فاتورةُ عميل — فلا يتصادم رقمان على اللوحة
            'key' => 'order:'.$o->number,
            'kind' => 'order',
            'number' => $o->number,
            'status' => $o->status,
            // قناةُ الطلب — انظر `WebsiteConfirmPrint`: تُفتح نافذةُ الطباعة في ضغطة «مؤكّد»
            'channel' => $o->channel,
            // وأيُّ سندِ تسليمٍ يُطبع منها — الجوابُ نفسُه الذي يسأله بابُ الشريط (`DeliveryPaper::paperFor`)
            'delivery_paper' => DeliveryPaper::paperFor($o, $thermal),
            // اسم العميل — صاحبُ الطلب لا مستلِمُه. وكانا يُخلطان: بطاقةٌ
            // تعرض المستلِم وحدها لا تقول لمن تُسلَّم عند الاستلام من المحل
            'customer' => $o->customer_name,
            // وهاتفُه — يُتّصل به حين يتأخّر الاستلام أو يُسأل عن تفصيل
            'customer_phone' => $o->customer?->phone,
            // ما يُحصَّل عند التسليم: الإجماليُّ وحالُ الدفع ووسيلتُه
            'total' => round((float) $o->total, 3),
            'payment_status' => $o->payment_status,
            /*
             * اسمُ حالِ السداد على الشارة من تحصيلاتها (`OrderPaymentState`). الحقلُ فوقه يُكتب
             * يومَ البيع ولا يتغيّر: طلبُ الدفع عند الاستلام يبقى فيه «غير مدفوع» بعد أن
             * قُبضت فاتورتُه كلُّها، فكانت البطاقةُ تُوحي للمندوب أن يحصّل مالًا دُفع.
             */
            'pay_state' => $paid,
            // و«قبض عند التسليم» لطلبٍ آجلٍ بقي عليه شيء — والوسائلُ للوحة كلِّها (`collectOptions`)
            'collect_on_delivery' => CollectOnDelivery::offer($o, $paid, auth()->user()),
            'payment_method' => $o->payment_method,
            'fulfillment' => $o->fulfillment_type,
            'scheduled_for' => optional($o->scheduled_for)->format('Y-m-d H:i'),
            /*
             * والموعدُ مفكوكًا — تاريخٌ ووقتٌ ويومٌ ودقائقُ باقية.
             *
             * ═══ ولمَ لا يُرسَل نصًّا واحدًا ويُفكّ في المتصفّح ═══
             *
             * `new Date('2026-09-23 14:00')` ليست تاريخًا قياسيًّا: المحرّكات
             * تقرؤها بالتوقيت المحليّ للجهاز — وجهازُ الطاولة قد يكون على
             * توقيتٍ آخر، أو على توقيتٍ لم يُضبط أصلًا (لوحاتٌ رخيصةٌ تُشترى
             * وتُشغَّل ولا أحد يفتح إعداداتِها). فيقرأ من يجهّز «بعد ساعتين»
             * لطلبٍ فات موعدُه.
             *
             * فالحسابُ كلُّه هنا: الخادمُ على `Asia/Muscat` — توقيتِ التاجر —
             * والمتصفّحُ يعرض ما يصله ولا يفسّر تاريخًا أبدًا. والدقائقُ عددٌ
             * صحيحٌ موقَّع: سالبُه تأخيرٌ وموجبُه بقيّة.
             *
             * واليومُ مفتاحٌ لا كلمة: `today` تُترجَم في الشاشة كسائر نصوصها،
             * ولو أُرسلت «اليوم» عربيّةً لَبقيت عربيّةً في واجهةٍ إنجليزية.
             */
            'scheduled' => $o->scheduled_for ? [
                'date' => $o->scheduled_for->format('Y-m-d'),
                'time' => $o->scheduled_for->format('H:i'),
                'day' => match (true) {
                    $o->scheduled_for->isToday() => 'today',
                    $o->scheduled_for->isTomorrow() => 'tomorrow',
                    $o->scheduled_for->isYesterday() => 'yesterday',
                    default => null,
                },
                'minutes_left' => (int) round(now()->diffInMinutes($o->scheduled_for)),
            ] : null,
            'overdue' => $o->scheduled_for && $o->scheduled_for->isPast(),
            'recipient' => $o->recipient_name,
            'recipient_phone' => $o->recipient_phone,
            'address' => $o->delivery_address,
            // والهديّةُ تُرى على الطاولة — وموقعُ مستلِمها إن كان ينتظر (`GiftOrders`)
            'is_gift' => (bool) $o->is_gift,
            'location_label' => GiftOrders::locationLabel($o),
            'occasion' => GiftOrders::occasionLabel($o),
            'card_message' => $o->card_message,
            /*
             * وترتيبُ النصّ يُرسَل معه — فمن يكتب الكرت يكتبه كما طُلب.
             *
             * وبلا هذا يصل النصُّ بلا ترتيبه، فيُكتب كما اعتاد الكاتبُ لا
             * كما رتّبه من دفع ثمنه — وهو أوّلُ ما يُرى على الكرت.
             */
            'card_align' => $o->card_align,
            /*
             * ورابطُ المرفق من باب اللوحة لا من باب المبيعات.
             *
             * القسمُ يُشتقّ من اسم المسار، فرابطُ `orders.giftcard` يُردّ
             * بـ٤٠٣ عمّن مُنح التجهيزَ وحده — وهو من يكتب الكرت. انظر
             * `ThePrepBenchOpensTheCardItWritesTest`.
             */
            'card_file' => filled($o->card_file) ? route('admin.preparation.giftcard', $o->id) : null,
            'card_file_name' => $o->card_file_name,
            // اسم المُهدي يبقى للموظّف: هو يكتب البطاقة، والإخفاء عن المستلِم
            // لا عن من يصنعها — انظر FlowerOrder::cardForRecipient
            'sender' => $o->sender_name,
            'hide_sender' => (bool) $o->hide_sender,
            'delivery_notes' => $o->delivery_notes,
            'internal_notes' => $o->internal_notes,
            /*
             * وملاحظةُ الطلب العامّة — «ملاحظات الطلب» في شاشة المبيعات.
             *
             * غيرُ تعليمات التوصيل وغيرُ الداخليّة وغيرُ ملاحظة البند: هي ما
             * كُتب على الطلب كلِّه («جهّزها قبل الخامسة»). وكانت تُقرأ في
             * شاشة المبيعات ولا تصل الطاولة — فيُجهَّز الطلبُ بلا ما طُلب فيه.
             *
             * وتُرسل كما كُتبت: نصُّ صاحبها لا يُترجَم.
             */
            'order_notes' => $o->notes,
            'branch' => $o->branch,
            // المقاس والإضافات على بطاقة التجهيز: من يجهّز «بوكيه» لا يعرف
            // أيّ مقاسٍ يجهّز، ولا أنّ معه دبًّا — فيخرج الطلب ناقصًا
            'items' => $o->items->map(fn ($i) => [
                /*
                 * ومعرّفُ البند يُرسَل — منه يُبنى مفتاحُ علامة التحقّق.
                 *
                 * وليس فيه ما يُخفى: رقمُ صفٍّ في جدولٍ محصورٍ بمتجره وفرعه،
                 * ولا يُقبل من المتصفّح إلّا إن كان من هذا الطلب نفسِه
                 * (`PrepChecklist::allows`). والبديلُ — مفتاحٌ يُبنى من اسم
                 * البند — يجمع بندين اسمُهما واحد في علامةٍ واحدة: «وردة حمراء»
                 * مرّتين في طلبٍ واحد تُؤشَّر إحداهما فتُؤشَّر الأخرى معها.
                 */
                'id' => $i->id,
                'name' => $i->displayName(),
                'qty' => (int) $i->quantity,
                // سعرُ الوحدة وإجماليُّ السطر كما بيع — لا تكلفتُه
                'price' => round((float) $i->price, 3),
                'total' => round((float) $i->total, 3),
                'note' => $i->note,
                // وبندُ كرت الهدية نصُّه رسالةٌ لا ملاحظةُ منتج (`GiftCardProduct::cardLine`)
                'card_line' => GiftCardProduct::cardLine($i, $o),
                'image' => $i->product?->image,
                'addons' => $i->addons->map(fn ($a) => [
                    'id' => $a->id,
                    // باسمها في لغة الشاشة من لقطة البيع — لا اسمُ الكتالوج اليوم ولا ترجمةٌ لم تُحفظ
                    'name' => Demo::ln($a->name, $a->name_en),
                    'qty' => (int) $a->quantity,
                ])->all(),
                /*
                 * وموادُّ الطلب المخصَّص — وهي كلُّ ما يعرفه المنسّق عنه.
                 *
                 * الباقةُ الجاهزة اسمُها يقول ما فيها، والمخصَّصةُ اسمُها
                 * «تنسيق ورد مخصص» ولا شيءَ تحته. فبلا هذه يقف من يجهّز أمام
                 * بطاقةٍ تقول «تنسيق مخصص ×١» ولا تقول ممّ يُصنع.
                 *
                 * وبلا تكلفةٍ ولا سعر: المادّةُ لا تُباع وحدها — ما دفعه الزبون
                 * على البند نفسِه، وتكلفتُها لا تصل اللوحة.
                 */
                'components' => $i->components->map(fn ($c) => [
                    'name' => $c->name,
                    // كسرٌ يُعرض كما هو: «١.٥ لفّة» لا «٢»
                    'qty' => (float) $c->quantity,
                ])->all(),
                /*
                 * وخياراتُ الطلب كما كُتبت يوم البيع — لا كما يقول القالبُ اليوم.
                 *
                 * ═══ ولمَ لا تُقرأ الحقولُ بأسمائها ═══
                 *
                 * كانت ثلاثةَ مفاتيح تُقرأ بأسمائها: `colors` و`packaging_label`
                 * و`florist_notes`. فبطاقةُ التجهيز كانت تعرف أنّ في الدنيا
                 * ألوانًا وتغليفًا ومنسّقًا — وهي شاشةُ نظامٍ لا يعرف ما يبيع
                 * التاجر. ومن أضاف حقلًا رابعًا لم يظهر على البطاقة أصلًا.
                 *
                 * فصارت قائمةً: تسميةٌ وقيمة، أيًّا كانت. والقارئُ واحدٌ يفهم
                 * الشكلين — ما بيع قبل القوالب وما بعدها.
                 *
                 * ولا سعرَ ولا تكلفة: الخيارُ وصفٌ لما يُصنع — ما دفعه الزبون
                 * على البند نفسِه، وتكلفتُه لا تصل اللوحة.
                 */
                'custom' => $i->isCustom() ? (function () use ($i) {
                    $v = CustomArrangement::view($i->custom_details);

                    return ['template' => $v['template'], 'fields' => $v['fields']];
                })() : null,
            ])->values()->all(),
            // ما يجوز الانتقال إليه من هنا — تُبنى منه أزرار البطاقة
            'next' => self::nextOnBoard($o, $mayCancel),
            /*
             * وعلاماتُ التجهيز — ما أُشّر منها ومن أشّره ومتى.
             *
             * تصل مع البطاقة لا باستدعاءٍ ثانٍ: فتتجدّد مع الاستطلاع نفسِه،
             * فيرى من على الطاولة الثانية ما جمعه زميلُه قبل عشرين ثانية.
             * ولو جُلبت وحدها لَبقيت مربّعاتُ شاشةٍ على حالها بينما الطلب
             * يُجهَّز كلُّه على شاشةٍ أخرى.
             */
            'checks' => $checks,
        ];
    }

    /**
     * «ابدأ التجهيز» و«جاهز» — والحارس هو نفسه حارس شاشة المبيعات.
     *
     * مصدرٌ واحد للانتقالات المسموحة (`OrderStatus`) لا حارسان: لو كُتب هنا
     * حارسٌ ثانٍ لَافترق عن أخيه عند أول تعديل، فأجاز أحدهما ما يمنعه الآخر
     * — والعامل يستطيع من لوحته ما لا يستطيعه صاحبُ المحلّ من شاشته.
     */
    /**
     * سندُ التسليم من اللوحة — الورقةُ التي تمشي مع الشحنة.
     *
     * ═══ العطب ═══
     *
     * اللوحةُ تنقل الطلبَ إلى «خرج للتوصيل» ولا تطبع شيئًا، ولا رابطَ واحدٌ
     * يخرج من بطاقتها. والورقةُ موجودةٌ وجاهزة — لكنّ بابَها الوحيد كان في
     * صفحة الطلب داخل «المبيعات».
     *
     * ومسارُ تلك الصفحة يُشتقّ منه قسمُ `orders`، فمن يجهّز يُردّ عنه بـ٤٠٣.
     * قِسناه: يفتح لوحتَه ٢٠٠، ويطبع السندَ ٤٠٣. فيطبعها صاحبُ المحلّ بيده
     * لكلّ طلب، أو يمنح المجهِّزَ «المبيعات» — فيفتح له الفواتيرَ
     * والإجماليّاتِ وأرباحَ المحلّ، وهي عينُ ما فُصل قسمُ التجهيز ليمنعه.
     *
     * ═══ ولمَ يتبع `preparation` لا `orders` ═══
     *
     * القسمُ يُشتقّ من اسم المسار، واسمُه هنا `admin.preparation.*` — فالبابُ
     * بابُ من يجهّز. وليس في الورقة ما يُخفى عنه: قالبُ `delivery` يُطفئ
     * الأسعار افتراضًا، وما فيها هو ما يراه على بطاقته أصلًا — الأصنافُ
     * والمستلِمُ وعنوانُه وموعدُه. وهو الذي يضعها في الصندوق.
     *
     * ═══ والحصرُ حصرُ اللوحة نفسِها ═══
     *
     * `base()` لا `Order::where(...)`: متجرُه، وفروعُه، وما لم يُغلق
     * بعدُ. فلا يطبع سندَ طلبٍ ليس على لوحته — ولا سندَ طلبٍ سُلّم وأُغلق.
     * و«خرج للتوصيل» ليست من `CLOSED`، فالورقةُ تبقى في متناوله بعد الضغطة.
     */
    public function deliveryNote(string $number)
    {
        $order = $this->base()->where('number', $number)->with('items')->firstOrFail();

        return DeliveryPaper::pdf($this->bid(), $order);
    }

    /** وسندُ التسليم على شريط طابعة الصندوق — بحصر اللوحة نفسِه (`base()`)، ولطلب الموقع وحده (`DeliveryPaper::stripPdf`) */
    public function deliveryNoteThermal(string $number)
    {
        $order = $this->base()->where('number', $number)->with('items')->firstOrFail();

        return DeliveryPaper::stripPdf($this->bid(), $order);
    }

    /**
     * إيصالُ الصندوق الحراريّ لطلبٍ على اللوحة — تفتحه «طباعة تلقائية عند
     * تأكيد طلب الموقع» حين يُؤكَّد من هنا.
     *
     * ═══ ولمَ بابٌ باسم اللوحة ═══
     *
     * القسمُ يُشتقّ من اسم المسار. وبابا الإيصال القائمان `orders.receipt`
     * و`pos.receipt.pdf` — فمن خُصّص له «لوحة التجهيز» وحدها يؤكّد الطلبَ
     * ثمّ تُفتح له نافذةٌ تردّ ٤٠٣. وهذا البابُ لا يمنحه «الطلبات» ولا
     * «نقطة البيع»: يفتح ورقةً واحدة لطلبٍ على لوحته، ولا يفتح غيرها.
     *
     * ═══ والورقةُ ورقتُهما ═══
     *
     * الرسمُ كلُّه في `PdfController::orderThermal` — القالبُ نفسُه،
     * و`DocumentRenderer` نفسُه، وعرضُ طابعة الصندوق (٥٨ أو ٨٠). لا نسخةَ
     * هنا تفترق عنها يوم يُضاف إلى الإيصال سطر.
     *
     * والحصرُ حصرُ اللوحة (`base()`) قبلها: متجرُه، وفروعُه، وما لم
     * يُغلق — كسند التسليم أعلاه.
     */
    public function receipt(string $number)
    {
        $this->base()->where('number', $number)->firstOrFail();

        return app(PdfController::class)->orderThermal($number);
    }

    /**
     * «ورقة تجهيز داخلية» لطلبٍ على اللوحة — بحصر اللوحة نفسِه (`base()`).
     *
     * تقرأ العلاماتِ ولا تكتبها، ولا تنقل حالًا، ولا تُكتب في طابور الصندوق.
     * والحمولةُ بلا مال (`PrepSheet::forOrder`).
     */
    public function sheet(string $number)
    {
        $order = $this->base()->where('number', $number)
            ->with(['items.addons', 'items.components', 'items.product', 'customer'])->firstOrFail();

        return PrepSheet::pdf(
            $this->bid(),
            PrepSheet::forOrder($order, PrepChecklist::of($order)),
            'prep-'.$order->number,
            (int) $order->id,
            'order',
        );
    }

    /**
     * وضعُ علامةِ تجهيزٍ أو رفعُها — ولا شيء سواها.
     *
     * ═══ ما لا تفعله هذه الدالّة ═══
     *
     * لا تخصم من رفّ، ولا تكتب قيدًا، ولا تنقل حالَ الطلب. المربّعُ يقول
     * «جمعتُه» ولا يقول «جاهز» — ومن يؤشّر الأخير يضغط الزرّ بنفسه. وخلطُ
     * الاثنين يعني طلبًا يقفز إلى «جاهز» لأنّ موظّفًا أشّر آخرَ بندٍ وهو لم
     * يغلّفه بعد.
     *
     * ═══ وحارسان لا واحد ═══
     *
     * الطلبُ من `base()`: متجرُه وفروعُه وما لم يُغلق. والمفتاحُ من الطلب نفسِه
     * (`PrepChecklist::allows`) — فلا يُؤشَّر بندُ طلبٍ آخر برقمٍ يُبدَّل في
     * الطلب، ولا مفتاحٌ مخترَعٌ يُكتب في الجدول فيتراكم ما لا يُعرض.
     */
    public function check(Request $request, string $number)
    {
        $data = $request->validate([
            'key' => ['required', 'string', 'max:64'],
            'checked' => ['required', 'boolean'],
        ]);

        $order = $this->base()->where('number', $number)->with('items.addons')->firstOrFail();

        if (! PrepChecklist::allows($order, $data['key'])) {
            return back()->with('toast', [
                'msg' => __('هذا البند ليس من هذا الطلب.'),
                'type' => 'danger',
            ])->withErrors(['key' => __('هذا البند ليس من هذا الطلب.')]);
        }

        PrepChecklist::set($order, $data['key'], (bool) $data['checked']);

        /*
         * ولا `toast` للنجاح ولا سطرٌ في سجلّ النشاط.
         *
         * المربّعُ يُؤشَّر عشرين مرّةً في الطلب الواحد. فتنبيهٌ لكلّ ضغطة يُغرق
         * الشاشة، وسطرٌ لكلّ ضغطة يدفن في السجلّ ما يُراقَب حقًّا — حذفُ فاتورةٍ
         * وتغييرُ حال. ومن وضع العلامة ومتى محفوظان في الصفّ نفسِه ويُعرضان
         * بجانبها، وهو الموضع الذي يُسأل فيه عنهما.
         */
        return back();
    }

    /**
     * خطُّ الطلب الزمنيّ — من سجلّ النشاط القائم لا من سجلٍّ ثانٍ.
     *
     * ═══ ولمَ لا جدولَ جديد ═══
     *
     * الشاشتان اللتان تنقلان الحال — `PreparationController::move` وصفحةُ
     * الطلب — تكتبان في `activity_logs` بالفعل: الفعلُ `status`، والموضوعُ
     * `order` بمعرّفه، ومن فعلها ومتى. فجدولٌ ثانٍ يعني حقيقتين لحدثٍ واحد،
     * إحداهما تُكتب والأخرى تُنسى.
     *
     * ═══ ولا يُخترع ما لم يُسجَّل ═══
     *
     * طلباتٌ نُقلت قبل أن يُكتب هذا السجلّ لا خطَّ لها — فيُقال ذلك ولا يُملأ
     * الفراغ بتخمينٍ من `updated_at`. وختمٌ واحدٌ على الصفّ لا يقول متى بُدئ
     * التجهيز ولا من بدأه.
     *
     * ═══ وطلبُ الجار لا يُقرأ ═══
     *
     * الطلبُ من `base()` أوّلًا، ثمّ السجلّ بمتجره ومعرّفه. ولا يكفي أحدهما:
     * رقمُ طلبٍ من متجرٍ آخر يُردّ بـ٤٠٤ قبل أن يُقرأ سطرٌ واحد.
     */
    public function timeline(string $number)
    {
        $order = $this->base()->where('number', $number)->firstOrFail();

        $rows = ActivityLog::where('business_id', $this->bid())
            ->where('subject_type', 'order')
            ->where('subject_id', $order->id)
            ->where('action', 'status')
            ->orderBy('created_at')
            ->limit(50)
            ->get(['description', 'user_name', 'created_at']);

        return response()->json([
            'events' => $rows->map(fn ($r) => [
                'text' => $r->description,
                'by' => $r->user_name,
                'at' => optional($r->created_at)->format('Y-m-d H:i'),
            ])->values()->all(),
        ]);
    }

    /**
     * حالاتٌ لا تخصّ نوعَ الطلب — فلا تُعرض له على اللوحة.
     *
     * طلبُ الاستلام لا يخرج للتوصيل ولا يُسلَّم بسائق، وطلبُ التوصيل لا
     * «يُستلم من المحل». وكانت أزرارُ «جاهز» واحدةً للنوعين، فيضغط من يجهّز
     * «خرج للتوصيل» لطلبٍ ينتظر صاحبُه في المحل. وما لا نوعَ له يبقى كما كان.
     */
    private const NOT_FOR = [
        FlowerOrder::PICKUP => [OrderStatus::OUT_FOR_DELIVERY, OrderStatus::DELIVERED, OrderStatus::DELIVERY_FAILED],
        FlowerOrder::DELIVERY => [OrderStatus::PICKED_UP],
    ];

    /**
     * ما يُسأل عنه ساعةَ إلغاء بطاقة — حالُ قطع البوتيك (`BoutiqueReturns::cancelQuestion`).
     * يُطلب عند الضغط لا يُحمل في كلّ بطاقة، وبنطاق البطاقات نفسِه.
     */
    public function cancelQuestion(string $number)
    {
        abort_unless(auth()->user()?->may(Permissions::PREPARATION_CANCEL), 403);
        $order = $this->scope()->orders()->toPrepare()->where('number', $number)->firstOrFail();

        return response()->json(BoutiqueReturns::cancelQuestion($order, auth()->user()));
    }

    /** أزرارُ الحال على اللوحة: الانتقالاتُ المسموحة، بلا ما لا يناسب النوع، وبلا الإلغاء لمن لا يملكه */
    private static function nextOnBoard(Order $o, bool $mayCancel): array
    {
        $hidden = self::NOT_FOR[$o->fulfillment_type] ?? [];

        if (! $mayCancel) {
            $hidden[] = OrderStatus::CANCELLED;
        }

        return array_values(array_diff(OrderStatus::nextFrom($o->status), $hidden));
    }

    /** سببُ ردّ الانتقال من اللوحة — أو null إن جاز */
    private static function refusedOnBoard(Order $o, string $to): ?string
    {
        if ($to === OrderStatus::CANCELLED && ! auth()->user()?->may(Permissions::PREPARATION_CANCEL)) {
            return __('لا تملك صلاحيّة إلغاء الطلب من لوحة التجهيز.');
        }

        if (in_array($to, self::NOT_FOR[$o->fulfillment_type] ?? [], true)) {
            return $o->fulfillment_type === FlowerOrder::PICKUP
                ? __('«:status» لا تناسب طلب استلامٍ من المحل.', ['status' => $to])
                : __('«:status» لا تناسب طلب توصيل.', ['status' => $to]);
        }

        return null;
    }

    public function move(Request $request, string $number)
    {
        $data = $request->validate([
            'status' => ['required', 'string', Rule::in(OrderStatus::ALL)],
            // وحالُ قطع البوتيك عند الإلغاء — بقواعد شاشة الطلب نفسِها (`OrderTransition::boutiqueAnswerRules`)
            ...OrderTransition::boutiqueAnswerRules(),
        ]);

        // بنطاق البطاقات نفسِه، ومغلقُها معها: طلبٌ سُلّم قبل لحظةٍ يُردّ نقلُه برسالته لا بـ٤٠٤
        $order = $this->scope()->orders()->toPrepare()->where('number', $number)->firstOrFail();

        /*
         * و«من» تُقرأ مقفلةً داخل النقل لا هنا.
         *
         * بطاقةُ من يضغط قد تكون قديمةً بعشرين ثانية — وهي مدّةُ الاستطلاع.
         * فلو كُتبت الحالُ من نسختنا لَقال السطرُ «من «جديد»» لطلبٍ تحرّك من
         * «قيد التجهيز» بيد زميلٍ سبقنا. انظر
         * `ALineSaysWhereTheOrderReallyStoodTest`.
         */
        $from = null;

        /*
         * وما لا تعرضه اللوحةُ زرًّا لا يُقبل منها طلبًا.
         *
         * الإلغاءُ لمن مُنح `preparation.cancel`، والحالُ تناسب نوعَ الطلب —
         * والزرُّ يغيب في البطاقة، والبابُ يردّ هنا: الطلبُ قد يصل من غير الزرّ.
         */
        if ($refusal = self::refusedOnBoard($order, $data['status'])) {
            return back()
                ->with('toast', ['msg' => $refusal, 'type' => 'danger'])
                ->withErrors(['status' => $refusal]);
        }

        [$pieces, $lines] = OrderTransition::boutiqueAnswers($data);
        if ($error = OrderTransition::apply($order, $data['status'], $from, $pieces, $lines)) {
            /*
             * والرفض يُرى — واللوحة لا تعرض إلّا `flash.toast`.
             *
             * `withErrors` وحدها كانت تجعل الضغطة لا تفعل شيئًا ولا تقول
             * شيئًا: طلبٌ ألغاه صاحب المحلّ قبل لحظة يبقى على شاشة العامل،
             * فيضغط «جاهز» فلا يتحرّك ولا يُخبَر لماذا.
             */
            return back()
                ->with('toast', ['msg' => $error, 'type' => 'danger'])
                ->withErrors(['status' => $error]);
        }

        Activity::log('status', 'التجهيز: نقل الطلب '.$order->number.' من «'.$from.'» إلى «'.$data['status'].'»', [
            'subject_id' => $order->id,
            'subject_type' => 'order',
        ]);

        // والبابُ الثاني يُومِض كالأوّل — انظر WebsiteConfirmPrint
        return back()->with([
            'toast' => [
                'msg' => __('حالة الطلب: :status', ['status' => $data['status']]),
                'type' => 'success',
            ],
        ] + WebsiteConfirmPrint::flash($order, $from, $data['status']));
    }

    /* ═══════════════════════ مهامُّ فواتير العملاء ═══════════════════════ */

    /**
     * بطاقاتُ مهامّ الفواتير — بمعرّفاتها في نافذة اللوحة.
     *
     * والاستعلاماتُ ثابتةٌ مهما كثرت: الفاتورةُ وبنودُها وعميلُها وفرعُها
     * محمَّلةٌ معًا، وباقيها محسوبٌ في الاستعلام نفسِه، وآخرُ ورقةٍ لكلّ مهمّة
     * في استعلامٍ واحد.
     *
     * @param  list<int>  $ids
     * @return array<int, array<string, mixed>>
     */
    private function invoiceCards(array $ids): array
    {
        $tasks = CustomerInvoicePreparation::where('business_id', $this->bid())->whereKey($ids)->with([
            'invoice' => fn ($i) => $i->select('customer_invoices.*')
                ->selectRaw(CustomerInvoice::outstandingSql().' as board_outstanding')
                ->with(['items', 'customer:id,phone']),
            'branch:id,name',
        ])->get();

        // وما انقضت مهلةُ حجزه يُعرض «لم يؤكَّد» بأزراره، لا «يطبعها الصندوق الآن» أبدًا
        PrintJobs::expireClaims((int) $this->bid());

        $jobs = PrintJob::where('business_id', $this->bid())
            ->where('subject_type', 'customer_invoice_preparation')
            ->whereIn('subject_id', $ids)
            ->orderBy('id')->get()->keyBy('subject_id');

        // ويُسأل مرّةً للوحة كلّها — لا مرّةً لكلّ بطاقة
        $mayEdit = $this->mayEditDetails();

        return $tasks->filter(fn (CustomerInvoicePreparation $p) => $p->invoice !== null)
            ->mapWithKeys(fn (CustomerInvoicePreparation $p) => [(int) $p->id => $this->invoiceCard($p, $jobs->get($p->id), $mayEdit)])
            ->all();
    }

    /**
     * نافذةٌ من اللوحة — معرّفاتُ بطاقاتها من الجدولين وموضعُ كلٍّ منها.
     *
     * ═══ ولمَ معرّفاتٌ أوّلًا ═══
     *
     * جدولان يُرتَّبان بموعدٍ واحد، والنافذةُ الثانيةُ تحتاج ما قبلها من
     * الجدولين ليُعرف أين تبدأ. فتُقرأ المعرّفاتُ وحدها — عمودان — ثمّ تُحمَّل
     * بطاقاتُ النافذة بنودًا وصورًا، لا بطاقاتُ ما قبلها.
     *
     * ═══ والترتيبُ لا يتأرجح ═══
     *
     * بالموعد، ومن لا موعدَ له بساعة وصوله: `orderBy('scheduled_for')` وحدَها
     * تُرتّب الفراغَ بما يقوله المحرّك — PostgreSQL آخرًا وSQLite أوّلًا — فيقف
     * طلبُ الموقع بلا موعدٍ في ذيلٍ يقصّه السقف. ثمّ بالمعرّف: موعدان سواء
     * يقعان في نافذتين أو في واحدةٍ مرّتين إن لم يُحسم بينهما.
     *
     * @return array{0: list<int>, 1: list<int>, 2: array<string, int>}
     */
    private function boardPage($orders, $tasks, int $from, int $limit): array
    {
        $keys = [];
        $read = function ($q, string $kind, string $at) use (&$keys, $from, $limit) {
            $rows = (clone $q)->toBase()->select('id')->selectRaw($at.' as board_at')
                ->orderByRaw($at)->orderBy('id')->limit($from + $limit)->get();

            foreach ($rows as $r) {
                // نصٌّ من القاعدة في الجدولين (`Y-m-d H:i:s`) — يُقارن كما هو، والفراغُ آخرًا
                $keys[] = [$r->board_at !== null ? (string) $r->board_at : '~', $kind, (int) $r->id];
            }
        };

        $read($orders, 'o', 'coalesce(scheduled_for, ordered_at, created_at)');
        if ($tasks) {
            $read($tasks, 't', 'coalesce(scheduled_for, activated_at)');
        }

        sort($keys);
        $page = array_slice($keys, $from, $limit);

        $ids = ['o' => [], 't' => []];
        $place = [];
        foreach ($page as $i => [, $kind, $id]) {
            $ids[$kind][] = $id;
            $place[$kind.$id] = $i;
        }

        return [$ids['o'], $ids['t'], $place];
    }

    /**
     * بطاقةُ مهمّة فاتورة — بشكل بطاقة الطلب، ومعها ما يخصّها.
     *
     * «فاتورة عميل» مصدرًا، ورقمُ الفاتورة، والمستلِمُ والموعد، والبنودُ من
     * الفاتورة بكميّاتها، وحالُ السداد كما يُقرأ الآن ومن أين ثبت. ولا تكلفةَ
     * ولا ربحَ ولا «مجموع فرعي»: من يجهّز يرى ما يُحصَّل، لا ما كلّف.
     */
    private function invoiceCard(CustomerInvoicePreparation $p, ?PrintJob $job, bool $mayEdit = false): array
    {
        $invoice = $p->invoice;
        $paid = $invoice->status === CustomerInvoice::ISSUED && (float) $invoice->board_outstanding <= 0.0005;
        $at = $p->scheduled_for;

        return [
            'key' => 'customer-invoice:'.$p->id,
            'kind' => 'invoice',
            'prep_id' => $p->id,
            'source_label' => __('فاتورة عميل'),
            'number' => (string) $invoice->number,
            'status' => $p->status,
            'channel' => 'customer_invoice',
            // سندُ تسليمها شريطٌ حراريٌّ دائمًا — ويُطبع بيدٍ وحدها
            'delivery_paper' => 'thermal',
            'customer' => $invoice->customer_name,
            'customer_phone' => $invoice->customer?->phone,
            'total' => round((float) $invoice->total, 3),
            'payment_status' => $paid ? __('مدفوعة') : __($invoice->paymentState()),
            'payment_method' => null,
            // ثبت السدادُ بماذا — لا يُقال «مدفوعة» عن فاتورةٍ أُلغيت دفعتُها بعد الظهور
            'payment_verified' => $paid,
            'payment_source' => match ($p->activation_source) {
                CustomerInvoicePreparations::FROM_PAYMOB, CustomerInvoicePreparations::FROM_RECONCILE => __('عبر رابط الدفع'),
                CustomerInvoicePreparations::FROM_PAYMENT => __('بتحصيل مسجَّل'),
                CustomerInvoicePreparations::FROM_HAND => __('أرسلها موظف بعد السداد'),
                default => null,
            },
            'fulfillment' => $p->fulfillment_type,
            'scheduled_for' => optional($at)->format('Y-m-d H:i'),
            'scheduled' => $at ? [
                'date' => $at->format('Y-m-d'),
                'time' => $at->format('H:i'),
                'day' => match (true) {
                    $at->isToday() => 'today',
                    $at->isTomorrow() => 'tomorrow',
                    $at->isYesterday() => 'yesterday',
                    default => null,
                },
                'minutes_left' => (int) round(now()->diffInMinutes($at)),
            ] : null,
            'overdue' => $at && $at->isPast(),
            'recipient' => $p->recipient_name,
            'recipient_phone' => $p->recipient_phone,
            'address' => $p->delivery_address,
            'is_gift' => (bool) $p->is_gift,
            'location_label' => null,
            'occasion' => $p->occasion_type === 'other' && filled($p->occasion_text)
                ? __('أخرى').': '.$p->occasion_text
                : FlowerOrder::occasionLabel($p->occasion_type),
            'card_message' => $p->card_message,
            'card_align' => null,
            'card_file' => null,
            'card_file_name' => null,
            'sender' => $p->sender_name,
            'hide_sender' => (bool) $p->hide_sender,
            'delivery_notes' => $p->delivery_notes,
            'internal_notes' => $p->internal_notes,
            'order_notes' => $invoice->notes,
            'branch' => $p->branch?->name,
            'items' => $invoice->items->map(fn ($line) => [
                'id' => $line->id,
                'name' => (string) $line->description,
                'qty' => (float) $line->quantity,
                'price' => round((float) $line->unit_price, 3),
                'total' => round((float) $line->line_total, 3),
                'note' => null,
                'card_line' => false,
                'image' => null,
                'addons' => [],
                'components' => [],
                'custom' => null,
            ])->values()->all(),
            'next' => CustomerInvoicePreparations::next($p),
            // ما يملأ نموذجَ «تعديل تفاصيل التسليم» — لمن يملكه وحده
            'details' => $mayEdit ? CustomerInvoicePreparations::formData($p) : null,
            // قائمةُ التحقّق لبنود الطلبات وحدها — مهمّةُ الفاتورة بلا علاماتٍ مخزَّنة
            'checks' => [],
            // حالُ ورقة الصندوق وما يجوز فيها — من الخادم وحده (`PrintJobs::card`)
            'print' => PrintJobs::card($job),
        ];
    }

    /** مهمّةُ فاتورةٍ في اللوحة — في متجره وفروعه، ظهرت ولم تُغلق */
    private function invoiceTask(int $id): CustomerInvoicePreparation
    {
        abort_unless($this->invoicesOn(), 404);

        return $this->invoiceBase()->whereKey($id)->with('invoice.items')->firstOrFail();
    }

    /**
     * ينقل مهمّةَ الفاتورة — بانتقالاتها المسموحة وحدها، وتحت قفل.
     *
     * ولا يمسّ الفاتورةَ ولا تحصيلَها ولا دفترًا ولا مخزونًا: التسليمُ حدثٌ
     * على الطاولة. انظر `CustomerInvoicePreparations::move`.
     */
    public function invoiceMove(Request $request, int $id)
    {
        abort_unless($this->invoicesOn(), 404);

        $data = $request->validate([
            'status' => ['required', 'string', Rule::in(OrderStatus::ALL)],
        ]);

        $from = null;
        if ($error = CustomerInvoicePreparations::move($this->bid(), $id, $this->scope(), $data['status'], $from)) {
            return back()
                ->with('toast', ['msg' => $error, 'type' => 'danger'])
                ->withErrors(['status' => $error]);
        }

        $number = CustomerInvoicePreparation::whereKey($id)->with('invoice:id,number')->first()?->invoice?->number;

        Activity::log('status', 'التجهيز: نقل مهمّة الفاتورة '.$number.' من «'.$from.'» إلى «'.$data['status'].'»', [
            'subject_id' => $id,
            'subject_type' => 'customer_invoice_preparation',
        ]);

        return back()->with('toast', [
            'msg' => __('حالة المهمّة: :status', ['status' => $data['status']]),
            'type' => 'success',
        ]);
    }

    /**
     * «تعديل تفاصيل التسليم» من اللوحة — الموعدُ والمستلِمُ والعنوانُ والفرعُ والبطاقة.
     *
     * ═══ من يعدّل وماذا ═══
     *
     * من يملك `customerInvoice.preparation.edit` باسمه (والمسارُ يسأله قبل
     * هذا: `may:`)، لمهمّةٍ ظهرت في لوحة متجره وفرعه ولم تُسلَّم — ولو سُدّدت
     * عبر Paymob. والكتابةُ بابُ صفحة الفاتورة نفسُه (`CustomerInvoicePreparations::save`):
     * حقولُ التجهيز وحدها، فلا بندَ ولا سعرَ ولا ضريبةَ ولا تحصيلَ يمرّ منه ولو أُرسل.
     *
     * ═══ والفرع ═══
     *
     * لا تُنقل المهمّةُ من فرعٍ ولا إليه إلّا ممّن يعمل فيه (`User::worksAt`) —
     * كما لا تُنقل فاتورةٌ بين فرعين إلّا ممّن يعمل فيهما.
     */
    public function invoiceDetails(Request $request, int $id)
    {
        abort_unless($this->invoicesOn(), 404);
        $user = auth()->user();

        // ظهرت في لوحة متجره وفروعه — والمسلَّمةُ تُردّ بسببها تحت القفل لا بـ٤٠٤
        $prep = $this->scope()->apply(
            CustomerInvoicePreparation::where('business_id', $this->bid())->whereNotNull('activated_at')
        )->whereKey($id)->with('invoice')->firstOrFail();

        $request->merge(['preparation' => array_merge((array) $request->input('preparation'), ['enabled' => true])]);
        $data = $request->validate(
            CustomerInvoicePreparations::rules($this->bid()),
            [],
            CustomerInvoicePreparations::attributes(),
        )['preparation'] ?? [];

        foreach (array_unique(array_filter([(int) $prep->branch_id, (int) $data['branch_id']])) as $branch) {
            if (! $user->worksAt($branch)) {
                throw ValidationException::withMessages([
                    'preparation.branch_id' => __('لست مُسنَدًا إلى هذا الفرع — لا تُنقل المهمّة إليه ولا منه إلّا ممّن يعمل فيه.'),
                ]);
            }
        }

        $effect = null;
        CustomerInvoicePreparations::save($prep->invoice, $data, (int) $user->id, $effect);

        return back()->with('toast', match (true) {
            $effect['changed'] === [] => ['msg' => __('لم يتغيّر شيء في بيانات التسليم.'), 'type' => 'info'],
            $effect['reprinted'] => ['msg' => __('حُفظت بيانات التسليم — وكُتبت ورقة داخلية جديدة لطابور الصندوق، فالمطبوعة قبل التعديل لم تعد صحيحة.'), 'type' => 'success'],
            default => ['msg' => __('حُفظت بيانات التسليم: :what', ['what' => implode('، ', $effect['changed'])]), 'type' => 'success'],
        });
    }

    /** سندُ التسليم شريطًا حراريًّا — بيدٍ وحدها، وبحمولةٍ آمنةٍ للمستلِم */
    public function invoiceDeliveryNote(int $id)
    {
        $prep = $this->invoiceTask($id);

        return CustomerInvoicePreparations::deliveryPdf($prep, $prep->invoice);
    }

    /** «فاتورة عميل — نسخة داخلية» — إعادةُ طباعتها بيدٍ من اللوحة */
    public function invoiceInternal(int $id)
    {
        $prep = $this->invoiceTask($id);

        return CustomerInvoicePreparations::internalPdf($prep, $prep->invoice);
    }

    /** «ورقة تجهيز داخلية» لمهمّة فاتورة — بحصر مهامّ اللوحة (`invoiceTask`)، بلا مال */
    public function invoiceSheet(int $id)
    {
        $prep = $this->invoiceTask($id);

        return PrepSheet::pdf(
            $this->bid(),
            PrepSheet::forInvoiceTask($prep->loadMissing('branch'), $prep->invoice),
            'prep-'.$prep->invoice->number,
            (int) $prep->id,
            'customer_invoice_preparation',
        );
    }

    /** سجلُّ المهمّة — ظهورُها وانتقالاتُها، كسجلّ الطلب */
    public function invoiceTimeline(int $id)
    {
        $prep = $this->invoiceTask($id);

        $rows = ActivityLog::where('business_id', $this->bid())
            ->where('subject_type', 'customer_invoice_preparation')
            ->where('subject_id', $prep->id)
            // وتعديلُ بيانات التسليم معها — من غيّر الموعدَ أو العنوانَ ومتى
            ->whereIn('action', ['status', 'created', 'updated'])
            // والمعرّفُ بعد الوقت: خطوتان في الثانية نفسِها تُقرآن بترتيب وقوعهما
            ->orderBy('created_at')
            ->orderBy('id')
            ->limit(50)
            ->get(['description', 'user_name', 'created_at']);

        return response()->json([
            'events' => $rows->map(fn ($r) => [
                'text' => $r->description,
                'by' => $r->user_name,
                'at' => optional($r->created_at)->format('Y-m-d H:i'),
            ])->values()->all(),
        ]);
    }

    /**
     * يُعيد ورقةَ الصندوق إلى الطابور — بعد أن نظر من يجهّز في الطابعة.
     *
     * ما فشل، أو فُتح حوارُه ولم يُؤكَّد، أو أُلغي. ولا تُعاد ورقةٌ يطبعها
     * صندوقٌ الآن، ولا ورقةٌ ثبت خروجُها (`PrintJobs::requeue`). والسجلُّ
     * يُكتب هناك، باسم من أعادها.
     */
    public function invoiceRequeue(int $id)
    {
        $prep = $this->invoiceTask($id);
        $job = PrintJobs::forPreparation($prep);

        if (! $job || ! PrintJobs::requeue($job, (int) auth()->id())) {
            return back()->with('toast', ['msg' => __('الورقة تُطبع الآن أو خرجت أو لم تُكتب بعد — لا تُعاد.'), 'type' => 'danger']);
        }

        return back()->with('toast', ['msg' => __('أُعيدت الورقة إلى طابور الصندوق'), 'type' => 'success']);
    }

    /**
     * «خرجت الورقة» من اللوحة — فلا يطبعها الصندوقُ بعدُ.
     *
     * لمن طبعها بيده من زرّ «طباعة الفاتورة الداخلية»، أو رآها خرجت بعد
     * حوارٍ لم يُؤكَّد أو فشلٍ لا يُعرف. ولا لورقةٍ يحجزها صندوقٌ الآن: الشرطُ
     * في الكتابة نفسِها (`PrintJobs::confirmPrinted`).
     */
    public function invoicePrintConfirm(int $id)
    {
        $prep = $this->invoiceTask($id);
        $job = PrintJobs::forPreparation($prep);

        if (! $job || ! PrintJobs::confirmPrinted($job, (int) auth()->id())) {
            return back()->with('toast', ['msg' => __('الورقة تُطبع الآن أو خرجت أو لم تُكتب بعد.'), 'type' => 'danger']);
        }

        return back()->with('toast', ['msg' => __('سُجّل خروج الورقة — لن تُطبع على الصندوق'), 'type' => 'success']);
    }
}
