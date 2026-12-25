<?php

namespace App\Http\Controllers\Admin\Payroll;

use App\Http\Controllers\Controller;
use App\Models\EosbSettlement;
use App\Models\User;
use App\Support\Activity;
use App\Support\Demo;
use App\Support\EndOfService;
use App\Support\Ledger;
use App\Support\PayrollMoney;
use App\Support\PayrollSwitches;
use App\Support\Permissions;
use App\Support\Refusal;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

/**
 * شاشةُ «نهاية الخدمة»: رصيدُ مخصّص مكافأة كلّ موظفٍ مشمول، وتسويةُ ما يُدفع له.
 *
 * التسوية: مدين 2250 بقدر الرصيد وما زاد مدين 5210 (`EndOfService::settle`). القراءةُ لمن يقرأ الرواتب،
 * والتسويةُ فعلُ صرفٍ (`payroll.pay`) — تُخرج مالًا.
 */
class EndOfServiceController extends Controller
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

        $employees = User::where('business_id', $bid)->orderBy('name')->get(['id', 'name', 'covered_by_art61', 'status']);
        $settled = EosbSettlement::where('business_id', $bid)->with('employee:id,name')->orderByDesc('paid_on')->orderByDesc('id')->limit(100)->get();

        return Inertia::render('Admin/Payroll/EndOfService', [
            'enabled' => PayrollSwitches::on($bid, PayrollSwitches::EOSB),
            // من له رصيدٌ أو علمٌ فقط: غيرُهما لا يُقيَّد له شيء
            'employees' => $employees->map(fn ($u) => [
                'id' => $u->id, 'name' => $u->name, 'covered' => (bool) $u->covered_by_art61, 'status' => $u->status,
                'balance' => (float) PayrollMoney::dec(EndOfService::balance($bid, $u->id)),
            ])->filter(fn ($e) => $e['covered'] || $e['balance'] != 0)->values()->all(),
            'settlements' => $settled->map(fn ($s) => [
                'id' => $s->id, 'employee' => $s->employee?->name, 'paid_on' => $s->paid_on->format('Y-m-d'),
                'amount' => (float) $s->amount, 'released' => (float) $s->released, 'shortfall' => (float) $s->shortfall,
                'method' => $s->method, 'note' => $s->note,
            ])->all(),
            'canSettle' => (bool) auth()->user()?->may(Permissions::PAYROLL_PAY),
            'today' => now()->format('Y-m-d'),
        ]);
    }

    public function settle(Request $request)
    {
        abort_if(! auth()->user()?->may(Permissions::PAYROLL_PAY), 403);

        $bid = $this->bid();
        $data = $request->validate([
            'user_id' => ['required', 'integer'],
            'amount' => ['required', 'numeric', 'gt:0'],
            'paid_on' => ['required', 'date'],
            'method' => ['required', Rule::in(['نقدي', 'بنكي'])],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        if (! User::where('business_id', $bid)->whereKey($data['user_id'])->exists()) {
            throw ValidationException::withMessages(['user_id' => __('اختر موظّفًا من المتجر.')]);
        }

        try {
            $s = EndOfService::settle($bid, (int) $data['user_id'], PayrollMoney::of($data['amount']), $data['paid_on'], $data['method'], $data['note'] ?? null, auth()->id());
        } catch (RuntimeException $e) {
            return back()->with('toast', ['msg' => Refusal::message($e), 'type' => 'danger']);
        }

        Activity::log('created', 'سوّى مكافأة نهاية الخدمة بقيمة '.$s->amount, ['subject_id' => $s->id]);

        return back()->with('toast', ['msg' => __('سُوّيت المكافأة'), 'type' => 'success']);
    }
}
