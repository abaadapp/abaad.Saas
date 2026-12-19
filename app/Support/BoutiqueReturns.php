<?php

namespace App\Support;

use App\Exceptions\SettlementRefused;
use App\Models\Account;
use App\Models\Boutique;
use App\Models\BoutiquePieceCheck;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueReturnRecovery;
use App\Models\BoutiqueSettlement;
use App\Models\Business;
use App\Models\Expense;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * مرتجعُ قطعة بوتيكٍ بعد أن حملتها ورقةُ تسوية — إشعارٌ لا تعديل.
 *
 * ═══ لماذا ═══
 *
 * الورقةُ حصّةُ البوتيك ممّا بِيع، مجمَّدةً يومَ صدورها (`Boutiques::write`).
 * فإن أُلغيت بيعتُها بعد ذلك بقي للبوتيك مستحقٌّ عن بيعٍ لم يقع. ولا تُعدَّل
 * الورقةُ ولا قيدُها ولا يُكتب في فترةٍ مقفلة — فيُكتب إشعارٌ بحصّة القطعة
 * كما حملتها الورقة، مرتبطٌ بها وبالبند وبيوم البيع.
 *
 * ═══ ثلاثةُ أحوالٍ لا يُغني أحدُها عن غيره ═══
 *
 *   - **الزبون:** يُردّ له بالإلغاء أو بتصحيح الكمّيّة نفسِه (`order_edit_id`).
 *   - **القطعة:** عادت سليمةً فإلى الرفّ، أو تالفةً أو لم تعد فخارجَه، أو لم
 *     تُستلم بعد فخارجَه حتّى تُستلم (`receive`).
 *   - **حصّةُ البوتيك:** تُحسم بشرط اتّفاقيته الموثَّق (`Boutique::returns_terms`
 *     بمرجعه)، وبلا شرطٍ يحسمها تنتظر قرارًا محاسبيًّا (`review`) — لا يُفترض
 *     أنّ البوتيك يتحمّل.
 *
 * ═══ وأثرُ تحمُّل البوتيك ═══
 *
 *   - ورقةٌ لم تُسدَّد وفي مستحقّها متّسع: مدين 2160 / دائن حساب حصّتها —
 *     يُنقص الدَّينَ نفسَه، ويُسدَّد الصافي (`payable`). وورقةٌ قديمةٌ لا قيدَ
 *     لها في 2160 (تُقيَّد عند سدادها): يُسدَّد صافيها ويدخل الأثرُ يومَ السداد.
 *   - ورقةٌ سُدِّدت (أو استُنفد مستحقُّها بخصمٍ سابق): مدين 1370 / دائن حساب
 *     حصّتها — مطالبةٌ حقيقيّة تُستردّ بمستند (`receipt`) أو تُخصم من ورقةٍ
 *     لاحقة لم تُسدَّد (`offset`)، ولا تُخصم مرّتين.
 *
 * وكلُّ قيدٍ بيوم وقوعه في الفترة المفتوحة (`BooksPeriod::openOr`).
 */
final class BoutiqueReturns
{
    public const SOURCE = 'مرتجع بوتيك';

    /** ما تقوله الاتّفاقية: السليمُ على البوتيك */
    public const TERMS_SELLABLE = 'sellable';

    /** وكلُّ مرتجعٍ عليه — سليمًا أو تالفًا */
    public const TERMS_ALL = 'all';

    public const TERMS = [self::TERMS_SELLABLE, self::TERMS_ALL];

    /* ═══════════ من جهة الطلب ═══════════ */

    /** بنودُ البوتيك المنفردة في الطلب التي حملتها ورقة */
    public static function settledLines(Order $order): Collection
    {
        return OrderItem::where('order_id', $order->id)
            ->whereNotNull('boutique_id')->whereNotNull('boutique_settlement_id')
            ->orderBy('id')->get();
    }

    /**
     * إلغاءُ طلبٍ فيه بنودٌ حملتها ورقة — إشعارٌ لكلّ حالٍ من أحوال قطعها.
     *
     * يُنادى داخل معاملة الإلغاء بعد أن ردّ الإلغاءُ القطعَ إلى الرفّ: فما لم
     * يعد سليمًا يُرفع عنه ثانيةً، كما تفعل المكوّنات. و`$answers`:
     * `[رقمُ البند => ['sellable' => n, 'damaged' => n]]`، والباقي لم يُستلم.
     *
     * @param  array<int, array{sellable?: int, damaged?: int}>|null  $answers
     */
    public static function onCancel(Order $order, ?array $answers, string $reason, ?int $editId): void
    {
        $items = self::settledLines($order);
        if ($items->isEmpty()) {
            return;
        }

        self::lockSheets($items->pluck('boutique_settlement_id')->all());

        foreach ($items as $item) {
            $qty = (int) $item->quantity;
            $sellable = (int) ($answers[$item->id]['sellable'] ?? 0);
            $damaged = (int) ($answers[$item->id]['damaged'] ?? 0);

            if ($sellable < 0 || $damaged < 0 || $sellable + $damaged > $qty) {
                throw ValidationException::withMessages([
                    'lines' => __('«:name»: السليمُ والتالفُ أكثرُ من :qty قطعة في الطلب.', ['name' => $item->name, 'qty' => $qty]),
                ]);
            }

            $parts = array_filter([
                BoutiqueReturn::SELLABLE => $sellable,
                BoutiqueReturn::DAMAGED => $damaged,
                BoutiqueReturn::PENDING => $qty - $sellable - $damaged,
            ]);

            // ما لم يعد سليمًا يخرج من الرفّ الذي ردّه إليه الإلغاء
            self::offShelf($order, (int) $item->product_id, $qty - $sellable, __('مرتجع بوتيك لم يعد سليمًا'));

            $grossLeft = round((float) $item->total, 3);
            $left = count($parts);
            foreach ($parts as $condition => $n) {
                // والأخيرُ يأخذ ما بقي من إجماليّ البند — فلا يضيع فلسٌ بين الأجزاء
                $gross = --$left === 0 ? $grossLeft : round((float) $item->price * $n, 3);
                $grossLeft = round($grossLeft - $gross, 3);

                $note = self::write($order, self::snapshot($item), $n, $gross, BoutiqueReturn::CANCEL, $condition, $reason, $editId);
                self::settle($note);
            }
        }
    }

    /* ═══════════ قطعٌ منفردةٌ لم تحملها ورقةٌ بعد ═══════════ */

    /** بنودُ البوتيك المنفردة في الطلب التي لم تحملها ورقةٌ بعد */
    public static function unsettledLines(Order $order): Collection
    {
        return OrderItem::where('order_id', $order->id)
            ->whereNotNull('boutique_id')->whereNull('boutique_settlement_id')
            ->orderBy('id')->get();
    }

    /**
     * ما يُسأل عن حاله منها: صنفٌ يعود هو نفسُه إلى الرفّ بالإلغاء (`returnsItself`).
     * وصنفٌ بوصفةٍ أو بندٌ مخصّصٌ لا رفَّ له يعود إليه — فلا سؤال.
     */
    public static function askableLines(Order $order): Collection
    {
        return self::unsettledLines($order)->filter(fn (OrderItem $i) => self::returnsItself($order, $i))->values();
    }

