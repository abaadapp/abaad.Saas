<?php

namespace App\Http\Controllers\Admin\Inventory;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\StockAdjustment;
use App\Support\Activity;
use App\Support\Demo;
use App\Support\Ledger;
use App\Support\Pagination;
use App\Support\Refusal;
use App\Support\ReportingPeriod;
use App\Support\Search;
use App\Support\Sort;
use App\Support\StockLosses;
use App\Support\Waste;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

/**
 * تعديلات المخزون — تلفٌ وفقدٌ وتصحيحُ عدّ.
 *
 * التعديل ليس تصحيحًا للرقم وحده: قطعةٌ تلفت مالٌ ضاع، فتنقص من المخزون
 * وتُقيَّد خسارةً في الدفتر. والاكتفاء بتنقيص العدد يُبقي قيمة المخزون في
 * الميزانية كما كانت — فيظهر المتجر أغنى ممّا هو بقيمة كلّ ما تلف عنده.
 *
 * والتكلفة تُنسخ لحظةَ التعديل: تكلفة المنتج متوسّطٌ يتحرّك مع كل شراء،
 * فقراءتها اليوم عن تلفٍ وقع قبل سنة تُعطي رقمًا لم يقع.
 */
class StockAdjustmentController extends Controller
{
    /** ما يُرتَّب في تعديلات المخزون */
    private const SORTS = [
        'number' => 'number',
        'reason' => 'reason',
        'delta' => 'quantity_delta',
        'date' => 'adjusted_at',
    ];

    private function bid(): int
    {
        return auth()->user()->business_id ?? Demo::bid();
    }

