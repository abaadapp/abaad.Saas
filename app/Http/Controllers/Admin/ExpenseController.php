<?php

namespace App\Http\Controllers\Admin;

use App\Exceptions\OverlapRefused;
use App\Exceptions\SettlementRefused;
use App\Http\Controllers\Controller;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Expense;
use App\Models\Transaction;
use App\Support\AccountingPolicies;
use App\Support\Activity;
use App\Support\Baisa;
use App\Support\Books;
use App\Support\BooksPeriod;
use App\Support\BoutiqueAccess;
use App\Support\BoutiqueHolds;
use App\Support\BoutiqueReturns;
use App\Support\Boutiques;
use App\Support\CustomerPayments;
use App\Support\Demo;
use App\Support\ExpenseScope;
use App\Support\ListFilters;
use App\Support\Lists\ExpensesList;
use App\Support\OverlapAck;
use App\Support\Pagination;
use App\Support\PaymentMethods;
use App\Support\PayrollAccruals;
use App\Support\Permissions;
use App\Support\Refusal;
use App\Support\ReportingPeriod;
use App\Support\Sort;
use App\Support\StockLosses;
use App\Support\SupplierBillOverlap;
use App\Support\SupplierBillRows;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Throwable;

class ExpenseController extends Controller
{
    /**
     * ما يُرتَّب في قائمة المصروفات.
     *
     * والنوع نصٌّ في الصف نفسه فيُرتَّب، والمرفق لا — وجودُه من عدمه ليس
     * ترتيبًا.
     */
    private const SORTS = ExpensesList::SORTS;

    private function bid(): int
    {
        return auth()->user()->business_id ?? Demo::bid();
    }