    /**
     * إلغاءُ طلبٍ فيه قطعُ بوتيكٍ منفردةٌ لم تحملها ورقة — حالُ القطعة وحدَه، والمالُ كما هو.
     *
     * الإلغاءُ ردّ كلَّ بندٍ إلى الرفّ (`OrderCorrection::moveStock`)، والطلبُ يخرج من
     * الورقة القادمة لأنّه لم يعد مَبيعًا (`Order::scopeSold`) — فلا إشعارَ ولا قيد هنا.
     * ويُرفع عن الرفّ ثانيةً ما ليس سليمًا، بحركة «تعديل فاتورة» تسمّي حالَه (كمّيّةٌ وحدها،
     * `StockLedger::move`)، ويُكتب له صفٌّ في `boutique_piece_checks` بلا مال.
     *
     * ═══ ولا حالَ تُفترض بعد خروج القطعة (قرار المالك) ═══
     *
     *   - **قبل خروجها من المحلّ** (`Order::hasLeftShop` لا تصدق — لا حالُه ولا خروجٌ سابق):
     *     لم تغادر الرفّ — فما لم يُذكر سليمٌ باقٍ عليه، ولا سؤال.
     *   - **بعد خروجها** (مع السائق، أو بلغت الزبون، أو بيعةُ منضدة): ما لم يُذكر
     *     **لم يُتحقَّق منه** — لا سليمٌ ولا مفقود: خارجَ الرفّ وله صفٌّ يُستلم منه بعدُ
     *     مرّةً واحدة (`receiveChecked`). فالبابُ الذي لا يسأل (لوحةٌ قديمة، حذفُ البيعة،
     *     نداءٌ باليد) لا يقرّر عن أحد.
     *
     * `$answers`: `[رقمُ البند => ['sellable' => n, 'damaged' => n, 'lost' => n]]` — بشكل جواب
     * البنود التي حملتها ورقة (`onCancel`)، ويُرسلان معًا في `lines`.
     *
     * يُنادى داخل معاملة الإلغاء بعد ردّ الرفوف — ورفوفُ هذه البنود مقفلةٌ قبل المتجر
     * (`OrderCorrection::shelvesOf`).
     *
     * @param  array<int, array{sellable?: int, damaged?: int, lost?: int}>|null  $answers
     */
    public static function onCancelBeforeSheet(Order $order, ?array $answers, bool $leftShop, string $reason, ?int $editId): void
    {
        foreach (self::askableLines($order) as $item) {
            self::recordCondition($order, $item, (int) $item->quantity, (array) ($answers[$item->id] ?? []), $leftShop, $reason, $editId);
        }
    }

    /**
     * أيُسأل عن حال ما ينقص من هذا البند بتصحيح كمّيّته؟ — قطعةُ بوتيكٍ منفردةٌ لم تحملها ورقة،
     * يعود صنفُها نفسُه إلى الرفّ، وطلبُها خرج من المحلّ (`Order::hasLeftShop`). وما حملته ورقةٌ
     * له بابُه (`onDecrease`).
     */
    public static function asksOnDecrease(Order $order, OrderItem $item): bool
    {
        return $item->boutique_id !== null && $item->boutique_settlement_id === null
            && $order->hasLeftShop() && self::returnsItself($order, $item);
    }

    /**
     * تصحيحُ كمّيّة قطعة بوتيكٍ في يومها بعد خروجها من المحلّ — كالإلغاء سواءً (قرار المالك).
     *
     * التصحيحُ ردّ الناقصَ إلى الرفّ (`OrderCorrection::moveStock`)، فيُرفع عنه ثانيةً ما لم
     * يُقل إنّه سليم، ويُكتب له صفٌّ يُستلم منه بعدُ (`receiveChecked`). ولا مال: المالُ مالُ
     * التصحيح كما اليوم. ويُنادى داخل معاملته بعد ردّ الرفّ.
     *
     * @param  array{sellable?: int, damaged?: int, lost?: int}|null  $answer
     */
    public static function onDecreaseBeforeSheet(Order $order, OrderItem $item, int $returned, ?array $answer, string $reason, ?int $editId): void
    {
        self::recordCondition($order, $item, $returned, (array) ($answer ?? []), true, $reason, $editId);
    }

    /**
     * حالُ `$qty` قطعةً من بندٍ عادت إلى الرفّ بإلغاءٍ أو تصحيح: يُرفع عنه ما ليس سليمًا،
     * ويُكتب لكلّ حالٍ صفّ. وقبل الخروج ما لم يُذكر سليم، وبعده «لم يُتحقَّق منه».
     *
     * @param  array{sellable?: int, damaged?: int, lost?: int}  $a
     */
    private static function recordCondition(Order $order, OrderItem $item, int $qty, array $a, bool $leftShop, string $reason, ?int $editId): void
    {
        $damaged = (int) ($a['damaged'] ?? 0);
        $lost = (int) ($a['lost'] ?? 0);
        // قبل الخروج الباقي سليم، وبعده لا سليمَ إلّا ما قيل
        $sellable = array_key_exists('sellable', $a) ? (int) $a['sellable'] : ($leftShop ? 0 : $qty - $damaged - $lost);

        if ($sellable < 0 || $damaged < 0 || $lost < 0 || $sellable + $damaged + $lost > $qty) {
            throw ValidationException::withMessages([
                'lines' => __('«:name»: السليمُ والتالفُ وما لم يعد أكثرُ من :qty قطعة في الطلب.', ['name' => $item->name, 'qty' => $qty]),
            ]);
        }

        $parts = array_filter([
            BoutiquePieceCheck::DAMAGED => $damaged,
            BoutiquePieceCheck::LOST => $lost,
            BoutiquePieceCheck::UNVERIFIED => $qty - $sellable - $damaged - $lost,
        ]);

        foreach ($parts as $condition => $n) {
            self::offShelf($order, (int) $item->product_id, $n, self::checkWhy($condition));
            BoutiquePieceCheck::create([
                'business_id' => $order->business_id,
                'boutique_id' => $item->boutique_id,
                'order_id' => $order->id,
                'order_item_id' => $item->id,
                'order_edit_id' => $editId,
                'branch_id' => $order->branch_id,
                'product_id' => $item->product_id,
                'name' => (string) $item->name,
                'quantity' => $n,
                'condition' => $condition,
                'condition_at' => $condition === BoutiquePieceCheck::UNVERIFIED ? null : now(),
                'reason' => mb_substr($reason, 0, 255),
                'user_id' => PosCashier::id() ?? auth()->id(),
            ]);
        }
    }

    /**
     * قطعٌ لم يُتحقَّق منها بعد الإلغاء استُلمت: كم سليمةً وكم تالفةً وكم لم تعد — كلُّها أو بعضُها.
     *
     * السليمةُ وحدها تعود إلى الرفّ، والتالفةُ والتي لم تعد تبقى خارجَه. ولا مال.
     * والاستلامُ الجزئيّ (قرار المالك): ما استُلم صفوفٌ جديدةٌ تسمّي أصلَها (`split_from_id`)
     * وسببَها، وما لم يُستلم يبقى في الصفّ نفسِه «لم يُتحقَّق منه» بكمّيّته الباقية.
     *
     * ومرّةً واحدة: `$remaining` ما رآه المستلمُ باقيًا — فإن تغيّر تحت القفل (استلامٌ سبقه،
     * أو نقرتان) رُدّ ولم يُكتب شيء. والأقفالُ بترتيب البيع: الرفُّ ثمّ المتجرُ ثمّ الصفّ.
     */
    public static function receiveChecked(BoutiquePieceCheck $row, int $sellable, int $damaged, int $lost, string $reason, ?int $remaining = null): void
    {
        DB::transaction(function () use ($row, $sellable, $damaged, $lost, $reason, $remaining) {
            StockLedger::lockShelves((int) $row->business_id, array_filter([(int) $row->product_id]));
            Business::whereKey($row->business_id)->lockForUpdate()->first();
            $locked = BoutiquePieceCheck::whereKey($row->id)->lockForUpdate()->firstOrFail();

            $qty = (int) $locked->quantity;
            if ($locked->condition !== BoutiquePieceCheck::UNVERIFIED || $qty !== ($remaining ?? $qty)) {
                throw new SettlementRefused(__('حالُ هذه القطع سُجّل قبل لحظة — افتح الطلب من جديد.'));
            }

            $received = $sellable + $damaged + $lost;
            if ($sellable < 0 || $damaged < 0 || $lost < 0 || $received < 1 || $received > $qty) {
                throw ValidationException::withMessages([
                    'pieces' => __('«:name»: السليمُ والتالفُ وما لم يعد معًا من قطعة إلى :qty.', ['name' => $locked->name, 'qty' => $qty]),
                ]);
            }

            $parts = array_filter([BoutiquePieceCheck::SELLABLE => $sellable, BoutiquePieceCheck::DAMAGED => $damaged, BoutiquePieceCheck::LOST => $lost]);
            // استُلم كلُّه: أوّلُ حالٍ في الصفّ نفسِه، والباقي صفوفٌ منه. وبعضُه: كلُّ حالٍ صفٌّ منه، والصفُّ ينقص
            $inPlace = $received === $qty;
            $base = collect($locked->getAttributes())->except(['id', 'created_at', 'updated_at', 'quantity', 'condition', 'condition_at', 'split_from_id', 'reason', 'user_id'])->all();

            foreach ($parts as $condition => $n) {
                $fields = ['quantity' => $n, 'condition' => $condition, 'condition_at' => now()];
                if ($inPlace) {
                    $locked->update($fields);
                    $inPlace = false;

                    continue;
                }
                // وما يسمّي الأصلَ والسببَ يُكتب فوق نسخة الصفّ لا تحتها — `+` يُبقي ما في اليسار
                BoutiquePieceCheck::create($fields + [
                    'split_from_id' => $locked->id,
                    'reason' => mb_substr($reason, 0, 255),
                    'user_id' => PosCashier::id() ?? auth()->id(),
                ] + $base);
            }

            if ($received < $qty) {
                $locked->update(['quantity' => $qty - $received]);
            }

            $order = Order::find($locked->order_id);
            if ($sellable > 0 && $order && $locked->product_id) {
                StockLedger::move((int) $order->business_id, $order->branch_id, [(int) $locked->product_id => $sellable],
                    StockLedger::CORRECTION, PosCashier::name() ?? auth()->user()?->name, $order->number.' — '.__('استُلمت قطعة البوتيك سليمة'));
            }
        });
    }

