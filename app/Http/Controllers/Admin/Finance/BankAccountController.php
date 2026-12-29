<?php

namespace App\Http\Controllers\Admin\Finance;

use App\Exceptions\ClosedPeriod;
use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\BankAccount;
use App\Models\BankStatementLine;
use App\Models\Business;
use App\Support\Bank;
use App\Support\Demo;
use App\Support\Ledger;
use App\Support\PaymobSettlements;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * الحسابات البنكية — بيانات كلّ حساب ورصيده وكشفه.
 *
 * لكلّ حساب ورقةٌ في شجرة الحسابات تُنشأ معه: بلا الورقة يبقى الرصيد رقمًا في
 * شاشةٍ لا يظهر في ميزان المراجعة ولا في الميزانية، فيقرأ المحاسب أصولًا
 * ينقصها ما في البنك.
 */
class BankAccountController extends Controller
{
    private function bid(): int { return auth()->user()->business_id ?? Demo::bid(); }

    public function index(): Response
    {
        $bid = $this->bid();
        Ledger::ensureSystemAccounts($bid);

        /*
         * ولا يُهيَّأ حسابٌ هنا.
         *
         * كان `Bank::account($bid)` يُنشئ صفًّا بلا اسمٍ ولا بنكٍ ولا آيبان
         * لمن ليس له حساب — من **قراءة** الشاشة. فحجب الحالةَ الفارغة
         * المكتوبة أسفل الجدول («أضف حساب نشاطك البنكي…») فلم تُعرض قطّ،
         * وولّد في الشجرة مالكًا لورقة «البنك» ليس هو بنكَ التاجر: يُضيف
         * حسابَه الحقيقيّ فيأخذ ورقةً أختًا لا يدخلها ريال.
         *
         * وحسابٌ بلا ورقةٍ في الشجرة يُستدرك هنا: الحسابات التي أُنشئت قبل
         * هذه النسخة لا `account_id` لها، وبلا ورقة يبقى رصيدها رقمًا في هذه
         * الشاشة لا يظهر في ميزان المراجعة ولا في الميزانية، ويُحذف الحساب
         * بلا حارسٍ لأن الحارس يسأل عن حركة ورقته.
         */
        BankAccount::where('business_id', $bid)->whereNull('account_id')->orderBy('id')->get()
            ->each(function (BankAccount $a) use ($bid) {
                /*
                 * والورقةُ وافتتاحيُّها معًا — وفترةٌ مقفلة لا تُسقط الصفحة.
                 *
                 * افتتاحيٌّ تاريخُه في فترةٍ أُقفلت لا يُكتب (`Ledger::post`).
                 * ولو بقيت الورقةُ مربوطةً بلا قيدها لما عاد هذا الاستدراكُ
                 * إليه أبدًا — فيتراجعان معًا، ويُعاد السؤال في الزيارة التالية،
                 * والشاشةُ تُفتح كما كانت.
                 */
                try {
                    DB::transaction(function () use ($bid, $a) {
                        $a->update(['account_id' => $this->leafFor($bid, $a)->id]);

                        // وحسابٌ نال ورقتَه الآن ينال قيدَ افتتاحيّه: الترحيل الذي
                        // استدرك الحسابات القديمة تخطّى من لا ورقةَ له يومَها
                        Bank::syncOpening($a->fresh(), auth()->id());
                    });
                } catch (ClosedPeriod) {
                    $a->refresh();
                }
            });

        $accounts = BankAccount::where('business_id', $bid)->with('account')
            ->orderByDesc('is_primary')->orderBy('id')->get();

        $lineCounts = BankStatementLine::where('business_id', $bid)
            ->selectRaw('bank_account_id, COUNT(*) total, MAX(date) until, SUM(CASE WHEN match_status = ? THEN 1 ELSE 0 END) matched', [BankStatementLine::MATCHED])
            ->groupBy('bank_account_id')->get()->keyBy('bank_account_id');

        // وأرصدةُ الأوراق كلِّها باستعلامٍ واحد لا واحدٍ لكلّ صفّ
        $balances = Account::balancesFor($accounts->pluck('account'));

        return Inertia::render('Admin/Finance/Banks', [
            'accounts' => $accounts->map(fn ($a) => [
                'id' => $a->id,
                'label' => $a->displayName(),
                'bank_name' => $a->bank_name,
                'account_name' => $a->account_name,
                'iban' => $a->iban,
                'opening_balance' => (float) $a->opening_balance,
                'opening_date' => optional($a->opening_date)->format('Y-m-d'),
                'active' => (bool) $a->active,
                'is_primary' => (bool) $a->is_primary,
                'balance' => $balances[$a->account_id] ?? 0.0,
                'account_code' => $a->account?->code,
                'lines' => (int) ($lineCounts[$a->id]->total ?? 0),
                'matched' => (int) ($lineCounts[$a->id]->matched ?? 0),
                // آخرُ يومٍ في كشفٍ استُورد — وبلا كشفٍ فالرصيدُ دفتريٌّ لم يُقابَل بشيء
                'statement_until' => isset($lineCounts[$a->id]->until) ? Carbon::parse($lineCounts[$a->id]->until)->toDateString() : null,
            ])->all(),
            'summary' => [
                'count' => $accounts->where('active', true)->count(),
                // والمجموعُ من `Bank::total` — هو نفسه الذي يقرؤه الملخّص
                'balance' => Bank::total($bid),
                // وما عند Paymob يُقال وحده ولا يُجمع معه: لم يصل البنكَ بعد، وتخرج منه رسومُه
                'paymob_waiting' => PaymobSettlements::clearing($bid),
            ],
            'today' => now()->format('Y-m-d'),
        ]);
    }