    public function index(Request $request)
    {
        $bid = $this->bid();

        /*
         * الشاشة شهريّة: المصروف يُقرأ بالشهر لا بالعمر كلّه.
         *
         * «كم أنفقتُ هذا الشهر؟» سؤالٌ يُسأل كلّ شهر، وقائمةٌ تعرض ثلاث سنوات
         * دفعةً واحدة لا تجيبه. و«كل الشهور» تبقى خيارًا لمن يبحث عن فاتورةٍ
         * قديمة بعينها.
         */
        $period = ListFilters::expensePeriod($request);
        $bounded = $period->start !== null || $period->end !== null;
        // `Y-m` لشهرٍ واحد — يقرؤه منتقي الشهر القديم؛ وفارغٌ لغيره
        $month = (string) ExpensesList::month($request);

        /*
         * مجموع الفترة يُحسب على الفترة كلّها لا على صفحتها: الترقيم يقصّ الصفوف ولا يقصّ السؤال —
         * «كم أنفقتُ هذا الشهر؟» جوابُه واحدٌ مهما تصفّحت. ومن مصدرٍ واحدٍ تقرؤه ملفّاتُ التصدير
         * بالفترة نفسِها (`ExpenseTotals`): المصروفاتُ، والرواتبُ لمن يقرؤها، ومشترياتُ سعود لمتجره.
         */
        $inPeriod = \App\Support\ExpenseTotals::of($bid, $period, auth()->user());
        $ever = \App\Support\ExpenseTotals::of($bid, ReportingPeriod::all(), auth()->user());

        // الاستعلامُ نفسُه الذي تقرؤه ملفّاتُ التصدير الثلاثة — انظر `ExpensesList`
        $q = ExpensesList::query($request);

        $expenses = $q->with(['branch:id,name', 'allocations.branch:id,name'])
            ->paginate(Pagination::perPage($request, 10))->withQueryString();

        $mayRead = (bool) auth()->user()?->may(Permissions::ATTACHMENT_VIEW);

        /*
         * وتاريخُ قيد كلّ مصروفٍ حيّ — سؤالٌ واحدٌ للصفحة كلّها.
         *
         * به تعرف الشاشةُ قبل الضغط أنّ حذفَ مصروفٍ أو تغييرَ نطاقه يعبر حدَّ
         * شهر، فتسأل أين يُسجَّل التصحيح بدل أن يُردّ الطلب. وهو تاريخُ القيد
         * لا `spent_at`: المصروفُ المستعاد قيدُه بيوم حذفه — انظر `BooksPeriod`.
         */
        $entryDates = DB::table('journal_entries')
            ->where('business_id', $bid)
            ->where('sourceable_type', Expense::class)
            ->whereIn('sourceable_id', collect($expenses->items())->pluck('id'))
            ->whereNull('reversed_at')->whereNull('reverses_id')
            ->selectRaw('sourceable_id, MIN(entry_date) as d')->groupBy('sourceable_id')
            ->pluck('d', 'sourceable_id');
        $books = BooksPeriod::context($bid, auth()->user());

        // وأوراقُ البوتيك في هذه الصفحة لمن لا يسدّدها — لا يُرسم له زرٌّ يردّه الخادم (`markPaid`)
        $sheets = BoutiqueAccess::pay(auth()->user()) ? [] : BoutiqueSettlement::where('business_id', $bid)
            ->whereIn('expense_id', collect($expenses->items())->pluck('id'))
            ->pluck('expense_id')->map(fn ($id) => (int) $id)->all();

        // وما أُلغي تحصيلُه من ورقةٍ لم تُسدَّد: يُقال في سؤال السداد ما يخرج الآن وما يبقى معلَّقًا
        $held = ! BoutiqueAccess::read(auth()->user()) ? collect() : collect($expenses->items())
            ->filter(fn (Expense $e) => ! $e->isPaid() && $e->type === Boutiques::EXPENSE_TYPE)
            ->mapWithKeys(fn (Expense $e) => [$e->id => BoutiqueHolds::heldOn(BoutiqueReturns::sheetOf($e)?->id)])->filter()
            ->map(fn (float $h, int $id) => ['held' => $h, 'now' => BoutiqueHolds::payNow(collect($expenses->items())->firstWhere('id', $id))]);

        return Inertia::render('Admin/Expenses/Index', [
            'expenses' => collect($expenses->items())->map(fn ($e) => [
                'id' => $e->id,
                'reference' => $e->reference,
                'due_date' => optional($e->due_date)->format('Y-m-d'),
                'type' => $e->type,
                'amount' => (float) $e->amount,
                'status' => $e->status,
                'payable' => ! $e->isPayroll() && ! in_array((int) $e->id, $sheets, true),
                // وراتبُ موظّفٍ: يظهر لمن يقرأ الرواتب وحده (والقائمةُ تُسقط سواه) — بتفصيله وما دُفع وما بقي، ويُصرف من شاشة الرواتب
                'payroll' => $e->isPayroll() ? PayrollAccruals::describe($e) : null,
                'hold' => $held[$e->id] ?? null,
                // وطريقتُه — يفتح بها سؤالُ «تسجيل السداد» على ما كُتب
                'method' => $e->method,
                /*
                 * ورابطُ المرفق بابٌ يسأل — لا مسارٌ على القرص العامّ.
                 *
                 * ومن لا يملك الفعل لا يُبنى له رابط: الرابطُ يُرسم أيقونةً
                 * في الجدول، وأيقونةٌ تُردّ عند ضغطها أسوأ من غيابها.
                 */
                'attachment' => $e->attachment && $mayRead
                    ? route('admin.expenses.attachment', $e->id)
                    : null,
                'attachment_name' => $e->attachment_name,
                'description' => $e->description,
                // ونطاقُه — يقرؤه زرُّ «نطاق المصروف» ليُفتح على ما هو عليه
                'scope' => ExpenseScope::of($e),
                'branch_id' => $e->branch_id,
                'branch' => $e->branch?->name,
                'allocations' => $e->allocations->map(fn ($a) => [
                    'branch_id' => (int) $a->branch_id,
                    'branch' => $a->branch?->name,
                    'amount' => (float) $a->amount,
                ])->values()->all(),
                'correction' => BooksPeriod::describe($books,
                    isset($entryDates[$e->id]) ? Carbon::parse($entryDates[$e->id]) : null),
            ])->all(),
            // فروعُ المتجر — خياراتُ «فرع محدّد» و«موزَّع على عدة فروع»
            'branches' => Branch::where('business_id', $bid)->orderBy('id')
                ->get(['id', 'name'])->map(fn ($b) => ['id' => $b->id, 'name' => $b->name])->all(),
            'pagination' => Pagination::meta($expenses),
            'types' => Demo::expenseTypes(),
            // خيارات الحساب — مصدرها واحد مع ما يقبله التحقّق
            'accountOptions' => Books::expenseAccountOptions(),
            'filters' => $request->only('q', 'type', 'status', 'tab') + $period->params()
                + Sort::params($request, self::SORTS),
            'sorts' => Sort::keys(self::SORTS),
            // الشهر المعروض ومجموعه — ما بعد الترقيم لا يُجمع في المتصفح
            'month' => $month,
            // والفترةُ كما تقرؤها الواجهة — شهرٌ أو نطاقٌ أو سنةٌ أو الكلّ
            // بلا أزرارٍ سريعة: الشاشةُ شهريّة، و«هذا الشهر» افتراضيُّها
            'period' => $period->screen($bid, ['presets' => []] + ReportingPeriod::EVERYTHING),
            /*
             * والرواتبُ داخل المجاميع المعروضة (قرارُ المالك 2026-12-07) — لمن يقرأ الرواتب وحده:
             * المدفوعُ منها في «المدفوع»، وباقيها في «المستحقّ». وتُجمع من عمودَيها (`payroll_paid`
             * والباقي) لا من `amount` — صفٌّ مدفوعٌ جزئيًّا نصفُه هنا ونصفُه هناك. وهذا عرضٌ وحده:
             * الربحُ والقيودُ تقرأ المسيرةَ المعتمدة مرّةً واحدة، وصفُّ الراتب خارجها (`notPayroll`).
             */
            'monthTotal' => $bounded ? $inPeriod['paid'] : null,
            'monthUnpaid' => $bounded ? $inPeriod['unpaid'] : null,
            'monthCount' => $bounded ? $inPeriod['count'] : null,
            // الشهور التي فيها مصروفٌ فعلًا — قائمةٌ لا تعرض شهورًا فارغة
            'months' => $this->months($bid),
            // المدفوع وحده هو المصروف — والمستحقّ يُعرض إلى جانبه لا يختفي:
            // رقمٌ خرج من حسابٍ بلا أن يظهر في آخر يضيع
            'totalAmount' => $ever['paid'],
            'totalCount' => $ever['count'],
            'unpaidAmount' => $ever['unpaid'],
            'unpaidCount' => $ever['open'],
            // ما يستحقّ خلال أسبوع — ليُرى قبل أن يفوت لا بعده
            'dueSoonCount' => Expense::where('business_id', $bid)->notPayroll()->unpaid()
                ->whereNotNull('due_date')
                ->whereBetween('due_date', [now()->startOfDay(), now()->addDays(7)->endOfDay()])
                ->count(),
            'overdueCount' => Expense::where('business_id', $bid)->notPayroll()->unpaid()
                ->whereNotNull('due_date')->where('due_date', '<', now()->startOfDay())->count(),
            'today' => now()->format('Y-m-d'),
            // رواتبُ الشهر المعروض: المستحقّ والمدفوع والباقي — بمعزلٍ عن مجاميع المصروفات أعلاه (قيدُها قيدُ المسيرة)
            'payrollSummary' => $inPeriod['salaries'],
        // ولا تُرسَل خاصيّتا المقدَّم واختيار البنك إلا حين يُشغَّل مفتاحُهما: بالمفتاح مطفأً تبقى الصفحةُ كما في main
        ] + (Books::prepaidOn($bid) ? ['prepaidOn' => true] : []) + (Books::bankChoiceOn($bid) ? [
            // البنكُ الذي يخرج منه المال — يُعرض بمفتاحه فقط
            'bankChoice' => \App\Models\BankAccount::where('business_id', $bid)->where('active', true)
                ->orderByDesc('is_primary')->orderBy('id')->get()
                ->map(fn ($a) => ['value' => (string) $a->id, 'label' => $a->displayName()])->all(),
        ] : []) + (\App\Support\SupplierBillRows::active($bid) ? [
            /*
             * ومتجرٌ اختار طريقةَ سندات الموردين: الصفوفُ نفسُها مشتقّةً (بلا `Expense` ولا قيدٍ ثانٍ) وفوقها الطبيعةُ والحالةُ
             * والفرعُ والحساب، وتسوياتُ الشهر (قابلةٌ للطيّ) وتنبيهُ تسويةٍ تنتظر، والمجاميعُ مفصولةٌ بالطبيعة — من مصدرٍ واحد
             * مع التصدير وPDF (`SupplierBillRows`). ولا تُرسَل لغير من اختار.
             */
            'supplierPurchases' => \App\Support\SupplierBillRows::forExpenses($bid, $period),
        ] : (\App\Support\SaudPurchases::allowed($bid) ? [
            /*
             * ومشترياتُ الموردين — لمتجر سعود وحده (`SaudPurchases::forExpenses`).
             *
             * صفوفٌ مشتقّةٌ من السندات المعتمَدة لا مصروفاتٌ مكتوبة. تدخل المجاميعَ المعروضة أعلاه
             * (`monthTotal` و`monthUnpaid` و`totalAmount` — قرارُ المالك 2026-12-07) عرضًا وحده، ولا
             * تدخل الربح: ثمنُها في المخزون ويخرج تكلفةً للمباع مرّةً.
             */
            'supplierPurchases' => \App\Support\SaudPurchases::forExpenses($bid, $period),
        ] : [])) + (session()->has('overlap') ? ['overlapSuspects' => session('overlap')] : []));
    }