    /**
     * ما يُسأل عنه عند إلغاء طلب — لكلّ بابٍ يُلغي: شاشةُ الطلب، ولوحةُ التجهيز، وقائمةُ المبيعات.
     *
     *   - `pieces`: قطعُ الباقات الحيّة (`BoutiqueDues::piecesOf`)، بلا سعرٍ لمن لا يقرأ مالَ البوتيك.
     *   - `lines`: بنودٌ حملتها ورقة (`onCancel`).
     *   - `unsettled`: بنودٌ منفردةٌ بلا ورقة — بعد خروج الطلب من المحلّ وحده (`onCancelBeforeSheet`).
     *
     *   - `maybe_left`: البنودُ نفسُها قبل الخروج — يقول الموظّفُ إن خرجت سابقًا (طلبٌ قديمٌ لم يُكتب خروجُه).
     *
     * @return array{pieces: list<array<string, mixed>>, lines: list<array<string, mixed>>, unsettled: list<array<string, mixed>>, maybe_left: list<array<string, mixed>>, left_shop: bool}
     */
    public static function cancelQuestion(Order $order, ?User $user): array
    {
        if ($order->status === OrderStatus::CANCELLED) {
            return ['pieces' => [], 'lines' => [], 'unsettled' => [], 'maybe_left' => [], 'left_shop' => false];
        }

        $settled = self::settledLines($order);
        $sheets = BoutiqueSettlement::where('business_id', $order->business_id)
            ->whereIn('id', $settled->pluck('boutique_settlement_id')->unique()->all() ?: [0])->pluck('number', 'id');
        $pieces = BoutiqueDues::reachableFor($order)
            ? array_values(array_filter(BoutiqueDues::piecesOf($order), fn (array $p) => $p['state'] === null))
            : [];
        $leftShop = $order->hasLeftShop();
        $askable = fn () => self::askableLines($order)->map(fn (OrderItem $i) => ['id' => $i->id, 'name' => $i->name, 'quantity' => (int) $i->quantity])->values()->all();

        return [
            'pieces' => BoutiqueAccess::pieces($pieces, $user),
            'lines' => $settled
                ->map(fn (OrderItem $i) => ['id' => $i->id, 'name' => $i->name, 'quantity' => (int) $i->quantity, 'sheet' => $sheets[$i->boutique_settlement_id] ?? null])
                ->values()->all(),
            'unsettled' => $leftShop ? $askable() : [],
            /*
             * وطلبٌ لا يُعرف أنّه خرج — عاد إلى «جاهز» قبل أن يُكتب خروجُه (`left_shop_at`، #386) — لا يُخمَّن له:
             * يُعرض بندُه ليقول الموظّفُ إن خرج سابقًا، فيُسأل عن حاله كما بعد الخروج (قرار المالك). وبلا ذلك
             * يبقى كما اليوم: لم يغادر الرفّ.
             */
            'maybe_left' => $leftShop ? [] : $askable(),
            'left_shop' => $leftShop,
        ];
    }

    /** ما لم يُتحقَّق منه من قطع طلبٍ — يُستلم بعدُ (`receiveChecked`) */
    public static function uncheckedOf(Order $order): Collection
    {
        return BoutiquePieceCheck::where('business_id', $order->business_id)->where('order_id', $order->id)
            ->where('condition', BoutiquePieceCheck::UNVERIFIED)->orderBy('id')->get();
    }

    private static function checkWhy(string $condition): string
    {
        return match ($condition) {
            BoutiquePieceCheck::DAMAGED => __('مرتجع بوتيك تالف'),
            BoutiquePieceCheck::LOST => __('مرتجع بوتيك لم يعد'),
            default => __('مرتجع بوتيك لم يُتحقَّق منه'),
        };
    }

    /**
     * هل ردّ الإلغاءُ الصنفَ نفسَه إلى الرفّ؟ — صنفٌ بوصفةٍ تعود مكوّناته لا هو (`moveStock`)،
     * فلا يُرفع عنه ما لم يُردّ إليه.
     */
    private static function returnsItself(Order $order, OrderItem $item): bool
    {
        if (! $item->product_id || $item->isCustom()) {
            return false;
        }
        $product = Product::where('business_id', $order->business_id)->find($item->product_id);
        if (! $product) {
            return false;
        }
        $variant = $item->variant_id ? ProductVariant::withTrashed()->find($item->variant_id) : null;

        return Recipe::forLine($product, $variant)->isEmpty();
    }

    /**
     * إنقاصُ كمّيّة بندٍ حملته ورقة في يوم بيعه — إشعارٌ بما نقص، والقطعةُ لم تُستلم بعد.
     *
     * `$line` لقطةُ البند قبل التصحيح (`snapshot`)، و`$gross` ما نقص من إجماليّه.
     * والتصحيحُ ردّ القطعَ إلى الرفّ: تُرفع حتّى يُقال ما حالُها.
     *
     * @param  array<string, mixed>  $line
     */
    public static function onDecrease(Order $order, array $line, int $qty, float $gross, string $reason, ?int $editId): void
    {
        self::lockSheets([$line['settlement_id']]);
        self::offShelf($order, (int) $line['product_id'], $qty, __('مرتجع بوتيك لم يُستلم بعد'));

        $note = self::write($order, $line, $qty, $gross, BoutiqueReturn::QUANTITY, BoutiqueReturn::PENDING, $reason, $editId);
        self::settle($note);
    }

    /** لقطةُ بندٍ يُكتب عنه إشعار — قبل أن يتغيّر أو يُحذف */
    /**
     * قطعةٌ حملتها ورقةٌ رُدّ مالُها بإشعار إرجاعٍ على فاتورة طلبها — لا بتعديل الطلب.
     *
     * طلبٌ صدرت له فاتورةُ عميل لا تُعدَّل بنودُه، ومالُه على الفاتورة: يُردّ للزبون بإشعار
     * الإرجاع بالبنود (`BoutiquePartialReturns`). وحصّةُ البوتيك بعد ورقتها إشعارٌ كما في
     * `onDecrease` — غيرَ أنّ بندَ الطلب لم ينقص ولم يعد شيءٌ إلى الرفّ معه، فلا يُرفع عنه
     * شيء: ما عاد سليمًا يدخل الرفَّ باستلامه (`receive`)، وما لم يعد ينتظر.
     * وتُحسم الحصّةُ بشرط الاتّفاقية الموثَّق، وبلا شرطٍ تنتظر قرارًا (`settle`).
     */
    public static function onCreditNote(Order $order, array $line, int $qty, float $gross, string $reason, int $creditNoteId, int $sellable, int $damaged): BoutiqueReturn
    {
        self::lockSheets([$line['settlement_id']]);

        $note = self::write($order, $line, $qty, $gross, BoutiqueReturn::CREDIT_NOTE, BoutiqueReturn::PENDING, $reason, null, $creditNoteId);

        if ($sellable + $damaged > 0) {
            self::receive($note, $sellable, $damaged, $reason);
        }

        return $note->fresh();
    }

