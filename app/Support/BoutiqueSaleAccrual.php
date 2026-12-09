<?php

namespace App\Support;

use App\Models\Account;
use App\Models\Boutique;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\OrderItem;
use Illuminate\Support\Carbon;

/**
 * حصّةُ البوتيك تُقيَّد يومَ البيع — خلف `boutique_sale_accrual` (مطفأةٌ وغيرُ متاحة).
 *
 * ═══ ما يحدث ═══
 *
 * بندُ بوتيكٍ يُباع في طلبٍ (الصندوق والموقع) بعد تشغيل المفتاح يُكتب له يومَ البيع، في قيدٍ لكلّ بند:
 *
 *   مدين 4190 «حصص البوتيك» (عرض الوكيل — الافتراضيّ) أو 5110 «تكلفة بضاعة الأمانة» (عرض الأصيل)
 *   دائن 2160 «مستحقّات البوتيكات»
 *
 * بمبلغ `BoutiqueMoney::item()['net']` — حصّةِ الورقة نفسِها بالبيسة الصحيحة: لا حسابَ ثانٍ. فبأسعارٍ شاملةٍ
 * للضريبة تشمل الحصّةُ ضريبتَها ما لم تُشغَّل `COMMISSION_BEFORE_VAT`. ولا يُمسّ 4100 ولا 2300 ولا النقد.
 *
 * ═══ ولا يُعدّ مرّتين — قاعدةٌ واحدة ═══
 *
 * البندُ يحمل ما قُيّد له: `order_items.boutique_accrued` (المبلغ) و`boutique_accrual_entry_id` (القيد).
 * - الورقةُ تجمع ما حمله بنودُها (`Boutiques::write`) وتطرحه من صافيها وتُقيّد الباقيَ وحدَه، فلا يُقيَّد بندٌ
 *   في يوم البيع ثمّ في يوم الورقة. وسدادُها يُطفئ 2160 كما يفعل مع فواتير العملاء.
 * - بندُ طلبٍ يُقيَّد من هنا وحدَه، وبندُ فاتورة عميلٍ بلا طلب من `BoutiqueInvoiceDues` وحدَه، وفاتورةٌ تغطّي طلبًا
 *   لا بنودَ لها، وقطعُ الباقات من `BoutiqueDues` — فلا يلتقي مساران على بيعٍ واحد.
 * - لا يُقيَّد إلّا بندٌ بيع بعد التشغيل (`created_at >= since`)، ولا يُقيَّد بندٌ حملته ورقةٌ: ما قبل التشغيل على طريق الورقة.
 * - والإلغاءُ والتصحيحُ قبل الورقة يعكسان قيدَ البند مرّةً (`release`)، وبعد الورقة يبقى القيد ويُكتب إشعارُ المرتجع
 *   دائنًا حسابَ البند نفسَه (`accountOf`).
 */
final class BoutiqueSaleAccrual
{
    /** @var array<int, string> بنودٌ عُكس قيدُها لتُقيَّد من جديد: معرّف البند ← تصنيفه المختوم */
    private static array $released = [];

    /** مصدرُ القيد — قصيرٌ: عكسُه يُقصَّر عند ثلاثين حرفًا */
    public const SOURCE = 'حصة بوتيك يوم البيع';

    public const AGENT = 'agent';

    public const PRINCIPAL = 'principal';

    public const PRESENTATIONS = [self::AGENT, self::PRINCIPAL];

    /** يبيع المتجرُ باسمه وكيلًا مستترًا — الافتراضيّ، والفراغُ يعني هذا */
    public const SOLD_BY_SHOP = 'shop';

    /** يبيع البوتيكُ باسمه بوكالةٍ رسميّة: توريدُ الضريبة له، ولا يُقيَّد له شيءٌ يومَ البيع (معالجةُ ضريبته غيرُ مبنيّة) */
    public const SOLD_BY_BOUTIQUE = 'boutique';

    public const SOLD_IN_NAMES = [self::SOLD_BY_SHOP, self::SOLD_BY_BOUTIQUE];

    /**
     * حسابُ حصّة هذا البوتيك حين تُقيَّد — أو `null` فلا قيد ولا مع الفاتورة (حصّتُه على الورقة كما هي).
     *
     * لا يُقيَّد إلّا بوتيكٌ **صُنِّف** (`Boutique::deriveClassification`: وكيلٌ أو أصيلٌ بإجابات المالك ومرجع عقده)، ويبيعه المتجرُ باسمه
     * وحده (لجنة المحاسبة، ت7). فالفراغُ والمجهولُ وغيرُ المصنَّف وما يبيعه البوتيكُ باسمه: على طريق الورقة القديم، لا 4190 ولا 5110 ولا 5900.
     * وبابا الاعتراف (يوم البيع ومع الفاتورة) يسألان هذا السؤالَ نفسَه.
     */
    public static function accountKeyFor(?Boutique $boutique, ?Carbon $at = null): ?string
    {
        return self::decide($boutique, $at)['account'] ?? null;
    }

