<?php

namespace App\Support;

use App\Models\Business;
use App\Models\Expense;
use App\Models\ExpenseType;
use App\Models\PayrollLine;
use App\Models\PayrollPayment;
use App\Models\PayrollRun;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * ═══ رواتبُ الموظّفين في «المصروفات الشهرية» — مرآةٌ لا قيدَ لها ═══
 *
 * لكلّ موظّفٍ براتب صفُّ مصروفٍ واحدٌ في الشهر، نوعُه «رواتب»، **غيرُ مدفوع** حتى يقع
 * الصرفُ فعلًا. ولا يكتب هذا الصفُّ قيدًا ولا حركةَ صندوقٍ ولا يخصم بنكًا:
 *
 *  - المسيرةُ هي التي تقيّد: الاعتمادُ مدين الرواتب / دائن 2220، والصرفُ مدين 2220 / دائن النقد أو البنك
 *    (`PayrollRunController::approve` و`PayrollPaymentController::pay`). فلو قيّد هذا الصفُّ شيئًا
 *    ظهرت رواتبُ الشهر مرّتين في قائمة الدخل وخرج المالُ مرّتين من الصندوق.
 *  - فصفُّ المصروف **يتبع** المسيرة ولا يسبقها: قبل المسيرة يُحسب من راتب الموظّف المسجَّل (متوقَّع)،
 *    وبعد فتحها من سطرها (مسودّةً تتبع تعديلَ السطر، ومعتمدةً ثابتٌ لا يُمسّ)، وبعد الصرف تتبع حالتُه الصرفَ.
 *  - ولذلك استُثنيت صفوفُه من كلّ ما يقرأ جدولَ المصروفات للربح والمستحقّات والتنبيهات
 *    (`Expense::scopeNotPayroll`) — مستحقُّ الرواتب يُقرأ من المسيرة كما كان.
 *
 * المفتاحُ الفريد `payroll_key` (متجر:موظّف:شهر) يمنع التكرار ولو أُعيد الأمرُ المجدول ألفَ مرّة.
 * ولا يُنشأ إلا للشهر الجاري — الشهورُ الماضية لا تُستحدَث ولا تُمسّ.
 */
final class PayrollAccruals
{
    public const TYPE = 'رواتب';

    /** صُرف بعضُه (بسياسة الصرف الجزئيّ) — وكلُّ ما ليس «مدفوع» يُعدّ غيرَ مدفوع في المرشّحات */
    public const PARTIAL = 'مدفوع جزئيًا';

    public static function key(int $bid, int $userId, Carbon $period): string
    {
        return $bid.':'.$userId.':'.$period->format('Y-m');
    }

    /**
     * مزامنةٌ لا تعطّل المسيرة: فشلُها يُسجَّل ويُشفى بالأمر المجدول، ولا يُوقف اعتمادًا ولا صرفًا.
     */
    public static function safely(int $bid, Carbon $period, ?int $onlyUser = null): void
    {
        try {
            self::syncMonth($bid, $period, $onlyUser);
        } catch (Throwable $e) {
            report($e);
        }
    }

    /** موظّفٌ أُضيف أو تغيّر راتبُه أو حالتُه أو تاريخاه — شهرُه الجاري وحده */
    public static function syncEmployee(User $employee): void
    {
        if ($employee->business_id) {
            self::safely((int) $employee->business_id, now()->startOfMonth(), (int) $employee->id);
        }
    }

