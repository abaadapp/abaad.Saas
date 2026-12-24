<?php

namespace App\Http\Controllers\Admin;

use App\Exceptions\CollectionLooksRepeated;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Support\CollectOnDelivery;
use App\Support\CustomerPayments;
use App\Support\Demo;
use App\Support\Permissions;
use App\Support\Refusal;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use RuntimeException;

/**
 * «قبض عند التسليم» من صفحة الطلب ولوحة التجهيز — والحكمُ كلُّه في `CollectOnDelivery`.
 *
 * والبابُ لمن يملك «تسجيل تحصيل من عميل» — الصلاحيةُ القائمة نفسُها لنافذة التحصيل، لا
 * صلاحيةٌ جديدة تُمنح لأحد. وطلبٌ بلا فاتورةٍ يُصدرها لمن يملك إصدارَها وحده.
 */
class CollectOnDeliveryController extends Controller
{
    private function bid(): int
    {
        return (int) (auth()->user()->business_id ?? Demo::bid());
    }

    public function store(Request $request, string $number)
    {
        abort_if(! auth()->user()?->may(Permissions::CUSTOMER_PAYMENT_CREATE), 403);

        $data = $request->validate([
            'amount' => ['required', 'numeric', 'gt:0'],
            'method' => ['required', 'string', Rule::in(CustomerPayments::METHODS)],
            'bank_account_id' => ['nullable', 'integer', Rule::exists('bank_accounts', 'id')->where('business_id', $this->bid())],
            'cheque_due_at' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:500'],
            // مفتاحُ المحاولة — يولد مع النافذة ويبقى معها: ضغطةٌ ثانية تردّ الأولى ولا تكتب
            'request_key' => ['required', 'string', 'max:64'],
            'leave_excess' => ['nullable', 'boolean'],
            // و«هذا تحصيل جديد» — جوابُ سؤالٍ عن تحصيلٍ مطابقٍ سُجّل قبل قليل بمفتاحٍ آخر
            'confirm_new' => ['nullable', 'boolean'],
        ], [
            'request_key.required' => __('حدّث الصفحة ثم أعد تسجيل التحصيل.'),
        ], [
            'amount' => __('المبلغ'), 'method' => __('وسيلة الدفع'), 'bank_account_id' => __('الحساب البنكي'),
        ]);

        $order = Order::where('business_id', $this->bid())->where('is_held', false)->where('number', $number)->firstOrFail();

        try {
            $payment = CollectOnDelivery::collect($order, auth()->user(), $data);
        } catch (CollectionLooksRepeated $e) {
            // كنافذة التحصيل: الرسالةُ على حقلها، والشاشةُ تعرض «هذا تحصيل جديد»
            throw ValidationException::withMessages(['duplicate' => $e->getMessage()])->status(409);
        } catch (RuntimeException $e) {
            throw ValidationException::withMessages(['amount' => Refusal::message($e)]);
        }

        return back()->with('toast', $payment->replayed
            ? ['msg' => __('هذا التحصيل سُجّل من قبل (:n) — ولم يُكتب ثانيةً.', ['n' => $payment->number]), 'type' => 'info']
            : ['msg' => __('سُجّل القبض عند التسليم :n', ['n' => $payment->number]), 'type' => 'success']);
    }
}
