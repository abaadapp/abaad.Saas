<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class Transaction extends Model
{
    // القيد يتبع مصروفه: يُخفى معه ويعود معه بمرجعه نفسه
    use SoftDeletes;

    protected $guarded = [];
    protected $casts = ['amount' => 'decimal:3', 'occurred_at' => 'datetime'];

    /**
     * بيعةٌ من نقطة البيع — النوع الوحيد الذي لا يُسجَّل يدويًّا.
     *
     * وهو المفتاح الذي تُقرأ به المبيعات في التقارير. كانت تُقرأ بـ
     * `type = 'دخل'`، وهي خانةٌ تجمع البيعةَ وتعويضَ التأمين وإيداعَ المالك —
     * فيقرأ التاجر «مبيعات الشهر» وفيها مالٌ لم يبع مقابله شيئًا.
     */
    public const SALE = 'sale';

    /**
     * بيعةٌ أتمّها الزبون بنفسه من الموقع الإلكتروني.
     *
     * ونوعٌ ثانٍ لا وسمٌ على الأوّل: شاشةُ «الحركة المالية» ترشّح بـ`kind`
     * وتسمّي الصفَّ به، فبنوعٍ واحدٍ لا يفرّق التاجرُ ما قبضه في المحلّ
     * ممّا باعه الموقعُ وهو نائم — وهما رقمان يُقرّران أين يضع جهده.
     *
     * وما يجمع البيعَ كلَّه يقرؤه من `scopeSales` لا من ثابتٍ واحد.
     */
    public const WEB_SALE = 'web_sale';

    /** البيعُ بنوعيه — بابُه الصندوقُ أو الموقع */
    public const SALE_KINDS = [self::SALE, self::WEB_SALE];

    /**
     * تحصيلُ ما بقي على فاتورةٍ دُفعت ثمّ زادت — صفٌّ بيومه لا يُكتب فوقه
     * (`OrderCorrection::collectBalance`). وليس بيعًا: البيعُ صفُّه الأوّل.
     */
    public const ORDER_BALANCE = 'order_balance';

    /**
     * ردُّ ما نقص من فاتورةٍ مدفوعة بعد تخفيضها — صفٌّ خارجٌ بيومه ووسيلته
     * (`OrderCorrection::refundDifference`). ولا يُنقص صفَّ البيعة: ذاك ما دُفع فيها.
     */
    public const ORDER_REFUND = 'order_refund';

    /**
     * مالُ البوتيكات في الصندوق والبنك — كلُّ صفٍّ منها مستندُه في شاشة البوتيك (`BoutiqueMovements`).
     *
     * سدادُ ورقةٍ (المنفرد)، وسدادُ قطعها، واستردادُ رصيدٍ من البوتيك، وتحصيلُ مطالبة مرتجعٍ منه.
     */
    public const BOUTIQUE_SHEET = 'boutique_sheet';

    public const BOUTIQUE_PIECES = 'boutique_pieces';

    public const BOUTIQUE_REFUND = 'boutique_refund';

    public const BOUTIQUE_CLAIM = 'boutique_claim';

    /** ما سُدّدت ورقتُه دونه لأنّ تحصيلَه أُلغي، ثمّ فُكّ وسُدّد (`BoutiqueHolds::pay`) */
    public const BOUTIQUE_HELD = 'boutique_held';

    public const BOUTIQUE_KINDS = [self::BOUTIQUE_SHEET, self::BOUTIQUE_PIECES, self::BOUTIQUE_REFUND, self::BOUTIQUE_CLAIM, self::BOUTIQUE_HELD];

    /**
     * تحصيلُ فاتورةِ عميلٍ لا طلبَ وراءها — دخلٌ يومَ القبض لا يومَ الإصدار.
     *
     * والفاتورةُ التي تغطّي طلبًا لا تُكتب لها حركةٌ هنا: دخلُها في صفّ بيعتها
     * (`Transaction::SALE`) منذ يومها. انظر `CollectionRows`.
     */
    public const CUSTOMER_COLLECTION = 'customer_collection';

    /**
     * سدادُ سند مورّد لمتجر سعود وحده (`SaudPurchases::pay`) — خارجٌ يومَ السداد من البنك أو
     * الصندوق الذي خرج منه. عرضٌ لقيد السداد القائم (`journal_entry_id`) لا قيدٌ ثانٍ، ولا
     * يقرؤه ربحٌ ولا تكلفة (المخزونُ قُيّد بالاعتماد). وعكسُ الدفعة يُخرجه من المجاميع ويبقيه.
     */
    public const SUPPLIER_PAYMENT = 'supplier_payment';

    /** ما سُوّي على فاتورةٍ بعد بيعتها — لا يُكتب فوقه صفُّ البيعة */
    public const SETTLEMENT_KINDS = [self::ORDER_BALANCE, self::ORDER_REFUND];

    /** قيدُها في دفتر الأستاذ — إن رُحّلت */
    public function journalEntry(): BelongsTo { return $this->belongsTo(JournalEntry::class); }

    /** الطلب الذي ولّد هذه الحركة — إن كانت بيعة */
    public function order(): BelongsTo { return $this->belongsTo(Order::class); }

    /** التحصيل الذي ولّد هذه الحركة — إن كانت تحصيلَ فاتورة عميل */
    public function customerPayment(): BelongsTo { return $this->belongsTo(CustomerPayment::class); }

    /**
     * المبيعات وحدها — لا كلُّ ما دخل، ولا ما أُلغي منها.
     *
     * والإلغاء يُقرأ من حالة الفاتورة لا من عمودٍ يُكتب هنا عند الإلغاء:
     * عمودٌ ثانٍ يعني موضعين يجب أن يتّفقا، وأوّلُ مسارِ إلغاءٍ يُنسى فيه
     * يجعل الشاشة تقول إيرادًا والفواتير تقول ملغاة. والاشتقاق لا يُنسى.
     *
     * والصفّ يبقى في الجدول ويُقرأ في «الحركة المالية» موسومًا: التاريخ
     * المالي لا يُمحى بإلغاء — يُلغى أثرُه لا أثرُه في السجلّ.
     */
    public function scopeSales($query)
    {
        return $query->whereIn('kind', self::SALE_KINDS)->notCancelled();
    }

    /**
     * ما لم تُلغَ فاتورته — والحركة التي لا فاتورة لها تمرّ.
     *
     * تعريفٌ واحد يقرأ منه كلُّ مجموعٍ في القسم، فلا تقول شاشةٌ إنّ الدخل ألف
     * وتقول التي بجوارها مئة.
     */
    public function scopeNotCancelled($query)
    {
        return $query
            ->whereDoesntHave('order', fn ($q) => $q->where('status', Order::CANCELLED))
            // وتحصيلٌ أُلغي يخرج دخلُه من المجموع ويبقى صفُّه في السجلّ
            ->whereDoesntHave('customerPayment', fn ($q) => $q->whereNotNull('cancelled_at'))
            // وسدادُ مورّدٍ عُكس قيدُه — يخرج من المجموع ويبقى صفُّه (`SUPPLIER_PAYMENT`)
            ->where(fn ($w) => $w->where('kind', '!=', self::SUPPLIER_PAYMENT)->orWhereNull('kind')
                ->orWhereNotExists(fn ($r) => $r->selectRaw('1')->from('journal_entries as rev')
                    ->whereColumn('rev.reverses_id', $w->getModel()->getTable().'.journal_entry_id')));
    }

    /** هل أُلغيت فاتورتها؟ — تُوسم في الشاشة ولا تُحذف */
    public function isCancelled(): bool
    {
        if ($this->kind === self::SUPPLIER_PAYMENT && $this->journal_entry_id !== null) {
            return \App\Models\JournalEntry::where('reverses_id', $this->journal_entry_id)->exists();
        }

        if ($this->customer_payment_id !== null && $this->customerPayment?->cancelled_at !== null) {
            return true;
        }

        return $this->order_id !== null && $this->order?->status === Order::CANCELLED;
    }

    /**
     * مرجعٌ متسلسل لكل نشاط.
     *
     * كان `'TRX-' . random_int(60000, 99999)`: أربعون ألف قيمة بلا قيد فريد،
     * فاحتمال أن تحمل معاملتان المرجع نفسه يبلغ النصف بعد ٢٣٥ معاملة. وهو
     * عطبُ ترقيم الفواتير نفسه الذي أُصلح هناك وبقي هنا — وفي دفترٍ ماليّ
     * مرجعان متطابقان يعنيان أن التاجر لا يعرف أيّ صفٍّ يُصحّح.
     *
     * ويُحسب تحت قفل المتجر، والمحذوفُ يُعدّ: «آخرُ مرجع + ١» بلا قفل يأخذه طلبان في اللحظة نفسها،
     * وحركةٌ في السلّة تُستعاد بمرجعها فلا تأخذه حركةٌ جديدة. والقفلُ هنا لا يُغني البابَ عن أخذه قبل
     * أوّل كتابةٍ له (`ExpenseController::store`): من أمسكه أصلًا لا ينتظر، ومن لم يُمسكه يأخذه حتى نهاية معاملته.
     */
    public static function nextReference(int $businessId): string
    {
        Business::whereKey($businessId)->lockForUpdate()->first();

        $last = static::withTrashed()->where('business_id', $businessId)
            ->where('reference', 'like', 'TRX-%')
            ->orderByDesc('id')
            ->value('reference');

        $n = $last ? (int) substr($last, 4) : 0;

        return 'TRX-'.str_pad((string) ($n + 1), 6, '0', STR_PAD_LEFT);
    }
    public function business(): BelongsTo { return $this->belongsTo(Business::class); }
}
