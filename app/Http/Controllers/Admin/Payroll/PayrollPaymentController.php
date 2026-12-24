<?php

namespace App\Http\Controllers\Admin\Payroll;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Models\PayrollLine;
use App\Models\PayrollPayment;
use App\Models\PayrollRun;
use App\Support\Bank;
use App\Support\Books;
use App\Support\CustomerPayments;
use App\Support\Demo;
use App\Support\Ledger;
use App\Support\PayrollSwitches;
use App\Support\Permissions;
use App\Support\Refusal;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

/**
 * صرف الرواتب — إخراج المال مقابل مستحقٍّ قُيّد من قبل.
 *
 * الصرف لا يقيّد مصروفًا: المصروف قُيّد يوم الاعتماد. وهذا القيد يُنقص
 * المستحقّ ويُنقص النقد — ولو قيّد مصروفًا ثانيًا لظهرت رواتب الشهر مرّتين
 * في قائمة الدخل.
 *
 * والصرف يقع سطرًا سطرًا: موظّفٌ يُصرف له اليوم وآخر في الأسبوع القادم واقعٌ
 * لا استثناء، ومسيرةٌ تُصرف كتلةً واحدة تُجبر التاجر على الانتظار حتى يكتمل
 * الجميع أو على أن يكذب في التاريخ.
 */
class PayrollPaymentController extends Controller
{
    private function bid(): int { return auth()->user()->business_id ?? Demo::bid(); }

    public function index(Request $request): Response
    {
        abort_if(! auth()->user()?->may(Permissions::PAYROLL_VIEW), 403);

        $bid = $this->bid();
        Ledger::ensureSystemAccounts($bid);

        // المسودّات خارج هذه الشاشة: لا يُصرف ما لم يُعتمد
        $runs = PayrollRun::where('business_id', $bid)->with('lines')
            ->whereIn('status', ['معتمدة', 'مصروفة'])
            ->orderByDesc('period')->orderByDesc('id')->get();

        $current = $request->query('run')
            ? $runs->firstWhere('id', (int) $request->query('run'))
            : $runs->first(fn ($r) => $r->status === 'معتمدة') ?? $runs->first();

        return Inertia::render('Admin/Payroll/Payments', [
            'runs' => $runs->map(fn ($r) => [
                'id' => $r->id,
                'number' => $r->number,
                'period' => $r->period->format('Y-m'),
                'status' => $r->status,
                'net' => (float) $r->net,
                'remaining' => PayrollRunController::unpaidNet($r),
                'employees' => $r->lines->count(),
                'paid_count' => $r->lines->where('paid', true)->count(),
            ])->all(),
            'current' => $current ? PayrollRunController::runDetail($current) : null,
            'remaining' => $current ? PayrollRunController::unpaidNet($current) : 0.0,
            'due' => round($runs->where('status', 'معتمدة')->sum(fn ($r) => PayrollRunController::unpaidNet($r)), 3),
            'today' => now()->format('Y-m-d'),
            'canPay' => (bool) auth()->user()?->may(Permissions::PAYROLL_PAY),
            'bankChoice' => Books::bankChoiceOn($bid) ? \App\Models\BankAccount::where('business_id', $bid)->where('active', true)
                ->orderByDesc('is_primary')->orderBy('id')->get()
                ->map(fn ($a) => ['value' => (string) $a->id, 'label' => $a->displayName()])->all() : null,
            'partialOn' => PayrollSwitches::on($bid, PayrollSwitches::PART_PAYMENT),
        ]);
    }