    public static function snapshot(OrderItem $item): array
    {
        return [
            'item_id' => (int) $item->id,
            'settlement_id' => (int) $item->boutique_settlement_id,
            'boutique_id' => (int) $item->boutique_id,
            'product_id' => $item->product_id ? (int) $item->product_id : null,
            'name' => (string) $item->name,
            'variant_name' => $item->variant_name,
            'rate' => round((float) ($item->boutique_rate ?? 0), 2),
            'vat_rate' => $item->boutique_vat_rate === null ? null : round((float) $item->boutique_vat_rate, 2),
            'unit_price' => round((float) $item->price, 3),
            'agreed' => $item->boutique_agreed_price === null ? null : round((float) $item->boutique_agreed_price, 3),
        ];
    }

    /**
     * قطعٌ لم تُستلم استُلمت: كم منها سليمٌ وكم تالفٌ أو لن يعود.
     *
     * السليمُ يعود إلى الرفّ الآن، ثمّ تُحسم حصّةُ كلّ جزءٍ بشرط الاتّفاقية.
     * وما لم يُذكر يبقى منتظرًا في الإشعار نفسِه.
     */
    public static function receive(BoutiqueReturn $note, int $sellable, int $damaged, string $reason): void
    {
        DB::transaction(function () use ($note, $sellable, $damaged, $reason) {
            $locked = BoutiqueReturn::whereKey($note->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== BoutiqueReturn::AWAITING) {
                throw new SettlementRefused(__('حالُ هذه القطع سُجّل قبل لحظة — افتح الطلب من جديد.'));
            }

            $qty = (int) $locked->quantity;
            if ($sellable < 0 || $damaged < 0 || $sellable + $damaged === 0 || $sellable + $damaged > $qty) {
                throw ValidationException::withMessages([
                    'pieces' => __('«:name»: السليمُ والتالفُ بين قطعةٍ و:qty.', ['name' => $locked->name, 'qty' => $qty]),
                ]);
            }

            $order = Order::find($locked->order_id);
            $parts = self::split($locked, array_filter([
                BoutiqueReturn::SELLABLE => $sellable,
                BoutiqueReturn::DAMAGED => $damaged,
                BoutiqueReturn::PENDING => $qty - $sellable - $damaged,
            ]), $reason);

            foreach ($parts as $part) {
                if ($part->condition === BoutiqueReturn::SELLABLE && $order) {
                    StockLedger::move((int) $order->business_id, $order->branch_id,
                        [(int) $part->product_id => (int) $part->quantity], StockLedger::CORRECTION,
                        PosCashier::name() ?? auth()->user()?->name, $order->number);
                }
                self::settle($part);
            }
        });
    }

    /* ═══════════ حصّةُ البوتيك ═══════════ */

    /**
     * قرارُ المحاسب في إشعارٍ لا يحسمه شرط: على البوتيك أو على المتجر — بسببه.
     */
    public static function review(BoutiqueReturn $note, string $bearer, string $why): void
    {
        DB::transaction(function () use ($note, $bearer, $why) {
            $locked = BoutiqueReturn::whereKey($note->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== BoutiqueReturn::REVIEW) {
                throw new SettlementRefused(__('حُسم هذا الإشعار قبل لحظة — افتح الشاشة من جديد.'));
            }

            $bearer === 'boutique'
                ? self::bear($locked, 'accountant', $why)
                : self::shop($locked, 'accountant', $why);
        });
    }

    /**
     * يُحسم بشرط الاتّفاقية إن حسمه — وإلّا ينتظر المحاسب.
     *
     * والشرطُ يُقرأ ساعةَ الحسم ويُحفظ مرجعُه في الإشعار: اتّفاقيةٌ تتغيّر
     * بعده لا تُعيد كتابة ما حُسم بها.
     */
    private static function settle(BoutiqueReturn $note): void
    {
        if ($note->condition === BoutiqueReturn::PENDING) {
            return;
        }

        $boutique = Boutique::find($note->boutique_id);
        $terms = $boutique?->returns_terms;
        $agreed = filled($boutique?->returns_terms_ref) && (
            $terms === self::TERMS_ALL
            || ($terms === self::TERMS_SELLABLE && $note->condition === BoutiqueReturn::SELLABLE)
        );

        if ($agreed) {
            self::bear($note, 'agreement', null);

            return;
        }

        $note->update(['status' => BoutiqueReturn::REVIEW]);
    }

    /**
     * البوتيكُ يتحمّل: يُنقص مستحقَّ ورقةٍ لم تُسدَّد، أو يصير مطالبةً عليه.
     *
     * ويُقرأ «أسُدِّدت؟» تحت قفل مصروف الورقة — السدادُ يقفله نفسَه
     * (`ExpenseController::markPaid`)، فلا يُسدَّد كاملًا ما خُفّض للتوّ.
     */
    private static function bear(BoutiqueReturn $note, string $basis, ?string $why): void
    {
        $sheet = BoutiqueSettlement::find($note->boutique_settlement_id);
        $expense = $sheet?->expense_id
            ? Expense::withTrashed()->whereKey($sheet->expense_id)->lockForUpdate()->first()
            : null;
        $amount = round((float) $note->amount, 3);

        $decided = [
            'bearer' => 'boutique',
            'basis' => $basis,
            'terms_ref' => Boutique::whereKey($note->boutique_id)->value('returns_terms_ref'),
            'decision_note' => $why,
            'decided_by' => auth()->id(),
            'decided_at' => now(),
            'branch_id' => self::branchOf($note, $expense),
        ];

        // حصّةٌ بلا مال (نسبةُ المتجر مئة) لا قيدَ لها — والإشعارُ يُحفظ بحاله
        if ($expense === null || $amount <= 0) {
            $note->update($decided + ['status' => BoutiqueReturn::REDUCED, 'booked_at' => now()->toDateString()]);

            BoutiqueHolds::decided(null, $note->order_item_id);

            return;
        }

        // وورقةٌ حملت مالَ فواتيرٍ قُيّد يومَ إصدارها مقيَّدةٌ أيضًا (`Boutiques::accrued`)
        $accrued = Boutiques::accrued($expense);

        // وما سُدّدت ورقتُه دونه (`BoutiqueHolds::withhold`) ما زال دَينًا في 2160: يُنقص منه، ولا مطالبةَ بما لم يُدفع
        // والمعلَّقُ بندُ طلبٍ بِيع بالسياسة — ولا إشعارَ يحمل بندَ فاتورة (`BoutiqueInvoiceDues::afterSheetRefusal`)
        if ((! $expense->isPaid() && (! $accrued || $amount <= self::payable($expense) + 0.0005))
            || ($expense->isPaid() && $accrued && BoutiqueHolds::covers(null, $amount, $note->order_item_id))) {
            // ورقةٌ قديمةٌ لم تُسدَّد لا دَينَ لها في 2160: يُسدَّد صافيها ويدخل الأثرُ يومَ السداد
            $at = $accrued ? self::post($note, $expense, 'boutique_payable') : null;
            $note->update($decided + ['status' => BoutiqueReturn::REDUCED, 'booked_at' => $at?->toDateString()]);
            BoutiqueHolds::decided(null, $note->order_item_id);

            return;
        }

        $at = self::post($note, $expense, 'boutique_receivable');
        $note->update($decided + ['status' => BoutiqueReturn::CLAIM, 'booked_at' => $at->toDateString()]);
        BoutiqueHolds::decided(null, $note->order_item_id);
    }

    /**
     * المتجرُ يتحمّل: تبقى حصّةُ البوتيك كما على الورقة.
     *
     * والقطعةُ السليمةُ التي عادت إلى رفّ البوتيك تُرفع عنه: دُفع للبوتيك
     * ثمنُها، فبيعُها ثانيةً من رفّه يعطيه حصّتَها مرّةً أخرى.
     */
    private static function shop(BoutiqueReturn $note, string $basis, ?string $why): void
    {
        $note->update([
            'status' => BoutiqueReturn::SHOP,
            'bearer' => 'shop',
            'basis' => $basis,
            'decision_note' => $why,
            'decided_by' => auth()->id(),
            'decided_at' => now(),
        ]);
        BoutiqueHolds::decided(null, $note->order_item_id);

        if ($note->condition === BoutiqueReturn::SELLABLE && ($order = Order::find($note->order_id))) {
            self::offShelf($order, (int) $note->product_id, (int) $note->quantity, __('مرتجعٌ تحمّله المتجر — خرج من رفّ البوتيك'));
        }
    }

