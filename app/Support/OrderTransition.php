<?php

namespace App\Support;

use App\Models\Order;
use Illuminate\Support\Facades\DB;

/**
 * نقلُ حالة الطلب — بابٌ واحد تدخل منه شاشة المبيعات ولوحة التجهيز.
 *
 * كان الفحص والنقل مكتوبين مرّتين، حرفًا بحرف، في `OrderDetailController`
 * و`PreparationController`. والتعليق فوقهما يحذّر من حارسين يفترقان — ثمّ
 * يكتب الحارس مرّتين. فأوّلُ تعديلٍ يقع في أحدهما يجعل العامل يستطيع من
 * لوحته ما لا يستطيعه صاحبُ المحلّ من شاشته، أو العكس.
 *
 * وفيه أمران لم يكونا في أيّ من النسختين:
 *
 * أوّلًا القفل. الحال تُقرأ ثمّ يُكتب فوقها، وبين القراءة والكتابة فرجة.
 * فموظّفان على اللوحة نفسها — وهي معروضةٌ على كلّ شاشات المحلّ — يقرآن
 * «قيد التجهيز» معًا: أحدهما ينقل إلى «جاهز» والآخر يُلغي. فيردّ الإلغاء
 * البضاعة ويمحو قيد الدخل، ثمّ تكتب الكتابة الأخرى «جاهز» فوقه: طلبٌ حيٌّ
 * على اللوحة، بضاعتُه عادت إلى الرفّ ولا قيدَ دخلٍ له. ولا شاشة تقول ذلك.
 *
 * وثانيًا أنّ الرفض يُرى. كان يُردّ بـ`withErrors`، واللوحة لا تعرض إلّا
 * `flash.toast`. فمن ضغط «جاهز» على طلبٍ أُلغي قبل لحظة لا يرى شيئًا
 * إطلاقًا: لا رسالة ولا تغيّر. فيضغط ثانيةً، ثمّ ثالثة، ثمّ يسأل صاحب
 * المحلّ عن لوحةٍ «لا تعمل».
 */
final class OrderTransition
{
    /**
     * ينقل الطلب إن جاز — ويردّ رسالة الرفض إن لم يجز.
     *
     * ═══ و`$from` تخرج من هنا لا تُقرأ عند المنادي ═══
     *
     * البابان كانا يقرآنها من نسختهما قبل النداء ثمّ يكتبانها في السجلّ.
     * وبين تلك القراءة وقراءةِ القفل فرجة — واللوحةُ معروضةٌ على كلّ شاشات
     * المحلّ ولا تتحدّث إلّا كلّ عشرين ثانية.
     *
     * فطلبٌ «جديد» على شاشتين: يضغط الأوّل «قيد التجهيز» فينتقل، ويضغط
     * الثاني «مؤكّد» — وهي مشروعةٌ من «قيد التجهيز» فتقع. ويُكتب «من «جديد»
     * إلى «مؤكّد»»، فيُقرأ سطران متتاليان كلاهما يبدأ من «جديد»، ولا يُرى
     * أنّ الطلبَ رجع من الطاولة.
     *
     * والحالُ التي قِيس عليها الجوازُ هي وحدها الحالُ التي تحرّك منها —
     * فتُردّ من الموضع الذي قرأها مقفلةً. انظر
     * `ALineSaysWhereTheOrderReallyStoodTest`.
     *
     * @param  string|null  $from  تُملأ بالحال التي كان عليها الطلبُ حقًّا
     * @return string|null  null تعني أنّ النقل تمّ
     */
    /**
     * و`$boutiquePieces` حالُ كلّ قطعة بوتيك حين يُلغى الطلب — انظر `BoutiqueDues::cancel`.
     * ومن لم يُرسلها (لوحةُ التجهيز، وحذفُ البيعة) فقطعُه «لم يُتحقَّق منها».
     */
    public static function apply(Order $order, string $to, ?string &$from = null, ?array $boutiquePieces = null, ?array $boutiqueLines = null): ?string
    {
        $from = null;

        return DB::transaction(function () use ($order, $to, &$from, $boutiquePieces, $boutiqueLines) {
            // الحال تُقرأ تحت قفل: ما قرأه المتصفّح قد تجاوزه غيرُه
            $fresh = Order::whereKey($order->id)->lockForUpdate()->first();

            if (! $fresh) {
                return __('لم يعد هذا الطلب موجودًا.');
            }

            // وهي المقيسُ عليها والمكتوبةُ في السجلّ — لا اثنتان تفترقان
            $from = $fresh->status;

            if (! OrderStatus::canMove($fresh->status, $to)) {
                return __('لا يمكن نقل الطلب من «:from» إلى «:to».', [
                    'from' => $fresh->status, 'to' => $to,
                ]);
            }

            /*
             * الإلغاء يردّ ما أخذه البيع — ولا يكفي أن تُكتب الكلمة في عمود.
             *
             * انظر `OrderCorrection::cancel`: المخزون والنقاط والكوبون وقيد
             * الدخل. وكان الأربعة تبقى، والتقارير تستثني الملغى فيبدو الأمر
             * سليمًا في الشاشة والخلل تحتها.
             */
            if ($to === OrderStatus::CANCELLED) {
                /*
                 * والرفضُ يُقال للمنادي لا يُرمى في وجهه.
                 *
                 * هذه الدالّة تردّ رسالةً تُعرض في الشاشة، فاستثناءٌ يخرج
                 * منها يصير خمسمئةً على موظّفٍ ضغط زرًّا مشروعًا.
                 */
                try {
                    OrderCorrection::cancel($fresh, null, $boutiquePieces, $boutiqueLines);
                } catch (\RuntimeException $e) {
                    return Refusal::message($e);
                }
            } else {
                $fresh->update(['status' => $to] + self::confirmation($fresh, $from, $to));
            }

            // ونسخةُ المنادي تُساير ما وقع، فلا يُقيَّد في السجلّ حالٌ قديمة
            $order->setAttribute('status', $to);
            $order->syncOriginalAttribute('status');

            return null;
        });
    }

