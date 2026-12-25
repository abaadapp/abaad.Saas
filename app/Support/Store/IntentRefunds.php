<?php

namespace App\Support\Store;

use App\Models\StorePaymentIntent;
use App\Support\Activity;
use App\Support\CouponLimits;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * ردٌّ أبلغت به Paymob على دفعة الموقع — يُحفظ ويُقال، ولا يُنشئ طلبًا أبدًا.
 *
 * ═══ ما يصل ═══
 *
 * للردّ الواحد إشعاران (وللإلغاء مثلُهما): **عمليّةُ الردّ نفسُها** — جديدةٌ ناجحة، أصلُها الدفعة
 * (`has_parent_transaction`) ومبلغُها ما رُدّ — و**الدفعةُ الأصل** وقد وُسمت `is_refunded` أو
 * `is_voided`. وكانت الأولى تمرّ دفعةً: ردٌّ كاملٌ على نيّةٍ لم تُسجَّل دفعتُها يُنشئ طلبًا مدفوعًا
 * ويُخرج البضاعةَ على مالٍ عاد إلى الزبون.
 *
 * ═══ ولا وعدَ بترتيب ═══
 *
 * فيُحفظ كلُّ إشعارٍ بمعرّف عمليّته مرّةً (`gateway_returns`) تحت قفل النيّة، ويُحكم بما حُفظ حين
 * تُعرف الدفعة، سبقها الردُّ أو لحقها:
 *
 *   - رُدّت كلُّها ولا طلبَ لها بعد: لا طلب. المالُ عاد (`PaidIntents::fulfil`).
 *   - رُدّ بعضُها: طلبُها يُنشأ — أكثرُ المال مقبوض — ويُنبَّه صاحبُ المحلّ أنّ منه ما رُدّ.
 *   - ولها طلبٌ قائم: يبقى كما كان، ويُنبَّه عليه. الإلغاءُ بيد صاحبه.
 *
 * ولا قيدَ يُكتب هنا ولا يُعكس.
 */
final class IntentRefunds
{
    /** عمليّةُ ردٍّ لها أصل — ومبلغُها موقَّع */
    private const CHILD = 'child';

    /** عمليّةُ ردٍّ سبقت الدفعةَ في الزمن: هي لمحاولةٍ قبلها */
    private const EARLIER = 'earlier';

    /** الدفعةُ نفسُها وُسمت */
    private const REFUNDED = 'refunded';

    private const VOIDED = 'voided';

    private const PART = 'استُرجع جزءٌ من الدفعة عبر البوّابة';

    private const WHOLE = 'استُرجعت الدفعةُ عبر البوّابة';

    /** عمليّةُ ردٍّ أو إلغاءٍ موقَّعة — وما لم يتمّ منها لا يُكتب */
    public static function record(StorePaymentIntent $intent, array $obj, callable $flag): void
    {
        $id = trim((string) data_get($obj, 'id', ''));
        $cents = (int) data_get($obj, 'amount_cents', 0);

        if (! $flag('success') || $flag('pending') || $id === '' || $cents <= 0
            || mb_strtoupper(trim((string) data_get($obj, 'currency', ''))) !== mb_strtoupper((string) $intent->currency)) {
            return;
        }

        self::keep($intent, $id, ['kind' => self::CHILD, 'cents' => $cents, 'at' => (string) data_get($obj, 'created_at', '')]);
    }

    /** الدفعةُ الأصل وُسمت «مستردّة» أو «ملغاة» */
    public static function mark(StorePaymentIntent $intent, array $obj, bool $refunded): void
    {
        $id = trim((string) data_get($obj, 'id', ''));

        if ($id !== '') {
            self::keep($intent, $id, ['kind' => $refunded ? self::REFUNDED : self::VOIDED, 'cents' => (int) data_get($obj, 'amount_cents', 0)]);
        }
    }

    private static function keep(StorePaymentIntent $intent, string $id, array $entry): void
    {
        DB::transaction(function () use ($intent, $id, $entry) {
            $locked = StorePaymentIntent::whereKey($intent->id)->lockForUpdate()->firstOrFail();
            $kept = (array) ($locked->gateway_returns ?? []);

            // المكرّرُ لا يكتب شيئًا — ولا يعيد إلى الدفعة ما عُرف أنّه لمحاولةٍ قبلها (`before`)
            $known = $kept[$id]['kind'] ?? null;
            if ($known === $entry['kind'] || $known === self::EARLIER) {
                return;
            }

            $locked->gateway_returns = [$id => $entry] + $kept;

            if ($locked->status !== StorePaymentIntent::PAID && $entry['kind'] === self::CHILD) {
                $locked->error = 'أبلغت Paymob بردّ دفعةٍ لم تُسجَّل هنا — لم يُنشأ طلب. راجعها في Paymob.';
                Activity::log('warning', 'أبلغت Paymob بردّ '.number_format($entry['cents'] / 1000, 3).' '.$locked->currency
                    .' على دفعة موقعٍ لم تُسجَّل ('.$locked->reference.') — لم يُنشأ طلب', [
                        'subject_id' => $locked->id, 'subject_type' => 'store_payment_intent', 'business_id' => (int) $locked->business_id,
                    ]);
            }

            self::stamp($locked);
            $locked->save();

            // ومالٌ رُدّ كلُّه لا يمسك فرصةَ كوبون — وما صار استعمالًا لا يُمسّ (`releaseReservation`)
            if ($entry['kind'] !== self::CHILD || $entry['cents'] >= self::cents($locked)) {
                CouponLimits::releaseReservation($locked);
            }
        });
    }