    /**
     * يوفّق صفوفَ شهرٍ لمتجر (أو لموظّفٍ فيه) مع المسيرة أو الراتب المسجَّل.
     *
     * @return int عددُ الصفوف المُنشأة حديثًا
     */
    public static function syncMonth(int $bid, Carbon $period, ?int $onlyUser = null): int
    {
        // مفتاحُ مدير المنصّة (`PayrollExpenseSwitch`): موقوفًا لا يُكتب صفٌّ ولا يُمسّ ما كُتب
        if (! PayrollExpenseSwitch::on()) {
            return 0;
        }

        $period = $period->copy()->startOfMonth();
        $created = 0;

        DB::transaction(function () use ($bid, $period, $onlyUser, &$created) {
            // قفلُ المتجر يُسلسل ترقيمَ المراجع وتزامنَ أمرين مجدولَين — لا مرجعَ مكرَّر
            Business::whereKey($bid)->lockForUpdate()->first();

            $run = PayrollRun::where('business_id', $bid)->whereDate('period', $period)->first();
            $keep = [];

            if ($run) {
                $lines = PayrollLine::where('payroll_run_id', $run->id)->whereNotNull('user_id')
                    ->when($onlyUser, fn ($q) => $q->where('user_id', $onlyUser))->get();
                foreach ($lines as $line) {
                    $keep[] = (int) $line->user_id;
                    if (self::fromLine($bid, $period, $run, $line)) {
                        $created++;
                    }
                }
            } elseif ($period->gte(now()->startOfMonth())) {
                $prorate = PayrollDraft::prorating($bid);
                $employees = PayrollDraft::payableEmployees($bid, $period, $prorate)
                    ->when($onlyUser, fn ($c) => $c->where('id', $onlyUser));
                foreach ($employees as $employee) {
                    $keep[] = (int) $employee->id;
                    if (self::expected($bid, $period, $employee, $prorate)) {
                        $created++;
                    }
                }
            }

            // ما لا سطرَ له ولا راتبَ — موظّفٌ حُذف سطرُه من المسودّة أو عُطّل أو صُفّر راتبُه: يزول صفُّه إن لم يُصرف منه شيء
            Expense::withTrashed()->where('business_id', $bid)->whereNotNull('payroll_key')
                ->whereDate('payroll_period', $period)
                ->when($onlyUser, fn ($q) => $q->where('payroll_user_id', $onlyUser))
                ->when($keep !== [], fn ($q) => $q->whereNotIn('payroll_user_id', $keep))
                ->where(fn ($q) => $q->whereNull('payroll_paid')->orWhere('payroll_paid', '<=', 0))
                ->forceDelete();
        });

        return $created;
    }

    /** صفُّ موظّفٍ من راتبه المسجَّل — قبل أن تُفتح مسيرةُ الشهر */
    private static function expected(int $bid, Carbon $period, User $employee, bool $prorate): bool
    {
        $share = $prorate ? PayrollDraft::share($employee, $period)[0] : 1.0;
        $basic = round((float) $employee->basic_salary * $share, 3);
        $allowances = round((float) $employee->allowances * $share, 3);
        $amount = round($basic + $allowances, 3);

        if ($amount <= 0) {
            return false;
        }

        $values = [
            'amount' => $amount,
            'payroll_basic' => $basic,
            'payroll_allowances' => $allowances,
            'payroll_deductions' => 0,
            'description' => __('راتب :name — :m (متوقَّع)', ['name' => $employee->name, 'm' => $period->format('Y-m')]),
            'employee_name' => $employee->name,
        ];

        $row = Expense::withTrashed()->where('payroll_key', self::key($bid, $employee->id, $period))->first();
        if ($row) {
            // لا يُمسّ صفٌّ حُذف، ولا ما صُرف منه شيء — وما كان على مسيرةٍ زالت يرجع متوقَّعًا
            if ($row->trashed() || (float) $row->payroll_paid > 0) {
                return false;
            }
            $row->update($values + ['payroll_run_id' => null, 'payroll_line_id' => null, 'status' => Expense::UNPAID]);

            return false;
        }

        return self::create($bid, $period, $employee->id, $values + ['status' => Expense::UNPAID]);
    }

    /** صفُّ سطرٍ من مسيرة — مسودّةً يتبع السطر، ومعتمدةً يقرؤه كما اعتُمد ولا يكتب فيه إلا حالةَ الصرف */
    private static function fromLine(int $bid, Carbon $period, PayrollRun $run, PayrollLine $line): bool
    {
        $net = round((float) $line->net, 3);
        $gross = round((float) $line->basic + (float) $line->allowances + (float) $line->overtime, 3);
        $paid = $line->paid ? $net : min($net, round((float) $line->paid_amount, 3));
        $status = $paid >= $net - 0.0005 && $net > 0 ? Expense::PAID : ($paid > 0 ? self::PARTIAL : Expense::UNPAID);

        $values = [
            'amount' => $net,
            'payroll_basic' => round((float) $line->basic, 3),
            'payroll_allowances' => round((float) $line->allowances + (float) $line->overtime, 3),
            // الفرقُ بين المستحقّ والصافي — خصومٌ وحصّةُ الحماية الاجتماعية: الأرقامُ الثلاثةُ تُطابق الصافي دائمًا
            'payroll_deductions' => round(max(0, $gross - $net), 3),
            'payroll_run_id' => $run->id,
            'payroll_line_id' => $line->id,
            'payroll_paid' => $paid,
            'status' => $status,
            'employee_name' => $line->employee_name,
            'description' => __('راتب :name — :m', ['name' => $line->employee_name, 'm' => $period->format('Y-m')]),
        ];
        if ($paid > 0) {
            $last = PayrollPayment::where('payroll_line_id', $line->id)->orderByDesc('id')->first();
            $values['method'] = $last?->method ?? $line->payment_method ?? 'نقدي';
            $values['bank_account_id'] = $last?->bank_account_id;
        }

        $row = Expense::withTrashed()->where('payroll_key', self::key($bid, (int) $line->user_id, $period))->first();
        if ($row) {
            if (! $row->trashed()) {
                $row->update($values);
            }

            return false;
        }

        return self::create($bid, $period, (int) $line->user_id, $values);
    }