    public function store(Request $request)
    {
        $bid = $this->bid();
        // سياساتُ المصروف تُقرأ مرّةً واحدة هنا — وما كتبه المصروفُ على نفسه (أشهرُه، بنكُه، قيدُ استحقاقه) هو ما تتبعه العمليّاتُ بعده
        $policy = array_map(fn ($since) => $since !== null, AccountingPolicies::snapshot($bid, [Books::PREPAID_KEY, Books::BANK_CHOICE_KEY, Books::ACCRUAL_KEY]));
        $data = $request->validate([
            'type' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:255'],
            'amount' => ['required', 'numeric', 'min:0'],
            'method' => ['nullable', 'string', 'max:50'],
            'spent_at' => ['nullable', 'date'],
            // كان عمودًا يُعرض في الجدول ويُرشَّح به ولا سبيل لإدخاله: النموذج
            // لا يرسله والخادم لا يقبله، فيقول «—» إلى الأبد
            'due_date' => ['nullable', 'date'],
            'status' => ['nullable', 'string', 'max:50'],
            // مصروفٌ دُفع لأشهر (إيجار سنوي…): يُحرَّر على أشهره — بسياسة `expense_prepaid` فقط
            'prepaid_months' => ['nullable', 'integer', 'min:2', 'max:60'],
            // البنكُ الذي خرج منه المال — بسياسة `outflow_bank_choice` فقط، وفارغُه البنكُ الأساسيّ
            'bank_account_id' => ['nullable', 'integer'],
            'attachment' => ['nullable', 'file', 'max:10240', 'extensions:jpg,jpeg,png,pdf,webp,heic', new \App\Rules\RealAttachment],
            // إقرارُ من نُبِّه أنّ مصروفه قد يغطّي سندات مورّدين سُجّلت — انظر `SupplierBillOverlap`
            ...OverlapAck::RULES,
            /*
             * ومفتاحُ المحاولة — يولّده النموذجُ ويبقى معه حتّى يُرى النجاح (`lib/collection-attempt`).
             *
             * ضغطةٌ ثانية، أو إعادةُ إرسالٍ بعد ردٍّ ضاع، تحمله نفسَه: فيُردّ المصروفُ الأوّل ولا يُكتب غيرُه.
             * وليس إلزاميًّا: طلبٌ بلا مفتاح (تكاملٌ أو عميلٌ قديم) يُكتب كما كان. وشكلُه يُتحقَّق منه ولا يُعرض.
             */
            'request_key' => ['nullable', 'string', 'min:8', 'max:64', 'regex:/^[A-Za-z0-9_-]+$/'],
        ], [
            'attachment.extensions' => __('الصيغ المدعومة: JPG، PNG، PDF، WEBP، HEIC.'),
            'attachment.max' => __('أقصى حجم للمرفق 10 ميجابايت.'),
        ], ['attachment' => __('المرفق')]);

        /*
         * ونطاقُه — للنشاط كلِّه افتراضًا، أو لفرع، أو موزَّعٌ على فروع.
         *
         * يُقرأ قبل رفع المرفق: نطاقٌ مرفوض لا يترك ملفًّا على القرص بلا صفّ.
         */
        $scope = ExpenseScope::read($bid, $request->all(), (float) $data['amount']);

        /*
         * وإعادةُ الإرسال تُردّ هنا قبل أيّ أثر: لا مرفقَ يُرفع ولا مرجعَ يُحجز ولا قفلَ يُنتظر.
         * وتُسأل ثانيةً تحت قفل المتجر داخل المعاملة — هذه قراءةٌ سريعةٌ لا تُغني عنها.
         */
        $requestKey = $data['request_key'] ?? null;
        unset($data['request_key']);
        $fingerprint = $requestKey === null ? null : $this->fingerprint($bid, $data, $scope);

        if ($requestKey !== null && ($earlier = $this->written($bid, $requestKey, $fingerprint))) {
            return $this->replayed($earlier);
        }

        /*
         * التكرار: مصروفٌ قد يغطّي سندات مورّدين سُجّلت يُعاد إلى صاحبه بالسندات المشتبه بها (`SupplierBillOverlap`)،
         * فإن أقرّ (`acknowledge_overlap`) سُجّل وحُفظ إقرارُه عليه وفي سجلّ النشاط. ويسبق رفعَ المرفق: ردٌّ لا يترك ملفًّا
         * يتيمًا. ويُسأل ثانيةً تحت قفل المتجر: سندٌ يُعتمد في اللحظة نفسها لا يفوته.
         */
        $ack = OverlapAck::from($request);
        $spentAt = Carbon::parse($data['spent_at'] ?? now());

        try {
            SupplierBillOverlap::clearExpense($bid, (string) $data['type'], (float) $data['amount'], $spentAt, auth()->user(), $ack);
        } catch (OverlapRefused $e) {
            return $this->overlapRefused($request, $bid, $data, $spentAt, $e);
        }
        unset($data['acknowledge_overlap'], $data['overlap_reason']);

        // رفع المرفق (إن وُجد)
        $attachment = null;
        $attachmentName = null;
        if ($request->hasFile('attachment')) {
            $file = $request->file('attachment');
            $attachmentName = $file->getClientOriginalName();
            // القرصُ الخاصّ: فاتورةُ مصروفٍ تقول كم يدفع المتجر ولمن
            $attachment = $file->store("expenses/{$bid}", 'local');
        }

        /*
         * المقدَّم يُسجَّل مدفوعًا وبمفتاحه: بلا المفتاح يُهمَل الحقل فيبقى مصروفًا عاديًّا،
         * ومقدَّمٌ غيرُ مدفوع لا معنى له (لم يخرج مالٌ بعد).
         */
        if (! $policy[Books::PREPAID_KEY]) {
            $data['prepaid_months'] = null;
        } elseif (! empty($data['prepaid_months']) && ($data['status'] ?? 'مدفوع') !== 'مدفوع') {
            throw ValidationException::withMessages(['prepaid_months' => __('المصروف المدفوع مقدّمًا يُسجَّل مدفوعًا.')]);
        }

        $data['method'] = $data['method'] ?? 'نقدي';
        $data['bank_account_id'] = $this->chosenBank($bid, $data['method'], $data['bank_account_id'] ?? null, $policy[Books::BANK_CHOICE_KEY]);

        $data['business_id'] = $bid;
        $data['status'] = $data['status'] ?? 'مدفوع';
        $data['spent_at'] = $data['spent_at'] ?? now();
        $data['employee_name'] = auth()->user()->name;
        $data['attachment'] = $attachment;
        $data['attachment_name'] = $attachmentName;

        /*
         * المصروف يظهر في دفتر المالية أيضًا — إن كان قد دُفع.
         *
         * كان لكلّ منهما جدولُه: مصروفٌ من هذه الشاشة لا يُرى في المالية،
         * ومصروفٌ من المالية لا ينقص الربح. فصار المصدر واحدًا والدفتر
         * يعرضهما معًا — والربح يُقرأ من جدول المصروفات كما كان، فلا يُعدّ
         * المبلغ مرّتين.
         *
         * والقيد يوم خروج المال لا يوم تسجيل الورقة: فاتورةٌ سُجّلت اليوم
         * وتُدفع بعد أسبوع ليست نقدًا خرج من الدرج.
         *
         * والثلاثةُ معًا أو لا شيء — انظر `postToLedger`.
         */
        $data['branch_id'] = $scope['branch_id'];
        $data['request_key'] = $requestKey;
        $data['request_fingerprint'] = $fingerprint;

        try {
            $expense = DB::transaction(function () use ($data, $scope, $policy, $bid, $requestKey, $fingerprint, $spentAt, $ack) {
                /*
                 * المتجرُ قبل أوّل كتابة.
                 *
                 * إدراجُ المصروف يمسك صفَّ المتجر بقفل مشاركة (المفتاح الأجنبيّ)، ثمّ يطلب `Ledger::post`
                 * قفلَه كاملًا. مصروفان في اللحظة نفسها يمسك كلٌّ منهما المشاركةَ وينتظر الآخر — فتُسقط
                 * القاعدةُ أحدهما (40P01) ويقرأ صاحبُه «تعذّر ترحيل المصروف». فيؤخذ القفلُ هنا أوّلًا،
                 * كما في الصندوق وسند القبض: الثاني ينتظر الأوّل ثمّ يُكتب.
                 *
                 * والمرجعُ يُحسب تحته: كان يُقرأ «آخرُ رقم» قبل المعاملة وبلا قفل، فيأخذه طلبان معًا.
                 */
                Business::whereKey($bid)->lockForUpdate()->first();

                // وطلبٌ بالمفتاح نفسه سبق هذا إلى القفل: كُتب وثُبّت، فيُردّ ولا يُكتب ثانيةً
                if ($requestKey !== null && ($earlier = $this->written($bid, $requestKey, $fingerprint))) {
                    return $earlier;
                }

                $data['overlap_ack'] = SupplierBillOverlap::clearExpense($bid, (string) $data['type'], (float) $data['amount'], $spentAt, auth()->user(), $ack);
                $data['reference'] = $this->nextReference($bid);

                $expense = Expense::create($data);
                ExpenseScope::apply($expense, $scope);

                if ($expense->isPaid()) {
                    $this->postToLedger($expense);
                } elseif ($policy[Books::ACCRUAL_KEY] && ! $expense->prepaid_months) {
                    // مستحقّ لم يُسدَّد: يُقيَّد في شهر استحقاقه بسياسة `expense_accrual` (مطفأة وغيرُ متاحة)
                    Books::accrueExpense($expense, auth()->id());
                }

                return $expense;
            });
        } catch (Throwable $e) {
            // ومرفقٌ رُفع قبل المعاملة لا يبقى على القرص بلا صفٍّ يشير إليه
            if ($attachment) {
                Storage::disk('local')->delete($attachment);
            }

            if ($e instanceof OverlapRefused) {
                return $this->overlapRefused($request, $bid, $data, $spentAt, $e);
            }

            /*
             * والفهرسُ الفريد خطُّ الدفاع الأخير: لو سبقنا طلبٌ بالمفتاح نفسه إلى الكتابة رغم القفل،
             * فانتهاكُه إعادةٌ لا خطأ — يُقرأ الصفُّ المكتوب ويُردّ.
             */
            if ($requestKey !== null && $e instanceof UniqueConstraintViolationException && ($earlier = $this->written($bid, $requestKey, $fingerprint))) {
                return $this->replayed($earlier);
            }

            throw ValidationException::withMessages(['amount' => $this->postingFailed($e)]);
        }

        // وما رجع من المعاملة صفًّا مكتوبًا قبلها: لا مرفقَ يبقى له ولا نشاطَ يُسجَّل
        if ($expense->request_key !== null && $expense->request_key === $requestKey && ! $expense->wasRecentlyCreated) {
            if ($attachment) {
                Storage::disk('local')->delete($attachment);
            }

            return $this->replayed($expense);
        }

        Activity::log('created', 'سجّل مصروف '.$data['type'].' بقيمة '.$data['amount']);

        if ($expense->overlap_ack !== null) {
            SupplierBillOverlap::log('المصروف '.$expense->reference, $expense->overlap_ack, $expense);
        }

        return redirect()->route('admin.expenses.index')->with('toast', ['msg' => __('تم تسجيل المصروف بنجاح'), 'type' => 'success']);
    }