    /**
     * جوابُ «ما حالُ قطع البوتيك؟» عند الإلغاء — بقواعدَ واحدةٍ لكلّ باب: شاشةُ الطلب،
     * ولوحةُ التجهيز، وحذفُ البيعة. و`pieces` لقطع الباقات (`BoutiqueDues::cancel`)،
     * و`lines` لبنود البوتيك المنفردة — حملتها ورقةٌ (`BoutiqueReturns::onCancel`) أو لم
     * تحملها (`BoutiqueReturns::onCancelBeforeSheet`). وما لم يُجب عنه لا يُفترض سليمًا
     * بعد خروج الطلب من المحلّ.
     *
     * @return array<string, list<string>>
     */
    public static function boutiqueAnswerRules(): array
    {
        return [
            'pieces' => ['nullable', 'array'],
            'pieces.*.returned' => ['nullable', 'integer', 'min:0', 'max:1000'],
            'pieces.*.lost' => ['nullable', 'integer', 'min:0', 'max:1000'],
            'pieces.*.damaged' => ['nullable', 'integer', 'min:0', 'max:1000'],
            'lines' => ['nullable', 'array'],
            'lines.*.sellable' => ['nullable', 'integer', 'min:0', 'max:1000'],
            'lines.*.damaged' => ['nullable', 'integer', 'min:0', 'max:1000'],
            'lines.*.lost' => ['nullable', 'integer', 'min:0', 'max:1000'],
        ];
    }

    /**
     * الجوابُ المُتحقَّق منه أعدادًا: `[قطعُ الباقات، البنودُ المنفردة]` — `null` لما لم يُرسل.
     *
     * @param  array<string, mixed>  $data
     * @return array{0: array<int, array<string, int>>|null, 1: array<int, array<string, int>>|null}
     */
    public static function boutiqueAnswers(array $data): array
    {
        $ints = fn (string $k) => isset($data[$k]) ? array_map(fn ($p) => array_map('intval', (array) $p), (array) $data[$k]) : null;

        return [$ints('pieces'), $ints('lines')];
    }

    /**
     * أهذا النقلُ هو التأكيدُ الأوّل؟ — خروجُ الطلب من «جديد» إلى العمل.
     *
     * «مؤكّد» أو «قيد التجهيز» مباشرةً (`OrderStatus::NEXT` يجيزها): كلاهما
     * قبولٌ للطلب. والإلغاءُ من «جديد» ليس تأكيدًا.
     *
     * ═══ والأوّلُ وحده ═══
     *
     * «من أكّده؟» يُسأل عن قبول الطلب لا عن آخر من حرّكه: الطلبُ يعود من
     * «قيد التجهيز» إلى «مؤكّد» ثمّ يمضي، ولا يُكتب فوق الأوّل. والسؤالُ
     * على النسخة المقفلة — موظّفان يقبلانه في اللحظة نفسها يكتب أحدُهما.
     */
    public static function confirms(?string $from, string $to): bool
    {
        return $from === OrderStatus::PENDING && in_array($to, [OrderStatus::CONFIRMED, OrderStatus::PREPARING], true);
    }

    /** أعمدةُ التأكيد الأوّل — فارغةٌ لكلّ نقلٍ آخر */
    private static function confirmation(Order $fresh, ?string $from, string $to): array
    {
        if (! self::confirms($from, $to) || $fresh->confirmed_at !== null) {
            return [];
        }

        $user = auth()->user();

        return [
            'confirmed_at' => now(),
            'confirmed_by' => $user?->id,
            // والاسمُ لقطة: يبقى على الطلب ولو حُذف الحساب
            'confirmed_by_name' => $user?->name !== null ? mb_substr((string) $user->name, 0, 120) : null,
        ];
    }
}