    /**
     * ثبتت الدفعةُ: ما رُدّ قبل أن تقع هي ليس منها — محاولةٌ سبقتها على الصفحة نفسِها.
     *
     * رقمُ العمليّة الأصل خارجَ توقيع Paymob فلا يُقرأ، والوقتُ موقَّع: لا يُردّ مالٌ قبل قبضه. وبلا
     * هذا يُحجب طلبُ من دفع ثانيةً بعد أن أُلغيت محاولتُه الأولى. يُنادى تحت معاملة المنادي.
     */
    public static function before(StorePaymentIntent $intent, string $paidAt): void
    {
        $locked = StorePaymentIntent::whereKey($intent->id)->lockForUpdate()->firstOrFail();
        $kept = (array) ($locked->gateway_returns ?? []);

        if ($kept === [] || $locked->provider_transaction_id !== null) {
            return;
        }

        foreach ($kept as $id => $entry) {
            if ($entry['kind'] === self::CHILD && self::precedes((string) ($entry['at'] ?? ''), $paidAt)) {
                $kept[$id]['kind'] = self::EARLIER;
            }
        }

        $locked->forceFill(['gateway_returns' => $kept])->save();
    }

    private static function precedes(string $refund, string $payment): bool
    {
        try {
            return $refund !== '' && $payment !== '' && Carbon::parse($refund)->lt(Carbon::parse($payment));
        } catch (\Throwable) {
            return false;
        }
    }

    /** رُدّت دفعةُ هذه النيّة كلُّها؟ — فلا يُنشأ لها طلب */
    public static function wholeBack(StorePaymentIntent $locked): bool
    {
        [$part, $own] = self::verdict($locked);

        return $part === false && $own;
    }

    /** يُكتب حالُ الردّ على النيّة ممّا حُفظ — ولا يُحفظ الصفُّ هنا */
    public static function stamp(StorePaymentIntent $locked): void
    {
        [$part, $own] = self::verdict($locked);

        if ($part === null || $locked->status !== StorePaymentIntent::PAID) {
            return;
        }

        if ($locked->order_id === null && ($part || ! $own)) {
            // بقي منها مالٌ بلا طلب: يُنبَّه صاحبُه ولا يُقال «أُغلقت» — ولو قيل قبل أن يُعرف المبلغ
            if ($own && $locked->refund_status === StorePaymentIntent::REFUND_SENT) {
                $locked->refund_status = null;
            }

            return;
        }

        // وسببُ ردٍّ طلبناه نحن (`Paymob::refund`) يبقى كما كُتب
        if ($locked->refund_status !== StorePaymentIntent::REFUND_SENT || in_array($locked->refund_error, [self::PART, self::WHOLE], true)) {
            $locked->forceFill([
                'refund_status' => StorePaymentIntent::REFUND_SENT,
                'refunded_at' => $locked->refunded_at ?? now(),
                'refund_error' => $part ? self::PART : self::WHOLE,
            ]);
        }
    }

    /**
     * @return array{0: ?bool, 1: bool} [جزءٌ منها؟ — و`null`: لا ردّ، أهو ردُّ هذه الدفعة يقينًا؟]
     */
    private static function verdict(StorePaymentIntent $locked): array
    {
        $kept = (array) ($locked->gateway_returns ?? []);
        $whole = self::cents($locked);
        $back = array_sum(array_map(fn ($e) => $e['kind'] === self::CHILD ? (int) $e['cents'] : 0, $kept));

        // مبلغُ عمليّة الردّ موقَّعٌ وصريح — فهو أصدقُ من الوسم الذي لا يقول كم
        if ($back > 0) {
            return [$back < $whole, true];
        }

        $mine = $kept[(string) $locked->provider_transaction_id] ?? null;

        if ($mine !== null) {
            return [$mine['kind'] === self::REFUNDED && $mine['cents'] > 0 && $mine['cents'] < $whole, true];
        }

        // ووسمُ استرجاعٍ بمعرّفٍ آخر يُنبَّه به كما كان، ولا يحجب طلبَ دفعةٍ وصلت
        foreach ($kept as $entry) {
            if ($entry['kind'] === self::REFUNDED) {
                return [$entry['cents'] > 0 && $entry['cents'] < $whole, false];
            }
        }

        return [null, false];
    }

    private static function cents(StorePaymentIntent $intent): int
    {
        return (int) round(((float) $intent->amount) * 1000);
    }
}
