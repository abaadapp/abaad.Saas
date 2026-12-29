<?php

namespace App\Support;

use App\Models\Customer;
use App\Models\CustomerPayment;
use App\Models\JournalEntry;
use App\Models\Transaction;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * تحصيلُ فاتورةِ عميلٍ صفٌّ في «الحركة المالية» — دخلٌ يومَ القبض.
 *
 * ═══ ما كان ═══
 *
 * `CustomerPayments::post` تكتب القيدَ (مدين الصندوق/البنك، دائن الذمم) ولا تكتب
 * صفًّا في `transactions`. فالمحاسبةُ ترى المال وشاشةُ «الحركة المالية» وتقاريرُها
 * ولوحةُ الدخل لا تراه: تاجرٌ حصّل ألفًا من فاتورةٍ آجلةٍ يقرأ دخلَه صفرًا.
 *
 * ═══ ما يُكتب وما لا يُكتب ═══
 *
 *   - الفاتورةُ التي تغطّي طلبًا (`coversOrders`): دخلُها في صفّ بيعتها منذ يومها
 *     (`PosController` تكتب البيعةَ «دخلًا» ولو كانت آجلة) — فصفٌّ ثانٍ مضاعفةٌ.
 *     فحصّتُها من التحصيل تُستثنى.
 *   - الفاتورةُ اليدويّة (بلا طلب): لا صفَّ لها يومَ إصدارها، فصفُّ التحصيل أوّلُ
 *     ظهورٍ لها في الدخل — والذمّةُ غيرُ المقبوضة ليست دخلًا نقديًّا.
 *   - ما زاد من الدفعة غيرَ مخصَّص: رصيدٌ للعميل (التزام) لا دخل — يُستثنى.
 *   - الشيك: ليس مالًا حتّى يُصرَف. فصفُّه يومَ صرفه (`Cheques::clear`) لا يومَ
 *     استلامه، وبحسابه البنكيّ الذي دخله.
 *   - التحصيلُ الملغى: لا يُكتب له صفّ؛ وما كُتب قبل إلغائه يبقى موسومًا «ملغاة»
 *     ويخرج من المجموع (`Transaction::scopeNotCancelled`).
 *
 * ولا قيدَ جديدًا هنا: الصفُّ يشير (`journal_entry_id`) إلى قيد التحصيل القائم —
 * فلا إيرادَ يُسجَّل مرّتين. وحقلُ `customer_payment_id` فريدٌ: صفٌّ واحدٌ لكلّ تحصيل.
 *
 * وهذا الصنفُ بابٌ واحد: يناديه الترحيلُ الحيّ (`CustomerPayments::write` و
 * `Cheques::clear`) ويناديه أمرُ الاستدراك (`finance:backfill-collections`) — فلا
 * يفترق حسابُ الحصّة بينهما.
 */
final class CollectionRows
{
    /**
     * ما يُحسب دخلًا من هذا التحصيل — حصّتُه على فواتير بلا طلب فقط.
     */
    public static function incomeOf(CustomerPayment $payment): float
    {
        $sum = DB::table('customer_payment_allocations as a')
            ->join('customer_invoices as i', 'i.id', '=', 'a.customer_invoice_id')
            ->where('a.customer_payment_id', $payment->id)
            ->where('i.business_id', $payment->business_id)
            ->whereNotExists(fn ($q) => $q->selectRaw('1')->from('customer_invoice_orders as o')
                ->whereColumn('o.customer_invoice_id', 'i.id'))
            ->sum('a.amount');

        return round(max(0.0, min((float) $sum, (float) $payment->amount)), 3);
    }

    /** أمالٌ حقيقيٌّ يستحقّ صفًّا الآن؟ — لا ملغى ولا شيكٌ لم يُصرَف */
    public static function eligible(CustomerPayment $payment): bool
    {
        if ($payment->cancelled_at !== null) {
            return false;
        }

        if (Cheques::isCheque((string) $payment->method)) {
            return $payment->cheque_status === Cheques::CLEARED;
        }

        return true;
    }

    /** قيدُ المال الذي يقابل الصفّ: قيدُ القبض، أو قيدُ صرف الشيك */
    public static function entryOf(CustomerPayment $payment): ?JournalEntry
    {
        $source = Cheques::isCheque((string) $payment->method) ? Cheques::SOURCE_CLEAR : CustomerPayments::SOURCE;

        return JournalEntry::where('business_id', $payment->business_id)
            ->where('sourceable_type', CustomerPayment::class)
            ->where('sourceable_id', $payment->id)
            ->where('source', $source)
            ->latest('id')->first();
    }