    public function store(Request $request)
    {
        $bid = $this->bid();
        $data = $this->rules($request);
        $this->confirmOpening($request, $bid, null, $data);

        DB::transaction(function () use ($bid, $data) {
            /*
             * المتجرُ قبل أوّل كتابة.
             *
             * إدراجُ الحساب يمسك صفَّ المتجر بقفل مشاركة (المفتاح الأجنبيّ)، ثمّ يطلب `Ledger::post`
             * قفلَه كاملًا. يدان معًا: كلٌّ تمسك المشاركةَ وتنتظر الأخرى فتُسقط القاعدةُ إحداهما (40P01).
             * فيؤخذ القفلُ هنا أوّلًا: الثانية تنتظر الأولى ثمّ تُكتب — وبه يُحسب «أوّلُ حسابٍ رئيسيّ»
             * والورقةُ ورمزُها تحت القفل نفسه فلا يأخذهما اثنان.
             */
            Business::whereKey($bid)->lockForUpdate()->first();

            $account = BankAccount::create($data + [
                'business_id' => $bid,
                // أوّل حسابٍ هو الرئيسيّ بالضرورة: بلا رئيسيّ لا وجهة لما لا يُنسب
                'is_primary' => ! BankAccount::where('business_id', $bid)->exists(),
            ]);

            $account->update(['account_id' => $this->leafFor($bid, $account)->id]);

            // والافتتاحيُّ يدخل الدفتر مقابلَ حقوق الملكية — لا يبقى خارجه
            Bank::syncOpening($account->fresh(), auth()->id());
        });

        \App\Support\Activity::log('created', 'أضاف حسابًا بنكيًّا: '.($data['label'] ?? $data['bank_name'] ?? ''));

        return back()->with('toast', ['msg' => __('أُضيف الحساب البنكي'), 'type' => 'success']);
    }