    /**
     * ما يُقيَّد لبندٍ بيع (أو فاتورةٍ صدرت) في يومٍ بعينه: حسابُه وتصنيفُه النافذ يومَها — أو `null`.
     * والتصنيفُ يُختم على البند ساعةَ قيده فلا يغيّره ما بعدُ.
     *
     * @return array{account: string, class: string}|null
     */
    public static function decide(?Boutique $boutique, ?Carbon $at = null): ?array
    {
        if ($boutique === null || $boutique->sold_in_name === self::SOLD_BY_BOUTIQUE) {
            return null;
        }

        return match ($boutique->classAt($at)) {
            Boutique::CLASS_AGENT => ['account' => 'boutique_shares', 'class' => Boutique::CLASS_AGENT],
            Boutique::CLASS_PRINCIPAL => ['account' => 'consigned_cogs', 'class' => Boutique::CLASS_PRINCIPAL],
            default => null,
        };
    }

    /** أمشغّلةٌ لهذا المتجر؟ */
    public static function on(int $businessId): bool
    {
        return BoutiqueSwitches::on($businessId, BoutiqueSwitches::SALE_ACCRUAL);
    }

    /**
     * أيُسأل عن عرض البوتيك (وكيل/أصيل) لهذا المتجر؟ — أحدُ البابين مفتوح: قيدُ يوم البيع، أو مستحقُّ فواتير العملاء
     * (فكلاهما يقيّد الحصّةَ في حساب العرض، ومستقلّان: لا يشترط أحدُهما الآخر).
     */
    public static function presentationOpen(int $businessId): bool
    {
        return self::on($businessId) || BoutiqueSwitches::on($businessId, BoutiqueSwitches::INVOICE_DUES);
    }

    /**
     * يقيّد حصصَ بنود هذا الطلب التي لم تُقيَّد — داخل معاملة البيع (`Books::recordSale`).
     *
     * بندٌ لا يحمل شيئًا (صافيه صفر) لا قيدَ له، ولا يُوسم: يبقى على طريق الورقة وهي لا تجد فيه ما تقيّده.
     */
    public static function accrue(Order $order, Carbon $at): void
    {
        // ما عُكس لإعادة قيده يُستهلك بأوّل قيدٍ بعده — ولا يبقى منه شيءٌ لبندٍ حُذف
        $pending = self::$released;
        self::$released = [];

        $items = OrderItem::where('order_id', $order->id)
            ->whereNotNull('boutique_id')->whereNull('boutique_settlement_id')->whereNull('boutique_accrual_entry_id')
            ->orderBy('id')->get();

        if ($items->isEmpty()) {
            return;
        }

        $bid = (int) $order->business_id;
        $since = AccountingPolicies::since($bid, BoutiqueSwitches::SALE_ACCRUAL);
        $kept = array_intersect_key($pending, array_flip($items->pluck('id')->map(fn ($i) => (int) $i)->all()));

        // وبندٌ قُيّد يومَ بيعه يُقيَّد من جديد بعد تصحيحه ولو أُطفئ المفتاحُ الآن: «ما صدر أثناءه يبقى مستحقًّا إن أُطفئ»
        if ($since === null && $kept === []) {
            return;
        }

        $boutiques = Boutique::where('business_id', $bid)->whereIn('id', $items->pluck('boutique_id')->unique())->get(['id', 'accrual_class', 'sold_in_name'])->keyBy('id');

        // وما رُدّ من القطع قبل ورقتها يُخصم من حصّتها كما تفعل الورقة (`BoutiqueMoney::preloadNetted`): فالقيدُ يوافق الكشفَ حين يُعاد حسابُ بندٍ صُحّح بعد إرجاع
        BoutiqueMoney::preloadNetted($items, $bid);

        foreach ($items as $item) {
            // ما بيع قبل التشغيل يبقى على طريق الورقة — ولا يُملأ بأثرٍ رجعيّ ولو صُحّح الطلبُ بعده
            $stamp = $kept[(int) $item->id] ?? null;
            if ($stamp === null && ($since === null || ($item->created_at !== null && $item->created_at->lt($since)))) {
                continue;
            }

            // وما لم يُصنَّف أو يبيعه البوتيكُ باسمه يبقى على الورقة: لا قيدَ يومَ البيع (`accountKeyFor`)
            // والبندُ المقيَّد من قبل يبقى على تصنيفه المختوم لا على تصنيف اليوم
            $decision = $stamp !== null
                ? ['account' => $stamp === Boutique::CLASS_PRINCIPAL ? 'consigned_cogs' : 'boutique_shares', 'class' => $stamp]
                : self::decide($boutiques->get($item->boutique_id), $at);
            if ($decision === null) {
                continue;
            }
            $account = $decision['account'];

            $net = BoutiqueMoney::item($item)['net'];

            if ($net <= 0) {
                continue;
            }

            $amount = $net / 1000;

            /*
             * والوسمُ أوّلًا وشرطُه أنّ الورقة لم تحمل البند بعد: ورقةٌ تُصدر في هذه اللحظة تأخذ البندَ بلا قيدٍ
             * منّا (طريقها القديم)، فنتركه. وبلا هذا الشرط يُقيَّد بندٌ حملته ورقةٌ قبل لحظة — مرّتين.
             */
            $marked = OrderItem::whereKey($item->id)->whereNull('boutique_settlement_id')->whereNull('boutique_accrual_entry_id')
                ->update(['boutique_accrued' => $amount, 'boutique_accrual_class' => $decision['class']]);

            if ($marked !== 1) {
                continue;
            }

            $entry = Ledger::post(
                $bid,
                __('حصة بوتيك يوم البيع — فاتورة ').$order->number,
                [
                    ['account' => $account, 'debit' => $amount, 'memo' => $item->name.self::tag($item->id)],
                    ['account' => 'boutique_payable', 'credit' => $amount],
                ],
                $at,
                self::SOURCE,
                $order->branch_id,
                $order->user_id,
                $order,
            );

            OrderItem::whereKey($item->id)->update(['boutique_accrual_entry_id' => $entry->id]);
        }
    }

