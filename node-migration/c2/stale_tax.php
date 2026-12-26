<?php

// C2 — سببُ السقوط المتقطّع في t3d («بندان من فاتورةٍ واحدة معًا»)، بلا سباق: الطلبُ الثاني قرأ الفاتورة قبل أن يُودِع الأوّل.
// OrderCorrection::setQuantity يسأل assertTaxStands (السطر 67) قبل المعاملة والقفل (98): ضريبةُ الفاتورة من النسخة المحمَّلة، والبنودُ من القاعدة الآن.
//   php c2/stale_tax.php     كلُّ ما يكتبه يُلغى. يخرج 0 إن رُفض الثاني بنسخةٍ قديمة وقُبل بنسخةٍ جديدة
require dirname(__DIR__).'/t4/boot.php';
use App\Models\{Order, OrderItem, User};
use App\Support\OrderCorrection;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

auth()->setUser(User::where('email', 'admin_a@poc.test')->firstOrFail());
$try = function (bool $fresh) {
    foreach (Order::where('business_id', 1)->where('status', '!=', Order::CANCELLED)->where('is_held', false)->where('tax', '>', 0)->orderByDesc('id')->limit(400)->get() as $order) {
        $items = $order->items()->where('quantity', '>=', 2)->orderBy('id')->limit(2)->get();
        if ($items->count() < 2) { continue; }
        Carbon::setTestNow(Carbon::parse($order->ordered_at)->addMinute()); // التصحيحُ في يوم البيع
        DB::beginTransaction();
        try {
            [$one, $two] = [Order::find($order->id), Order::find($order->id)]; // الطلبان قرآ الفاتورةَ معًا
            OrderCorrection::setQuantity($one, OrderItem::find($items[0]->id), $items[0]->quantity - 1, 'سببٌ للاختبار');
        } catch (Throwable) { DB::rollBack(); continue; } // فاتورةٌ لا تُصحَّح أصلًا: التاليةُ
        try { OrderCorrection::setQuantity($fresh ? Order::find($order->id) : $two, OrderItem::find($items[1]->id), $items[1]->quantity - 1, 'سببٌ للاختبار'); $said = 'قُبل'; } catch (Throwable $e) { $said = 'رُفض: '.$e->getMessage(); }
        DB::rollBack(); Carbon::setTestNow();

        return [$order->number, $said];
    }

    return [null, 'لا فاتورةَ مناسبة (ابذر بذور C2)'];
};
[$n, $stale] = $try(false); [$m, $new] = $try(true);
echo "الثاني بنسخةٍ قديمة ($n): ".mb_substr($stale, 0, 90)."\nالثاني بنسخةٍ جديدة ($m): ".mb_substr($new, 0, 90)."\n";
$ok = (str_starts_with($stale, 'رُفض: تغيّر إعداد الضريبة') || str_starts_with($stale, 'رُفض: VAT settings have changed')) && $new === 'قُبل';
echo $ok ? "PASS  السببُ ثابت: الرفضُ من نسخةٍ قديمة لا من تغيّر الضريبة\n" : "FAIL  لم يثبت\n"; exit($ok ? 0 : 1);
