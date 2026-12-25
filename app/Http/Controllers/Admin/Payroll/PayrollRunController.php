<?php

namespace App\Http\Controllers\Admin\Payroll;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Models\EmployeeAdvance;
use App\Models\PayrollDeduction;
use App\Models\PayrollLine;
use App\Models\PayrollRun;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\Activity;
use App\Support\Demo;
use App\Support\EndOfService;
use App\Support\Ledger;
use App\Support\PayrollAccruals;
use App\Support\PayrollDraft;
use App\Support\PayrollMoney;
use App\Support\PayrollSwitches;
use App\Support\PenaltyRules;
use App\Support\Permissions;
use App\Support\Refusal;
use App\Support\ReportingPeriod;
use App\Support\SocialProtection;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

/**
 * مسيرة الرواتب — ثلاث حالات لا رابعة.
 *
 * مسودةٌ تُعدَّل، ومعتمدةٌ صارت مستحقًّا في الدفتر، ومصروفةٌ خرج مالُها.
 * والفصل بين «استُحقّ» و«صُرف» ليس تفصيلًا محاسبيًّا: راتبُ شهرٍ اعتُمد ولم
 * يُصرف التزامٌ قائم على المتجر، ودمجُه بالصرف يُخفي هذا الالتزام حتى يخرج
 * المال — فيُقرأ الشهر ربحًا وهو مدين برواتبه.
 *
 * والرجوع من حالةٍ إلى ما قبلها ممنوع: الاعتماد يترك قيدًا، والتراجع عن قيدٍ
 * يكون بقيدٍ عكسيّ لا بمحوه.
 *
 * ═══ ومن يفتح هذه الشاشة ═══
 *
 * كانت تحت قسم «الرواتب والموظفين» وحدَه، فمن مُنح القسمَ ليضيف موظّفًا أو
 * يصحّح مسمّاه كان يقرأ راتبَ كلّ من في المتجر ويعتمد المسيرة ويصرفها.
 * وصارت ثلاثةَ أفعالٍ تُمنح بأسمائها: قراءةٌ، واعتمادٌ يُنشئ الالتزام، وصرفٌ
 * يُخرج المال (انظر `PayrollPaymentController`).
 *
 * والمسودّةُ تُكتب وتُعدَّل وتُحذف بصلاحية القراءة نفسها: من يقرأ الرواتب
 * يجرّبها. وحارسُ الطلب يوافق حارسَ الشاشة، فلا بابٌ مغلقٌ في الشاشة
 * مفتوحٌ في الطلب.
 */
class PayrollRunController extends Controller
{
    private function bid(): int
    {
        return auth()->user()->business_id ?? Demo::bid();
    }

    /** قراءةُ الرواتب فعلٌ يُمنح باسمه — والمسودّةُ تُكتب بمن يقرأ */
    private function mustRead(): void
    {
        abort_if(! auth()->user()?->may(Permissions::PAYROLL_VIEW), 403);
    }

    public function index(Request $request): Response
    {
        $this->mustRead();

        $bid = $this->bid();
        Ledger::ensureSystemAccounts($bid);

        /*
         * ═══ والفترةُ تختار المسيرات (قرار المالك 2026-12-09) ═══
         *
         * المسيرةُ شهرٌ بعينه (`period`)، فالفترةُ تُبقي المسيراتِ التي يقع
         * شهرُها فيها، وبطاقاتُ المسيرة المختارة منها. و«كل الفترات» افتراضًا
         * كما كانت القائمة. والشهورُ المتاحة للفتح لا تتبعها — تُقرأ من كلّ المسيرات.
         */
        $period = ReportingPeriod::fromQuery($request->query(), 'all');
        $all = PayrollRun::where('business_id', $bid)->with('lines')
            ->orderByDesc('period')->orderByDesc('id')->get();
        $runs = $period->start === null && $period->end === null
            ? $all
            : $period->bound(PayrollRun::where('business_id', $bid)->with('lines'), 'period', date: true)
                ->orderByDesc('period')->orderByDesc('id')->get();

        $current = $request->query('run')
            ? $runs->firstWhere('id', (int) $request->query('run'))
            : $runs->first();

        return Inertia::render('Admin/Payroll/Index', [
            'runs' => $runs->map(fn ($r) => $this->runRow($r))->all(),
            'current' => $current ? $this->runDetail($current) : null,
            // الشهور التي لم تُفتح لها مسيرة بعد — لا تُقترح شهرٌ له مسيرة
            'openPeriods' => $this->openPeriods($bid, $all->pluck('period')->map->format('Y-m')->all()),
            'period' => $period->screen($bid),
            'filters' => $period->params(),
            'employeeCount' => $this->payableEmployees($bid)->count(),
            'today' => now()->format('Y-m-d'),
            // ومن يرى الزرّ هو من يملك الفعل
            'canApprove' => (bool) auth()->user()?->may(Permissions::PAYROLL_APPROVE),
            'canPay' => (bool) auth()->user()?->may(Permissions::PAYROLL_PAY),
        ]);
    }

    /**
     * فتح مسيرة الشهر — تُملأ من رواتب الموظّفين كما هي اليوم.
     *
     * والقيم تُنسخ إلى السطور ولا تُقرأ من الموظّف عند كل عرض: راتبٌ يُرفع في
     * مارس لا يجوز أن يُعيد كتابة مسيرة يناير.
     */
    public function store(Request $request)
    {
        $this->mustRead();

        $bid = $this->bid();

        $data = $request->validate([
            'period' => ['required', 'string', 'regex:/^\d{4}-\d{2}$/'],
        ]);

        $period = Carbon::createFromFormat('Y-m-d', $data['period'].'-01')->startOfMonth();

        if (PayrollRun::where('business_id', $bid)->whereDate('period', $period)->exists()) {
            return back()->withErrors(['period' => __('لهذا الشهر مسيرةٌ مفتوحة أصلًا')]);
        }

        if (PayrollDraft::payableEmployees($bid, $period)->isEmpty()) {
            return back()->withErrors(['period' => __('لا موظّف له راتبٌ مسجَّل — اضبط الرواتب في صفحة الموظفين أولًا')]);
        }

        $run = PayrollDraft::open($bid, $period, auth()->id());

        if ($run === null) {
            return back()->withErrors(['period' => __('لهذا الشهر مسيرةٌ مفتوحة أصلًا')]);
        }

        Activity::log('created', 'فتح مسيرة رواتب '.$period->format('Y-m'));

        return redirect()->route('admin.payroll.index', ['run' => $run->id])
            ->with('toast', ['msg' => __('فُتحت مسيرة :m', ['m' => $period->format('Y-m')]), 'type' => 'success']);
    }