    /**
     * بصمةُ ما أُرسل: مفتاحٌ أُعيد بغير هذه الحقول عمليّةٌ أخرى فيُردّ. ولا يدخلها المرفقُ ولا إقرارُ التنبيه.
     *
     * @param  array<string, mixed>  $data
     * @param  array<string, mixed>  $scope
     */
    private function fingerprint(int $bid, array $data, array $scope): string
    {
        $text = fn (string $k) => trim((string) ($data[$k] ?? ''));

        return hash('sha256', json_encode([
            'business' => $bid,
            'type' => $text('type'),
            'description' => $text('description'),
            'amount' => Baisa::of((float) $data['amount']),
            'method' => $text('method'),
            'spent_at' => $text('spent_at'),
            'due_date' => $text('due_date'),
            'status' => $text('status'),
            'prepaid_months' => $text('prepaid_months'),
            'bank_account' => $text('bank_account_id'),
            'scope' => $scope,
            'user' => auth()->id(),
        ], JSON_UNESCAPED_UNICODE));
    }

    /**
     * مصروفٌ كُتب بهذا المفتاح في هذا المتجر — ولو حُذف بعدها (حذفُه يعني أنّ الطلب نُفِّذ، فلا يُنشأ بإعادته جديد).
     * ومفتاحٌ أُعيد بتفاصيل أخرى أو بيدٍ أخرى يُردّ بسببه، ولا يُقال فيه شيءٌ من المصروف الأوّل.
     */
    private function written(int $bid, string $requestKey, ?string $fingerprint): ?Expense
    {
        $earlier = Expense::withTrashed()->where('business_id', $bid)->where('request_key', $requestKey)->first();

        if ($earlier === null) {
            return null;
        }

        if ($fingerprint !== null && $earlier->request_fingerprint !== null && ! hash_equals($earlier->request_fingerprint, $fingerprint)) {
            throw ValidationException::withMessages(['amount' => __('مفتاح هذا المصروف استُعمل لمصروفٍ بتفاصيل أخرى — لم يُكتب شيء. افتح نافذة المصروف من جديد.')]);
        }

        return $earlier;
    }

    /**
     * ردُّ التكرار: السنداتُ المشتبه بها ومعها نصُّ الرفض — 422 لمن يطلب JSON، وللنموذج خطأٌ في حقله والسنداتُ مرّةً في الصفحة التالية.
     *
     * @param  array<string, mixed>  $data
     */
    private function overlapRefused(Request $request, int $bid, array $data, Carbon $spentAt, OverlapRefused $e): \Illuminate\Http\JsonResponse
    {
        $hit = SupplierBillOverlap::suspects($bid, (string) $data['type'], (float) $data['amount'], $spentAt);
        $payload = ['reason' => $hit['reason'] ?? null, 'strict' => $hit['strict'] ?? false, 'invoices' => $hit['invoices'] ?? [], 'message' => $e->getMessage()];

        if ($request->expectsJson()) {
            return response()->json(['message' => $payload['message'], 'errors' => ['overlap' => [$payload['message']]], 'overlap' => $payload], 422);
        }

        session()->flash('overlap', $payload);

        throw ValidationException::withMessages(['overlap' => $payload['message']]);
    }

    /** ردُّ الإعادة: معلومةٌ لا نجاح، ولا يُكتب شيءٌ */
    private function replayed(Expense $earlier): \Illuminate\Http\RedirectResponse
    {
        return redirect()->route('admin.expenses.index')->with('toast', [
            'msg' => $earlier->trashed()
                ? __('هذا المصروف سُجّل من قبل (:n) ثمّ حُذف — ولم يُكتب ثانيةً.', ['n' => $earlier->reference])
                : __('هذا المصروف سُجّل من قبل (:n) — ولم يُكتب ثانيةً.', ['n' => $earlier->reference]),
            'type' => 'info',
        ]);
    }