    /** قيدُ الإشعار: مدين `$side` / دائن حساب حصّة الورقة — بيوم اليوم في الفترة المفتوحة */
    private static function post(BoutiqueReturn $note, Expense $expense, string $side): Carbon
    {
        $at = BooksPeriod::openOr((int) $note->business_id, now());
        $number = BoutiqueSettlement::whereKey($note->boutique_settlement_id)->value('number');

        Ledger::post(
            (int) $note->business_id,
            BooksPeriod::fit(__('مرتجع بوتيك — ورقة ').$number, $note->name.' × '.$note->quantity),
            [
                ['account' => $side, 'debit' => round((float) $note->amount, 3)],
                // وبندٌ قُيّدت حصّتُه يومَ بيعه (`BoutiqueSaleAccrual`) يُردّ إلى حسابه هو — لا إلى حساب مصروف الورقة
                ['account' => BoutiqueSaleAccrual::accountOf((int) $note->business_id, (int) $note->order_id, $note->order_item_id ? (int) $note->order_item_id : null, (string) $note->name) ?? self::shareAccount($expense),
                    'credit' => round((float) $note->amount, 3), 'memo' => $note->name],
            ],
            $at,
            self::SOURCE,
            ExpenseScope::journalBranch($expense),
            auth()->id(),
            $note,
        );

        return $at;
    }

    /**
     * حسابُ حصّة الورقة كما قُيّدت — لا كما يقول نوعُ المصروف اليوم.
     *
     * نوعٌ غُيّر حسابُه بعد الورقة يجعل الإشعارَ يُنقص حسابًا لم يُدَن بها.
     */
    private static function shareAccount(Expense $expense): Account|string
    {
        $entry = Boutiques::accrual($expense) ?? Books::liveEntriesFor($expense)->first();
        $line = $entry?->lines()->where('debit', '>', 0)->with('account')->first();

        return $line?->account ?? Books::expenseAccount(Boutiques::EXPENSE_TYPE, (int) $expense->business_id);
    }

    /**
     * فرعُ الإشعار في أرباح الفروع — حيث حُمّلت الورقة.
     *
     * ورقةٌ على فرعٍ فعليه، وموزّعةٌ على فروع بنودها ففرعُ الطلب، وعامّةٌ بلا
     * توزيعٍ فعامٌّ مثلُها — وإلّا أُنقص فرعٌ ممّا لم يُحمَّله.
     */
    private static function branchOf(BoutiqueReturn $note, ?Expense $expense): ?int
    {
        if ($expense?->branch_id) {
            return (int) $expense->branch_id;
        }

        return $expense && $expense->allocations()->exists() ? ($note->branch_id ? (int) $note->branch_id : null) : null;
    }

    /* ═══════════ الاسترداد ═══════════ */

    /** الباقي من مطالبة — قيمتُها ناقصًا ما استُردّ منها */
    public static function remaining(BoutiqueReturn $note): float
    {
        $done = (float) BoutiqueReturnRecovery::where('boutique_return_id', $note->id)->sum('amount');

        return max(0.0, round((float) $note->amount - $done, 3));
    }

    /** المطالباتُ المفتوحة على بوتيك — الأقدمُ أوّلًا */
    public static function claims(int $businessId, int $boutiqueId): Collection
    {
        return BoutiqueReturn::where('business_id', $businessId)->where('boutique_id', $boutiqueId)
            ->where('status', BoutiqueReturn::CLAIM)->orderBy('id')->get();
    }

    /**
     * استلامٌ من البوتيك بمستند: مدين الصندوق أو البنك / دائن 1370 — الأقدمُ أوّلًا.
     */
    public static function receipt(Business $business, Boutique $boutique, float $amount, string $method, string $reference): float
    {
        return DB::transaction(function () use ($business, $boutique, $amount, $method, $reference) {
            /*
             * المتجرُ قبل أوّل كتابة — ثمّ صفوفُ البوتيك.
             *
             * الإدراجُ هنا يمسك صفَّ المتجر بقفل مشاركة (المفتاح الأجنبيّ) ثمّ يطلب `Ledger::post` قفلَه كاملًا.
             * وبوتيكان مختلفان لا يتشاركان قفلَ صفوفٍ، فيدان معًا تمسك كلٌّ المشاركةَ وتنتظر الأخرى —
             * فتُسقط القاعدةُ إحداهما (40P01). فيؤخذ القفلُ أوّلًا: الثانية تنتظر الأولى ثمّ تُكتب.
             */
            Business::whereKey($business->id)->lockForUpdate()->first();

            $claims = BoutiqueReturn::where('business_id', $business->id)->where('boutique_id', $boutique->id)
                ->where('status', BoutiqueReturn::CLAIM)->orderBy('id')->lockForUpdate()->get();

            $open = round($claims->sum(fn (BoutiqueReturn $c) => self::remaining($c)), 3);
            $amount = round($amount, 3);

            if ($amount <= 0 || $amount > $open + 0.0005) {
                throw new SettlementRefused(__('المطالَب به من :name :open — والاستلامُ لا يزيد عليه.', ['name' => $boutique->name, 'open' => number_format($open, 3)]));
            }

            /*
             * استلامٌ واحد: صفٌّ في «الحركات» وقيدٌ يقابله، ولو أطفأ مطالباتٍ عدّة.
             *
             * كان لكلّ مطالبةٍ قيدٌ ولا صفَّ لأيٍّ منها: مالٌ دخل الصندوقَ في الدفتر ولا تقرؤه
             * «الحركات»، وإيداعٌ واحدٌ في كشف البنك لا يقابله صفّ.
             */
            $taken = [];
            $left = $amount;
            foreach ($claims as $claim) {
                if ($left <= 0.0005) {
                    break;
                }
                $take = round(min($left, self::remaining($claim)), 3);
                if ($take <= 0) {
                    continue;
                }

                $taken[] = [$claim, $take];
                $left = round($left - $take, 3);
            }

            $at = BooksPeriod::openOr((int) $business->id, now());

            /*
             * والمفتاحُ مطفأ (`BoutiqueMovements::writesCash`): كما في main حرفًا — لكلّ مطالبةٍ
             * استردادُها وقيدُها، ولا صفَّ في «الحركات». فلا يتغيّر «الداخل/الخارج» قبل المحاسب.
             */
            if (! BoutiqueMovements::writesCash((int) $business->id)) {
                foreach ($taken as [$claim, $take]) {
                    $recovery = BoutiqueReturnRecovery::create([
                        'business_id' => $business->id, 'boutique_id' => $boutique->id, 'boutique_return_id' => $claim->id,
                        'kind' => BoutiqueReturnRecovery::RECEIPT, 'amount' => $take, 'method' => $method,
                        'reference' => $reference, 'user_id' => auth()->id(),
                    ]);

                    Ledger::post(
                        (int) $business->id,
                        BooksPeriod::fit(__('استرداد مرتجع من البوتيك: ').$boutique->name, $reference),
                        [
                            ['account' => Books::payingAccount($method), 'debit' => $take],
                            ['account' => 'boutique_receivable', 'credit' => $take, 'memo' => $claim->name],
                        ],
                        $at, self::SOURCE, null, auth()->id(), $recovery,
                    );

                    self::closeIfRecovered($claim);
                }

                return $amount;
            }

            $row = BoutiqueMovements::cash((int) $business->id, Transaction::BOUTIQUE_CLAIM, $amount, $method,
                __('تحصيل مطالبة من بوتيك :name — :reference', ['name' => $boutique->name, 'reference' => $reference]), $at);

            $entry = Ledger::post(
                (int) $business->id,
                BooksPeriod::fit(__('استرداد مرتجع من البوتيك: ').$boutique->name, $reference),
                [
                    ['account' => Books::payingAccount($method), 'debit' => $amount],
                    ...array_map(fn (array $t) => ['account' => 'boutique_receivable', 'credit' => $t[1], 'memo' => $t[0]->name], $taken),
                ],
                $at, self::SOURCE, null, auth()->id(), $row,
            );
            $row->update(['journal_entry_id' => $entry->id]);

            foreach ($taken as [$claim, $take]) {
                BoutiqueReturnRecovery::create([
                    'business_id' => $business->id, 'boutique_id' => $boutique->id, 'boutique_return_id' => $claim->id,
                    'kind' => BoutiqueReturnRecovery::RECEIPT, 'amount' => $take, 'method' => $method,
                    'reference' => $reference, 'user_id' => auth()->id(), 'transaction_id' => $row->id,
                ]);

                self::closeIfRecovered($claim);
            }

            return $amount;
        });
    }

