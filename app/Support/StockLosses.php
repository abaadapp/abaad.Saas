<?php

namespace App\Support;

use App\Models\Boutique;
use App\Models\Expense;
use App\Models\Product;
use Illuminate\Support\Carbon;

/**
 * نقصُ المخزون وزيادتُه — يُكتبان في الدفترين معًا.
 *
 * ═══ العطب ═══
 *
 * للحدث الواحد بابان: «تعديل مخزون» يدويٌّ من شاشة التعديلات، و«تسوية جرد»
 * من شاشة الجرد. وكلٌّ منهما كان يكتب في دفترٍ واحد ويترك الآخر:
 *
 *   · اليدويُّ يُرحّل إلى الأستاذ — مدين مصروف / دائن مخزون — **ولا يكتب صفَّ
 *     مصروف**. والربحُ يُقرأ من جدول المصروفات (انظر `Demo::reportSummary`)،
 *     فخسارةُ التلف لا تُنقصه أبدًا: التاجر يرى ربحًا لم يجنه.
 *
 *   · والجردُ يكتب صفَّ المصروف **ولا يُرحّل شيئًا**. فيبقى المخزون في
 *     الميزانية بقيمة بضاعةٍ ليست عنده: يقرأ المتجرُ نفسَه أغنى ممّا هو.
 *     وهو العطبُ نفسه الذي وُصف في `ExpenseController::postToLedger` وأُصلح
 *     هناك — ثمّ دخل من هذا الباب.
 *
 * وقياسُه في متجرٍ حيّ: أحدَ عشرَ صفَّ «فاقد جرد» بمئتين وسبعةٍ وتسعين ريالًا
 * في جدول المصروفات، وصفرٌ في ميزان المراجعة يقابلها.
 *
 * ═══ والقاعدة هنا لا في البابين ═══
 *
 * بابان يكتبان الحدث نفسه بوصفتين يفترقان يومًا — وقد افترقا. فالوصفةُ
 * موضعٌ واحد يقرأ منه الاثنان، ومن يفتح بابًا ثالثًا غدًا يجده مكتوبًا.
 *
 * ═══ ولماذا النقصُ وحده يصير مصروفًا ═══
 *
 * الزيادةُ في العدّ غالبًا خطأُ تسجيلٍ سابق لا ربحٌ جديد؛ وقيدُها إيرادًا
 * يضخّم الأرباح بلا بيعة. فتُردّ إلى المخزون في الأستاذ — أصلٌ وُجد فعلًا —
 * ولا يُكتب لها صفٌّ في المصروفات: صفُّ مصروفٍ بمبلغٍ سالب يُقرأ خطأً في كلّ
 * شاشةٍ تجمع العمود.
 */
final class StockLosses
{
    /** مصدرُ القيد — يُقرأ في الدفتر ويُبحث به */
    public const SOURCE = 'تعديل مخزون';

    /**
     * وسيلةُ صفّ الهالك في المصروفات — لا مالَ خرج، والقيدُ على المخزون.
     *
     * وبها تعرف شاشةُ المصروفات أنّ الصفَّ يعرض قيدًا لا يُبنى منه: قيدُ
     * المصروف العاديّ يُكتب من نوعه ووسيلته، وهذه ليست وسيلةً تعرفها، فيقع
     * على الصندوق (`Books::postedElsewhere`).
     */
    public const EXPENSE_METHOD = 'قيد داخلي';

    /** نوعُ مصروف فقد قطعة أمانةٍ تحمّله المحلّ — غيرُ «فاقد جرد» فلا يلتقطه `PostMissingStockLosses` */
    public const CONSIGNED_TYPE = 'فقد قطعة أمانة';