    /**
     * البنكُ المختار لصرفٍ بنكيّ — أو null (الأساسيّ). يُهمَل بلا المفتاح وللنقد، ويُرفض حسابٌ ليس من حسابات المتجر.
     */
    private function chosenBank(int $bid, string $method, mixed $given, bool $bankChoiceOn): ?int
    {
        if ($given === null || $given === '' || ! $bankChoiceOn || ! PaymentMethods::isBank($method)) {
            return null;
        }

        try {
            return CustomerPayments::accountFor($bid, $method, $given);
        } catch (\RuntimeException $e) {
            throw ValidationException::withMessages(['bank_account_id' => Refusal::message($e)]);
        }
    }

    /**
     * يكتب قيد الدفتر المقابل ويربطه بالمصروف.
     *
     * ═══ الثلاثةُ معًا أو لا شيء ═══
     *
     * كان القيد يُكتب خارج معاملة، وفشلُه يُبتلع ويُقيَّد في سجلّ النشاط:
     *
     *     try { Books::recordExpense(...); } catch (Throwable) { Activity::log(...); }
     *
     * فيبقى في القاعدة مصروفٌ يقول «مدفوع»، وصفُّ حركةٍ يقول إنّ مالًا خرج،
     * **ولا قيدَ في الدفتر**. فتقرأ شاشةُ المصروفات ثلاثمئة، ويقرأ ميزانُ
     * المراجعة صفرًا، ويُقرأ ربحُ الشهر أعلى ممّا هو. ولا يظهر ذلك إلّا
     * لمن يطابق الدفترَ بالشاشة — وهو آخرُ من يُطابق.
     *
     * ولا تُبتلع الاستثناءات هنا: تصعد فتُلغي المعاملةَ كلَّها، فلا يُكتب
     * مصروفٌ لا يستطيع الدفترُ حملَه. والرسالةُ تصل من كتبه لا سجلًّا لا
     * يفتحه أحد.
     */
    private function postToLedger(Expense $expense, ?\Illuminate\Support\Carbon $paidAt = null): void
    {
        /*
         * وورقةُ البوتيك يخرج لها صافيها: مبلغُها ناقصًا ما خفّضه مرتجعٌ أو
         * خصمٌ بعد صدورها وما أُلغي تحصيلُه (`BoutiqueHolds::payNow`). ويومُ الحركة يومُ خروج
         * المال: ورقةٌ قُيّدت يومَ صدورها يبقى `spent_at` يومَها، والدرجُ لا
         * ينقص في شهرٍ مضى.
         */
        $sheet = BoutiqueReturns::sheetOf($expense) !== null;
        // وصفُّ الورقة في «الحركات» بنوعها وقيده سياسةٌ (`BoutiqueMovements::writesCash`) — مطفأةً كما في main حرفًا
        $sheetRow = $sheet && \App\Support\BoutiqueMovements::writesCash((int) $expense->business_id);
        $amount = $sheet ? BoutiqueHolds::payNow($expense) : (float) $expense->amount;
        $accrued = $sheet && Boutiques::accrued($expense);

        // ورقةٌ استُنفد صافيها لا حركةَ لها — وسائرُ المصروفات كما كانت
        if (! $sheet || $amount > 0) {
            $transaction = Transaction::create([
                'business_id' => $expense->business_id,
                // فرعُ المصروف المباشر — والموزَّعُ دفعةٌ واحدة للنشاط (`ExpenseScope::journalBranch`)
                'branch_id' => ExpenseScope::journalBranch($expense),
                'reference' => Transaction::nextReference($expense->business_id),
                // الوصف اختياريّ فقد يغيب عن الطلب أصلًا — لا يكفي أن يكون nullable
                'description' => $expense->type.(($expense->description ?? '') !== '' ? ' — '.$expense->description : ''),
                'method' => $expense->method,
                'bank_account_id' => $expense->bank_account_id,
                'type' => 'مصروف',
                // وورقةُ البوتيك تُسمّى بنوعها — وسائرُ المصروفات كما كانت
                'kind' => $sheetRow ? Transaction::BOUTIQUE_SHEET : null,
                'amount' => $amount,
                'employee_name' => $expense->employee_name,
                'occurred_at' => $accrued ? now() : ($paidAt ?? $expense->spent_at),
            ]);

            $expense->update(['transaction_id' => $transaction->id]);
        }

        /*
         * وقيدٌ مزدوج معه.
         *
         * الصفّ أعلاه دفترُ صندوق: مبلغٌ ونوع. والدفتر المحاسبيّ يريد طرفين
         * — مصروفٌ مدين ونقدٌ دائن — وبدونهما يظهر في الشجرة إيرادٌ بلا ما
         * يقابله من مصروفات المحلّ، فيُقرأ ربحٌ لم يتحقّق.
         */
        Books::recordExpense($expense->fresh());

        // وحركةُ سداد ورقة البوتيك تحمل قيدَها — فلا تُقرأ «غير مُرحَّلة» وقيدُها في الدفتر
        if ($sheetRow && $expense->transaction_id) {
            Transaction::whereKey($expense->transaction_id)->update([
                'journal_entry_id' => Books::liveEntriesFor($expense)->last()?->id,
            ]);
        }
    }

    /**
     * رسالةٌ تُقرأ بدل نصّ استثناءٍ داخليّ.
     *
     * وسببُ الفشل يُقيَّد **خارج** المعاملة الساقطة: `Activity::log` داخلها
     * يسقط معها، فيضيع الخبرُ الذي من أجله كُتب.
     */
    private function postingFailed(Throwable $e, ?string $fallback = null): string
    {
        Activity::log('updated', 'تعذّر ترحيل قيد مصروف: '.Refusal::message($e), [
            'subject_type' => 'expense',
        ]);

        return $e instanceof \RuntimeException
            ? Refusal::message($e)
            : ($fallback ?? __('تعذّر ترحيل المصروف إلى الدفتر — لم يُسجَّل شيء.'));
    }