    public function update(Request $request, $id)
    {
        $bid = $this->bid();
        $account = BankAccount::where('business_id', $bid)->findOrFail($id);
        $data = $this->rules($request);
        $this->confirmOpening($request, $bid, $account, $data);

        /*
         * والحسابُ وقيدُه في معاملةٍ واحدة.
         *
         * كان الصفُّ يُحفظ أوّلًا ثمّ يُصحَّح القيد: افتتاحيٌّ جديد بتاريخٍ في
         * فترةٍ مقفلة يُردّ في الدفتر (`Ledger::post`) بعد أن حُفظ في الشاشة —
         * رقمان لا يتّفقان. فيُردّ الحفظُ كلُّه برسالته (`ClosedPeriod`).
         */
        DB::transaction(function () use ($bid, $account, $data) {
            $account->update($data);
            $dateMoved = $account->wasChanged('opening_date');

            /*
             * اسمُ الورقة يتبع اسم الحساب — إلا الورقة النظامية.
             *
             * «البنك» (1200) اسمٌ يعرفه كلّ محاسب ويقصده الترحيل التلقائي؛
             * تسميتُه باسم فرعٍ من فروع بنكٍ بعينه تُخفي ما هو.
             */
            if ($account->account && ! $account->account->system_key) {
                $account->account->update(['name' => __('البنك: ').$account->fresh()->displayName()]);
            } elseif (! $account->account) {
                $account->update(['account_id' => $this->leafFor($bid, $account->fresh())->id]);
            }

            /*
             * والافتتاحيُّ المصحَّح يُصحَّح في الدفتر معه.
             *
             * يُنادى في كلّ حفظ — و`syncOpening` لا تكتب شيئًا إن لم يتغيّر
             * المبلغ. فحفظُ الآيبان وحده لا يُنشئ قيدين، وتغييرُ الرقم يُعكس
             * القديمُ ويُكتب الجديد.
             */
            Bank::syncOpening($account->fresh(), auth()->id(), $dateMoved);
        });

        return back()->with('toast', ['msg' => __('حُفظ الحساب البنكي'), 'type' => 'success']);
    }

    /**
     * تعيين الحساب الرئيسيّ — واحدٌ لا غير.
     *
     * ═══ ولماذا بالاستعلام لا بالكائن ═══
     *
     * كان يُقرأ الكائن، ثمّ يُصفَّر العمود على كلّ الصفوف بالاستعلام، ثمّ
     * `$account->update(['is_primary' => true])`. والكائن قُرئ قبل التصفير
     * فهو يحمل `true` أصلًا — فلا يرى Eloquent تغييرًا **ولا يُرسل استعلامًا**.
     *
     * فمن ضغط «اجعله الرئيسيّ» على الحساب الرئيسيّ نفسه — وهو أوّل ما يُضغط
     * حين لا يكون في المتجر غيرُ حسابٍ واحد — بقي متجرُه **بلا رئيسيّ**. ولا
     * رسالةَ خطأ: الشاشة تقول «صار الحساب الرئيسيّ» وقد صار العكس. وعندها
     * يُكتب كلّ تحصيلٍ ببطاقةٍ أو تحويلٍ بلا حسابٍ بنكيّ، فلا يجد كشفُ
     * الحساب ما يُطابقه.
     */
    public function primary($id)
    {
        $bid = $this->bid();
        $account = BankAccount::where('business_id', $bid)->findOrFail($id);

        DB::transaction(function () use ($bid, $account) {
            BankAccount::where('business_id', $bid)->update(['is_primary' => false]);
            BankAccount::whereKey($account->id)->update(['is_primary' => true, 'active' => true]);
        });

        return back()->with('toast', ['msg' => __('صار الحساب الرئيسيّ'), 'type' => 'success']);
    }