    /**
     * قطعةُ أمانة؟ — فالفقدُ والزيادةُ فيها كميةٌ لا مال، إلّا أن يتحمّل المحلُّ الفقدَ.
     *
     * بضاعةُ البوتيك خارجَ الميزانية (`Boutiques::CONSIGNED_COST`): لم تدخل 1400 يومَ وردت، فلا تخرج منها
     * بتكلفة بطاقتها. فلا قيدَ للزيادة، ولا للنقص ما لم يتحمّله المحلّ، وإن تحمّله فمدين «فاقد وتلف» (5120)
     * ودائن مستحقّات البوتيكات (2160) بحصّة البوتيك من القطعة (سعرُها ناقصَ عمولته) لا بتكلفةٍ لا تخصّ المحلّ.
     *
     * @param  int  $delta  الفرق الموقَّع للقطع — السالبُ نقص
     * @param  bool|null  $shopBears  بيانٌ صريحٌ لهذا التعديل؛ `null`: ما على بطاقة البوتيك (`boutiques.shop_bears_loss`)
     * @return bool  هل هي أمانة — فيُترك المنادي ولا يكتب قيد المخزون العاديّ
     */
    public static function consigned(
        Product $product,
        int $delta,
        ?bool $shopBears,
        string $description,
        Carbon $when,
        ?int $branchId = null,
        ?int $userId = null,
        ?string $employeeName = null,
        $sourceable = null,
    ): bool {
        if (! $product->boutique_id) {
            return false;
        }

        if ($delta >= 0) {
            return true;
        }

        $boutique = Boutique::where('business_id', $product->business_id)->find($product->boutique_id);
        $bears = $shopBears ?? (bool) ($boutique?->shop_bears_loss ?? false);

        if (! $bears || ! $boutique) {
            return true;
        }

        $net = BoutiqueMoney::split(BoutiqueMoney::baisa($product->price), BoutiqueMoney::rate($boutique->commission_rate))['net'];
        $value = Baisa::toMoney($net * abs($delta));

        if ($value <= 0) {
            return true;
        }

        $businessId = (int) $product->business_id;

        Ledger::post(
            $businessId,
            $description,
            [
                ['account' => 'stock_loss', 'debit' => $value],
                ['account' => 'boutique_payable', 'credit' => $value],
            ],
            $when,
            self::SOURCE,
            $branchId,
            $userId,
            $sourceable,
        );

        self::expense($businessId, $value, $description, $when, $branchId, $employeeName, self::CONSIGNED_TYPE);

        return true;
    }

    /**
     * كتابةُ الحدث في الدفترين.
     *
     * تُنادى **داخل** معاملةٍ قائمة: الصفّان معًا أو لا شيء. وقيمةٌ بصفرٍ لا
     * تُكتب — منتجٌ بلا تكلفة لا مبلغ له يُقيَّد.
     *
     * @param  float  $value  قيمةُ البضاعة — موجبةٌ دائمًا
     * @param  bool  $loss  نقصٌ (خسارة) أم زيادة
     */
    public static function record(
        int $businessId,
        float $value,
        bool $loss,
        string $description,
        Carbon $when,
        ?int $branchId = null,
        ?int $userId = null,
        ?string $employeeName = null,
        string $expenseType = 'فاقد جرد',
        $sourceable = null,
        string $lossAccount = 'other_expenses',
        string $gainAccount = 'cogs',
    ): void {
        $value = round($value, 3);

        if ($value <= 0) {
            return;
        }

        Ledger::post(
            $businessId,
            $description,
            $loss
                ? [
                    ['account' => $lossAccount, 'debit' => $value],
                    ['account' => 'inventory', 'credit' => $value],
                ]
                : [
                    // وردُّ البضاعة وزيادةُ العدّ تُخفّضان تكلفةَ ما بِيع (5100) لا «مصروفاتٍ أخرى» (IAS 2)
                    ['account' => 'inventory', 'debit' => $value],
                    ['account' => $gainAccount, 'credit' => $value],
                ],
            $when,
            self::SOURCE,
            $branchId,
            $userId,
            $sourceable,
        );

        if (! $loss) {
            return;
        }

        self::expense($businessId, $value, $description, $when, $branchId, $employeeName, $expenseType);
    }

    private static function expense(int $businessId, float $value, string $description, Carbon $when, ?int $branchId, ?string $employeeName, string $expenseType): void
    {
        Expense::create([
            'business_id' => $businessId,
            /*
             * وفرعُ الهالك فرعُ مصروفه — قيدُه يحمله أعلاه، والمصروفُ معه.
             *
             * كان «لا عمودَ فرعٍ في المصروفات»، فبقي الفرعُ في الوصف وحده. ورفٌّ
             * تلف في صحار يقع اليوم على صحار في تقرير صافي الربح.
             */
            'branch_id' => $branchId,
            'reference' => 'SHR-'.$when->format('YmdHis').'-'.random_int(100, 999),
            'type' => $expenseType,
            'description' => $description,
            'amount' => $value,
            'method' => self::EXPENSE_METHOD,
            'employee_name' => $employeeName,
            'spent_at' => $when->toDateString(),
        ]);
    }
}