    /**
     * تسديد فاتورة مستحقّة.
     *
     * لحظةُ خروج المال هي لحظة قيده: قبلها الفاتورة التزامٌ عليك، وبعدها
     * نقدٌ نقص. ولا تعديل للمصروفات بعدُ، فبدون هذا الزرّ تبقى «غير مدفوع»
     * إلى الأبد.
     */
    /**
     * نطاقُ مصروفٍ قائم — لمن يُحسب في ربح الفروع، لا مبلغُه ولا تاريخُه.
     *
     * لم يكن للمصروف بابُ تعديل، وكلُّ ما سُجّل قبل الفروع «للنشاط كلِّه».
     * فهذا يُعيد نسبتَه وحدها: إلى فرع، أو موزَّعًا، أو إلى النشاط. والمبلغُ
     * والتاريخ والحالة لا تُمسّ من هنا.
     *
     * ═══ وقيدُ الدفتر يتبع فرعَه — بالعكس لا بالتعديل ═══
     *
     * قيدُ المصروف المباشر يحمل فرعَه (`ExpenseScope::journalBranch`). فإن
     * تبدّل فرعُ القيد عُكس القيدُ ورُحّل من جديد — طريقةُ الدفتر نفسُها في
     * الحذف والاستعادة — فلا يُعدَّل قيدٌ مرحَّل، وصافي أثره صفرٌ مع الجديد.
     * وما رحّلته حركةٌ من شاشة المالية قيدُه على حركتها لا على المصروف:
     * يقول من أيّ صندوقٍ خرج المال، فلا يُمسّ.
     */
    public function updateScope(Request $request, $id)
    {
        $bid = $this->bid();
        $expense = Expense::where('business_id', $bid)->findOrFail($id);

        // مصروفُ راتبٍ: نطاقُه نطاقُ المسيرة — لا يُعاد من هنا
        if ($expense->isPayroll()) {
            return back()->withErrors(['scope' => Expense::payrollRefusal()]);
        }

        /*
         * وورقةُ البوتيك المقيَّدة يومَ صدورها نطاقُها من فروع مبيعاتها
         * (`Boutiques::branchScope`)، وقيدُها كُتب بفرعها. فتغييرُه هنا يُفرّق
         * تقريرَ الفروع عن الدفتر — ولا يُعاد قيدُ الاستحقاق من هذا الباب.
         */
        if (Boutiques::accrued($expense)) {
            return back()->withErrors(['scope' => __('نطاق ورقة البوتيك يُقرأ من فروع مبيعاتها — لا يُغيَّر يدويًّا.')]);
        }

        $scope = ExpenseScope::read($bid, $request->all(), (float) $expense->amount);
        $correction = $this->correction($request);

        try {
            DB::transaction(function () use ($bid, $id, $scope, $correction) {
                /*
                 * ويُقرأ المصروفُ ثانيةً تحت قفل، وفرعُ قيده معه.
                 *
                 * كان «قبل» يُقرأ خارج المعاملة: طلبان على النطاق نفسه يقرآن
                 * الفرعَ القديم كلاهما، فيعكس الثاني قيدًا عكسه الأوّل ويُرحّل
                 * فوقه — قيدان حيّان لمصروفٍ واحد.
                 */
                // المتجرُ قبل المصروف وقبل أوّل كتابة — ترتيبٌ واحد لأبواب المصروف كلِّها (انظر `store`)
                Business::whereKey($bid)->lockForUpdate()->first();
                $expense = Expense::where('business_id', $bid)->lockForUpdate()->findOrFail($id);
                $before = ExpenseScope::journalBranch($expense);

                ExpenseScope::apply($expense, $scope);
                $expense->refresh();

                $after = ExpenseScope::journalBranch($expense);
                $entryDate = Books::expenseEntryDate($expense);

                if ($entryDate && $before !== $after) {
                    /*
                     * والعكسُ وإعادةُ الترحيل بتاريخٍ واحد.
                     *
                     * كانت إعادةُ الترحيل بتاريخ المصروف والعكسُ بيوم التغيير:
                     * مصروفُ سبتمبر يُعاد نطاقُه في أكتوبر فيُطرح من أكتوبر
                     * ويُضاف إلى سبتمبر ثانيةً. فالشهرُ نفسُه إن لم يُعبَر حدّ،
                     * وإلّا فما يختاره التاجرُ صراحةً — انظر `BooksPeriod`.
                     */
                    $at = BooksPeriod::resolve($bid, $entryDate, $correction['mode'], $correction['reason'], auth()->user());
                    $why = BooksPeriod::reason(__('تغيير نطاق المصروف'), $entryDate, $at, $correction['reason']);

                    Books::unpostExpense($expense, auth()->id(), $why, $at);
                    Books::recordExpense($expense, $at ?? BooksPeriod::openOr($bid, $entryDate), auth()->id(), $why);
                }

                // والحركةُ التي أنشأها المصروفُ نفسُه تتبعه — لا حركةُ المالية
                if ($entryDate && $expense->transaction_id) {
                    Transaction::whereKey($expense->transaction_id)->update(['branch_id' => $after]);
                }
            });
        } catch (ValidationException $e) {
            throw $e;
        } catch (ModelNotFoundException $e) {
            abort(404);
        } catch (Throwable $e) {
            return back()->withErrors(['scope' => $this->postingFailed($e)]);
        }

        Activity::log('updated', 'غيّر نطاق المصروف: '.$expense->reference, ['subject_id' => $expense->id]);

        return back()->with('toast', ['msg' => __('حُفظ نطاق المصروف'), 'type' => 'success']);
    }