    /** تعديل سطر — ما دامت المسيرة مسودة */
    public function updateLine(Request $request, $id)
    {
        $this->mustRead();

        $bid = $this->bid();
        $line = PayrollLine::whereHas('run', fn ($q) => $q->where('business_id', $bid))->findOrFail($id);

        /*
         * ولا يكتب أحدٌ راتبَه بيده — إلّا صاحبُ النشاط.
         *
         * سطرُ المسيرة يُعدَّل بقراءتها (`payroll.view`)، ومن يملك الاعتمادَ والصرفَ
         * معها يرفع راتبَه ثمّ يعتمده ثمّ يصرفه. وهو عينُ ما يمنعه حارسُ الموظّفين
         * (`EmployeeController::refuseRaisingMyself`) — فيُمنع هنا كذلك.
         */
        abort_if((int) $line->user_id === (int) auth()->id() && ! Permissions::isOwner(auth()->user()), 403);

        if (! $line->run->isEditable()) {
            return back()->with('toast', ['msg' => __('المسيرة اعتُمدت — لا تُعدَّل سطورها'), 'type' => 'warning']);
        }

        $data = $request->validate([
            'basic' => ['required', 'numeric', 'min:0'],
            'allowances' => ['required', 'numeric', 'min:0'],
            'overtime' => ['required', 'numeric', 'min:0'],
            'deductions' => ['required_without:items', 'nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:255'],
            // بنودُ الخصم (اختياري): نوعٌ ومبلغٌ وسبب. غيابُها = الحقلُ الواحدُ القديم.
            'items' => ['nullable', 'array', 'max:20'],
            'items.*.type' => ['required', Rule::in(PayrollDeduction::TYPES)],
            'items.*.amount' => ['required', 'numeric', 'gt:0'],
            'items.*.reason' => ['nullable', 'string', 'max:255'],
            'items.*.employee_advance_id' => ['nullable', 'integer'],
            // حقولُ الجزاء الإداريّ — تُلزَم بالمفتاح `payroll_penalty_liability` تحت القفل في الحفظ لا هنا
            'items.*.penalty_notice_on' => ['nullable', 'date'],
            'items.*.penalty_hearing_on' => ['nullable', 'date'],
            'items.*.penalty_days' => ['nullable', 'numeric', 'gt:0', 'max:5'],
        ]);

        $items = collect($data['items'] ?? [])->values();
        if ($request->has('items')) {
            $data['deductions'] = round((float) $items->sum('amount'), 3);
        }

        /*
         * ولا يُخصم من أحدٍ أكثر ممّا استحقّ.
         *
         * الصافي يُقصّ عند الصفر (`PayrollLine::computeNet`) والخصمُ يُجمع
         * كاملًا في مجاميع المسيرة، فيفترق ما يجب أن يجتمع: إجماليٌّ ناقصَ
         * خصمٍ لا يساوي الصافي. وقيدُ الاعتماد يُبنى من هذه الثلاثة، فيخرج
         * دائنُه أكبر من مدينه ويُرفض.
         *
         * فتصير المسيرة بابًا مسدودًا: تُحفظ ولا تُعتمد أبدًا، والرسالة تقول
         * إنّ القيد لا يتوازن ولا تقول أيُّ موظّفٍ سبّب ذلك. والردّ هنا —
         * حيث يُكتب الرقم ويُرى الموظّف — لا هناك.
         */
        $earned = round((float) $data['basic'] + (float) $data['allowances'] + (float) $data['overtime'], 3);

        if (round((float) $data['deductions'], 3) > $earned) {
            throw ValidationException::withMessages([
                'deductions' => __('الخصم أكبر من مستحقّ :name (:earned) — لا يُخصم أكثر ممّا استحقّ.', [
                    'name' => $line->employee_name,
                    'earned' => Demo::money($earned),
                ]),
            ]);
        }

        $saved = DB::transaction(function () use ($line, $data, $items, $request, $bid) {
            /*
             * المسيرة والسلف تُقفل قبل الفحص والكتابة.
             *
             * الاعتماد يقفل المسيرة ويقرأ البنود. بلا قفلٍ هنا يقرأ التعديلُ «مسودة»
             * ثم يعتمدها غيره ثم يكتب بنودًا جديدة: قيدٌ يقول شيئًا وبنودٌ تقول غيره.
             * والسلفةُ تُقفل كي لا يتجاوز قسطان في مسودّتين رصيدَها كلٌّ يراه كافيًا.
             */
            $run = $this->lockedDraft($bid, $line->payroll_run_id);
            if (! $run) {
                return false;
            }
            // والسطرُ يُقرأ ثانيةً: نسخةٌ سبقت القفل تُسقط من الكتابة ما ظنّته لم يتغيّر، فيفترق الصافي عن أجزائه — ومن حُذف سطرُه فلا سطرَ يُحفظ
            $line->refresh();
            $advanceIds = $items->where('type', 'advance_installment')->pluck('employee_advance_id')->filter()->unique()->all();
            if ($advanceIds) {
                EmployeeAdvance::whereIn('id', $advanceIds)->orderBy('id')->lockForUpdate()->get();
            }

            /*
             * الجزاءُ الإداريّ: حقولُه إلزاميّةٌ حين يكون المفتاح مشغّلًا — يُقرأ مرّةً هنا بعد قفل المتجر.
             * أساسُ الحساب أساسيُّ السطر المحفوظ الآن، وأيامُ الشهر تقويميّة.
             */
            Business::whereKey($bid)->lockForUpdate()->first();
            if (PayrollSwitches::on($bid, PayrollSwitches::PENALTY_LIABILITY)) {
                $basicBaisa = PayrollMoney::of($data['basic']);
                $daysInMonth = $run->period->daysInMonth;
                $penaltyDays100 = 0;
                foreach ($items as $i => $item) {
                    if ($item['type'] !== 'penalty') {
                        continue;
                    }
                    $problem = PenaltyRules::problem($item, $basicBaisa, $daysInMonth);
                    $penaltyDays100 += intdiv(PayrollMoney::of($item['penalty_days'] ?? 0), 10);
                    if ($problem === null && $penaltyDays100 > 500) {
                        $problem = ['penalty_days', __('أيام الجزاء لا تزيد على 5 أيام في الشهر.')];
                    }
                    if ($problem !== null) {
                        [$field, $problem] = $problem;
                        throw ValidationException::withMessages(["items.$i.$field" => $problem]);
                    }
                }
            }

            $seen = [];
            foreach ($items as $i => $item) {
                if ($item['type'] !== 'advance_installment') {
                    continue;
                }
                $advance = EmployeeAdvance::where('business_id', $bid)
                    ->where('user_id', $line->user_id)->find($item['employee_advance_id'] ?? 0);
                if (! $advance) {
                    throw ValidationException::withMessages(["items.$i.employee_advance_id" => __('اختر سلفةً مسجَّلةً لهذا الموظّف.')]);
                }
                if (isset($seen[$advance->id])) {
                    throw ValidationException::withMessages(["items.$i.amount" => __('قسطٌ واحدٌ للسلفة في السطر — لا قسطان.')]);
                }
                $seen[$advance->id] = true;
                if (round((float) $item['amount'], 3) > $advance->reserved($line->id)) {
                    throw ValidationException::withMessages(["items.$i.amount" => __('القسط أكبر من رصيد السلفة (:left) — لا يُسترد أكثر ممّا صُرف.', [
                        'left' => Demo::money(max(0, $advance->reserved($line->id))),
                    ])]);
                }
            }

            $line->fill(collect($data)->except('items')->all());
            $line->net = $line->computeNet();
            $line->save();

            if ($request->has('items')) {
                PayrollDeduction::where('payroll_line_id', $line->id)->delete();
                foreach ($items as $item) {
                    PayrollDeduction::create([
                        'business_id' => $bid, 'payroll_line_id' => $line->id, 'type' => $item['type'],
                        'amount' => round((float) $item['amount'], 3), 'reason' => $item['reason'] ?? null,
                        'employee_advance_id' => $item['type'] === 'advance_installment' ? $item['employee_advance_id'] : null,
                        // حقولُ الجزاء لا تُحفظ إلا لبند جزاء
                        'penalty_notice_on' => $item['type'] === 'penalty' ? ($item['penalty_notice_on'] ?? null) : null,
                        'penalty_hearing_on' => $item['type'] === 'penalty' ? ($item['penalty_hearing_on'] ?? null) : null,
                        'penalty_days' => $item['type'] === 'penalty' ? ($item['penalty_days'] ?? null) : null,
                    ]);
                }
            } else {
                // الحقلُ الواحد القديم يكتب المجموع: بنودٌ سابقة لم تعد تصفه
                PayrollDeduction::where('payroll_line_id', $line->id)->delete();
            }

            $run->recalculate();

            return true;
        });

        if (! $saved) {
            return back()->with('toast', ['msg' => __('المسيرة اعتُمدت — لا تُعدَّل سطورها'), 'type' => 'warning']);
        }

        // صفُّ مصروف راتبه يتبع السطر (المسودّة وحدها تُعدَّل)
        PayrollAccruals::safely($bid, $line->run->period);

        return back()->with('toast', ['msg' => __('حُفظ السطر'), 'type' => 'success']);
    }