    /**
     * يكتب صفَّ التحصيل — ويردّ الموجودَ إن وُجد.
     *
     * يُنادى داخل معاملةٍ (الترحيلُ الحيّ) أو بمعاملته هو (الاستدراك). والفريدُ على
     * `customer_payment_id` حارسُ التكرار الأخير إن سبقه نداءٌ متزامن.
     *
     * @return Transaction|null null إن لم يكن للتحصيل دخلٌ يُكتب
     */
    public static function record(CustomerPayment $payment, ?JournalEntry $entry = null, ?Carbon $at = null): ?Transaction
    {
        if (! self::eligible($payment)) {
            return null;
        }

        $existing = Transaction::withTrashed()->where('customer_payment_id', $payment->id)->first();

        if ($existing) {
            // شيكٌ أُعيد إلى التحصيل ثمّ صُرف: صفُّه نفسُه يعود بيوم صرفه الجديد وحسابه وقيده (`withdraw`)
            if ($existing->trashed() && Cheques::isCheque((string) $payment->method)) {
                $existing->restore();
                $existing->update([
                    'occurred_at' => $at ?? $payment->cheque_settled_at ?? now(),
                    'bank_account_id' => $payment->bank_account_id,
                    'journal_entry_id' => ($entry ?? self::entryOf($payment))?->id,
                ]);
            }

            return $existing;
        }

        $amount = self::incomeOf($payment);

        if ($amount <= 0) {
            return null;
        }

        $entry ??= self::entryOf($payment);
        $cheque = Cheques::isCheque((string) $payment->method);
        $when = $at ?? ($cheque && $payment->cheque_settled_at
            ? Carbon::parse($payment->cheque_settled_at)
            : Carbon::parse($payment->occurred_at));

        // والتاريخُ بلا ساعة (يومُ التحصيل): يومُ اليوم يُكتب بساعته ليُرتَّب مع حركات يومه
        if ($when->isToday() && $when->format('H:i:s') === '00:00:00') {
            $when = now();
        }

        $numbers = DB::table('customer_payment_allocations as a')
            ->join('customer_invoices as i', 'i.id', '=', 'a.customer_invoice_id')
            ->where('a.customer_payment_id', $payment->id)
            ->whereNotExists(fn ($q) => $q->selectRaw('1')->from('customer_invoice_orders as o')
                ->whereColumn('o.customer_invoice_id', 'i.id'))
            ->orderBy('i.id')->pluck('i.number')->filter()->unique()->values()->all();

        $customer = Customer::where('business_id', $payment->business_id)->whereKey($payment->customer_id)->value('name');

        $description = __('تحصيل فاتورة').' '.implode('، ', $numbers)
            .($customer ? ' — '.$customer : '')
            .($payment->external_reference ? ' — '.__('مرجع').' '.$payment->external_reference : '');

        $method = (string) $payment->method;

        /*
         * والإدراجُ في نقطة حفظٍ داخل المعاملة: عمليّتان تكتبان صفَّ التحصيل نفسَه معًا (صرفُ شيكٍ مع
         * أمر الاستدراك) — الفهرسُ الفريد (`customer_payment_id`) يردّ الثانية، فتعود بصفّ الأولى ولا
         * تُسقط معاملتَها كلَّها (على PostgreSQL خطأٌ واحد يُبطل المعاملةَ بلا نقطة حفظ).
         */
        return Contention::attemptOr(
            fn () => self::insert($payment, $amount, $description, $method, $when, $entry),
            // صفُّ الأولى شاهدُ الاصطدام؛ وبلا صفٍّ فالاصطدامُ بفهرسٍ آخر — يُرمى كما هو
            fn (UniqueConstraintViolationException $e) => Transaction::withTrashed()->where('customer_payment_id', $payment->id)->first() ?? throw $e,
        );
    }

    /** شيكٌ أُعيد إلى التحصيل: صفُّه يُخفى ولا يُمحى — المالُ لم يصل البنك */
    public static function withdraw(CustomerPayment $payment): void
    {
        Transaction::where('customer_payment_id', $payment->id)->first()?->delete();
    }

    private static function insert(CustomerPayment $payment, float $amount, string $description, string $method, Carbon $when, ?JournalEntry $entry): Transaction
    {
        return Transaction::create([
            'business_id' => $payment->business_id,
            'customer_payment_id' => $payment->id,
            'reference' => $payment->number,
            'description' => mb_substr($description, 0, 255),
            'kind' => Transaction::CUSTOMER_COLLECTION,
            'type' => 'دخل',
            // والتحويلُ باسمه الواحد: به يُقابَل كشفُ البنك (`Bank::transactions`)
            'method' => $method === 'تحويل' ? PaymentMethods::TRANSFER : $method,
            'bank_account_id' => $payment->bank_account_id,
            'amount' => $amount,
            'tax_amount' => 0,
            // لا جلسةَ لإشعار Paymob — فلا يُفترض مستخدمٌ
            'employee_name' => auth()->user()?->name,
            'occurred_at' => $when,
            'journal_entry_id' => $entry?->id,
        ]);
    }
}
