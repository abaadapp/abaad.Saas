<?php

namespace App\Http\Controllers\Admin\Payroll;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Models\SocialProtectionRate;
use App\Support\Activity;
use App\Support\Demo;
use App\Support\PayrollSwitches;
use App\Support\Permissions;
use App\Support\Refusal;
use App\Support\SocialProtection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

/**
 * جدولُ نسب الحماية الاجتماعية — يكتبه المحاسبُ بيده: فرعٌ وجهةٌ ونسبةٌ وسقفٌ وتاريخُ سريان.
 *
 * لا نسبةَ مزروعةً ولا تاريخًا: الصفوفُ وحدها هي المرجع (`SocialProtection`). والشاشةُ تُفتح
 * ولو كانت السياسةُ مطفأة — صفوفٌ تُهيَّأ قبل التشغيل — وتقول إن لا أثر لها حتى يُشغَّل المفتاح.
 * القراءةُ لمن يقرأ الرواتب، والكتابةُ لمن يعتمدها (صاحب النشاط والمدير افتراضًا).
 */
class SocialProtectionRateController extends Controller
{
    private function bid(): int
    {
        return auth()->user()->business_id ?? Demo::bid();
    }

    public function index(): Response
    {
        abort_if(! auth()->user()?->may(Permissions::PAYROLL_VIEW), 403);

        $bid = $this->bid();

        return Inertia::render('Admin/Payroll/SocialProtection', [
            'rates' => SocialProtectionRate::where('business_id', $bid)
                ->orderBy('branch_code')->orderBy('party')->orderBy('effective_from')->get()
                ->map(fn ($r) => [
                    'id' => $r->id, 'branch_code' => $r->branch_code, 'party' => $r->party,
                    'rate_percent' => (string) $r->rate_percent, 'ceiling' => $r->ceiling !== null ? (string) $r->ceiling : null,
                    'wage_basis' => $r->wage_basis, 'effective_from' => $r->effective_from->format('Y-m-d'),
                    'effective_to' => $r->effective_to?->format('Y-m-d'), 'notes' => $r->notes,
                ])->all(),
            'policyOn' => PayrollSwitches::on($bid, PayrollSwitches::SOCIAL_PROTECTION),
            'canEdit' => (bool) auth()->user()?->may(Permissions::PAYROLL_APPROVE),
            'today' => now()->format('Y-m-d'),
        ]);
    }

    private function rules(Request $request): array
    {
        return [
            'branch_code' => ['required', 'string', 'max:64'],
            'party' => ['required', Rule::in(SocialProtection::PARTIES)],
            'rate_percent' => ['required', 'numeric', 'min:0', 'max:100'],
            'ceiling' => ['nullable', 'numeric', 'gt:0', 'max:999999999'],
            'wage_basis' => ['required', Rule::in(SocialProtection::BASES)],
            'effective_from' => ['required', 'date'],
            'effective_to' => array_filter(['nullable', 'date', $request->filled('effective_from') ? 'after_or_equal:effective_from' : null]),
            'notes' => ['nullable', 'string', 'max:255'],
        ];
    }

    public function store(Request $request)
    {
        abort_if(! auth()->user()?->may(Permissions::PAYROLL_APPROVE), 403);

        $bid = $this->bid();
        $data = $request->validate($this->rules($request));

        $this->save($bid, null, $data);
        Activity::log('created', 'أضاف صفَّ نسبة حماية اجتماعية: '.$data['branch_code']);

        return back()->with('toast', ['msg' => __('حُفظ الصفّ'), 'type' => 'success']);
    }

    public function update(Request $request, $id)
    {
        abort_if(! auth()->user()?->may(Permissions::PAYROLL_APPROVE), 403);

        $bid = $this->bid();
        $row = SocialProtectionRate::where('business_id', $bid)->findOrFail($id);
        $data = $request->validate($this->rules($request));

        $this->save($bid, $row->id, $data);
        Activity::log('updated', 'عدّل صفَّ نسبة حماية اجتماعية: '.$data['branch_code'], ['subject_id' => $row->id]);

        return back()->with('toast', ['msg' => __('حُفظ الصفّ'), 'type' => 'success']);
    }

    public function destroy($id)
    {
        abort_if(! auth()->user()?->may(Permissions::PAYROLL_APPROVE), 403);

        $bid = $this->bid();
        $row = SocialProtectionRate::where('business_id', $bid)->findOrFail($id);
        DB::transaction(function () use ($bid, $row) {
            Business::whereKey($bid)->lockForUpdate()->first();
            $row->delete();
        });
        Activity::log('deleted', 'حذف صفَّ نسبة حماية اجتماعية: '.$row->branch_code, ['subject_id' => $row->id]);

        return back()->with('toast', ['msg' => __('حُذف الصفّ'), 'type' => 'success']);
    }

    /** التداخلُ يُسأل تحت قفل المتجر: حفظان معًا لا يمرّان وكلٌّ منهما يرى الآخرَ غائبًا */
    private function save(int $bid, ?int $id, array $data): void
    {
        try {
            DB::transaction(function () use ($bid, $id, $data) {
                Business::whereKey($bid)->lockForUpdate()->first();
                SocialProtection::assertNoOverlap($bid, $data['branch_code'], $data['party'], $data['effective_from'], $data['effective_to'] ?? null, $id);
                $values = [
                    'branch_code' => trim($data['branch_code']), 'party' => $data['party'],
                    'rate_percent' => $data['rate_percent'], 'ceiling' => $data['ceiling'] ?? null,
                    'wage_basis' => $data['wage_basis'], 'effective_from' => $data['effective_from'],
                    'effective_to' => $data['effective_to'] ?? null, 'notes' => $data['notes'] ?? null,
                ];
                $id
                    ? SocialProtectionRate::where('business_id', $bid)->whereKey($id)->update($values)
                    : SocialProtectionRate::create($values + ['business_id' => $bid]);
            });
        } catch (RuntimeException $e) {
            throw ValidationException::withMessages(['effective_from' => Refusal::message($e)]);
        }
    }
}
