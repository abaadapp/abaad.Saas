<?php

namespace App\Http\Controllers\Admin\Purchasing;

use App\Exceptions\OverlapRefused;
use App\Http\Controllers\Controller;
use App\Models\SupplierSettlement;
use App\Support\Demo;
use App\Support\OverlapAck;
use App\Support\Permissions;
use App\Support\Refusal;
use App\Support\SupplierPayments;
use App\Support\SupplierSettlements;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

/**
 * «التسويةُ الشهريّة» لسندات الموردين (`SupplierSettlements`) — لمتجرٍ اختار طريقتَه أو له تسويةٌ قائمة؛ وغيرُه 404.
 *
 * الاعتمادُ والسدادُ والعكسُ ثلاثةُ أفعالٍ بصلاحيّاتٍ مستقلّة (`invoice.approve`، `invoice.pay`، `invoice.pay`+`journal.reverse`):
 * اعتمادُ التسوية لا يخصم من بنكٍ ولا صندوق. والمتجرُ متجرُ الداخل لا رقمٌ في الطلب.
 *
 * شاشتا العرض صفحتا Inertia (`Settlements` و`SettlementShow`)؛ ومن طلب JSON صراحةً نال الخاصّيّات نفسَها.
 */
class SupplierSettlementController extends Controller
{
    private function bid(): int
    {
        $bid = (int) Demo::bid();
        abort_unless(SupplierSettlements::enabled($bid), 404);

        return $bid;
    }

    public function index(Request $request): JsonResponse|Response
    {
        $bid = $this->bid();
        abort_unless(auth()->user()?->may(Permissions::INVOICE_VIEW), 403);

        $rows = SupplierSettlement::where('business_id', $bid)->orderByDesc('month')->orderByDesc('sequence')->limit(60)->get()
            ->map(fn (SupplierSettlement $s) => SupplierSettlements::row($s))->values()->all();

        $props = $this->abilities() + [
            'settlements' => $rows,
            'today' => SupplierSettlements::today()->format('Y-m-d'),
            'banks' => SupplierPayments::bankOptions($bid),
        ];

        return $this->answer($request, 'Admin/Purchases/Settlements', $props);
    }

    public function show(Request $request, int|string $id): JsonResponse|Response
    {
        $bid = $this->bid();
        abort_unless(auth()->user()?->may(Permissions::INVOICE_VIEW), 403);

        $s = SupplierSettlement::where('business_id', $bid)->findOrFail($id);

        return $this->answer($request, 'Admin/Purchases/SettlementShow', $this->abilities() + [
            'settlement' => SupplierSettlements::detail($s),
            'today' => SupplierSettlements::today()->format('Y-m-d'),
        ]);
    }

    public function approve(int|string $id): RedirectResponse
    {
        $bid = $this->bid();
        // كاعتماد السند: العرضُ والاعتمادُ معًا — صلاحيّتان مستقلّتان لا تُمنح إحداهما بالأخرى
        abort_unless(auth()->user()?->may(Permissions::INVOICE_VIEW) && auth()->user()?->may(Permissions::INVOICE_APPROVE), 403);
        SupplierSettlement::where('business_id', $bid)->findOrFail($id);

        try {
            SupplierSettlements::approve($bid, (int) $id, auth()->user());
        } catch (AuthorizationException) {
            abort(403);
        } catch (RuntimeException $e) {
            return back()->withErrors(['approve' => Refusal::message($e)]);
        }

        return back()->with('toast', ['msg' => __('اعتُمدت التسوية'), 'type' => 'success']);
    }

    public function pay(Request $request, int|string $id): RedirectResponse
    {
        $bid = $this->bid();
        abort_unless(auth()->user()?->may(Permissions::INVOICE_PAY), 403);
        SupplierSettlement::where('business_id', $bid)->findOrFail($id);

        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.001'],
            'paid_at' => ['nullable', 'date'],
            'from' => ['required', Rule::in(['cash', 'bank'])],
            'bank_account_id' => ['nullable', 'integer', Rule::exists('bank_accounts', 'id')->where('business_id', $bid)],
            // مفتاحُ المحاولة من نافذة السداد — بلا مفتاحٍ لا سداد
            'request_key' => ['required', 'string', 'max:64'],
            'allocations' => ['nullable', 'array'],
            'allocations.*.invoice_id' => ['required', 'integer', 'distinct'],
            'allocations.*.amount' => ['required', 'numeric', 'min:0.001'],
        ], [
            'request_key.required' => __('حدّث الصفحة ثم أعد تسجيل السداد.'),
        ]);

        $data['allocations'] = collect($data['allocations'] ?? [])
            ->mapWithKeys(fn ($a) => [(int) $a['invoice_id'] => (float) $a['amount']])->all();

        try {
            SupplierSettlements::pay($bid, (int) $id, $data, auth()->user(), $replayed, OverlapAck::from($request));
        } catch (AuthorizationException) {
            abort(403);
        } catch (OverlapRefused $e) {
            return back()->withErrors(['overlap' => $e->getMessage()]);
        } catch (RuntimeException $e) {
            return back()->withErrors(['amount' => Refusal::message($e)]);
        }

        return back()->with('toast', [
            'msg' => $replayed ? __('هذا السداد سُجّل من قبل — لم يُقيَّد ثانيةً.') : __('سُجّل السداد'),
            'type' => $replayed ? 'info' : 'success',
        ]);
    }

    public function reverse(Request $request, int|string $id, int|string $payment): RedirectResponse
    {
        $bid = $this->bid();
        $user = auth()->user();
        // فعلٌ غيرُ السداد: السدادُ وعكسُ القيد معًا
        abort_unless($user?->may(Permissions::INVOICE_PAY) && $user->may(Permissions::JOURNAL_REVERSE), 403);

        $data = $request->validate(['reason' => ['required', 'string', 'max:200']], [], ['reason' => __('سبب العكس')]);
        SupplierSettlement::where('business_id', $bid)->findOrFail($id);

        try {
            SupplierSettlements::reversePayment($bid, (int) $id, (int) $payment, $data['reason'], $user);
        } catch (AuthorizationException) {
            abort(403);
        } catch (RuntimeException $e) {
            return back()->withErrors(['amount' => Refusal::message($e)]);
        }

        return back()->with('toast', ['msg' => __('عُكست الدفعة وعاد المتبقّي على السندات'), 'type' => 'warning']);
    }

    /** الواجهةُ صفحةُ Inertia، ومن طلب JSON صراحةً (أدواتٌ واختبارات) نالها بالخاصّيّات نفسِها */
    private function answer(Request $request, string $page, array $props): JsonResponse|Response
    {
        if ($request->wantsJson() && ! $request->header('X-Inertia')) {
            return response()->json($props);
        }

        return Inertia::render($page, $props);
    }

    /** @return array<string, bool> */
    private function abilities(): array
    {
        $u = auth()->user();

        return [
            'canApprove' => (bool) $u?->may(Permissions::INVOICE_APPROVE),
            'canPay' => (bool) $u?->may(Permissions::INVOICE_PAY),
            'canReverse' => (bool) ($u?->may(Permissions::INVOICE_PAY) && $u?->may(Permissions::JOURNAL_REVERSE)),
        ];
    }
}