    /**
     * خصمُ المطالبات المفتوحة من ورقةٍ لاحقة لم تُسدَّد: مدين 2160 / دائن 1370.
     *
     * والورقةُ المخصومُ منها ورقةٌ قُيّدت يومَ صدورها — دَينُها في 2160 فيُنقص
     * منه. والقديمةُ لا دَينَ لها في الدفتر فلا يُخصم منها؛ يُستلم بمستند.
     */
    public static function offset(Business $business, Boutique $boutique, BoutiqueSettlement $target): float
    {
        return DB::transaction(function () use ($business, $boutique, $target) {
            /*
             * المتجرُ قبل أوّل كتابة — ثمّ صفوفُ البوتيك.
             *
             * الإدراجُ هنا يمسك صفَّ المتجر بقفل مشاركة (المفتاح الأجنبيّ) ثمّ يطلب `Ledger::post` قفلَه كاملًا.
             * وبوتيكان مختلفان لا يتشاركان قفلَ صفوفٍ، فيدان معًا تمسك كلٌّ المشاركةَ وتنتظر الأخرى —
             * فتُسقط القاعدةُ إحداهما (40P01). فيؤخذ القفلُ أوّلًا: الثانية تنتظر الأولى ثمّ تُكتب.
             */
            Business::whereKey($business->id)->lockForUpdate()->first();

            $expense = $target->expense_id ? Expense::whereKey($target->expense_id)->lockForUpdate()->first() : null;

            if ((int) $target->business_id !== (int) $business->id || (int) $target->boutique_id !== (int) $boutique->id
                || $expense === null || $expense->isPaid() || ! Boutiques::accrued($expense)) {
                throw new SettlementRefused(__('لا يُخصم إلّا من ورقةٍ لهذا البوتيك لم تُسدَّد وقُيّدت يومَ صدورها.'));
            }

            $claims = BoutiqueReturn::where('business_id', $business->id)->where('boutique_id', $boutique->id)
                ->where('status', BoutiqueReturn::CLAIM)->orderBy('id')->lockForUpdate()->get();

            // ولا يُخصم من معلَّقٍ لم يُراجَع
            $room = BoutiqueHolds::payNow($expense);
            $total = 0.0;

            foreach ($claims as $claim) {
                $take = round(min($room - $total, self::remaining($claim)), 3);
                if ($take <= 0) {
                    continue;
                }

                $row = BoutiqueReturnRecovery::where('boutique_return_id', $claim->id)
                    ->where('boutique_settlement_id', $target->id)->first();
                $row
                    ? $row->update(['amount' => round((float) $row->amount + $take, 3)])
                    : $row = BoutiqueReturnRecovery::create([
                        'business_id' => $business->id, 'boutique_id' => $boutique->id, 'boutique_return_id' => $claim->id,
                        'kind' => BoutiqueReturnRecovery::OFFSET, 'amount' => $take,
                        'boutique_settlement_id' => $target->id, 'user_id' => auth()->id(),
                    ]);

                Ledger::post(
                    (int) $business->id,
                    BooksPeriod::fit(__('خصم مرتجع من ورقة ').$target->number, $claim->name),
                    [
                        ['account' => 'boutique_payable', 'debit' => $take],
                        ['account' => 'boutique_receivable', 'credit' => $take, 'memo' => $claim->name],
                    ],
                    BooksPeriod::openOr((int) $business->id, now()), self::SOURCE, ExpenseScope::journalBranch($expense), auth()->id(), $row,
                );

                self::closeIfRecovered($claim);
                $total = round($total + $take, 3);
            }

            if ($total <= 0) {
                throw new SettlementRefused(__('لا مطالبةَ مفتوحة تُخصم، أو لا متّسعَ في هذه الورقة.'));
            }

            return $total;
        });
    }

    private static function closeIfRecovered(BoutiqueReturn $claim): void
    {
        if (self::remaining($claim) <= 0.0005) {
            $claim->update(['status' => BoutiqueReturn::RECOVERED]);
        }
    }

    /* ═══════════ سدادُ الورقة ═══════════ */

    /** ورقةُ هذا المصروف — و`null` لمصروفٍ ليس ورقةَ بوتيك */
    public static function sheetOf(Expense $expense): ?BoutiqueSettlement
    {
        return BoutiqueSettlement::where('business_id', $expense->business_id)->where('expense_id', $expense->id)->first();
    }

    /** ما خُفّض من مستحقّ الورقة: إشعاراتٌ تحمّلها البوتيك قبل سدادها، وخصومُ مطالباتٍ منها */
    public static function reductions(Expense $expense): float
    {
        $sheet = self::sheetOf($expense);
        if ($sheet === null) {
            return 0.0;
        }

        $notes = (float) BoutiqueReturn::where('boutique_settlement_id', $sheet->id)
            ->where('status', BoutiqueReturn::REDUCED)->sum('amount');
        $offsets = (float) BoutiqueReturnRecovery::where('boutique_settlement_id', $sheet->id)
            ->where('kind', BoutiqueReturnRecovery::OFFSET)->sum('amount');

        return round($notes + $offsets, 3);
    }

    /**
     * ما خُفّض من أوراقٍ لم تُسدَّد — `[رقمُ المصروف => المبلغ]`.
     *
     * شاشةُ «المبالغ المستحقة» وجملتُها تقرأ مبلغَ المصروف كما سُجّل؛ وورقةٌ
     * خفّضها مرتجعٌ أو خصمٌ يُسدَّد صافيها. فيُطرح هذا منها — وإلّا قالت
     * الشاشةُ «عليك» أكثرَ ممّا في 2160 وممّا سيخرج فعلًا.
     *
     * @param  list<int>|null  $expenseIds
     * @return array<int, float>
     */
    public static function unpaidReductions(int $businessId, ?array $expenseIds = null): array
    {
        $sheets = BoutiqueSettlement::where('business_id', $businessId)
            ->whereIn('expense_id', Expense::where('business_id', $businessId)->unpaid()
                ->when($expenseIds !== null, fn ($q) => $q->whereIn('id', $expenseIds))->select('id'))
            ->pluck('id', 'expense_id');

        if ($sheets->isEmpty()) {
            return [];
        }

        $notes = BoutiqueReturn::whereIn('boutique_settlement_id', $sheets->values())->where('status', BoutiqueReturn::REDUCED)
            ->groupBy('boutique_settlement_id')->selectRaw('boutique_settlement_id as s, SUM(amount) as v')->pluck('v', 's');
        $offsets = BoutiqueReturnRecovery::whereIn('boutique_settlement_id', $sheets->values())->where('kind', BoutiqueReturnRecovery::OFFSET)
            ->groupBy('boutique_settlement_id')->selectRaw('boutique_settlement_id as s, SUM(amount) as v')->pluck('v', 's');

        return $sheets->mapWithKeys(fn ($sheet, $expense) => [
            (int) $expense => round((float) ($notes[$sheet] ?? 0) + (float) ($offsets[$sheet] ?? 0), 3),
        ])->filter(fn ($v) => $v > 0)->all();
    }

    /** ما يُسدَّد فعلًا: مبلغُ الورقة ناقصًا ما خُفّض منه */
    public static function payable(Expense $expense): float
    {
        return max(0.0, round((float) $expense->amount - self::reductions($expense), 3));
    }