    public function pay(Request $request, $id)
    {
        /*
         * والصرفُ فعلٌ غيرُ الاعتماد: ذاك يُقرّ بالالتزام، وهذا يُخرج المال.
         * ومن يعتمد المسيرة ليس بالضرورة من يوقّع تحويلها.
         */
        abort_if(! auth()->user()?->may(Permissions::PAYROLL_PAY), 403);

        $bid = $this->bid();
        $run = PayrollRun::where('business_id', $bid)->with('lines')->findOrFail($id);

        if ($run->status === 'مسودة') {
            return back()->withErrors(['lines' => __('لا يُصرف ما لم يُعتمد')]);
        }

        $data = $request->validate([
            'lines' => ['required', 'array', 'min:1'],
            'lines.*' => ['integer'],
            'paid_at' => ['required', 'date'],
            'from' => ['required', Rule::in(['cash', 'bank'])],
            // مبلغٌ لكلّ سطر (معرّفُه مفتاح) — يُقرأ بسياسة `payroll_part_payment` فقط، وغيابُه = المتبقّي كلُّه
            // البنكُ الذي خرج منه المال — بسياسة `outflow_bank_choice` فقط (وللصرف من البنك)
            'bank_account_id' => ['nullable', 'integer'],
            'amounts' => ['nullable', 'array'],
            'amounts.*' => ['nullable', 'numeric', 'gt:0'],
        ]);
        $lines = PayrollLine::where('payroll_run_id', $run->id)
            ->whereIn('id', $data['lines'])->where('paid', false)->get();

        if ($lines->isEmpty()) {
            return back()->with('toast', ['msg' => __('لا سطور تنتظر الصرف'), 'type' => 'info']);
        }

        $total = round($lines->sum(fn ($l) => $l->remaining()), 3);

        if ($total <= 0) {
            return back()->withErrors(['lines' => __('لا مبلغ يُصرف')]);
        }

        $method = $data['from'] === 'bank' ? 'تحويل بنكي' : 'نقدي';

        try {
            /*
             * ═══ وما يُقال للتاجر هو ما وقع تحت القفل ═══
             *
             * كانت المعاملةُ تُعيد قراءةَ السطور مقفلةً — وهو الصواب — ثمّ
             * تكتب عددَها ومبلغها في متغيّرين **داخلها**. و`use` تأخذ نسخةً
             * لا مرجعًا، فالمتغيّران خارجها يبقيان على ما قُرئ **قبل** القفل.
             *
             * فالضغطةُ الثانية — وهي ما يقع حين يبطؤ الردّ — لا تصرف شيئًا
             * (القفلُ يمنعها، والدفترُ سليم)، ثمّ **تقول إنّها صرفت**: رسالةٌ
             * خضراء «صُرف ٢ موظّفًا بقيمة ٧٠٠٫٠٠٠» وسطرٌ في سجلّ النشاط
             * بالمبلغ نفسِه.
             *
             * فيقرأ التاجرُ أنّ ألفًا وأربعَ مئةٍ خرجت وقد خرجت سبعُ مئة،
             * ويحمل السجلُّ صرفين لصرفٍ واحد — وهو أوّلُ ما يُرجَع إليه حين
             * يُسأل «متى صُرف راتبُ سالم؟».
             *
             * فصارت المعاملةُ تردّ ما وقع فعلًا، ويُقال منه لا من نيّة ما قبله.
             */
            $done = DB::transaction(function () use ($bid, $run, $lines, $data, $method) {
                /*
                 * والسطور تُقرأ ثانيةً تحت قفل — لا من مجموعةٍ قُرئت قبلها.
                 *
                 * الصرف يختار غير المدفوع ثمّ يكتب. فضغطتان متتاليتان — وهو
                 * ما يقع حين يبطؤ الردّ — تصرفان الرواتب مرّتين: قيدُ صرفٍ
                 * مضاعف يُخرج من الصندوق ضعف ما استحقّ، والسطور تُوسَم
                 * مدفوعةً مرّةً فلا يبقى في الشاشة ما يدلّ على الزيادة.
                 */
                $ready = PayrollLine::where('payroll_run_id', $run->id)
                    ->whereIn('id', $lines->pluck('id'))
                    ->where('paid', false)
                    ->lockForUpdate()->get();

                if ($ready->isEmpty()) {
                    return ['count' => 0, 'total' => 0.0];
                }

                // سياسةُ الصرف الجزئيّ تُقرأ مرّةً هنا، بعد قفل السطور وقفل المتجر — لا قبلهما
                Business::whereKey($bid)->lockForUpdate()->first();

                // والبنكُ المسمّى بسياسة `outflow_bank_choice` — يُسأل هنا أيضًا بعد القفل، فلا يُقرأ المفتاحُ مرّتين في عمليّةٍ واحدة
                $bankId = null;
                if ($data['from'] === 'bank' && filled($data['bank_account_id'] ?? null) && Books::bankChoiceOn($bid)) {
                    try {
                        $bankId = CustomerPayments::accountFor($bid, $method, $data['bank_account_id']);
                    } catch (RuntimeException $e) {
                        throw ValidationException::withMessages(['bank_account_id' => Refusal::message($e)]);
                    }
                }
                $amounts = PayrollSwitches::on($bid, PayrollSwitches::PART_PAYMENT)
                    ? array_filter($data['amounts'] ?? [], fn ($v) => $v !== null && $v !== '')
                    : [];

                // ما يُصرف لكلّ سطر: المبلغُ المطلوب (بسياسة الصرف الجزئيّ) أو المتبقّي كلُّه — ولا يتجاوز المتبقّي
                $pay = [];
                foreach ($ready as $l) {
                    $remaining = $l->remaining();
                    $amount = isset($amounts[$l->id]) ? round((float) $amounts[$l->id], 3) : $remaining;
                    if ($amount > $remaining + 0.0005) {
                        throw new RuntimeException(__('المبلغ المدخل لـ:name يتجاوز المتبقّي من راتبه (:left).', ['name' => $l->employee_name, 'left' => number_format($remaining, 3)]));
                    }
                    // ضغطتان متتاليتان على دفعةٍ جزئيّةٍ بمبلغٍ واحد: لا يكفي المتبقّي لردّ الثانية، فتُردّ بمثيلتها قبل لحظات
                    if ($amount > 0 && $amount < $remaining - 0.0005 && PayrollPayment::where('payroll_line_id', $l->id)
                        ->where('amount', $amount)->where('created_at', '>=', now()->subSeconds(15))->exists()) {
                        throw new RuntimeException(__('سُجّلت دفعةٌ بالمبلغ نفسه لـ:name قبل لحظات — لم تُكرَّر.', ['name' => $l->employee_name]));
                    }
                    if ($amount > 0) {
                        $pay[$l->id] = $amount;
                    }
                }
                if ($pay === []) {
                    return ['count' => 0, 'total' => 0.0];
                }

                $total = round(array_sum($pay), 3);
                $lines = $ready->filter(fn ($l) => isset($pay[$l->id]));

                $entryLines = $lines->map(fn ($l) => [
                    'account' => 'salaries_payable',
                    'debit' => $pay[$l->id],
                    'memo' => $l->employee_name,
                ])->all();

                // البنكُ المسمّى إن سُمّي (ورقتُه في الدفتر)، وإلا ما كان: الصندوق أو البنك الأساسيّ
                $entryLines[] = ['account' => $bankId ? (Bank::leaf($bid, $bankId) ?? throw new RuntimeException(__('البنك المختار بلا حسابٍ في الدفتر — لا يُرحَّل إلى بنكٍ آخر بصمت. راجع حسابات البنوك.'))) : $data['from'], 'credit' => $total];

                $entry = Ledger::post(
                    $bid,
                    __('صرف رواتب :m', ['m' => $run->period->format('Y-m')]),
                    $entryLines,
                    Carbon::parse($data['paid_at']),
                    'صرف رواتب',
                    null,
                    auth()->id(),
                    $run,
                );

                foreach ($lines as $line) {
                    $paidSoFar = round((float) $line->paid_amount + $pay[$line->id], 3);
                    $complete = $paidSoFar >= round((float) $line->net, 3) - 0.0005;
                    PayrollPayment::create([
                        'business_id' => $bid, 'payroll_run_id' => $run->id, 'payroll_line_id' => $line->id,
                        'amount' => $pay[$line->id], 'paid_on' => Carbon::parse($data['paid_at'])->toDateString(),
                        'method' => $method, 'bank_account_id' => $bankId, 'journal_entry_id' => $entry->id, 'created_by' => auth()->id(),
                    ]);
                    $line->update([
                        'paid_amount' => $paidSoFar,
                        'payment_method' => $method,
                    ] + ($complete ? ['paid' => true, 'paid_at' => Carbon::parse($data['paid_at'])] : []));
                }

                /*
                 * المسيرة تُقفل حين لا يبقى فيها من ينتظر.
                 *
                 * والحساب يُعاد من القاعدة لا من المجموعة المحمّلة: سطورٌ
                 * قُرئت قبل التحديث تقول «غير مدفوع» عن سطرٍ دُفع للتوّ،
                 * فتبقى مسيرةٌ صُرفت كاملةً معلَّقةً بحالة «معتمدة» إلى الأبد.
                 */
                if (PayrollRunController::unpaidNet($run->fresh()) <= 0.0005) {
                    $run->update(['status' => 'مصروفة', 'paid_at' => Carbon::parse($data['paid_at'])]);
                }

                return ['count' => $lines->count(), 'total' => $total];
            });
        } catch (RuntimeException $e) {
            return back()->withErrors(['lines' => Refusal::message($e)]);
        }

        /*
         * ولا سطرَ في السجلّ لصرفٍ لم يقع — والرسالةُ تقول ما جرى لا ما نُوي.
         *
         * وهذا هو ردُّ «سبقك غيرُك»: نفسُ ما يُقال حين لا يكون في المسيرة ما
         * ينتظر الصرف أصلًا، فالحالان واحدٌ عند من يقرأ الشاشة.
         */
        if (($done['count'] ?? 0) === 0) {
            return back()->with('toast', ['msg' => __('لا سطور تنتظر الصرف'), 'type' => 'info']);
        }

        // حالةُ صفّ كلّ موظّفٍ في المصروفات تتبع ما صُرف فعلًا (مدفوع/جزئيّ) — دون قيدٍ ثانٍ: القيدُ قيدُ الصرف أعلاه
        \App\Support\PayrollAccruals::safely($bid, $run->period);

        \App\Support\Activity::log(
            'updated',
            'صرف رواتب '.$run->period->format('Y-m').' لـ'.$done['count'].' موظّفًا بقيمة '.$done['total'],
            ['subject_id' => $run->id]
        );

        return back()->with('toast', [
            'msg' => __('صُرف :n موظّفًا بقيمة :v', ['n' => $done['count'], 'v' => number_format($done['total'], 3)]),
            'type' => 'success',
        ]);
    }
}