    public function destroy($id)
    {
        $bid = $this->bid();
        $account = BankAccount::where('business_id', $bid)->findOrFail($id);

        /*
         * حسابٌ عليه حركةٌ في الدفتر لا يُحذف.
         *
         * حذفُه يقطع الصلة بين قيودٍ مرحَّلة وبين الحساب الذي جرت فيه: يبقى
         * المبلغ في ميزان المراجعة ولا يُعرف أيّ بنكٍ خرج منه.
         */
        if ($account->account && $account->account->lines()->exists()) {
            return back()->with('toast', ['msg' => __('على الحساب حركةٌ في الدفتر — أوقفه ولا تحذفه'), 'type' => 'warning']);
        }

        if ($account->is_primary && BankAccount::where('business_id', $bid)->count() > 1) {
            return back()->with('toast', ['msg' => __('عيّن حسابًا رئيسيًّا آخر قبل الحذف'), 'type' => 'warning']);
        }

        DB::transaction(function () use ($account) {
            // الكشف المستورد يتبع حسابه، وورقتُه في الشجرة تُغلق ولا تُحذف —
            // والورقة النظامية لا تُغلق: الترحيل التلقائي يقصدها بمفتاحها
            $account->lines()->delete();
            if ($account->account && ! $account->account->system_key) {
                $account->account->update(['active' => false]);
            }
            $account->delete();
        });

        \App\Support\Activity::log('deleted', 'حذف حسابًا بنكيًّا', ['subject_id' => $account->id]);

        return back()->with('toast', ['msg' => __('حُذف الحساب البنكي'), 'type' => 'warning']);
    }

    /** كشف حسابٍ واحد ومطابقته */
    public function statement(Request $request, $id = null)
    {
        $bid = $this->bid();

        $accounts = BankAccount::where('business_id', $bid)->orderByDesc('is_primary')->orderBy('id')->get();
        $current = ($id ? $accounts->firstWhere('id', (int) $id) : null) ?? $accounts->first();

        /*
         * ولا كشفَ بلا حساب.
         *
         * الشاشةُ كلُّها مبنيّةٌ على حسابٍ قائم — تعدّل بياناته وتستورد كشفه
         * وتُطابقه. وبلا واحدٍ كانت تُنشئ له صفًّا فارغًا لتعرض نفسها؛
         * والصوابُ أن تدلّه على البابَ الذي يُنشئ الحساب باسمه.
         */
        if (! $current) {
            return redirect()->route('admin.finance.index')
                ->with('toast', ['msg' => __('أضف حسابك البنكي أوّلًا ليُقرأ كشفه'), 'type' => 'warning']);
        }

        return Inertia::render('Admin/Finance/Statement', [
            'account' => Demo::bankAccount($current?->id),
            'statement' => Demo::bankStatement($current?->id),
            'lines' => Demo::bankLines($current?->id),
            'reconciliation' => Demo::reconciliationSummary($current?->id),
            'accounts' => $accounts->map(fn ($a) => ['id' => $a->id, 'label' => $a->displayName()])->all(),
            'today' => now()->format('Y-m-d'),
        ]);
    }

    /**
     * رصيدٌ افتتاحيٌّ بعد حركاتٍ في الدفتر يُؤكَّد بالرقمين قبل حفظه — انظر `Bank::beforeOpening`.
     *
     * ولا يُسأل من لم يغيّر مبلغًا ولا تاريخًا: تصحيحُ الآيبان لا يفتح سؤالًا عن رصيدٍ مضى.
     *
     * @param  array<string, mixed>  $data
     */
    private function confirmOpening(Request $request, int $bid, ?BankAccount $account, array $data): void
    {
        // وحقلٌ لم يُرسَل ليس حقلًا مُسح: يبقى التاريخُ المحفوظ (كما يُبقيه `update`)
        $date = array_key_exists('opening_date', $data)
            ? (filled($data['opening_date']) ? Carbon::parse($data['opening_date']) : null)
            : $account?->opening_date;
        $opening = round((float) $data['opening_balance'], 3);

        $same = $account !== null
            && abs(round((float) $account->opening_balance, 3) - $opening) < 0.0005
            && $account->opening_date?->toDateString() === $date?->toDateString();

        if (! $same && $date === null && abs($opening) >= 0.0005) {
            throw ValidationException::withMessages(['opening_date' => __('اكتب تاريخ الرصيد الافتتاحي — رصيدٌ بلا تاريخ لا يُعرف ما يسبقه.')]);
        }

        if ($same || $request->boolean('confirm_opening') || ! ($hit = Bank::beforeOpening($bid, $account, $opening, $date))) {
            return;
        }

        throw ValidationException::withMessages(['opening_confirm' => __(
            'في الدفتر :count حركة على هذا الحساب قبل :date، صافيها :net. بعد الحفظ يصير رصيده في الدفتر :ledger وفي كشف الحساب :statement. الأصحّ أن يسبق التاريخُ أوّلَ حركة، برصيد كشف البنك في ذلك اليوم.',
            ['count' => $hit['count'], 'date' => $date->toDateString(), 'net' => number_format($hit['net'], 3),
                'ledger' => number_format($hit['ledger'], 3), 'statement' => number_format($hit['statement'], 3)],
        )]);
    }