    /**
     * سُدِّدت ورقةٌ قديمة: إشعاراتُها التي خُفّض بها صافيها تدخل الدفترَ يومَ السداد.
     */
    public static function onSheetPaid(Expense $expense, Carbon $at): void
    {
        $sheet = self::sheetOf($expense);
        if ($sheet === null) {
            return;
        }

        BoutiqueReturn::where('boutique_settlement_id', $sheet->id)->where('status', BoutiqueReturn::REDUCED)
            ->whereNull('booked_at')->update(['booked_at' => $at->toDateString()]);
    }

    /* ═══════════ للتقارير ═══════════ */

    /** إشعاراتٌ دخل أثرُها الدفترَ في الفترة — `[$start, $end)` بيوم دخولها */
    public static function booked(int $businessId, ?Carbon $start, ?Carbon $end)
    {
        return BoutiqueReturn::where('boutique_returns.business_id', $businessId)
            ->whereIn('boutique_returns.status', BoutiqueReturn::BORNE)
            ->whereNotNull('booked_at')
            ->when($start, fn ($q) => $q->where('booked_at', '>=', $start->toDateString()))
            ->when($end, fn ($q) => $q->where('booked_at', '<', $end->toDateString()));
    }

    /* ═══════════ الكتابة ═══════════ */

    /**
     * إشعارٌ بحصّة `$qty` قطعة كما حملتها الورقة — بالفرق لا بالضرب (`share`).
     *
     * @param  array<string, mixed>  $line
     */
    private static function write(Order $order, array $line, int $qty, float $gross, string $source, string $condition, string $reason, ?int $editId, ?int $creditNoteId = null): BoutiqueReturn
    {
        $rate = (float) $line['rate'];
        $amount = self::share($line, $gross, $source, (int) $order->business_id);

        return BoutiqueReturn::create([
            'business_id' => $order->business_id,
            'boutique_id' => $line['boutique_id'],
            'boutique_settlement_id' => $line['settlement_id'],
            'order_id' => $order->id,
            'order_item_id' => OrderItem::whereKey($line['item_id'])->exists() ? $line['item_id'] : null,
            'order_edit_id' => $editId,
            // وإشعارُ الإرجاع الذي ردّ مالَها — إن رُدّ بإشعارٍ لا بتعديل (`onCreditNote`)
            ...($creditNoteId !== null ? ['customer_credit_note_id' => $creditNoteId] : []),
            'branch_id' => $order->branch_id,
            'source' => $source,
            'product_id' => $line['product_id'],
            'name' => $line['name'],
            'variant_name' => $line['variant_name'],
            'rate' => $rate,
            'unit_price' => $line['unit_price'],
            'quantity' => $qty,
            'gross' => round($gross, 3),
            'amount' => max(0.0, $amount),
            'sold_at' => $order->ordered_at ?? $order->created_at,
            'returned_at' => now(),
            'condition' => $condition,
            'condition_at' => $condition === BoutiqueReturn::PENDING ? null : now(),
            'status' => BoutiqueReturn::AWAITING,
            'reason' => mb_substr($reason, 0, 255),
            'user_id' => PosCashier::id() ?? auth()->id(),
            // قاعدةُ الورقة التي حُسبت بها حصّتُه — به يُعرف ما كتبه كودٌ أقدم (`olderRounding`)
            'rounding' => BoutiqueSettlement::whereKey($line['settlement_id'])->value('rounding'),
            // مفتاحُ الأصل: صفٌّ أصليٌّ واحد لكلّ مستندٍ وبند — فإعادةُ الإشعار أو الإلغاء لا تكتب أصلًا ثانيًا
            'origin_key' => self::originKey($source, $line, $condition, $editId, $creditNoteId),
        ]);
    }

    /**
     * مفتاحُ الصفّ الأصليّ — فريدٌ في الجدول (`boutique_returns_origin_key_unique`).
     *
     *   - إشعارُ الإرجاع: إشعارُه وبندُه — مرّةً لكلّ إشعار.
     *   - الإلغاء: بندُه وحالُ قطعه — الطلبُ لا يخرج من «ملغي»، والإلغاءُ يكتب صفًّا لكلّ حال.
     *   - إنقاصُ الكمّيّة: تعديلُه وبندُه — والإنقاصُ الحقيقيُّ الثاني تعديلٌ آخر، فلا يحرس إعادةً بتعديلٍ جديد.
     *
     * يُبنى من لقطة البند (`item_id`) لا من عموده — البندُ المحذوف يُكتب عمودُه فارغًا.
     * وصفوفُ ما قبل هذا المفتاح فارغةٌ فيه: الفراغُ لا يصطدم بالفراغ، فلا يُمسّ تاريخ.
     *
     * @param  array<string, mixed>  $line
     */
    private static function originKey(string $source, array $line, string $condition, ?int $editId, ?int $creditNoteId): ?string
    {
        $item = (int) $line['item_id'];

        return match ($source) {
            BoutiqueReturn::CREDIT_NOTE => 'credit_note:'.(int) $creditNoteId.':'.$item,
            BoutiqueReturn::CANCEL => 'cancel:'.$item.':'.$condition,
            // وإنقاصٌ بلا تعديلٍ يسمّيه لا يُخمَّن مفتاحُه
            default => $editId === null ? null : $source.':'.$editId.':'.$item,
        };
    }

    /**
     * مرتجعاتٌ على أوراقٍ قُرّبت بندًا بندًا ولا تحمل قاعدتَها — كتبها كودٌ أقدم أثناء رجوعٍ بالكود.
     *
     * ذاك الكودُ يحسب حصّةَ المرتجع بتقريب الصنف مجموعًا، فقد تخالف قاعدةَ ورقتها ببيسة. فتُسمّى
     * بعد العودة لتُراجَع بيد قبل سداد أوراقها أو استرداد مطالباتها — لا تُعدَّل وحدها.
     *
     * @return list<array{id: int, sheet: string, name: string, amount: float}>
     */
    public static function olderRounding(?int $businessId = null): array
    {
        return BoutiqueReturn::query()->join('boutique_settlements as s', 's.id', '=', 'boutique_returns.boutique_settlement_id')
            ->where('s.rounding', BoutiqueMoney::LINE)->whereNull('boutique_returns.rounding')
            ->when($businessId !== null, fn ($q) => $q->where('boutique_returns.business_id', $businessId))
            ->orderBy('boutique_returns.id')->get(['boutique_returns.id', 's.number', 'boutique_returns.name', 'boutique_returns.amount'])
            ->map(fn ($r) => ['id' => (int) $r->id, 'sheet' => (string) $r->number, 'name' => (string) $r->name, 'amount' => round((float) $r->amount, 3)])->all();
    }