    public function index(Request $request): Response
    {
        $bid = $this->bid();
        Ledger::ensureSystemAccounts($bid);
        // «كل الفترات» افتراضًا كما كانت البطاقات «منذ البداية»؛ والجدولُ والبطاقاتُ للفترة نفسِها
        $period = ReportingPeriod::fromQuery($request->query(), 'all');

        $q = StockAdjustment::where('business_id', $bid)->with(['product', 'creator', 'branch']);
        $period->bound($q, 'adjusted_at');

        if ($s = Search::term($request)) {
            $like = Search::like();
            $q->where(fn ($w) => $w->where('number', $like, "%{$s}%")
                ->orWhere('notes', $like, "%{$s}%")
                ->orWhereHas('product', fn ($p) => $p->where('name', $like, "%{$s}%")));
        }
        if ($reason = $request->query('reason')) {
            $q->where('reason', $reason);
        }

        Sort::apply($q, $request, self::SORTS, fn ($w) => $w->orderByDesc('adjusted_at')->orderByDesc('id'));

        $adjustments = $q->paginate(Pagination::perPage($request, 20))->withQueryString();

        $all = $period->bound(StockAdjustment::where('business_id', $bid), 'adjusted_at')->get();

        // مرّةً واحدة قبل الخريطة: `books` تُحمّل كلّ صفوف الفروع وكلّ منتجات
        // النشاط في كلّ نداء — ومناداتُها لكلّ صنفٍ قراءةٌ كاملةٌ للجدولين
        $books = BranchStock::books($bid);

        return Inertia::render('Admin/Inventory/Adjustments', [
            'adjustments' => collect($adjustments->items())->map(fn ($a) => [
                'id' => $a->id,
                'number' => $a->number,
                // والصنفُ بلغة الشاشة — والقيدُ نفسُه لا يتغيّر
                'product' => $a->product ? \App\Support\Demo::ln($a->product->name, $a->product->name_en) : '—',
                'sku' => $a->product?->sku,
                'branch' => $a->branch?->name,
                'delta' => (float) $a->quantity_delta,
                'cost' => (float) $a->cost_at_time,
                'value' => $a->valueImpact(),
                'reason' => $a->reason,
                'notes' => $a->notes,
                'author' => $a->creator?->name,
                'at' => optional($a->adjusted_at)->format('Y-m-d'),
            ])->all(),
            'pagination' => Pagination::meta($adjustments),
            'filters' => $request->only('q', 'reason')
                + Sort::params($request, self::SORTS) + $period->params(),
            'period' => $period->screen($bid),
            'sorts' => Sort::keys(self::SORTS),
            'reasons' => StockAdjustment::REASONS,
            // التعديل يقع على فرعٍ بعينه، فالنموذج يلزمه اختياره — والفرع
            // الحاليّ في الجلسة قيمةٌ ابتدائية لا أكثر
            'branches' => Branch::where('business_id', $bid)->orderBy('id')->get(['id', 'name'])->all(),
            'currentBranchId' => Demo::currentBranchId(),
            /*
             * ورصيدُ كلّ فرعٍ يُرسَل مع الصنف — لا إجماليُّ الشركة وحدَه.
             *
             * كانت الشاشة تقول «المتوفّر: ٣٢» وتحسب عليه حدَّ الخصم،
             * والكتابةُ تقع على **فرعٍ بعينه**. قِستُها: باقةٌ رصيدُها كلُّه
             * في الرئيسيّ وصفرٌ في صلالة — تُختار صلالة فتقول الشاشةُ
             * «المتوفّر: ٣٢» وتُقدّر الخسارةَ بثلاثين ريالًا وتفتح زرَّ
             * التسجيل، فيُرسَل الطلبُ ويردّه الخادمُ «رصيد فرع صلالة من هذا
             * الصنف 0 فقط».
             *
             * وهو عطبُ الخادم نفسُه الذي أُصلح في `store` — «الحارسُ يقيس
             * إجماليّ الشركة والكتابةُ تقع على فرعٍ بعينه» — وبقي على
             * الشاشة. ورقمٌ في وجه التاجر يخالف ما سيفعله الخادم أسوأ من لا
             * رقم: عليه يقرّر كم يُتلف.
             *
             * والقاعدةُ قاعدةُ `books`: صنفٌ لم يُوزَّع رصيدُه كلُّه في الفرع
             * الأوّل — وهي التي يطبّقها `ensureAllocated` عند أوّل حركة،
             * وشاشةُ الجرد قبلها.
             */
            'products' => Product::where('business_id', $bid)->orderBy('name')
                ->get(['id', 'name', 'sku', 'quantity', 'cost'])
                ->map(fn ($p) => [
                    'value' => $p->id,
                    'label' => $p->sku ? $p->name.' — '.$p->sku : $p->name,
                    'quantity' => (int) $p->quantity,
                    'stock' => $books[$p->id] ?? [],
                    'cost' => (float) $p->cost,
                ])->all(),
            'summary' => [
                'count' => $all->count(),
                // الخسارة موجبةٌ في العرض: «خسرتَ ٤٠» أوضح من «‏−٤٠»
                'loss' => round(abs($all->where('quantity_delta', '<', 0)->sum(fn ($a) => $a->valueImpact())), 3),
                'gain' => round($all->where('quantity_delta', '>', 0)->sum(fn ($a) => $a->valueImpact()), 3),
            ],
            'today' => now()->format('Y-m-d'),
        ]);
    }

