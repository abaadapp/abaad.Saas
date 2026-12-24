<?php

namespace App\Http\Controllers\Admin\Payroll;

use App\Http\Controllers\Controller;
use App\Models\EmployeeAdvance;
use App\Models\PayrollDeduction;
use App\Models\User;
use App\Support\Activity;
use App\Support\Demo;
use App\Support\EmployeeAdvances;
use App\Support\Ledger;
use App\Support\Permissions;
use App\Support\Refusal;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

/**
 * سلفُ الموظّفين: صرفُها ومتابعةُ أرصدتها وأقساطها.
 *
 * القراءةُ بصلاحية عرض الرواتب، والصرفُ بصلاحية صرفها (مالٌ يخرج). وهو مطفأٌ لكل متجر
 * (`EmployeeAdvances::enabled`) فلا يظهر زرُّه فعّالًا قبل اعتماد المحاسب. والأقساطُ
 * تُكتب من سطر المسيرة لا من هنا.
 */
class EmployeeAdvanceController extends Controller
{
    private function bid(): int
    {
        return auth()->user()->business_id ?? Demo::bid();
    }

    public function index(): Response
    {
        abort_if(! auth()->user()?->may(Permissions::PAYROLL_VIEW), 403);

        $bid = $this->bid();
        Ledger::ensureSystemAccounts($bid);

        $advances = EmployeeAdvance::where('business_id', $bid)->with('employee:id,name')
            ->orderByDesc('granted_on')->orderByDesc('id')->get();

        // أقساطُ كل سلفةٍ: المعتمدة تُنقص الرصيد، والمسودّاتُ محجوزةٌ فقط
        $inst = PayrollDeduction::whereIn('employee_advance_id', $advances->pluck('id'))
            ->with('line.run:id,status,period')->get()->groupBy('employee_advance_id');

        return Inertia::render('Admin/Payroll/Advances', [
            'advances' => $advances->map(function ($a) use ($inst) {
                $rows = $inst[$a->id] ?? collect();
                $repaid = (float) $rows->filter(fn ($i) => $i->line?->run?->status !== 'مسودة')->sum('amount');

                return [
                    'id' => $a->id,
                    'employee' => $a->employee?->name,
                    'granted_on' => $a->granted_on->format('Y-m-d'),
                    'amount' => (float) $a->amount,
                    'repaid' => round($repaid, 3),
                    'left' => round((float) $a->amount - $repaid, 3),
                    'note' => $a->note,
                    'installments' => $rows->sortBy(fn ($i) => $i->line?->run?->period)->map(fn ($i) => [
                        'period' => optional($i->line?->run?->period)->format('Y-m'),
                        'amount' => (float) $i->amount,
                        'approved' => $i->line?->run?->status !== 'مسودة',
                    ])->values()->all(),
                ];
            })->values()->all(),
            'employees' => User::where('business_id', $bid)->where('status', 'نشط')->orderBy('name')
                ->get(['id', 'name'])->map(fn ($u) => ['id' => $u->id, 'name' => $u->name])->all(),
            'enabled' => EmployeeAdvances::enabled($bid),
            'canGrant' => (bool) auth()->user()?->may(Permissions::PAYROLL_PAY),
            'today' => now()->format('Y-m-d'),
        ]);
    }

    public function store(Request $request)
    {
        abort_if(! auth()->user()?->may(Permissions::PAYROLL_PAY), 403);

        $bid = $this->bid();
        $data = $request->validate([
            'user_id' => ['required', 'integer'],
            'amount' => ['required', 'numeric', 'gt:0'],
            'granted_on' => ['required', 'date'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        $employee = User::where('business_id', $bid)->find($data['user_id']);
        if (! $employee) {
            throw ValidationException::withMessages(['user_id' => __('اختر موظّفًا من المتجر.')]);
        }

        try {
            $advance = EmployeeAdvances::grant($bid, $employee->id, (float) $data['amount'], $data['granted_on'], $data['note'] ?? null, auth()->id());
        } catch (RuntimeException $e) {
            return back()->with('toast', ['msg' => Refusal::message($e), 'type' => 'danger']);
        }

        Activity::log('created', 'صرف سلفة لـ'.$employee->name.' بقيمة '.$advance->amount, ['subject_id' => $advance->id]);

        return back()->with('toast', ['msg' => __('صُرفت السلفة'), 'type' => 'success']);
    }
}
