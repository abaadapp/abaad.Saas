<?php

namespace App\Support\Store;

use App\Models\Business;
use App\Models\Order;
use App\Models\StorePaymentIntent;
use App\Support\CouponLimits;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * ═══ دفعةٌ قُبض مالُها يُنشأ طلبُها — مرّةً واحدة، ومن أيّ باب ═══
 *
 * إشعارُ Paymob يُثبّت الدفعةَ في معاملة، ثمّ يُنشئ الطلبَ في أخرى (`WebCheckout::place`).
 * فإن سقط الإنشاءُ بعطبٍ في القاعدة — جمود، أو انقطاع اتّصال — بقي المالُ مقبوضًا بلا طلبٍ
 * ولا قيد، ولا شيءَ يعيده: الإشعارُ المكرّر كان ينصرف لأنّ الدفعةَ ثبتت قبلُ.
 *
 * فالإنشاءُ هنا وحده، تحت قفل صفّ النيّة، ورقمُ الطلب يُكتب عليها في المعاملة نفسِها: من
 * دخل ثانيًا ينتظر ثمّ يجد الطلب. ويُعاد من بابين بعد الإشعار الأوّل: الإشعارُ المكرّر،
 * و`store:fulfil-paid-intents` كلَّ خمس دقائق.
 *
 * ولا يُعاد إلّا ما سقط بعطبٍ في القاعدة (أو انقطع ولم يُكتب سببُه) في نصف الساعة الأولى، ولم
 * يُطلب ردُّه. أمّا ما ردّه المتجرُ لسببٍ تجاريّ — نفد الصنف — فقرارُ صاحب المحلّ يراه في جرسه
 * (`StorePaymentIntent::strayPayment`)، ولا يُنشأ له طلبٌ من وراء ظهره.
 */
final class PaidIntents
{
    /** ما يُعاد إنشاءُ طلبه: نصفُ ساعةٍ من الدفع */
    public const RETRY_MINUTES = 30;

    /**
     * يُنشئ طلبَ النيّة إن دُفعت ولا طلبَ لها — ويُرجعه، أو يُرجع طلبَها القائم.
     *
     * لا يرمي: ما سقط يُكتب سببُه على النيّة ويُسجَّل، ويُعاد إن كان عطبًا في القاعدة.
     */
    public static function fulfil(StorePaymentIntent $intent): ?Order
    {
        try {
            return DB::transaction(function () use ($intent) {
                $locked = StorePaymentIntent::whereKey($intent->id)->lockForUpdate()->first();

                if ($locked === null || $locked->order_id !== null) {
                    return $locked?->order_id ? Order::find($locked->order_id) : null;
                }

                if ($locked->status !== StorePaymentIntent::PAID || $locked->refund_status !== null) {
                    return null;
                }

                // ورُدّ مالُها كلُّه قبل أن يُنشأ طلبُها: لا بضاعةَ تخرج ولا قيدَ يُكتب على مالٍ عاد
                if (IntentRefunds::wholeBack($locked)) {
                    IntentRefunds::stamp($locked);
                    $locked->save();
                    CouponLimits::releaseReservation($locked);

                    return null;
                }

                $business = Business::find($locked->business_id);
                if ($business === null) {
                    return null;
                }

                $order = WebCheckout::place($business, (array) $locked->payload, (string) $locked->lang, paid: true, intent: $locked);
                $locked->fill(['order_id' => $order->id, 'error' => null]);
                IntentRefunds::stamp($locked);
                $locked->save();

                return $order;
            });
        } catch (PriceMovedAfterPayment $e) {
            /*
             * ═══ وتبدُّلُ المبلغ لا قرارَ فيه — يُردّ المال ═══
             *
             * الزبونُ وافق على سعرٍ ودفعه. فلا يُكتب له طلبٌ بغيره، ولا يُحتجز مالُه على طلبٍ
             * لن يُكتب حتّى يفتح صاحبُ المحلّ جرسَه. والردُّ مرّةً واحدة: `Paymob::refund`
             * تُطالب بالحال في القاعدة قبل الإرسال.
             */
            Log::warning('paymob: تبدّل المبلغ بعد الدفع — يُردّ المال', [
                'intent' => $intent->id, 'charged' => $e->charged, 'now' => $e->now,
            ]);
            StorePaymentIntent::whereKey($intent->id)->update(['error' => Str::limit($e->getMessage(), 500), 'updated_at' => now()]);
            Paymob::refund($intent->refresh(), 'تبدّل مبلغُ الطلب بعد الدفع');

            return null;
        } catch (\Throwable $e) {
            // المعاملةُ كلُّها رُدّت — فلا نصفَ طلب. ويُكتب السببُ على النيّة: جرسُ صاحب المحلّ، والإعادة
            Log::error('paymob: دُفع ولم يُنشأ طلب', ['intent' => $intent->id, 'why' => $e->getMessage()]);
            StorePaymentIntent::whereKey($intent->id)->update(['error' => Str::limit($e->getMessage(), 500), 'updated_at' => now()]);

            return null;
        }
    }

    /**
     * ما يُعاد إنشاءُ طلبه: دُفع، ولا طلب، ولا ردّ، في نصف الساعة الأولى — وسقط بعطبٍ في
     * القاعدة (نصُّ خطئها يبدأ بـ`SQLSTATE[`) أو انقطع قبل أن يُكتب سببُه.
     *
     * فالعمودُ يحفظ نصَّ القاعدة عمدًا، ولا يمرّ بـ`Refusal::message`: يُقرأ هنا ولا يُعرض على شاشة.
     *
     * @return Builder<StorePaymentIntent>
     */
    public static function retryable(): Builder
    {
        return StorePaymentIntent::query()
            ->where('status', StorePaymentIntent::PAID)
            ->whereNotNull('provider_transaction_id')
            ->whereNull('order_id')
            ->whereNull('refund_status')
            ->where('paid_at', '>=', now()->subMinutes(self::RETRY_MINUTES))
            ->where(fn ($q) => $q->whereNull('error')->orWhere('error', 'like', 'SQLSTATE[%'));
    }

    public static function isRetryable(StorePaymentIntent $intent): bool
    {
        return self::retryable()->whereKey($intent->id)->exists();
    }
}