    /**
     * إضافة سطرٍ لمسودّة — موظّفٌ غادر أو لم يكن له راتبٌ عند فتحها (المغادر يسقط).
     *
     * فتحُ المسيرة يأخذ «النشِطين براتب» فقط، فمن غادر في منتصف الشهر لا سطرَ له
     * وتبقى أيّامُه المعمول بها بلا مستحقّ. فالسطرُ يُضاف بيد المسؤول: أيَّ موظّفٍ
     * في المتجر (مغادرًا أو بلا راتب مسجَّل)، مرّةً واحدة في المسيرة، والمبالغُ تُكتب
     * ولا تُقرأ من الموظّف. وغيرُ المسودّة لا يُلمس، ولا يضيف أحدٌ سطرَه هو إلّا صاحبُ النشاط.
     */
    public function addLine(Request $request, $id)
    {
        $this->mustRead();

        $bid = $this->bid();
        $run = PayrollRun::where('business_id', $bid)->findOrFail($id);

        if (! $run->isEditable()) {
            return back()->with('toast', ['msg' => __('المسيرة اعتُمدت — لا تُعدَّل سطورها'), 'type' => 'warning']);
        }

        $data = $request->validate([
            'user_id' => ['required', 'integer'],
            'basic' => ['required', 'numeric', 'min:0'],
            'allowances' => ['required', 'numeric', 'min:0'],
            'overtime' => ['required', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:255'],
        ]);

        $employee = User::where('business_id', $bid)->find($data['user_id']);
        if (! $employee) {
            throw ValidationException::withMessages(['user_id' => __('اختر موظّفًا من المتجر.')]);
        }
        abort_if((int) $employee->id === (int) auth()->id() && ! Permissions::isOwner(auth()->user()), 403);

        if ($run->lines()->where('user_id', $employee->id)->exists()) {
            throw ValidationException::withMessages(['user_id' => __('للموظّف سطرٌ في هذه المسيرة أصلًا.')]);
        }

        if (round((float) $data['basic'] + (float) $data['allowances'] + (float) $data['overtime'], 3) <= 0) {
            throw ValidationException::withMessages(['basic' => __('سطرٌ بلا مستحقّ لا يُضاف.')]);
        }

        $added = DB::transaction(function () use ($bid, $id, $employee, $data) {
            // الفحصان أعلاه وقعا قبل القفل: مسيرةٌ اعتُمدت بعدهما يزيد سطرُها عمّا قُيّد، وضغطتان تضيفان سطرين لموظّفٍ واحد
            $run = $this->lockedDraft($bid, $id);
            if (! $run) {
                return false;
            }
            if ($run->lines()->where('user_id', $employee->id)->exists()) {
                throw ValidationException::withMessages(['user_id' => __('للموظّف سطرٌ في هذه المسيرة أصلًا.')]);
            }

            $line = new PayrollLine([
                'payroll_run_id' => $run->id,
                'user_id' => $employee->id,
                'employee_name' => $employee->name,
                'basic' => round((float) $data['basic'], 3),
                'allowances' => round((float) $data['allowances'], 3),
                'overtime' => round((float) $data['overtime'], 3),
                'notes' => $data['notes'] ?? null,
            ]);
            $line->net = $line->computeNet();
            $line->save();
            $run->recalculate();

            return true;
        });

        if (! $added) {
            return back()->with('toast', ['msg' => __('المسيرة اعتُمدت — لا تُعدَّل سطورها'), 'type' => 'warning']);
        }

        PayrollAccruals::safely($bid, $run->period);

        return back()->with('toast', ['msg' => __('أُضيف السطر'), 'type' => 'success']);
    }

    /** حذف سطر من مسودة — موظّفٌ لا يستحقّ راتب هذا الشهر */
    public function destroyLine($id)
    {
        $this->mustRead();

        $bid = $this->bid();
        $line = PayrollLine::whereHas('run', fn ($q) => $q->where('business_id', $bid))->findOrFail($id);

        if (! $line->run->isEditable()) {
            return back()->with('toast', ['msg' => __('المسيرة اعتُمدت — لا تُعدَّل سطورها'), 'type' => 'warning']);
        }

        $run = $line->run;
        $deleted = DB::transaction(function () use ($bid, $line) {
            // سطرٌ يُحذف بعد الاعتماد يترك في الدفتر راتبًا لا سطرَ له
            $run = $this->lockedDraft($bid, $line->payroll_run_id);
            if (! $run) {
                return false;
            }
            $line->refresh();
            $line->delete();
            $run->recalculate();

            return true;
        });

        if (! $deleted) {
            return back()->with('toast', ['msg' => __('المسيرة اعتُمدت — لا تُعدَّل سطورها'), 'type' => 'warning']);
        }

        PayrollAccruals::safely($bid, $run->period);

        return back()->with('toast', ['msg' => __('حُذف السطر'), 'type' => 'warning']);
    }

    /**
     * الاعتماد — يقيّد المستحقّ ولا يصرف شيئًا.
     *
     * مصروف الرواتب مدين، والرواتب المستحقّة دائنة. وبعده تصير المسيرة وثيقةً
     * لا تُعدَّل: تعديلُ سطرٍ بعد اعتماده يجعل الدفتر يقول غير ما تقوله المسيرة.
     */
    public function approve($id)
    {
        if (! auth()->user()?->may(Permissions::PAYROLL_APPROVE)) {
            abort(403);
        }

        $bid = $this->bid();
        $run = PayrollRun::where('business_id', $bid)->with('lines')->findOrFail($id);

        if ($run->status !== 'مسودة') {
            return back()->with('toast', ['msg' => __('المسيرة معتمدةٌ أصلًا'), 'type' => 'info']);
        }

        if ($run->lines->isEmpty() || (float) $run->net <= 0) {
            return $this->refuseApproval(__('مسيرةٌ بلا صافٍ لا تُعتمد'));
        }

        /*
         * وسطرٌ خصمُه أكبر من مستحقّه يُوقف الاعتماد باسمه.
         *
         * الحدُّ يقع عند حفظ السطر، لكنّ صفوفًا كُتبت قبله تبقى في القاعدة.
         * والقيد يُبنى من مجاميع الثلاثة، فيخرج دائنُه أكبر من مدينه ويرفضه
         * الدفتر برسالة «لا يتوازن» — صحيحةٌ ولا تدلّ على شيء يُصلَح.
         */
        foreach ($run->lines as $line) {
            $earned = round((float) $line->basic + (float) $line->allowances + (float) $line->overtime, 3);

            if (round((float) $line->deductions, 3) > $earned) {
                return $this->refuseApproval(__('خصم :name أكبر من مستحقّه — صحّح سطره قبل الاعتماد.', [
                    'name' => $line->employee_name,
                ]));
            }
        }

        try {
            /*
             * ═══ وما يُكتب في السجلّ هو ما وقع تحت القفل ═══
             *
             * المعاملةُ تُعيد قراءةَ الحال مقفلةً وتنصرف إن سبقها غيرُها —
             * وهو الصواب، والدفترُ لا يحمل قيدين. لكنّ ما بعدها كان يُكتب
             * على كلّ حال: سطرٌ في سجلّ النشاط يقول «اعتمد مسيرة ٢٠٢٧-٠٢»
             * ورسالةٌ خضراء تقول «اعتُمدت وقُيّد المستحقّ».
             *
             * فضغطتان — أو مديران يفتحان المسيرة نفسَها — تكتبان **اعتمادين
             * لاعتمادٍ واحد**، باسمين وساعتين. وهو أوّلُ ما يُرجَع إليه حين
             * يُسأل «من اعتمد رواتب هذا الشهر؟» — فيُجيب باثنين.
             */
            $approved = DB::transaction(function () use ($bid, $run) {
                /*
                 * والحال تُقرأ ثانيةً تحت قفل.
                 *
                 * الفحص أعلاه يقع قبل المعاملة. فضغطتان على «اعتماد» — أو
                 * مديران يفتحان المسيرة نفسها — تُقيّدان مصروف الرواتب مرّتين
                 * ومستحقَّها مرّتين: كلفةُ عمالةٍ مضاعفة في قائمة الدخل،
                 * والتزامٌ مضاعف في الميزانية. والقيدان صحيحان كلاهما في
                 * نفسه، فلا يختلّ الميزان ولا يشتكي شيء.
                 */
                $fresh = PayrollRun::where('business_id', $bid)->lockForUpdate()->find($run->id);
                if (! $fresh || $fresh->status !== 'مسودة') {
                    return false;
                }

                $lines = [];

                /*
                 * السطور والبنود تُقرأ بعد القفل لا قبله: تعديلٌ سبق الاعتماد بلحظة
                 * يجب أن يظهر في القيد (والتعديل نفسه يقفل المسيرة فلا يتخلّل).
                 */
                $fresh->load('lines');
                // ومسيرةٌ أُفرغت من سطورها والاعتمادُ ينتظر القفل لا تُعتمد خاوية
                if ($fresh->lines->isEmpty() || (float) $fresh->net <= 0) {
                    throw new RuntimeException(__('مسيرةٌ بلا صافٍ لا تُعتمد'));
                }
                $advanceIds = PayrollDeduction::whereIn('payroll_line_id', $fresh->lines->pluck('id'))
                    ->where('type', 'advance_installment')->pluck('employee_advance_id')->filter()->unique()->all();
                if ($advanceIds) {
                    foreach (EmployeeAdvance::whereIn('id', $advanceIds)->orderBy('id')->lockForUpdate()->get() as $adv) {
                        $thisRun = (float) PayrollDeduction::where('employee_advance_id', $adv->id)
                            ->whereIn('payroll_line_id', $fresh->lines->pluck('id'))->sum('amount');
                        if (round($adv->remaining() - $thisRun, 3) < 0) {
                            throw new RuntimeException(__('أقساط السلف في هذه المسيرة تتجاوز رصيد سلفةٍ — راجع الأقساط ثم اعتمد.'));
                        }
                    }
                }

                /*
                 * معالجة الخصومات.
                 *
                 * قسطُ السلفة يخفّض «سلف الموظفين» دائمًا، أيًّا كان المفتاح: السلفةُ
                 * قُيّدت أصلًا مدينةً في ذلك الحساب، واستردادُها إيرادًا يُضخّم الدخلَ
                 * ويُبقي السلفةَ أصلًا للأبد.
                 *
                 * وبقيّة الخصم بسياسة `payroll_deduction_treatment` في سجلّ السياسات (مطفأة، قرار 3):
                 *  - مطفأة = السلوك القائم: إيراد آخر 4800.
                 *  - مشغّلة (`by_type`): غيابٌ وتأخير تخفيضٌ لمصروفه، وجزاءٌ وأخرى (وما لا بنودَ له
                 *    في مسيراتٍ قديمة) إيرادٌ آخر.
                 * والدفترُ يرفض طرفين على حسابٍ واحد في قيدٍ، فيُصافى التخفيضُ في سطر الموظف.
                 * لا إعادة احتساب لمسيرةٍ اعتُمدت، ولا واجهة للمفتاح قبل قرار المحاسب.
                 */
                // المفتاحُ يُقرأ مرّةً هنا، بعد قفل المسيرة وقفل المتجر — كما تقرؤه كلُّ عمليّةٍ ماليّة
                Business::whereKey($bid)->lockForUpdate()->first();
                $policy = AccountingPolicies::snapshot($bid, [
                    PayrollSwitches::DEDUCTION_TREATMENT, PayrollSwitches::EOSB,
                    PayrollSwitches::SOCIAL_PROTECTION, PayrollSwitches::PENALTY_LIABILITY,
                ]);
                $byType = $policy[PayrollSwitches::DEDUCTION_TREATMENT] !== null;
                $eosbOn = $policy[PayrollSwitches::EOSB] !== null;
                $spOn = $policy[PayrollSwitches::SOCIAL_PROTECTION] !== null;
                $penaltyOn = $policy[PayrollSwitches::PENALTY_LIABILITY] !== null;
                $toIncome = 0.0;
                $toAdvances = 0.0;
                $itemsByLine = PayrollDeduction::whereIn('payroll_line_id', $fresh->lines->pluck('id'))->get()->groupBy('payroll_line_id');

                /*
                 * ═══ مكافأة الخدمة والحماية الاجتماعية والجزاء — أعدادٌ صحيحة بالبيسة، ولا تعمل إلا بمفاتيحها ═══
                 * ما قيّده كلُّ بابٍ يُكتب على السطر (`NULL` = المفتاحُ مطفأ ساعةَ الاعتماد، `0` = مشغّلٌ ولم يُقيَّد شيء).
                 */
                $flags = ($eosbOn || $spOn)
                    ? User::where('business_id', $bid)->whereIn('id', $fresh->lines->pluck('user_id')->filter())
                        ->get(['id', 'covered_by_art61', 'social_protection_covered'])->keyBy('id')
                    : collect();
                $rates = collect();
                if ($spOn) {
                    $rates = SocialProtection::rowsOn($bid, $run->period->copy()->endOfMonth());
                    SocialProtection::assertUnambiguous($rates);
                }
                $extra = [];
                $post = ['eosb' => [], 'sp_employer' => [], 'sp_employee' => [], 'penalty' => 0];
                $totalEmployee = 0;

                // سطرٌ لكل موظّف: بعد سنتين يُسأل «ممّ تكوّن مصروف الرواتب؟»
                foreach ($fresh->lines as $line) {
                    $gross = round((float) $line->basic + (float) $line->allowances + (float) $line->overtime, 3);
                    $ded = round((float) $line->deductions, 3);
                    $typed = $itemsByLine[$line->id] ?? collect();
                    $adv = round((float) $typed->where('type', 'advance_installment')->sum('amount'), 3);
                    $rest = round($ded - $adv, 3);
                    $reducing = $byType
                        ? round((float) $typed->whereIn('type', ['absence', 'lateness'])->sum('amount'), 3)
                        : 0.0;
                    $gross = round($gross - $reducing, 3);
                    $toAdvances += $adv;
                    $toIncome += round($rest - $reducing, 3);
                    if ($gross > 0) {
                        $lines[] = ['account' => 'salaries', 'debit' => $gross, 'memo' => $line->employee_name];
                    }

                    $record = [];
                    if ($penaltyOn) {
                        // الجزاءُ المحتجز يخرج من «إيراد آخر»: يقرؤه الاعتمادُ التزامًا مؤقّتًا
                        $penBaisa = (int) $typed->where('type', 'penalty')->sum(fn ($i) => PayrollMoney::of($i->amount));
                        foreach ($typed->where('type', 'penalty') as $i) {
                            $problem = PenaltyRules::problem([
                                'amount' => $i->amount, 'penalty_notice_on' => $i->penalty_notice_on, 'penalty_hearing_on' => $i->penalty_hearing_on,
                                'penalty_days' => $i->penalty_days,
                            ], PayrollMoney::of($line->basic), $run->period->daysInMonth);
                            if ($problem !== null) {
                                throw new RuntimeException($line->employee_name.': '.$problem[1]);
                            }
                        }
                        $toIncome -= PayrollMoney::amount($penBaisa);
                        $post['penalty'] += $penBaisa;
                        $record['penalty_held'] = PayrollMoney::dec($penBaisa);
                    }
                    $flag = $flags[$line->user_id] ?? null;
                    if ($eosbOn) {
                        $accrual = $flag && $flag->covered_by_art61 ? EndOfService::accrual(PayrollMoney::of($line->basic)) : 0;
                        $record['eosb_accrued'] = PayrollMoney::dec($accrual);
                        if ($accrual > 0) {
                            $post['eosb'][] = ['memo' => $line->employee_name, 'amount' => $accrual];
                        }
                    }
                    if ($spOn) {
                        $sp = $flag && $flag->social_protection_covered
                            ? SocialProtection::compute($rates, PayrollMoney::of($line->basic), PayrollMoney::of($line->allowances))
                            : ['employer' => 0, 'employee' => 0];
                        if ($sp['employee'] > PayrollMoney::of($line->net)) {
                            throw new RuntimeException(__('حصّة :name من الحماية الاجتماعية أكبر من صافي راتبه — صحّح سطره قبل الاعتماد.', ['name' => $line->employee_name]));
                        }
                        $record['sp_employer'] = PayrollMoney::dec($sp['employer']);
                        $record['sp_employee'] = PayrollMoney::dec($sp['employee']);
                        if ($sp['employer'] > 0) {
                            $post['sp_employer'][] = ['memo' => $line->employee_name, 'amount' => $sp['employer']];
                        }
                        $totalEmployee += $sp['employee'];
                    }
                    if ($record) {
                        $extra[$line->id] = $record;
                    }
                }

                // مدينٌ في المصروف ودائنٌ في المخصّص/المستحقّ — قبل سطر 2200 الأخير، ولا شيء منها بمفاتيحَ مطفأة
                foreach ($post['eosb'] as $e) {
                    $lines[] = ['account' => 'eosb_expense', 'debit' => PayrollMoney::amount($e['amount']), 'memo' => $e['memo']];
                }
                if ($post['eosb']) {
                    $lines[] = ['account' => 'eosb_provision', 'credit' => PayrollMoney::amount(array_sum(array_column($post['eosb'], 'amount'))), 'memo' => __('استحقاق مكافأة نهاية الخدمة')];
                }
                foreach ($post['sp_employer'] as $e) {
                    $lines[] = ['account' => 'social_protection_expense', 'debit' => PayrollMoney::amount($e['amount']), 'memo' => $e['memo']];
                }
                if ($post['sp_employer']) {
                    $lines[] = ['account' => 'social_protection_payable', 'credit' => PayrollMoney::amount(array_sum(array_column($post['sp_employer'], 'amount'))), 'memo' => __('حصة صاحب العمل')];
                }
                if ($totalEmployee > 0) {
                    $lines[] = ['account' => 'social_protection_payable', 'credit' => PayrollMoney::amount($totalEmployee), 'memo' => __('حصة الموظفين المحجوزة')];
                }

                if (round($toAdvances, 3) > 0) {
                    $lines[] = ['account' => 'employee_advances', 'credit' => round($toAdvances, 3), 'memo' => __('أقساط سلف')];
                }
                if (round($toIncome, 3) > 0) {
                    $lines[] = ['account' => 'other_income', 'credit' => round($toIncome, 3), 'memo' => __('خصومات المسيرة')];
                }

                if ($post['penalty'] > 0) {
                    $lines[] = ['account' => 'penalties_held', 'credit' => PayrollMoney::amount($post['penalty']), 'memo' => __('جزاءات محتجزة')];
                }

                // حصّةُ الموظف من الحماية الاجتماعية تنقص ما يُستحقّ له — لا ما يُصرف من الأجر المقيَّد مصروفًا
                $netBaisa = PayrollMoney::of($fresh->net) - $totalEmployee;
                $lines[] = ['account' => 'salaries_payable', 'credit' => PayrollMoney::amount($netBaisa)];

                Ledger::post(
                    $bid,
                    __('رواتب :m', ['m' => $run->period->format('Y-m')]),
                    $lines,
                    $run->period->copy()->endOfMonth(),
                    'رواتب',
                    null,
                    auth()->id(),
                    $run,
                );

                // ما قُيّد يُكتب على السطر؛ وصافي السطر ينقص بحجز الحماية الاجتماعية فيتبعه الصرفُ والمجاميع
                foreach ($fresh->lines as $line) {
                    $record = $extra[$line->id] ?? null;
                    if ($record) {
                        if (isset($record['sp_employee'])) {
                            $record['net'] = PayrollMoney::dec(PayrollMoney::of($line->net) - PayrollMoney::of($record['sp_employee']));
                        }
                        $line->update($record);
                    }
                }
                // وعلى النسخة المقفولة: المقروءةُ قبل القفل تُسقط من الكتابة مجموعًا ظنّته لم يتغيّر
                if ($extra) {
                    $fresh->recalculate();
                }

                $fresh->update(['status' => 'معتمدة', 'approved_at' => now()]);

                return true;
            });
        } catch (RuntimeException $e) {
            return $this->refuseApproval(Refusal::message($e));
        }

        // ومن سبقه غيرُه لا يُكتب له اعتماد: الردُّ ردُّ «معتمدةٌ أصلًا» نفسُه
        if (! $approved) {
            return back()->with('toast', ['msg' => __('المسيرة معتمدةٌ أصلًا'), 'type' => 'info']);
        }

        // الاعتماد يثبّت أرقامَ الصفوف كما اعتُمدت (صافي السطر بعد حصّة الحماية الاجتماعية)
        PayrollAccruals::safely($bid, $run->period);

        Activity::log('updated', 'اعتمد مسيرة '.$run->period->format('Y-m'), ['subject_id' => $run->id]);

        return back()->with('toast', ['msg' => __('اعتُمدت المسيرة وقُيّد المستحقّ'), 'type' => 'success']);
    }

    /** حذف مسيرة — ما دامت مسودة لم تدخل الدفتر */
    /**
     * رفضُ الاعتماد يُقال للمدير بصوتٍ يراه.
     *
     * كان الرفض يعود خطأً في حقلٍ اسمه approve، وصفحة المسيرة لا تعرض حقلًا
     * بهذا الاسم — فيضغط المدير «اعتماد» ولا يرى شيئًا، ويظنّ أنّه اعتمد.
     * وأخطرُ ذلك رفضُ الفترة المقفلة: يبقى الشهر بلا رواتب ولا يعلم أحد.
     *
     * فالرفض يصل الآن تنبيهًا أحمر بالنصّ نفسه — بالتنبيه الذي تعرضه كلّ
     * صفحات أبعاد — ويبقى خطأ الحقل كما كان لمن يقرؤه.
     */
    private function refuseApproval(string $message)
    {
        return back()
            ->withErrors(['approve' => $message])
            ->with('toast', ['msg' => $message, 'type' => 'danger']);
    }

    public function destroy($id)
    {
        $this->mustRead();

        $bid = $this->bid();
        $run = PayrollRun::where('business_id', $bid)->findOrFail($id);

        // والحالُ تُسأل تحت القفل: حذفٌ يسبقه اعتمادٌ يمحو السطورَ ويترك قيدَها في الدفتر بلا مسيرة
        $deleted = DB::transaction(function () use ($bid, $id) {
            $run = $this->lockedDraft($bid, $id);
            if (! $run) {
                return false;
            }
            Activity::log('deleted', 'حذف مسيرة '.$run->period->format('Y-m'), ['subject_id' => $run->id]);
            $run->delete();

            return true;
        });

        if (! $deleted) {
            return back()->with('toast', [
                'msg' => __('المسيرة دخلت الدفتر — لا تُحذف'),
                'type' => 'warning',
            ]);
        }

        // وبلا مسيرةٍ يعود صفُّ كلّ موظّفٍ متوقَّعًا من راتبه
        PayrollAccruals::safely($bid, $run->period);

        return redirect()->route('admin.payroll.index')
            ->with('toast', ['msg' => __('حُذفت المسيرة'), 'type' => 'warning']);
    }

    /* ------------------------------ مشترَك ------------------------------ */

    /**
     * المسيرةُ مقفولةً ما دامت مسودة، و`null` إن اعتُمدت منذ فُتحت الشاشة — ومن حُذفت فـ404 كأوّل قراءة.
     *
     * الاعتماد يقفل الصفَّ نفسَه ويقرأ السطور بعده — فكلُّ من يمسّ السطور يمرّ من هنا داخل معاملته:
     * إمّا سبق الاعتمادَ فدخل في القيد، وإمّا سبقه الاعتمادُ فلا يكتب.
     */
    private function lockedDraft(int $bid, $id): ?PayrollRun
    {
        $run = PayrollRun::where('business_id', $bid)->lockForUpdate()->findOrFail($id);

        return $run->isEditable() ? $run : null;
    }

    /** الموظّفون الذين لهم راتبٌ مسجَّل — من لا راتب له لا سطر له */
    private function payableEmployees(int $bid)
    {
        return PayrollDraft::payableEmployees($bid);
    }

    /** آخر ستّة شهور لم تُفتح لها مسيرة — والجاري أوّلها */
    private function openPeriods(int $bid, array $taken): array
    {
        $out = [];

        for ($i = 0; $i < 6; $i++) {
            $month = now()->copy()->subMonths($i)->format('Y-m');
            if (! in_array($month, $taken, true)) {
                $out[] = $month;
            }
        }

        return $out;
    }

    private function runRow(PayrollRun $run): array
    {
        return [
            'id' => $run->id,
            'number' => $run->number,
            'period' => $run->period->format('Y-m'),
            'status' => $run->status,
            'gross' => (float) $run->gross,
            'deductions' => (float) $run->deductions,
            'net' => (float) $run->net,
            'employees' => $run->lines->count(),
            'paid_count' => $run->lines->where('paid', true)->count(),
        ];
    }

    public static function runDetail(PayrollRun $run): array
    {
        // بنودُ الخصم وسلفُ الموظّفين تُقرأ مرّة واحدة للمسيرة كلّها لا سطرًا سطرًا
        $items = PayrollDeduction::whereIn('payroll_line_id', $run->lines->pluck('id'))->get()->groupBy('payroll_line_id');
        $advances = $run->isEditable()
            ? EmployeeAdvance::where('business_id', $run->business_id)->whereIn('user_id', $run->lines->pluck('user_id')->filter())->get()->groupBy('user_id')
            : collect();

        // حقولُ ما تُقيّده الحماية الاجتماعية: المحفوظُ على سطرٍ معتمد، أو معاينةٌ لمسودّة (لا تُحفظ ولا تُقيَّد)
        $spOn = PayrollSwitches::on($run->business_id, PayrollSwitches::SOCIAL_PROTECTION);
        $rates = $spOn ? SocialProtection::rowsOn($run->business_id, $run->period->copy()->endOfMonth()) : collect();
        $flags = $spOn && $run->isEditable()
            ? User::where('business_id', $run->business_id)->whereIn('id', $run->lines->pluck('user_id')->filter())->pluck('social_protection_covered', 'id')
            : collect();

        return [
            'id' => $run->id,
            'number' => $run->number,
            'period' => $run->period->format('Y-m'),
            'status' => $run->status,
            'compliance' => [
                'social_protection' => $spOn,
                'social_protection_rates' => $rates->count(),
                'eosb' => PayrollSwitches::on($run->business_id, PayrollSwitches::EOSB),
                'penalty_liability' => PayrollSwitches::on($run->business_id, PayrollSwitches::PENALTY_LIABILITY),
            ],
            'editable' => $run->isEditable(),
            // من يمكن إضافته: أيُّ موظّفٍ في المتجر بلا سطرٍ هنا (مغادرون وبلا راتب مسجَّل أيضًا)
            'addable' => $run->isEditable()
                ? User::where('business_id', $run->business_id)->whereNotIn('id', $run->lines->pluck('user_id')->filter())
                    ->orderBy('name')->get(['id', 'name', 'status', 'basic_salary', 'allowances'])
                    ->map(fn ($u) => ['id' => $u->id, 'name' => $u->name, 'status' => $u->status,
                        'basic' => (float) $u->basic_salary, 'allowances' => (float) $u->allowances])->all()
                : [],
            'gross' => (float) $run->gross,
            'deductions' => (float) $run->deductions,
            'net' => (float) $run->net,
            'approved_at' => optional($run->approved_at)->format('Y-m-d'),
            'paid_at' => optional($run->paid_at)->format('Y-m-d'),
            'lines' => $run->lines->map(fn ($l) => [
                'id' => $l->id,
                'name' => $l->employee_name,
                'basic' => (float) $l->basic,
                'allowances' => (float) $l->allowances,
                'overtime' => (float) $l->overtime,
                'deductions' => (float) $l->deductions,
                'net' => (float) $l->net,
                'paid' => (bool) $l->paid,
                'paid_amount' => (float) $l->paid_amount,
                'remaining' => $l->remaining(),
                'paid_at' => optional($l->paid_at)->format('Y-m-d'),
                'method' => $l->payment_method,
                'notes' => $l->notes,
                // ما حُجز من الموظف للحماية الاجتماعية: المقيَّدُ على سطرٍ معتمد، أو معاينةٌ لمسودّة (null = لا شيء)
                'sp_employee' => $l->sp_employee !== null ? (float) $l->sp_employee
                    : ($spOn && ($flags[$l->user_id] ?? false)
                        ? PayrollMoney::amount(SocialProtection::compute($rates, PayrollMoney::of($l->basic), PayrollMoney::of($l->allowances))['employee'])
                        : null),
                'sp_employer' => $l->sp_employer !== null ? (float) $l->sp_employer : null,
                'eosb_accrued' => $l->eosb_accrued !== null ? (float) $l->eosb_accrued : null,
                'penalty_held' => $l->penalty_held !== null ? (float) $l->penalty_held : null,
                'items' => ($items[$l->id] ?? collect())->map(fn ($i) => [
                    'type' => $i->type, 'amount' => (float) $i->amount, 'reason' => $i->reason,
                    'employee_advance_id' => $i->employee_advance_id,
                    'penalty_notice_on' => $i->penalty_notice_on?->format('Y-m-d'),
                    'penalty_hearing_on' => $i->penalty_hearing_on?->format('Y-m-d'),
                    'penalty_days' => $i->penalty_days !== null ? (float) $i->penalty_days : null,
                ])->values()->all(),
                // رصيدُ كلّ سلفةٍ لهذا الموظّف يُظهَر عند اختيار قسط السلفة؛ يستثني أقساط هذا السطر نفسه
                'advances' => ($advances[$l->user_id] ?? collect())
                    ->map(fn ($a) => [
                        'id' => $a->id, 'granted_on' => $a->granted_on->format('Y-m-d'), 'note' => $a->note,
                        'left' => max(0, $a->reserved($l->id)),
                    ])->filter(fn ($a) => $a['left'] > 0)->values()->all(),
            ])->values()->all(),
        ];
    }

    /** ما بقي غير مصروفٍ من المسيرة — يقرؤه الاعتماد وشاشة الصرف معًا */
    public static function unpaidNet(PayrollRun $run): float
    {
        return round((float) $run->lines()->where('paid', false)->sum(DB::raw('net - paid_amount')), 3);
    }
}