    /**
     * حصّةُ البوتيك ممّا عاد الآن من بند — بقاعدة ورقته هي.
     *
     * ورقةٌ قُرّبت بندًا بندًا (`rounding`): صافي البند قبل المرتجع ناقصًا صافيه بعده. وورقةٌ
     * صدرت قبل ذلك قرّبت الصنفَ ونسبتَه معًا (`groupGross`): يُحسب مرتجعُها كذلك. فمرتجعُ
     * البند كلِّه قطعةً قطعة يجمع إلى ما على ورقته بالبيسة في الحالين.
     *
     * @param  array<string, mixed>  $line
     */
    private static function share(array $line, float $gross, string $source, int $businessId): float
    {
        // وبندٌ حمل قاعدتَه بنفسه (ضريبةٌ قبل العمولة أو سعرٌ متّفق) حسبته ورقتُه بندًا بندًا في كلّ قاعدة تقريب
        // (`BoutiqueMoney::carriesItsRule`) — فمرتجعُه كذلك
        $ruled = ($line['vat_rate'] ?? null) !== null || ($line['agreed'] ?? null) !== null;
        if ($ruled || BoutiqueSettlement::whereKey($line['settlement_id'])->value('rounding') === BoutiqueMoney::LINE) {
            // الإنقاصُ كتب البندَ بما بقي، والإلغاءُ تركه بإجماليّه: فيُطرح ما كُتب عنه من إشعارات الإلغاء
            // — وما رُدّ منه بإشعارٍ قبل ورقته لم تحمله الورقةُ أصلًا (`BoutiqueMoney::netted`)، وما رُدّ
            // منه بإشعارات إرجاعٍ بعدها خرج منها قبل هذا: فيُحسب كلُّ إشعارٍ ممّا بقي، وتجمع البندَ بالبيسة
            $after = $source === BoutiqueReturn::QUANTITY
                ? BoutiqueMoney::baisa(OrderItem::whereKey($line['item_id'])->value('total') ?? 0)
                : BoutiqueMoney::baisa(OrderItem::whereKey($line['item_id'])->value('total') ?? 0)
                    - BoutiqueMoney::baisa(BoutiqueReturn::where('order_item_id', $line['item_id'])->where('source', BoutiqueReturn::CANCEL)->sum('gross'))
                    - (BoutiqueMoney::netted($businessId, [(int) $line['item_id']])[(int) $line['item_id']]['gross_b'] ?? 0)
                    - ($source === BoutiqueReturn::CREDIT_NOTE
                        ? BoutiqueMoney::baisa(BoutiqueReturn::where('order_item_id', $line['item_id'])->where('source', BoutiqueReturn::CREDIT_NOTE)->sum('gross'))
                        : 0)
                    - BoutiqueMoney::baisa($gross);
            /*
             * وبندٌ بالسعر المتّفق عليه: حصّتُه من المتّفق عليه × ما بقي من كمّيّته — والبندُ مبلغُه
             * سعرُه × كمّيّته، فتُقرأ الكمّيّةُ من المبلغ بلا تقريب.
             */
            $priceB = BoutiqueMoney::baisa($line['unit_price']);
            $agreed = ($line['agreed'] ?? null) !== null && $priceB > 0;
            $net = fn (int $totalB) => BoutiqueMoney::split($totalB, BoutiqueMoney::rate($line['rate']), BoutiqueMoney::rate($line['vat_rate'] ?? 0),
                $agreed ? intdiv($totalB, $priceB) * BoutiqueMoney::baisa($line['agreed']) : null)['net'];

            return Baisa::toMoney($net($after + BoutiqueMoney::baisa($gross)) - $net($after));
        }

        [$group, $before] = self::groupGross($line, $source === BoutiqueReturn::QUANTITY ? $gross : 0.0);
        $rate = (float) $line['rate'];

        return round(self::netOf($group - $before, $rate) - self::netOf($group - $before - $gross, $rate), 3);
    }

    /**
     * إجماليُّ سطر الورقة يومَ صدورها، وما عاد منه قبل هذا الإشعار — لورقةٍ قرّبت الصنف.
     *
     * بنودُ الطلبات الملغاة باقيةٌ بإجماليّها، والمُنقَصةُ في يومها نقص
     * إجماليُّها — فيُردّ إليها ما نقص من إشعاراتها (`QUANTITY`).
     *
     * @param  array<string, mixed>  $line
     * @return array{0: float, 1: float}
     */
    private static function groupGross(array $line, float $pending): array
    {
        $key = fn ($pid, $name, $variant, $rate) => ((int) $pid).'|'.$name.'|'.($variant ?? '').'|'.round((float) $rate, 2);
        $mine = $key($line['product_id'], $line['name'], $line['variant_name'], $line['rate']);

        // والسطرُ المجمَّع بنودُه العاديّة وحدها: ما حمل قاعدتَه حسبته الورقةُ بندًا بندًا خارجه
        $items = OrderItem::where('boutique_settlement_id', $line['settlement_id'])
            ->get(['id', 'product_id', 'name', 'variant_name', 'boutique_rate', 'boutique_vat_rate', 'boutique_agreed_price', 'total']);
        $ruledIds = $items->filter(fn ($i) => BoutiqueMoney::carriesItsRule($i))->pluck('id')->all();
        // وما رُدّ من بندٍ قبل ورقته لم تحمله الورقة: يُطرح من السطر كما طرحه كشفُها (`Boutiques::statementAsMain`)
        // — فيُحسب المرتجعُ بعدها ممّا حملته هي، لا ممّا بِيع. وصفرٌ ما دام الخصمُ مطفأً
        $netted = $items->isEmpty() ? [] : BoutiqueMoney::netted((int) BoutiqueSettlement::whereKey($line['settlement_id'])->value('business_id'), $items->pluck('id')->all());
        $group = (float) $items->reject(fn ($i) => in_array($i->id, $ruledIds, true))
            ->filter(fn ($i) => $key($i->product_id, $i->name, $i->variant_name, $i->boutique_rate) === $mine)
            ->sum(fn ($i) => (float) $i->total - ($netted[(int) $i->id]['gross_b'] ?? 0) / 1000);

        $notes = BoutiqueReturn::where('boutique_settlement_id', $line['settlement_id'])
            ->when($ruledIds !== [], fn ($q) => $q->where(fn ($w) => $w->whereNull('order_item_id')->orWhereNotIn('order_item_id', $ruledIds)))
            ->get(['product_id', 'name', 'variant_name', 'rate', 'gross', 'source'])
            ->filter(fn ($n) => $key($n->product_id, $n->name, $n->variant_name, $n->rate) === $mine);

        $group += (float) $notes->where('source', BoutiqueReturn::QUANTITY)->sum('gross') + $pending;

        return [round($group, 3), round((float) $notes->sum('gross'), 3)];
    }

    /** صافي سطرٍ بتقريب ورقةٍ قرّبت الصنفَ ونسبتَه معًا */
    private static function netOf(float $gross, float $rate): float
    {
        return BoutiqueMoney::groupNet(round($gross, 3), $rate);
    }

    /**
     * يقسم إشعارًا على أحوال قطعه — والأخيرُ يأخذ ما بقي من مبلغه وإجماليّه.
     *
     * @param  array<string, int>  $parts
     * @return list<BoutiqueReturn>
     */
    private static function split(BoutiqueReturn $note, array $parts, string $reason): array
    {
        // بأرقام الإشعار قبل القسمة — الجزءُ الأوّل يُكتب فوقه
        $qty = (int) $note->quantity;
        $whole = round((float) $note->amount, 3);
        $wholeGross = round((float) $note->gross, 3);
        $amountLeft = $whole;
        $grossLeft = $wholeGross;
        $left = count($parts);
        $out = [];

        foreach ($parts as $condition => $n) {
            $last = --$left === 0;
            $amount = $last ? $amountLeft : round($whole * $n / $qty, 3);
            $gross = $last ? $grossLeft : round($wholeGross * $n / $qty, 3);
            $amountLeft = round($amountLeft - $amount, 3);
            $grossLeft = round($grossLeft - $gross, 3);

            $fields = [
                'quantity' => $n, 'amount' => $amount, 'gross' => $gross, 'condition' => $condition,
                'condition_at' => $condition === BoutiqueReturn::PENDING ? null : now(),
                'status' => BoutiqueReturn::AWAITING,
            ];

            if ($out === []) {
                $note->update($fields);
                $out[] = $note;
            } else {
                // الجزءُ المقسوم يسمّي صفَّه وسببَ استلامه — ومصفوفةُ `+` تُبقي يسارَها، فيُكتبان قبل المنسوخ.
                // ولا يرث مفتاحَ الأصل (`origin_key`): الأصلُ صفٌّ واحد، والأجزاءُ أبناؤه
                $out[] = BoutiqueReturn::create($fields
                    + ['split_from_id' => $note->id, 'reason' => mb_substr($reason, 0, 255), 'origin_key' => null]
                    + collect($note->getAttributes())->except(['id', 'created_at', 'updated_at', 'origin_key', ...array_keys($fields)])->all());
            }
        }

        return $out;
    }

    /** القطعُ تخرج من الرفّ — كما تُرفع قطعُ المكوّنات التي لم تعد */
    private static function offShelf(Order $order, int $productId, int $qty, string $why): void
    {
        if ($qty <= 0 || $productId <= 0) {
            return;
        }

        StockLedger::move((int) $order->business_id, $order->branch_id, [$productId => -$qty],
            StockLedger::CORRECTION, PosCashier::name() ?? auth()->user()?->name, $order->number.' — '.$why);
    }

    /** أوراقُ الإشعارات مقفلةً بترتيبها — فإشعاران لسطرٍ واحد لا يحسبان من «قبل» واحد */
    private static function lockSheets(array $ids): void
    {
        $ids = array_values(array_unique(array_map('intval', $ids)));
        sort($ids);
        BoutiqueSettlement::whereIn('id', $ids)->orderBy('id')->lockForUpdate()->pluck('id');
    }
}