    public function markPaid(Request $request, $id)
    {
        $expense = Expense::where('business_id', $this->bid())->findOrFail($id);

        /*
         * والراتبُ يُسدَّد من شاشة صرف الرواتب وحدَها: هي التي تخصم الصندوق أو البنك وتقيّد الصرف
         * وتوسم السطر. وسدادُه من هنا يُخرج المالَ مرّتين ولا يوسم سطرَ المسيرة.
         */
        if ($expense->isPayroll()) {
            return back()->withErrors(['pay' => Expense::payrollRefusal(), 'method' => Expense::payrollRefusal()]);
        }

        /*
         * وورقةُ البوتيك تُسدَّد بإذن السداد، لا بقراءة المصروفات.
         *
         * هذا هو البابُ الذي تُسدَّد منه الورقةُ فعلًا: مصروفُها هنا، وشاشةُ البوتيك
         * لا تسدّد إلّا جزءَ المكوّنات. فلو كفت «المصروفات» لَسدّد كلُّ من أُعطي القراءة
         * — والقراءةُ ليست سدادًا (`BoutiqueAccess`). ومصروفٌ ليس ورقةً لا يتغيّر عليه شيء.
         */
        abort_if($expense->sheetItSettles() !== null && ! BoutiqueAccess::pay(auth()->user()), 403,
            __('ليس لديك صلاحية على مال البوتيكات.'));

        /*
         * ومن أين خرج المال — يُسأل ساعةَ السداد.
         *
         * المصروفُ غيرُ المدفوع قد كُتب قبل أن يُعرف كيف يُدفع، ومصروفُ ورقة
         * البوتيك يُكتب بلا طريقةٍ أصلًا فتبقى «نقدي». وكان الزرُّ يرسل طلبًا
         * فارغًا والخادمُ لا يقرأ شيئًا: فتسويةٌ حُوّلت من البنك تُقيَّد من
         * الصندوق — الدرجُ ينقص مالًا لم يخرج منه، والبنكُ يبقى بمالٍ خرج.
         * والغيابُ يُبقي ما كُتب، كما كان.
         */
        $valid = $request->validate([
            'method' => ['nullable', 'string', Rule::in(PaymentMethods::ALL)],
            'bank_account_id' => ['nullable', 'integer'],
        ]);
        $ack = OverlapAck::from($request);
        $method = $valid['method'] ?? null;
        $bank = $this->chosenBank((int) $expense->business_id, $method ?? (string) $expense->method, $valid['bank_account_id'] ?? null, Books::bankChoiceOn((int) $expense->business_id));

        if ($expense->isPaid()) {
            return back()->with('toast', ['msg' => __('الفاتورة مسدَّدة أصلًا'), 'type' => 'info']);
        }

        /*
         * والوسمُ والقيدُ في معاملةٍ واحدة: مصروفٌ يقول «مدفوع» بلا قيدٍ في
         * الدفتر هو العطبُ نفسُه الذي في `store`.
         */
        try {
            $paid = DB::transaction(function () use ($expense, $method, $bank, $ack) {
                /*
                 * ويُسأل ثانيةً تحت قفل — «أهي مسدَّدة؟» أعلاه تُسأل بلا قفل.
                 *
                 * ثلاثُ ضغطاتٍ متزامنة على PostgreSQL وجدتها غيرَ مسدَّدة كلُّها،
                 * فكتبت كلٌّ حركتَها: قيدٌ واحد في الدفتر، وثلاثُ حركاتٍ في الصندوق —
                 * ولورقة بوتيكٍ: مستحقًّا دُفع ثلاث مرّات.
                 */
                // وورقةُ البوتيك: المتجرُ أوّلًا — وإلغاءُ التحصيل يمسكه قبل أن يعلّق حصّتَها (`BoutiqueHolds::sync`)
                /*
                 * المتجرُ قبل المصروف — لكلّ مصروفٍ لا لورقة البوتيك وحدها.
                 *
                 * السدادُ يُدرج حركةً (قفلُ مشاركةٍ على المتجر) ثمّ يطلب `Ledger::post` قفلَه كاملًا: سدادان
                 * لمصروفين في اللحظة نفسها يسقط أحدهما (40P01)، كما كان التسجيل. انظر `store`.
                 */
                Business::whereKey($expense->business_id)->lockForUpdate()->first();

                $locked = Expense::whereKey($expense->id)->lockForUpdate()->firstOrFail();

                if ($locked->isPaid()) {
                    return false;
                }

                // ومصروفٌ آجلٌ قد يغطّي سندات سُجّلت بعده أو قبله — ما أُقرّ عنه عند كتابته لا يُسأل عنه ثانيةً
                if ($locked->overlap_ack === null && $locked->sheetItSettles() === null) {
                    $acknowledged = SupplierBillOverlap::clearExpense((int) $locked->business_id, (string) $locked->type,
                        (float) $locked->amount, Carbon::parse($locked->spent_at ?? now()), auth()->user(), $ack);

                    if ($acknowledged !== null) {
                        $locked->update(['overlap_ack' => $acknowledged]);
                        SupplierBillOverlap::log('سداد المصروف '.$locked->reference, $acknowledged, $locked);
                    }
                }

                // ورقةٌ كلُّ ما بقي منها معلَّق لا تُوسم مسدَّدة
                BoutiqueHolds::assertSomethingToPay($locked);
                // وصفُّ السداد قبل الوسم: قاعدةُ البيانات لا تقبل وسمَ ورقةٍ لم يُقرأ ما عُلّق منها
                BoutiqueHolds::paying($locked);

                /*
                 * ويومُ المصروف يومُ سداده — إلّا ورقةَ بوتيكٍ قُيّدت يومَ صدورها:
                 * مصروفُها في شهر بيعها، فيبقى يومُها ولا تنتقل إلى شهر الدفع.
                 */
                $accrued = Boutiques::accrued($locked);
                // ومصروفٌ استُحقّ في قيدٍ يبقى في شهر استحقاقه: السدادُ يُطفئ المستحَقّ ولا ينقل المصروفَ (`Books::hasAccrual`)
                $settlesAccrual = Books::hasAccrual($locked);
                $locked->update(['status' => Expense::PAID] + ($accrued || $settlesAccrual ? [] : ['spent_at' => now()]) + ($method ? ['method' => $method] : []) + ($bank ? ['bank_account_id' => $bank] : []));
                $this->postToLedger($locked->fresh(), $settlesAccrual ? now() : null);
                // ومرتجعاتٌ خُفّض بها صافي ورقةٍ قديمة تدخل الدفترَ يومَ سدادها
                BoutiqueReturns::onSheetPaid($locked, now());
                // وما أُلغي تحصيلُه لم يُسدَّد: يبقى دَينًا في 2160 بصفّه حتّى يُراجَع
                BoutiqueHolds::withhold($locked);

                return true;
            });
        } catch (ModelNotFoundException $e) {
            // حُذفت بين قراءتها والقفل — لا تُسدَّد فاتورةٌ في المحذوفات
            abort(404);
        } catch (OverlapRefused $e) {
            return back()->withErrors(['overlap' => $e->getMessage()]);
        } catch (SettlementRefused $e) {
            // رفضٌ بسببه — لا عطبَ يُسجَّل
            return back()->withErrors(['pay' => $e->getMessage(), 'method' => $e->getMessage()]);
        } catch (Throwable $e) {
            return back()->withErrors(['pay' => $this->postingFailed($e)]);
        }

        if (! $paid) {
            return back()->with('toast', ['msg' => __('الفاتورة مسدَّدة أصلًا'), 'type' => 'info']);
        }

        Activity::log('updated', 'سدّد المصروف: '.$expense->reference, ['subject_id' => $expense->id]);

        return back()->with('toast', ['msg' => __('سُجّل السداد'), 'type' => 'success']);
    }