    private static function create(int $bid, Carbon $period, int $userId, array $values): bool
    {
        self::ensureType($bid);

        try {
            DB::transaction(fn () => Expense::create($values + [
                'business_id' => $bid,
                'payroll_key' => self::key($bid, $userId, $period),
                'payroll_user_id' => $userId,
                'payroll_period' => $period->toDateString(),
                'type' => self::TYPE,
                'reference' => self::nextReference($bid),
                // الشهرُ الذي يخصّه الراتب — ويستحقّ آخرَ يومٍ منه
                'spent_at' => $period->toDateString(),
                'due_date' => $period->copy()->endOfMonth()->toDateString(),
                'method' => $values['method'] ?? 'نقدي',
            ]));

            return true;
        } catch (QueryException) {
            // سبقه آخرُ في اللحظة نفسها (فريدُ payroll_key) — لا شيءَ يُكرَّر
            return false;
        }
    }

    /**
     * ما تعرضه شاشةُ المصروفات لصفّ راتب — لمن يقرأ الرواتب وحدَه (والقائمةُ لا تُرسل الصفَّ لغيره أصلًا).
     *
     * @return array<string, mixed>
     */
    public static function describe(Expense $e): array
    {
        $net = round((float) $e->amount, 3);
        $paid = round(min($net, (float) $e->payroll_paid), 3);
        $run = $e->payroll_run_id ? PayrollRun::where('business_id', $e->business_id)->find($e->payroll_run_id) : null;

        return [
            'employee' => $e->employee_name,
            'period' => optional($e->payroll_period)->format('Y-m'),
            // متوقَّعٌ من الراتب المسجَّل (لا مسيرةَ بعد) أم من سطر مسيرة
            'expected' => $run === null,
            'run_id' => $run?->id,
            'run_number' => $run?->number,
            'run_status' => $run?->status,
            'basic' => (float) $e->payroll_basic,
            'allowances' => (float) $e->payroll_allowances,
            'deductions' => (float) $e->payroll_deductions,
            'net' => $net,
            'paid' => $paid,
            'remaining' => round(max(0, $net - $paid), 3),
            // الصرفُ من شاشته: مسيرةٌ معتمدةٌ فقط
            'pay_url' => $run && $run->status === 'معتمدة' && auth()->user()?->may(Permissions::PAYROLL_PAY)
                ? route('admin.payroll.payments', ['run' => $run->id]) : null,
        ];
    }

    /**
     * مستحقُّ رواتب الفترة المعروضة ومدفوعُها وباقيها — بمعزلٍ عن مجاميع المصروفات.
     *
     * @return array{count: int, due: float, paid: float, remaining: float, open: int}
     */
    public static function summary(int $bid, $period): array
    {
        // وبلا فترةٍ (`null`) — رواتبُ المتجر كلُّها
        $rows = Expense::where('business_id', $bid)->whereNotNull('payroll_key');
        $rows = $period === null ? $rows : $period->bound($rows, 'spent_at', date: true);
        $due = round((float) (clone $rows)->sum('amount'), 3);
        $paid = round((float) (clone $rows)->sum('payroll_paid'), 3);

        return [
            'count' => (clone $rows)->count(), 'due' => $due, 'paid' => $paid, 'remaining' => round(max(0, $due - $paid), 3),
            // صفوفٌ لم تُصرف كاملةً بعد — تُعدّ في «المستحقّ»
            'open' => (clone $rows)->where('status', '!=', Expense::PAID)->count(),
        ];
    }

    /** نوعُ «رواتب» في قائمة أنواع المتجر — لا يُنشأ ثانيةً إن وُجد */
    private static function ensureType(int $bid): void
    {
        ExpenseType::firstOrCreate(['business_id' => $bid, 'name' => self::TYPE], ['description' => __('رواتب الموظفين')]);
    }

    private static function nextReference(int $bid): string
    {
        $last = Expense::withTrashed()->where('business_id', $bid)->whereNotNull('reference')->orderByDesc('id')->value('reference');
        $n = ($last && preg_match('/(\d+)$/', $last, $m)) ? ((int) $m[1] + 1) : 1001;

        return 'EXP-'.$n;
    }
}