    private function rules(Request $request): array
    {
        $data = $request->validate([
            'label' => ['nullable', 'string', 'max:255'],
            'bank_name' => ['nullable', 'string', 'max:255'],
            'account_name' => ['nullable', 'string', 'max:255'],
            'iban' => ['nullable', 'string', 'max:64'],
            'opening_balance' => ['nullable', 'numeric'],
            // رصيدٌ افتتاحيٌّ بتاريخٍ لم يأتِ يُخفي كلَّ ما قبله من الكشف وهو في الدفتر
            'opening_date' => ['nullable', 'date', 'before_or_equal:today'],
            'active' => ['nullable', 'boolean'],
        ], ['opening_date.before_or_equal' => __('تاريخ الرصيد الافتتاحي لا يكون بعد اليوم.')]);

        // حقلٌ فارغ يعني صفرًا لا فراغًا: العمود لا يقبل NULL
        $data['opening_balance'] = ($data['opening_balance'] ?? '') === '' ? 0 : $data['opening_balance'];

        return $data;
    }

    /**
     * ورقةُ الحساب البنكي في الشجرة.
     *
     * الأوّل يأخذ ورقة «البنك» (1200) نفسها، وما بعده يأخذ ورقةً أختًا لها
     * تحت «الأصول» — **لا** ابنةً لها.
     *
     * وهذا الفرق ليس ترتيبًا في الشكل: لو صارت 1200 أبًا لتعطّل أمران معًا.
     * الأوّل أنّ الترحيل التلقائي يقصدها بمفتاحها `bank`، والحساب ذو الأبناء
     * لا يُرحَّل إليه — فيسقط كلّ بيعٍ بالبطاقة برسالةٍ لا يفهمها الكاشير.
     * والثاني أنّ سطورها القديمة تبقى عليها، فتُقرأ مرّةً فيها ومرّةً في
     * مجموع أبنائها: يتضخّم البنك في الميزانية بلا سبب ظاهر.
     */
    private function leafFor(int $bid, BankAccount $bankAccount): Account
    {
        $main = Ledger::account($bid, 'bank');

        if (! $main) {
            Ledger::ensureSystemAccounts($bid);
            $main = Ledger::account($bid, 'bank');
        }

        $taken = BankAccount::where('business_id', $bid)
            ->where('id', '!=', $bankAccount->id)
            ->where('account_id', $main->id)->exists();

        if (! $taken && ! $main->children()->exists()) {
            return $main;
        }

        $n = BankAccount::where('business_id', $bid)->count();

        return Account::create([
            'business_id' => $bid,
            'parent_id' => $main->parent_id,
            'code' => $this->freeCode($bid, (string) ((int) $main->code + $n * 10)),
            'name' => __('البنك: ').$bankAccount->displayName(),
            'type' => 'أصل',
            'normal_side' => 'debit',
        ]);
    }

    /** أوّل رمزٍ غير مشغول — الرمز فريدٌ في القاعدة فالتصادم يُسقط الحفظ */
    private function freeCode(int $bid, string $wanted): string
    {
        $code = $wanted;
        $n = 0;

        while (Account::where('business_id', $bid)->where('code', $code)->exists()) {
            $code = $wanted.'-'.(++$n);
        }

        return $code;
    }
}