    public function destroy(Request $request, $id)
    {
        $bid = $this->bid();
        $correction = $this->correction($request);

        /*
         * ═══ أربعُ خطواتٍ تقع معًا أو لا يقع منها شيء ═══
         *
         * حذفُ حركة المالية، وعكسُ القيد، وحذفُ المصروف — كانت متتاليةً خارج
         * معاملة، وكلُّ عكسٍ في معاملته وحده. فإن سقط العكسُ بعد حذف الحركة
         * اختفى المالُ من شاشة المالية وبقي في الدفتر، وإن سقط حذفُ المصروف
         * بعد العكس بقي مصروفٌ ظاهرٌ لا يعدّه الدفتر. وكلاهما لا يظهر إلّا
         * لمن يطابق الشاشتين.
         *
         * ويُقرأ المصروفُ تحت قفل: ضغطتان على «حذف» لا تمرّان كلتاهما — الثانية
         * تنتظر الأولى ثمّ لا تجد مصروفًا حيًّا فتُردّ ٤٠٤. وسجلُّ النشاط بعد
         * نجاح المعاملة، كي لا يقول «حُذف» عن شيءٍ لم يُحذف.
         */
        try {
            [$why, $at] = DB::transaction(function () use ($bid, $id, $correction) {
                // المتجرُ قبل المصروف وقبل أوّل كتابة — ترتيبٌ واحد لأبواب المصروف كلِّها (انظر `store`)
                Business::whereKey($bid)->lockForUpdate()->first();
                $expense = Expense::where('business_id', $bid)->lockForUpdate()->findOrFail($id);

                if ($expense->isPayroll()) {
                    throw ValidationException::withMessages(['expense' => Expense::payrollRefusal()]);
                }

                // ومصروفُ ورقة البوتيك يُسأل عنه أوّلًا، قبل أن يُمسّ صندوقٌ أو قيد — انظر `Expense::booted`
                if ($sheet = $expense->sheetItSettles()) {
                    throw ValidationException::withMessages(['expense' => Expense::sheetRefusal($sheet)]);
                }

                /*
                 * ومصروفٌ وُلد من حركةٍ في شاشة المالية لا يُحذف من هنا.
                 *
                 * قيدُه على حركته لا عليه (`Books::recordMovement`)، فلا يجد
                 * `unpostExpense` ما يعكسه: كان الحذفُ يُخفي المصروفَ والحركةَ
                 * ويترك قيدَهما حيًّا — مالٌ يقرؤه الدفترُ خارجًا ولا تقرؤه
                 * شاشة. والردُّ أسلمُ من محوٍ نصفيّ.
                 *
                 * ولا يُدَلّ على بابٍ لا يُفتح: شاشةُ القيود لا تعكس إلّا اليدويّ،
                 * ولا حذفَ لحركة المالية بعدُ — فالرسالةُ تقول ما هو، لا ما لا يُفعل.
                 */
                if ($this->bornOfAMovement($expense)) {
                    throw ValidationException::withMessages(['expense' => __(
                        'هذا المصروف سُجّل من حركةٍ في شاشة المالية، وقيدُه على الحركة لا عليه — فلا يُحذف من هنا، كي لا يبقى قيدُه حيًّا بلا مصروف.',
                    )]);
                }

                /*
                 * وكذلك صفُّ هالك المخزون: قيدُه على حركة المخزون (مدين مصروفاتٌ
                 * أخرى، دائن المخزون)، والصفُّ هنا وجهُه في الشاشة. حذفُه من هنا
                 * يُخفي الهالكَ ويُبقيه في الدفتر، واستعادتُه كانت تُعيده نقدًا
                 * من الصندوق (`Books::postedElsewhere`).
                 */
                if ($expense->method === StockLosses::EXPENSE_METHOD) {
                    throw ValidationException::withMessages(['expense' => __(
                        'هذا هالكُ مخزونٍ قُيّد من الجرد، وقيدُه على المخزون لا على الصندوق — فلا يُحذف من شاشة المصروفات، كي لا يختفي من هنا ويبقى في الدفتر.',
                    )]);
                }

                $why = __('حذف المصروف');
                $at = null;

                if ($entryDate = Books::expenseEntryDate($expense)) {
                    $at = BooksPeriod::resolve($bid, $entryDate, $correction['mode'], $correction['reason'], auth()->user());
                    $why = BooksPeriod::reason($why, $entryDate, $at, $correction['reason']);
                }

                /*
                 * القيد يتبع مصروفه.
                 *
                 * كان الحذف يُخفي المصروف ويترك سطره في دفتر المالية: تقرأ
                 * المصروفات فترى صفرًا، وتقرأ المالية فترى ٣٠٠. والقيد اليتيم يدخل
                 * المطابقة البنكية كأنّ مبلغًا خرج.
                 */
                $expense->transaction()->delete();
                // وقيدُ الدفتر يُعكس لا يُمحى: أثرُه صفرٌ في الرصيد، وتاريخُه مقروء
                Books::unpostExpense($expense, auth()->id(), $why, $at);

                /*
                 * المرفق يبقى مع المصروف المحذوف.
                 *
                 * صار الحذف ناعمًا يُستدرَك من «المحذوفات»، ومصروفٌ يعود بلا فاتورته
                 * نصفُ استعادة: القيد يظهر في التقرير ولا شيء يُقدَّم للمحاسب.
                 * والملفات تُنظَّف مع المسح النهائي لا مع الإخفاء.
                 */
                $expense->delete();

                return [$why, $at];
            });
        } catch (ValidationException $e) {
            return back()->withErrors($e->errors())
                ->with('toast', ['msg' => collect($e->errors())->flatten()->first(), 'type' => 'danger']);
        } catch (ModelNotFoundException $e) {
            abort(404);
        } catch (Throwable $e) {
            return back()->with('toast', ['msg' => $this->postingFailed($e, __('تعذّر حذف المصروف — لم يتغيّر شيء.')), 'type' => 'danger']);
        }

        $expense = Expense::withTrashed()->where('business_id', $bid)->findOrFail($id);
        // والسطرُ عمودٌ بـ255 حرفًا — يُقصَّر صدرُه ويبقى السببُ، ولا يسقط على PostgreSQL بعد أن تمّ الحذف
        Activity::log('deleted', BooksPeriod::fit('حذف المصروف: '.$expense->reference, $why !== __('حذف المصروف') ? $why : null),
            ['subject_id' => $expense->id, 'subject_type' => 'expense']);

        return back()->with('toast', [
            'msg' => __('تم حذف المصروف'),
            'type' => 'warning',
            /*
             * و«تراجع» لا يُعرض لعكسٍ وقع في شهرٍ مضى: الإشعارُ يُرسل الاستعادةَ
             * بلا اختيارٍ ولا سبب، والخادمُ يردّها حينئذٍ دائمًا. فالاستعادةُ من
             * «المحذوفات» حيث يُسأل عنهما.
             */
            'undo' => $at && BooksPeriod::crosses($at) ? null
                : ['url' => route('admin.expenses.restore', $expense->id), 'label' => $expense->reference ?: $expense->type],
        ]);
    }

    /**
     * اختيارُ تصحيح الفترة السابقة وسببُه — يُرسَلان حين يعبر التصحيحُ حدَّ شهر.
     *
     * @return array{mode: ?string, reason: ?string}
     */
    private function correction(Request $request): array
    {
        $data = $request->validate([
            'correction' => ['nullable', 'string', Rule::in(BooksPeriod::MODES)],
            'correction_reason' => ['nullable', 'string', 'max:'.BooksPeriod::REASON_MAX],
        ]);

        return ['mode' => $data['correction'] ?? null, 'reason' => $data['correction_reason'] ?? null];
    }

    /** هل قيدُ هذا المصروف على حركته في شاشة المالية لا عليه؟ */
    private function bornOfAMovement(Expense $expense): bool
    {
        return Books::liveEntriesFor($expense)->isEmpty() && Books::movementEntryIsLive($expense);
    }

    /**
     * الشهور التي فيها مصروفٌ فعلًا — أحدثها أوّلًا، والجاري معها دائمًا.
     *
     * قائمةٌ تولَّد من التقويم تعرض شهورًا فارغة يفتحها التاجر فلا يجد شيئًا،
     * وقائمةٌ من البيانات وحدها تُسقط الشهر الجاري قبل أوّل مصروفٍ فيه —
     * فيفتح الشاشة في أوّل الشهر فلا يجد شهره.
     */
    private function months(int $bid): array
    {
        $found = Expense::where('business_id', $bid)->whereNotNull('spent_at')
            ->get(['spent_at'])->map(fn ($e) => $e->spent_at->format('Y-m'))->all();

        // collect() صراحةً: مجموعة Eloquent تبقى كذلك بعد map فيسقط unique
        // عليها بحثًا عن مفاتيح نماذج في مصفوفة نصوص
        return collect($found)->push(now()->format('Y-m'))
            ->unique()->sortDesc()->values()->all();
    }

    /** توليد الرقم المرجعي التالي للنشاط */
    private function nextReference(int $bid): string
    {
        // والمحذوفُ يُعدّ: مصروفٌ في السلّة يُستعاد بمرجعه، فلا يأخذه مصروفٌ جديد (كما في `PayrollAccruals`)
        $last = Expense::withTrashed()->where('business_id', $bid)->whereNotNull('reference')->orderByDesc('id')->value('reference');
        $n = ($last && preg_match('/(\d+)$/', $last, $m)) ? ((int) $m[1] + 1) : 1001;

        return 'EXP-'.$n;
    }
}