    /**
     * يعكس قيدَ بندٍ لم تحمله ورقة — ويرفع وسمَه ليُقيَّد من جديدٍ بما يصير إليه (أو يسقط).
     *
     * بعد الورقة لا يُعكس شيء: القيدُ جزءٌ من دَينها، وما يُنقصه إشعارُ المرتجع.
     */
    public static function release(OrderItem $item, ?int $userId = null, ?string $reason = null, bool $reaccrue = false): void
    {
        $fresh = OrderItem::query()->whereKey($item->id)->first(['id', 'order_id', 'boutique_settlement_id', 'boutique_accrual_entry_id', 'boutique_accrued', 'boutique_accrual_class']);

        if ($fresh === null || $fresh->boutique_accrued === null || $fresh->boutique_settlement_id !== null) {
            return;
        }

        if ($fresh->boutique_accrual_entry_id !== null && ($entry = JournalEntry::find($fresh->boutique_accrual_entry_id))) {
            Ledger::reverse($entry, null, $userId, $reason);
        }

        OrderItem::whereKey($item->id)->whereNull('boutique_settlement_id')->update(['boutique_accrued' => null, 'boutique_accrual_entry_id' => null, 'boutique_accrual_class' => null]);

        // وما قُيّد يومَ بيعه يبقى مقيَّدًا بما يصير إليه ولو أُطفئ المفتاحُ أو أُعيد تشغيلُه بعد البيع (`accrue`)
        if ($reaccrue && $fresh->boutique_accrual_class !== null) {
            self::$released[(int) $item->id] = (string) $fresh->boutique_accrual_class;
        }
    }

    /**
     * يعكس قيدَ بندٍ لم تحمله ورقةٌ ويقيّده من جديدٍ بما صار إليه صافيه (بعد إرجاعٍ يُخصم من ورقته) — في اليوم الذي بيع فيه.
     * والبندُ الذي صار صافيه صفرًا لا قيدَ له.
     */
    public static function refresh(OrderItem $item, Order $order, ?int $userId = null, ?string $reason = null): void
    {
        $fresh = OrderItem::query()->whereKey($item->id)->first(['id', 'boutique_settlement_id', 'boutique_accrued']);
        if ($fresh === null || $fresh->boutique_accrued === null || $fresh->boutique_settlement_id !== null) {
            return;
        }

        self::release($item, $userId, $reason, true);
        self::accrue($order, $order->ordered_at ?? now());
    }

    /** يعكس كلَّ ما قُيّد لبنود هذا الطلب قبل ورقتها — إلغاؤه أو إعادةُ ترحيل بيعته */
    public static function releaseOrder(Order $order, ?int $userId = null, ?string $reason = null): void
    {
        OrderItem::where('order_id', $order->id)->whereNotNull('boutique_accrued')->whereNull('boutique_settlement_id')
            ->orderBy('id')->get()->each(fn (OrderItem $item) => self::release($item, $userId, $reason));
    }