    public function store(Request $request)
    {
        $bid = $this->bid();

        $data = $request->validate([
            /*
             * الفرع صريحٌ لا مأخوذٌ من الجلسة.
             *
             * كان يُقرأ من `Demo::currentBranchId()`، وهي تُرجع null في وضع
             * «كل الفروع» — وهو وضع الجلسة الافتراضيّ. فالتعديل كان يزيد
             * إجماليّ الشركة ولا يمسّ رصيد فرعٍ واحد، فينكسر الثابت «مجموع
             * الفروع = كمية المنتج» بلا خطأ ولا أثرٍ في أيّ تقرير.
             *
             * والجرد — وهو العملية الشقيقة — يطلب الفرع صراحةً منذ البداية.
             */
            'branch_id' => ['required', 'integer'],
            'product_id' => ['required', Rule::exists('products', 'id')->where('business_id', $bid)],
            /*
             * عددٌ صحيح لا كسر.
             *
             * `products.quantity` و`branch_stocks.quantity` عمودان صحيحان،
             * فنصفُ قطعةٍ لا موضع لها فيهما. وقبولُها ثمّ قصُّها إلى صفرٍ
             * بصمتٍ أسوأ من ردّها: من كتب «٢٫٥» يُنتظر أن يتحرّك المخزون
             * بشيء، فلا يتحرّك — ولا يُقال له لماذا.
             */
            'quantity_delta' => ['required', 'integer', 'not_in:0'],
            'reason' => ['required', Rule::in(StockAdjustment::REASONS)],
            'notes' => ['nullable', 'string', 'max:500'],
            'adjusted_at' => ['required', 'date'],
            // قطعةُ أمانةٍ يتحمّل المحلُّ فقدَها بنصّ الاتّفاق — يُقيَّد للبوتيك لا من المخزون (`StockLosses::consigned`)
            'shop_bears_loss' => ['sometimes', 'nullable', 'boolean'],
        ], [
            'quantity_delta.not_in' => __('تعديلٌ بصفرٍ لا يُغيّر شيئًا'),
            'quantity_delta.integer' => __('الكمية أعدادٌ صحيحة — لا كسور'),
            // النصّ نفسه الذي تستعمله حركة المخزون اليدوية — لا صياغةٌ ثانية
            // لنفس المعنى تُترجم مرّتين وتفترقان
            'branch_id.required' => __('يجب تحديد الفرع قبل أي إضافة أو تعديل على المخزون.'),
        ]);

        $branch = Branch::where('business_id', $bid)->find($data['branch_id']);
        if (! $branch) {
            return back()->withInput()->withErrors(['branch_id' => __('الفرع المحدد غير صالح.')]);
        }

        $product = Product::where('business_id', $bid)->findOrFail($data['product_id']);
        /*
         * رقمٌ واحد صحيح يتحرّك به كلُّ شيء: الكمية، ورصيد الفرع، وسجلّ
         * التعديل، وحركة المخزون، والقيد المالي.
         *
         * وسببُ الهالك ينقص المخزون دائمًا: كان النموذج يقبل «تلف ‎+٦» فيزيد
         * المخزون بحجّة أنّ بضاعةً تلفت — وهو ما لا معنى له في أيّ قراءة،
         * ويسمّم كلّ تقريرٍ يجمع الخسائر. والتصحيح في الخادم لا في الشاشة:
         * يكتب المستخدم «٦» كما ينطقها، ويجعلها الخادم ‎−٦، فلا يُطلب من أحدٍ
         * أن يتذكّر إشارةً.
         *
         * والصفوف القديمة لا تُمسّ — تُقرأ وتُبلَّغ في شاشة التحليلات.
         */
        $delta = (int) Waste::normalizeDelta($data['reason'], (int) $data['quantity_delta']);

        try {
            DB::transaction(function () use ($bid, $branch, $product, $delta, $data) {
                /*
                 * الرفُّ ثمّ المتجرُ قبل أوّل كتابة — ترتيبُ الأقفال المعتمد (`StockLedger::lockShelves`).
                 *
                 * حركةُ المخزون تمسك صفَّ المتجر بقفل مشاركة ثمّ يطلب القيدُ قفلَه كاملًا: تعديلان متزامنان
                 * يسقط أحدهما (40P01). ورقمُ `SA-` يُحسب تحت القفل: كان يُقرأ بلا قفل ولا فهرسٍ فريد، فتتكرّر الأرقام بصمت.
                 */
                \App\Support\StockLedger::lockShelves($bid, [(int) $product->id]);
                \App\Models\Business::whereKey($bid)->lockForUpdate()->first();

                /*
                 * ═══ والتكلفةُ والكمّيّةُ تُقرآن بعد القفل لا قبله ═══
                 *
                 * كانتا تُقرآن من الصنف الذي حُمّل قبل المعاملة. واعتمادُ استلامٍ يعيد تسعيرَ البطاقة
                 * بالمتوسّط المرجَّح ويزيد الكمّيّة تحت قفل الرفّ نفسِه (`GoodsReceipts::approve`): فاستلامٌ
                 * يقع بين القراءة والقفل يُمضي التعديلَ بالتكلفة القديمة — لقطةُ `cost_at_time` وقيدُ الفاقد
                 * ومصروفُه بقيمةٍ لا تطابق ما خرج من الرفّ، ويبقى في حساب المخزون فرقٌ حقيقيّ. و`lockShelves`
                 * يقفل الصفَّ ولا يُحدّث النموذج، فيُقرأ هنا من جديد (READ COMMITTED: يرى ما أودعه الاستلام).
                 * وهو نمطُ البيع نفسُه (`SaleLines::recost`). انظر `AnAdjustmentReadsItsCostUnderTheShelfLockTest`.
                 */
                $product = Product::where('business_id', $bid)->findOrFail($product->id);
                $cost = round((float) $product->cost, 3);
                $value = round(abs($delta) * $cost, 3);

                $adjustment = StockAdjustment::create([
                    'business_id' => $bid,
                    'branch_id' => $branch->id,
                    'product_id' => $product->id,
                    'number' => StockAdjustment::nextNumber($bid),
                    'quantity_delta' => $delta,
                    // تُنسخ لحظتها: المتوسّط يتحرّك مع كل شراء
                    'cost_at_time' => $cost,
                    'reason' => $data['reason'],
                    'notes' => $data['notes'] ?? null,
                    'created_by' => auth()->id(),
                    'adjusted_at' => $data['adjusted_at'],
                ]);

                /*
                 * التوزيع قبل التغيير لا بعده.
                 *
                 * `ensureAllocated` تُعطى الكمية التي تُنقل إلى الفرع الأوّل
                 * حين لا يكون للمنتج صفُّ فرعٍ بعد. وكانت تُنادى بعد
                 * `increment`، فتُعطى الكمية الجديدة: فمنتجٌ كميّته صفر —
                 * وكلّ نسخةٍ من زرّ «نسخ المنتج» كذلك — يُعدَّل بخمسة، فيصير
                 * الإجماليّ خمسة ويُنشأ له صفُّ فرعٍ بخمسة ثمّ تُضاف خمسةٌ
                 * أخرى: عشرةٌ في الفروع وخمسةٌ في الإجماليّ.
                 *
                 * وهو الترتيب نفسه في الاستلام والبيع وإشعار التسليم.
                 */
                BranchStock::ensureAllocated($bid, $product->id, (int) $product->quantity);

                /*
                 * ═══ ولا يُتلَف في فرعٍ ما ليس فيه ═══
                 *
                 * الكمية لا تنزل تحت الصفر — رصيدٌ سالب يُفسد كلّ ما يُبنى
                 * عليه: قيمةُ المخزون تصير سالبة، و«المنخفض» يمتلئ بأصنافٍ
                 * لا وجود لها، ونقطة البيع تبيع ما ليس عندها.
                 *
                 * وكان الحارسُ يقيس **إجماليّ الشركة** والكتابةُ تقع على
                 * **فرعٍ بعينه**. جرّبتُها: عشرٌ في مسقط وصفرٌ في صلالة، ثمّ
                 * «تلف ٨» على صلالة — فمرّت بلا رسالة، وصار رصيدُ صلالة
                 * **ناقصَ ثمانية**: بضاعةٌ تلفت في فرعٍ لم تدخله قطّ.
                 *
                 * والبابُ الشقيق — حركةُ المخزون اليدويّة — يقيس دفترَ الفرع
                 * منذ إصلاحه، بهذه الرسالة بحروفها. وبابان يحرسان الحدث نفسه
                 * بقاعدتين يفترقان يومًا — وقد افترقا.
                 *
                 * والقراءةُ داخل المعاملة بعد التوزيع: منتجٌ لم يُوزَّع بعدُ
                 * رصيدُه كلُّه في الفرع الأوّل، وهي قاعدةُ `books` نفسُها.
                 */
                /*
                 * ═══ والقياسُ والكتابةُ جملةٌ واحدة ═══
                 *
                 * كان الرصيد يُقرأ هنا ثمّ يُقارن ثمّ يُخصم في ثلاث جُمل.
                 * وتلفان يقعان معًا على رصيدٍ عشرة يقرآن «عشرة» كلاهما
                 * فيمرّان: قِستُها فوجدتُ **ناقصَ ستّة** في الفرع وفي
                 * الإجماليّ، وسطرَي تعديلٍ كلاهما ‎−٨، بلا رسالةٍ تُردّ بها
                 * الثانية. انظر `BranchStock::draw`.
                 *
                 * والرقمُ في الرسالة يُقرأ بعد الردّ لا قبله: من رُدّ يريد
                 * أن يعرف ما في الرفّ **الآن**، لا ما كان قبل خصم زميله.
                 */
                if (! BranchStock::draw($branch->id, $product->id, max(0, -$delta))) {
                    throw new RuntimeException(__('رصيد :branch من هذا الصنف :n فقط — لا يمكن صرف أكثر منه.', [
                        'branch' => $branch->name,
                        'n' => BranchStock::bookOf($bid, $product->id, $branch->id),
                    ]));
                }

                if ($delta > 0) {
                    BranchStock::adjust($bid, $branch->id, $product->id, $delta);
                }

                $product->increment('quantity', $delta);

                InventoryMovement::create([
                    'business_id' => $bid,
                    'branch_id' => $branch->id,
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'sku' => $product->sku,
                    'type' => $delta > 0 ? 'إضافة كمية' : 'خصم كمية',
                    'quantity' => ($delta > 0 ? '+' : '').$delta,
                    'employee_name' => auth()->user()->name,
                ]);

                /*
                 * الحدثُ يُكتب في الدفترين — والوصفةُ في `StockLosses`.
                 *
                 * كان هذا الباب يُرحّل إلى الأستاذ ولا يكتب صفَّ مصروف،
                 * والجردُ — وهو البابُ الشقيق — يكتب الصفَّ ولا يُرحّل. فخسارةُ
                 * التلف المسجَّلة هنا لا تُنقص الربح الذي يقرؤه التاجر أبدًا،
                 * لأنّ الربح يُقرأ من جدول المصروفات لا من الأستاذ.
                 *
                 * ومنتجٌ بلا تكلفة لا قيد له — لا مبلغ يُقيَّد.
                 */
                if (StockLosses::consigned(
                    $product,
                    $delta,
                    isset($data['shop_bears_loss']) ? (bool) $data['shop_bears_loss'] : null,
                    __('تعديل مخزون: ').$data['reason'].' — '.$product->name,
                    Carbon::parse($data['adjusted_at']),
                    $branch->id,
                    auth()->id(),
                    auth()->user()?->name,
                    $adjustment,
                )) {
                    return;
                }

                StockLosses::record(
                    $bid,
                    $value,
                    $delta < 0,
                    __('تعديل مخزون: ').$data['reason'].' — '.$product->name,
                    Carbon::parse($data['adjusted_at']),
                    $branch->id,
                    auth()->id(),
                    auth()->user()?->name,
                    $data['reason'],
                    $adjustment,
                );
            });
        } catch (RuntimeException $e) {
            return back()->withInput()->withErrors(['quantity_delta' => Refusal::message($e)]);
        }

        Activity::log(
            'created',
            'عدّل مخزون '.$product->name.' بمقدار '.$delta.' — '.$data['reason'],
            ['subject_id' => $product->id]
        );

        return back()->with('toast', ['msg' => __('سُجّل التعديل'), 'type' => 'success']);
    }
}