    /**
     * ما قُيّد لبنود هذه الورقة يومَ بيعها — بالبيسات. تُقرأ بعد أن حملتها الورقةُ (`Boutiques::write`): فلا يلحقها وسمٌ بعدها.
     *
     * @param  list<int>  $itemIds
     */
    public static function accruedOn(array $itemIds): int
    {
        if ($itemIds === []) {
            return 0;
        }

        return OrderItem::whereIn('id', $itemIds)->whereNotNull('boutique_accrued')->get(['boutique_accrued'])
            ->sum(fn ($i) => BoutiqueMoney::baisa($i->boutique_accrued));
    }

    /**
     * حسابُ حصّة بندٍ كما قُيّد يومَ بيعه — أو `null` لبندٍ لم يُقيَّد له شيء.
     *
     * من وسم القيد لا من البند: بندٌ حُذف بعد ورقته (إنقاصُه إلى صفر) يبقى قيدُه ويُفقد معرّفُه في إشعاره،
     * فيُطلب باسمه في الطلب. وهو ما يُدان به إشعارُ المرتجع.
     */
    public static function accountOf(int $businessId, int $orderId, ?int $itemId, ?string $name = null): ?Account
    {
        $line = JournalEntry::where('business_id', $businessId)
            ->where('sourceable_type', Order::class)->where('sourceable_id', $orderId)
            ->where('source', self::SOURCE)->where('posted', true)
            ->whereNull('reverses_id')->whereNull('reversed_at')
            ->orderBy('id')->get()
            ->map(fn (JournalEntry $e) => $e->lines()->where('debit', '>', 0)->with('account')->get()
                ->first(fn ($l) => $itemId !== null
                    ? str_ends_with((string) $l->memo, self::tag($itemId))
                    : ($name !== null && str_starts_with((string) $l->memo, $name.' · oi:'))))
            ->filter()->first();

        return $line?->account;
    }

    /** وسمُ البند في سطر القيد — به يُعرف قيدُه بعد حذف صفّه */
    private static function tag(int $itemId): string
    {
        return ' · oi:'.$itemId;
    }

    /**
     * ما قُيّد لبنود الطلبات يومَ بيعها ولم تحمله ورقةٌ بعد — دَينٌ في 2160 لا يُسدَّد من شاشة المستحقّات.
     *
     * يُقال مع ما قُيّد من فواتير العملاء (`OverviewController`) ليُقابَل رصيدُ الحساب بما في الشاشة: «ينتظر التحصيل» لبندٍ
     * بيع بالسياسة وطلبُه لم يكتمل تحصيلُه، و«ينتظر ورقته» لما سواه.
     *
     * @return array{awaiting: float, ready: float}
     */
    public static function open(int $businessId): array
    {
        $sold = Order::where('business_id', $businessId)->sold()->select('id');
        $open = OrderItem::query()->whereNotNull('boutique_accrued')->whereNull('boutique_settlement_id')->whereIn('order_id', $sold);
        $total = BoutiqueMoney::baisa((clone $open)->sum('boutique_accrued'));
        $awaiting = BoutiqueMoney::baisa((clone $open)->whereNotNull('boutique_policy')
            ->whereNotIn('order_id', Order::where('business_id', $businessId)->whereRaw(BoutiquePolicy::orderCollectedSql())->select('id'))
            ->sum('boutique_accrued'));

        return ['awaiting' => $awaiting / 1000, 'ready' => ($total - $awaiting) / 1000];
    }

    /**
     * حسابُ العرض لفرق التقريب في ورقةٍ حملت بنودًا قُيّدت يومَ بيعها — حسابُ ما قُيّد لها فعلًا (لا ما يقوله التصنيفُ اليوم)،
     * وإلّا فالتصنيفُ الحاليّ (وكيلٌ إن لم يُعرف).
     *
     * @param  list<int>  $itemIds
     */
    public static function accountFor(int $businessId, int $boutiqueId, array $itemIds = []): string
    {
        if ($itemIds !== []) {
            $entryId = OrderItem::whereIn('id', $itemIds)->whereNotNull('boutique_accrual_entry_id')->orderBy('id')->value('boutique_accrual_entry_id');
            $key = $entryId === null ? null : JournalEntry::find($entryId)?->lines()->where('debit', '>', 0)->with('account')->first()?->account?->system_key;
            if (in_array($key, ['boutique_shares', 'consigned_cogs'], true)) {
                return $key;
            }
        }

        return self::accountKeyFor(Boutique::where('business_id', $businessId)->whereKey($boutiqueId)->first(['id', 'accrual_class', 'sold_in_name'])) ?? 'boutique_shares';
    }
}
