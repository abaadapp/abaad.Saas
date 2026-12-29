<?php

namespace App\Support\Addons;

use App\Models\AddonOrder;
use App\Models\Business;
use App\Models\BusinessAddon;
use App\Models\Invoice;
use App\Models\SubscriptionAddon;
use App\Models\User;
use App\Support\Activity;
use App\Support\Agreements\Agreement;
use App\Support\Agreements\UnifiedAgreement;
use App\Support\Billing;
use App\Support\Platform\PlatformInvoiceDesign;
use App\Support\Platform\PlatformPaper;
use App\Support\Sectors;
use DomainException;
use Illuminate\Database\QueryException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * شراءُ الإضافة وتجديدُها وفوترتُها — من الطلب إلى الاستحقاق.
 *
 * ═══ الطريق ═══
 *
 *   طلبٌ (التاجرُ من «إضافات متجرك») ← اعتمادٌ (صاحبُ المنصّة: يُصدر الفاتورة،
 *   ويُسعِّر ما كان «حسب الطلب») ← سدادٌ (`Billing::markPaid`) ← استحقاقٌ ساري.
 *
 * وهو طريقُ حزم رسائل واتساب نفسُه (`WhatsAppPacks`): لا تحصيلَ إلكترونيّ لفواتير
 * المنصّة، والسدادُ تحويلٌ يُراجعه صاحبُ المنصّة ويسجّله.
 *
 * ═══ وشروطُ الطلب تُثبَّت ═══
 *
 * يُنسخ في الطلب ساعةَ يُطلب نوعُ تسعيره وسعرُ وحدته ودورتُه وعددُه، وفي
 * الاستحقاق ساعةَ يُفعَّل، ويُجدَّد به. والسدادُ يُفعِّل ما في الطلب لا ما في
 * الكتالوج ساعتَها: إضافةٌ صارت «مجّانيّة» بعد أن صدرت فاتورتُها المدفوعة تُفعَّل
 * شهرًا أو سنةً كما بيعت — لا استحقاقًا بلا نهاية؛ ومجّانيّةٌ صارت مدفوعةً لا
 * تُطالِب من أخذها مجّانًا بشيء. فتعديلُ الكتالوج غدًا لا يُعيد تسعيرَ طلبٍ ولا
 * فاتورةٍ صدرت ولا دورةٍ اتُّفق عليها.
 *
 * ═══ ودورةُ الإضافة مستقلّة ═══
 *
 * تبدأ يومَ سدادها، شهرًا أو سنةً، ولا تُربط بدورة الباقة ولا تُجزَّأ بأيّامٍ
 * متبقّية: لا سياسةَ تقريبٍ ماليٍّ لم يقرّرها المالك. والتجديدُ يبدأ من نهاية
 * الدورة إن لم تمضِ، وإلّا من يوم السداد — كتجديد الباقة (`Billing::start`).
 *
 * ═══ ولا يتكرّر ═══
 *
 * طلبٌ مفتوحٌ واحدٌ للإضافة الواحدة في المتجر، وتجديدٌ مفتوحٌ واحدٌ للاستحقاق:
 * مفتاحٌ فريدٌ في القاعدة (`open_key`) لا فحصٌ يقرأ ثمّ يكتب. والتفعيلُ تحت قفل
 * الفاتورة في `markPaid`: سدادٌ مكرَّرٌ لا يمدّ مرّتين.
 */
final class AddonOrders
{
    public const REQUESTED = 'requested';

    public const INVOICED = 'invoiced';

    public const PAID = 'paid';

    public const CANCELLED = 'cancelled';

    public const OPEN = [self::REQUESTED, self::INVOICED];

    public const KIND_NEW = 'new';

    public const KIND_RENEWAL = 'renewal';

    /** موضعُ الإضافة في باقة المتجر: `eligible` أو `included` أو `null` */
    public static function modeFor(Business $business, SubscriptionAddon $addon): ?string
    {
        if (! $business->plan_id) {
            return null;
        }

        return DB::table('subscription_addon_plans')->where('subscription_addon_id', $addon->id)
            ->where('plan_id', $business->plan_id)->value('mode');
    }

    /**
     * أتُعرض هذه الإضافةُ على هذا المتجر أصلًا؟ — غيرَ أهليّة باقته.
     *
     * التكاملاتُ الثلاث المستقلّة (`Catalog::INTEGRATIONS`) لمن اتفاقُه يفصلها وحدَه: الشركةُ القائمة قبل
     * الاتفاقات تملك ربطَها كما كان، فلا يُعرض عليها شراءُ ما عندها. و«ربط واتساب برقم المتجر» القديمة
     * تفتح التطبيقين معًا — فلا تُعرض على من فُصلا له (ومن يملكها يبقى يملكها).
     */
    public static function offeredTo(Business $business, SubscriptionAddon $addon): bool
    {
        $strict = Agreement::strictIntegrations($business);

        return match (true) {
            in_array($addon->capability, Catalog::INTEGRATIONS, true) => $strict,
            $addon->capability === Catalog::OWN_NUMBER => ! $strict,
            default => true,
        };
    }

    /**
     * تكاملٌ مدفوعٌ فُصل لهذه الشركة باتفاقها — واتساب بزنس أو واتساب API أو إنستقرام.
     *
     * الاتفاقُ الصارم يُغلقه عن الباقة في **كلّ** سياسة (`NewCompanyAgreement`)، فلا بدّ أن يُطلب في كلّ سياسة:
     * شركةٌ خُتمت على السابقة ومفتاحُ الإطلاق مطفأ لا تبقى بلا طريقٍ إليه. والطلبُ ليس تفعيلًا.
     */
    public static function separateIntegration(Business $business, SubscriptionAddon $addon): bool
    {
        return in_array($addon->capability, Catalog::INTEGRATIONS, true) && Agreement::strictIntegrations($business);
    }

    /**
     * أيطلبه التاجرُ وهو في تجربته المجّانيّة؟ — عرضُ سعرٍ لتكاملٍ مفصولٍ وحدَه.
     *
     * التجربةُ لا تطلب تفعيلًا ولا تفتح دورةَ فوترة؛ وطلبُ عرضِ سعرٍ ليس أيًّا منهما: يصل فريقَ أبعاد
     * فيسعّره، ولا يسري شيءٌ قبل اعتماده وسداده.
     */
    public static function quoteOnly(Business $business, SubscriptionAddon $addon): bool
    {
        return $addon->pricing === Catalog::QUOTE && self::separateIntegration($business, $addon);
    }

    /** الاستحقاقُ الساري لهذه الإضافة في المتجر — إن كان */
    public static function activeFor(Business $business, SubscriptionAddon $addon): ?BusinessAddon
    {
        return BusinessAddon::where('business_id', $business->id)->where('subscription_addon_id', $addon->id)
            ->active()->orderByDesc('ends_at')->first();
    }

    /**
     * يطلب التاجرُ إضافة — ولا يُنشئ ثانيًا وله طلبٌ مفتوحٌ لها.
     *
     * والخادمُ يقرّر كلَّ شيء: السياسةُ والباقةُ والسعرُ والكمّيّةُ تُقرأ من
     * القاعدة. ما يصل من الطلب رمزُ الإضافة ودورتُها وعددُها، فلا يُفتح بتعديل
     * طلبٍ شيءٌ لم يُبَع.
     *
     * @return array{order: AddonOrder, created: bool}
     */
    public static function request(Business $business, SubscriptionAddon $addon, string $cycle, int $quantity = 1, ?User $by = null): array
    {
        // التكاملُ المفصول لا يُغلق ثمّ يُمنع طلبُه: يُطلب أيًّا كانت سياسةُ المتجر — ولا يسري بلا عرضٍ مسعَّرٍ وسداد
        if (! PricingPolicy::isAddons($business) && ! self::separateIntegration($business, $addon)) {
            throw new DomainException(__('متجرك على سياسة الاشتراك السابقة — ميزاتُه كما هي، والإضافاتُ للمتاجر الجديدة. تواصل مع أبعاد لأيّ تعديل.'));
        }
        if (! $addon->for_sale || ! $addon->for_new_merchants || ! self::offeredTo($business, $addon)) {
            throw new DomainException(__('هذه الإضافة لا تُباع الآن.'));
        }
        IntegrationApps::assertSellable($addon);
        if (! IntegrationApps::fitsSectors($addon, Sectors::of($business))) {
            throw new DomainException(__('«:n» لا تُباع في قطاع الشركة.', ['n' => $addon->name]));
        }

        $mode = self::modeFor($business, $addon);
        if ($mode === Catalog::INCLUDED) {
            throw new DomainException(__('«:n» مشمولةٌ في باقتك — لا تُشترى مرّتين.', ['n' => $addon->name]));
        }
        if ($mode !== Catalog::ELIGIBLE) {
            throw new DomainException(__('«:n» لا تُباع في باقتك.', ['n' => $addon->name]));
        }
        if (! in_array($cycle, Catalog::CYCLES, true)) {
            throw new DomainException(__('اختر دورةً شهريّةً أو نصف سنويّةٍ أو سنويّة.'));
        }

        $quantity = Catalog::counted($addon->unit) ? $quantity : 1;
        if ($quantity < 1 || $quantity > Catalog::MAX_QUANTITY) {
            throw new DomainException(__('العدد بين 1 و:max.', ['max' => Catalog::MAX_QUANTITY]));
        }

        if (! Catalog::counted($addon->unit) && ($active = self::activeFor($business, $addon))) {
            throw new DomainException(__('«:n» مفعّلةٌ لمتجرك:until.', [
                'n' => $addon->name,
                'until' => $active->ends_at ? ' '.__('حتى :d', ['d' => $active->ends_at->format('Y-m-d')]) : '',
            ]));
        }

        $unit = match ($addon->pricing) {
            Catalog::QUOTE => null,
            Catalog::FREE => 0.0,
            default => Catalog::unitPrice($addon, $cycle),
        };

        if ($addon->pricing === Catalog::PAID && ! ($unit > 0)) {
            throw new DomainException(__('«:n» لم تُسعَّر بعد — تواصل مع أبعاد.', ['n' => $addon->name]));
        }

        $key = 'new:'.$business->id.':'.$addon->id;

        try {
            return DB::transaction(function () use ($business, $addon, $cycle, $quantity, $unit, $key, $by) {
                Business::whereKey($business->id)->lockForUpdate()->first();

                if ($open = AddonOrder::where('open_key', $key)->first()) {
                    return ['order' => $open, 'created' => false];
                }

                $order = AddonOrder::create([
                    'business_id' => $business->id,
                    'subscription_addon_id' => $addon->id,
                    'kind' => self::KIND_NEW,
                    'cycle' => $cycle,
                    'pricing' => $addon->pricing,
                    'quantity' => $quantity,
                    'unit_price' => $unit,
                    'amount' => $unit === null ? null : round($unit * $quantity, 3),
                    'status' => self::REQUESTED,
                    'open_key' => $key,
                    'requested_by' => $by?->id,
                    'requested_by_name' => $by?->name,
                ]);

                Activity::log('created', 'طلب إضافة الاشتراك «'.$addon->name.'»'.($quantity > 1 ? ' × '.$quantity : '').' — '.Catalog::cycleLabel($cycle), [
                    'business_id' => $business->id, 'subject_id' => $order->id, 'subject_type' => 'addon_order',
                ]);

                /*
                 * والمجّانيّةُ تنتظر الاعتمادَ كغيرها — لا تُفعَّل بطلب التاجر.
                 *
                 * كانت تُفعَّل بضغطته: إضافةٌ مجّانيّةٌ اليوم يُسعّرها صاحبُ المنصّة غدًا
                 * تبقى مفتوحةً بلا نهاية لمن طلبها يومَ كانت بلا ثمن. والتفعيلُ قرارُ
                 * فريق أبعاد: يعتمدها مديرُ المنصّة (`approve`) فتُفعَّل بلا فاتورة.
                 */

                return ['order' => $order->fresh(), 'created' => true];
            });
        } catch (QueryException $e) {
            // طلبٌ آخرُ في اللحظة نفسها سبق إلى المفتاح الفريد — هو الطلب
            if ($open = AddonOrder::where('open_key', $key)->first()) {
                return ['order' => $open, 'created' => false];
            }

            throw $e;
        }
    }

    /**
     * يعتمد صاحبُ المنصّة الطلبَ فتُصدر فاتورتُه — ولا استحقاقَ قبل سدادها.
     *
     * «حسب الطلب» يُسعَّر هنا وحده؛ والمدفوعةُ بسعرها المثبَّت، إلّا خصمًا يُكتب
     * سببُه. وما بلغ صفرًا (منحةٌ بالاعتماد) يُفعَّل بلا فاتورة.
     */
    public static function approve(AddonOrder $order, ?float $unitPrice = null, ?string $note = null): AddonOrder
    {
        return DB::transaction(function () use ($order, $unitPrice, $note) {
            $order = AddonOrder::whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($order->status !== self::REQUESTED) {
                throw new DomainException(__('هذا الطلب ليس بانتظار الاعتماد.'));
            }

            $unit = $order->unit_price === null ? null : (float) $order->unit_price;

            if ($unitPrice !== null && ($unit === null || abs($unitPrice - $unit) > 0.0005)) {
                if ($unitPrice < 0) {
                    throw new DomainException(__('السعر لا يكون سالبًا.'));
                }
                if ($unit !== null && mb_strlen(trim((string) $note)) < 5) {
                    throw new DomainException(__('اكتب سبب تغيير السعر المثبَّت.'));
                }
                $unit = round($unitPrice, 3);
            }

            if ($unit === null) {
                throw new DomainException(__('«حسب الطلب» تحتاج سعرًا معتمدًا قبل إصدار فاتورتها.'));
            }

            $amount = round($unit * (int) $order->quantity, 3);
            $order->update([
                'unit_price' => $unit,
                'amount' => $amount,
                'note' => filled($note) ? mb_substr(trim((string) $note), 0, 500) : $order->note,
            ]);

            // تطبيقٌ مدفوعٌ لا يُباع وحدَه: يلزمه اشتراكٌ فعّالٌ في أبعاد (والطلبُ من التجربة يبقى طلبًا)
            IntegrationApps::assertSubscribed($order->business, $order->addon);

            if ($amount <= 0) {
                self::activate($order);
            } else {
                $invoice = self::invoice($order, $amount);
                $order->update(['status' => self::INVOICED, 'invoice_id' => $invoice->id]);
                // ملحقُ الخدمة الجديدة يُجهَّز مع فاتورتها — ولا يُسقط تعذّرُه اعتمادَ الطلب
                UnifiedAgreement::prepareAddendum($invoice);
            }

            Activity::log('updated', 'اعتمد طلب الإضافة «'.$order->addon->name.'» بمبلغ '.number_format($amount, 3), [
                'business_id' => null, 'subject_id' => $order->business_id, 'subject_type' => 'business',
            ]);

            return $order->fresh();
        });
    }

    /**
     * طلبُ إضافةٍ يكتبه مديرُ المنصّة لمتجر — ويعتمده في الخطوة نفسها.
     *
     * هو طريقُ طلب التاجر نفسُه لا بابٌ حوله: `request` بأهليّة الباقة وسياسة المتجر
     * وسعر الكتالوج، ثمّ `approve` بفاتورته — والاستحقاقُ يُكتب عند سدادها
     * (`Billing::markPaid`)، لا هنا. وسعرٌ غيرُ سعر الكتالوج يحتاج سببًا كما في الاعتماد.
     */
    public static function orderFor(Business $business, SubscriptionAddon $addon, string $cycle, int $quantity, User $by, ?float $unitPrice = null, ?string $note = null): AddonOrder
    {
        return DB::transaction(function () use ($business, $addon, $cycle, $quantity, $by, $unitPrice, $note) {
            ['order' => $order, 'created' => $created] = self::request($business, $addon, $cycle, $quantity, $by);

            if (! $created) {
                throw new DomainException(__('لـ«:n» طلبٌ مفتوحٌ لهذا المتجر — اعتمده أو ألغِه من قائمة الطلبات.', ['n' => $addon->name]));
            }

            return self::approve($order, $unitPrice, $note);
        });
    }

    /**
     * عدّةُ إضافاتٍ في عمليّةٍ واحدة — **فاتورةٌ واحدةٌ** بسطرٍ لكلّ إضافة، و**ملحقٌ واحدٌ** يوقَّع مرّة.
     *
     * كلُّ إضافةٍ تمرّ من `request` نفسِه (أهليّةُ الباقة وسياسةُ المتجر وسعرُ الكتالوج ولا مكرَّر)، وسعرٌ غيرُ
     * سعر الكتالوج يحتاج سببًا كما في الاعتماد. والاستحقاقُ لا يُكتب هنا: يُفعَّل الكلُّ معًا بسداد الفاتورة
     * (`settle`). وإن تعذّرت واحدةٌ لم يُكتب شيء.
     *
     * @param  list<array{addon: SubscriptionAddon, cycle: string, quantity?: int, unit_price?: ?float, note?: ?string}>  $items
     * @return array{orders: list<AddonOrder>, invoice: ?Invoice}
     */
    public static function orderManyFor(Business $business, array $items, User $by): array
    {
        if ($items === [] || count($items) > 20) {
            throw new DomainException(__('اختر إضافةً واحدةً على الأقلّ.'));
        }

        return DB::transaction(function () use ($business, $items, $by) {
            $orders = [];
            $total = 0.0;
            foreach ($items as $item) {
                ['order' => $order, 'created' => $created] = self::request($business, $item['addon'], (string) $item['cycle'], (int) ($item['quantity'] ?? 1), $by);
                if (! $created) {
                    throw new DomainException(__('لـ«:n» طلبٌ مفتوحٌ لهذا المتجر — اعتمده أو ألغِه من قائمة الطلبات.', ['n' => $item['addon']->name]));
                }
                $order = AddonOrder::whereKey($order->id)->lockForUpdate()->firstOrFail();
                $unit = self::agreedUnit($order, $item['unit_price'] ?? null, $item['note'] ?? null);
                $amount = round($unit * (int) $order->quantity, 3);
                $order->update([
                    'unit_price' => $unit, 'amount' => $amount,
                    'note' => filled($item['note'] ?? null) ? mb_substr(trim((string) $item['note']), 0, 500) : $order->note,
                ]);
                IntegrationApps::assertSubscribed($business, $item['addon']);
                $orders[] = $order;
                $total += $amount;
            }

            $paid = array_values(array_filter($orders, fn (AddonOrder $o) => (float) $o->amount > 0));
            foreach (array_filter($orders, fn (AddonOrder $o) => (float) $o->amount <= 0) as $free) {
                self::activate($free);
            }

            $invoice = null;
            if ($paid !== []) {
                $english = PlatformInvoiceDesign::language() === 'en';
                $invoice = Invoice::create([
                    'number' => Billing::nextNumber((int) $business->id),
                    'business_id' => $business->id,
                    'plan_id' => null,
                    'amount' => round(array_sum(array_map(fn (AddonOrder $o) => (float) $o->amount, $paid)), 3),
                    'issued_at' => now(),
                    'status' => Billing::UNPAID,
                    'kind' => Billing::KIND_ADDON,
                    'note' => mb_substr(implode('، ', array_map(fn (AddonOrder $o) => $o->addon->name.((int) $o->quantity > 1 ? ' × '.$o->quantity : ''), $paid)), 0, 160),
                ]);
                $cycles = array_values(array_unique(array_map(fn (AddonOrder $o) => $o->cycle, $paid)));
                PlatformPaper::freeze($invoice, 'addon', array_map(fn (AddonOrder $o) => self::paperLine($o, $english), $paid), count($cycles) === 1 ? $cycles[0] : null);
                foreach ($paid as $o) {
                    $o->update(['status' => self::INVOICED, 'invoice_id' => $invoice->id]);
                }
                UnifiedAgreement::prepareAddendum($invoice, $by);

                Activity::log('created', 'أصدر فاتورةً واحدة '.$invoice->number.' لـ'.count($paid).' إضافة: '.$invoice->note, [
                    'business_id' => null, 'subject_id' => $business->id, 'subject_type' => 'business',
                ]);
            }

            return ['orders' => array_map(fn (AddonOrder $o) => $o->fresh(), $orders), 'invoice' => $invoice?->fresh()];
        });
    }

    /** السعرُ المعتمد لطلب: سعرُه المثبَّت، أو ما كتبه المدير بسببه، ولا «حسب الطلب» بلا سعر */
    private static function agreedUnit(AddonOrder $order, ?float $unitPrice, ?string $note): float
    {
        $unit = $order->unit_price === null ? null : (float) $order->unit_price;

        if ($unitPrice !== null && ($unit === null || abs($unitPrice - $unit) > 0.0005)) {
            if ($unitPrice < 0) {
                throw new DomainException(__('السعر لا يكون سالبًا.'));
            }
            if ($unit !== null && mb_strlen(trim((string) $note)) < 5) {
                throw new DomainException(__('اكتب سبب تغيير السعر المثبَّت.'));
            }
            $unit = round($unitPrice, 3);
        }
        if ($unit === null) {
            throw new DomainException(__('«حسب الطلب» تحتاج سعرًا معتمدًا قبل إصدار فاتورتها.'));
        }

        return $unit;
    }

    /** سطرُ الإضافة في ورقة فاتورتها — باسمها وسعرها يومَ الإصدار */
    private static function paperLine(AddonOrder $order, bool $english): array
    {
        $addon = $order->addon;
        $name = $english ? ($addon->name_en ?: $addon->name) : $addon->name;

        return [
            'type' => 'addon', 'code' => $addon->code, 'capability' => $addon->capability,
            'name' => $name.($order->kind === self::KIND_RENEWAL ? ' — '.PlatformPaper::worded('تجديد الدورة') : ''),
            'quantity' => (int) $order->quantity, 'unit' => (float) $order->unit_price,
        ];
    }

    /**
     * طلبُ إضافةٍ على فاتورةٍ **موجودة** — فاتورةُ طلب التسجيل المجمَّعة، لا فاتورةٌ لكلّ إضافة.
     *
     * سعرُه ما اتُّفق عليه في العرض (`SignupQuote`) لا ما في الكتالوج اليوم، ولا تُشترط فيه أهليّةُ
     * الباقة: الاشتراكُ المخصَّص يبيع ما خارجَها. ويُحرس بما يحرسه غيرُه: لا مكرَّرٌ ولا ساريةٌ
     * ولا مشمولةٌ في الباقة. ولا يكتب فاتورةً — فلا إيرادَ يُحسب مرّتين، والاستحقاقُ يُفعَّل بسداد
     * الفاتورة التي حملته (`settle`).
     */
    public static function onInvoice(Business $business, SubscriptionAddon $addon, string $cycle, int $quantity, float $unitPrice, Invoice $invoice, ?User $by = null, ?string $frozenPricing = null): AddonOrder
    {
        if ((int) $invoice->business_id !== (int) $business->id) {
            throw new DomainException(__('فاتورةٌ لمتجرٍ آخر.'));
        }
        if (! in_array($cycle, Catalog::CYCLES, true)) {
            throw new DomainException(__('اختر دورةً شهريّةً أو نصف سنويّةٍ أو سنويّة.'));
        }
        // بنوعِ تسعيرٍ مجمَّدٍ من وثيقةٍ معتمدة: ما اتُّفق عليه ودُفع يُنفَّذ ولو صارت الإضافةُ مشمولةً في الكتالوج بعده
        if ($frozenPricing === null && self::modeFor($business, $addon) === Catalog::INCLUDED) {
            throw new DomainException(__('«:n» مشمولةٌ في باقتك — لا تُشترى مرّتين.', ['n' => $addon->name]));
        }

        $quantity = Catalog::counted($addon->unit) ? $quantity : 1;
        if ($quantity < 1 || $quantity > Catalog::MAX_QUANTITY || $unitPrice < 0) {
            throw new DomainException(__('العدد بين 1 و:max.', ['max' => Catalog::MAX_QUANTITY]));
        }

        return DB::transaction(function () use ($business, $addon, $cycle, $quantity, $unitPrice, $invoice, $by, $frozenPricing) {
            $order = AddonOrder::create([
                'business_id' => $business->id,
                'subscription_addon_id' => $addon->id,
                'kind' => self::KIND_NEW,
                'cycle' => $cycle,
                'pricing' => in_array($frozenPricing, Catalog::PRICING, true) ? $frozenPricing : $addon->pricing,
                'quantity' => $quantity,
                'unit_price' => round($unitPrice, 3),
                'amount' => round($unitPrice * $quantity, 3),
                'status' => self::INVOICED,
                'open_key' => 'new:'.$business->id.':'.$addon->id,
                'invoice_id' => $invoice->id,
                'requested_by' => $by?->id,
                'requested_by_name' => $by?->name,
            ]);

            Activity::log('created', 'أُضيفت إضافة «'.$addon->name.'» إلى فاتورة طلب التسجيل '.$invoice->number, [
                'business_id' => $business->id, 'subject_id' => $order->id, 'subject_type' => 'addon_order',
            ]);

            return $order;
        });
    }

    /**
     * إلغاءُ طلبٍ لم يُسدَّد — وفاتورتُه المصدَّرة تُلغى معه وتبقى في دفترها.
     */
    public static function cancel(AddonOrder $order, ?string $why = null): AddonOrder
    {
        return DB::transaction(function () use ($order, $why) {
            $order = AddonOrder::whereKey($order->id)->lockForUpdate()->firstOrFail();

            if (! in_array($order->status, self::OPEN, true)) {
                throw new DomainException(__('لا يُلغى إلّا طلبٌ لم يُسدَّد.'));
            }

            if ($order->invoice_id) {
                $invoice = Invoice::whereKey($order->invoice_id)->lockForUpdate()->first();
                if ($invoice && $invoice->status === Billing::PAID) {
                    throw new DomainException(__('سُدّدت فاتورة هذا الطلب — لا يُلغى.'));
                }
                // والفاتورةُ المجمَّعة تحمل غيرَ هذا الطلب: إلغاؤها كلُّها قرارٌ على الفاتورة لا على إضافةٍ منها
                if ($invoice && $invoice->signup_document_id) {
                    throw new DomainException(__('هذه الإضافة على فاتورةٍ مجمَّعة لطلب تسجيل — تُلغى الفاتورة كلُّها لا إضافةٌ منها.'));
                }
                // وفاتورةٌ واحدةٌ لعدّة إضافاتٍ تُلغى بإلغاء آخرِ طلبٍ مفتوحٍ عليها — لا بإلغاء واحدٍ منها
                if ($invoice && AddonOrder::where('invoice_id', $invoice->id)->where('id', '<>', $order->id)->whereIn('status', self::OPEN)->exists()) {
                    throw new DomainException(__('هذه الإضافة على فاتورةٍ واحدةٍ مع إضافاتٍ أخرى (:n) — ألغِ الطلبات كلَّها وأصدر فاتورةً بما بقي.', ['n' => $invoice->number]));
                }
                $invoice?->update(['status' => Billing::CANCELLED]);
                if ($invoice) {
                    UnifiedAgreement::supersedeForInvoice($invoice, [(int) $order->id]);
                }
            }

            $order->update([
                'status' => self::CANCELLED,
                'open_key' => null,
                'decided_at' => now(),
                'note' => filled($why) ? mb_substr(trim((string) $why), 0, 500) : $order->note,
            ]);

            Activity::log('deleted', 'أُلغي طلب الإضافة «'.$order->addon->name.'»', [
                'business_id' => null, 'subject_id' => $order->business_id, 'subject_type' => 'business',
            ]);

            return $order->fresh();
        });
    }

    /**
     * سُجّل سدادُ فاتورة — فإن كانت فاتورةَ إضافةٍ فُعِّل استحقاقُها.
     *
     * تُنادى من `Billing::markPaid` وحدَها وداخل معاملتها وقفلِ فاتورتها: تقييدُ
     * السداد والتفعيلُ يقعان معًا أو لا يقع أحدُهما. والحارسُ `INVOICED`: نداءٌ
     * ثانٍ لا يمدّ الاستحقاقَ مرّتين.
     */
    public static function settle(Invoice $invoice): void
    {
        /*
         * فاتورةُ الإضافة القديمة لها طلبٌ واحد. والفاتورةُ المجمَّعة لطلب التسجيل (`onInvoice`)
         * تحمل طلباتِ إضافاتها كلَّها — فتُفعَّل كلُّها هنا معًا في معاملة السداد نفسِها.
         */
        $orders = AddonOrder::where('invoice_id', $invoice->id)->where('status', self::INVOICED)->lockForUpdate()->get();

        foreach ($orders as $order) {
            if ((int) $order->business_id !== (int) $invoice->business_id) {
                throw new DomainException(__('طلب هذه الفاتورة لمتجرٍ آخر، فلم يُسجَّل السداد.'));
            }

            self::activate($order);
        }
    }

    /**
     * يُصدر صاحبُ المنصّة فاتورةَ تجديد استحقاقٍ — بسعره المتّفق وكمّيّته ودورته.
     *
     * ولا يُجدَّد ما أوقف التاجرُ تجديدَه، ولا ما أُلغي، ولا منحةٌ بلا سعر (تُمدّ
     * المنحةُ بمنحة)، ولا مجّانيّةٌ أُخذت بلا دورة — ولو صارت مدفوعةً بعدها.
     *
     * ولا ما صار مشمولًا في باقة المتجر: من رُقّي إلى باقةٍ تشمل نقطةَ البيع
     * لا تُصدر له فاتورةُ نقطة بيعٍ ثانية فوق باقته.
     */
    public static function renew(BusinessAddon $entitlement): AddonOrder
    {
        if ($entitlement->cancelled_at !== null) {
            throw new DomainException(__('أُلغيت هذه الإضافة — لا تُجدَّد.'));
        }
        if ($entitlement->source !== BusinessAddon::PURCHASE) {
            throw new DomainException(__('المنحة لا تُجدَّد بفاتورة — امنحها ثانيةً بمدّتها.'));
        }
        if (! $entitlement->cycle) {
            throw new DomainException(__('أُخذت هذه الإضافة مجّانًا بلا دورة — لا تُجدَّد بفاتورة.'));
        }
        if (! $entitlement->renews) {
            throw new DomainException(__('أوقف التاجر تجديد هذه الإضافة.'));
        }

        $business = Business::findOrFail($entitlement->business_id);
        if (PricingPolicy::isAddons($business) && self::modeFor($business, $entitlement->addon) === Catalog::INCLUDED) {
            throw new DomainException(__('«:n» صارت مشمولةً في باقة المتجر — لا تُجدَّد بفاتورة.', ['n' => $entitlement->addon->name]));
        }

        $key = 'renew:'.$entitlement->id;

        try {
            return DB::transaction(function () use ($entitlement, $key) {
                Business::whereKey($entitlement->business_id)->lockForUpdate()->first();

                if (AddonOrder::where('open_key', $key)->exists()) {
                    throw new DomainException(__('لهذه الإضافة فاتورةُ تجديدٍ بانتظار السداد.'));
                }

                $amount = round((float) $entitlement->unit_price * (int) $entitlement->quantity, 3);
                $order = AddonOrder::create([
                    'business_id' => $entitlement->business_id,
                    'subscription_addon_id' => $entitlement->subscription_addon_id,
                    'business_addon_id' => $entitlement->id,
                    'kind' => self::KIND_RENEWAL,
                    'cycle' => $entitlement->cycle,
                    // بشروط الطلب الذي فتحه — لا بنوع الكتالوج اليوم
                    'pricing' => AddonOrder::where('business_addon_id', $entitlement->id)->orderBy('id')->value('pricing') ?? Catalog::PAID,
                    'quantity' => $entitlement->quantity,
                    'unit_price' => $entitlement->unit_price,
                    'amount' => $amount,
                    'status' => self::REQUESTED,
                    'open_key' => $key,
                ]);

                if ($amount <= 0) {
                    self::activate($order);
                } else {
                    $invoice = self::invoice($order, $amount);
                    $order->update(['status' => self::INVOICED, 'invoice_id' => $invoice->id]);
                }

                Activity::log('created', 'أصدر فاتورة تجديد الإضافة «'.$entitlement->addon->name.'»', [
                    'business_id' => null, 'subject_id' => $entitlement->business_id, 'subject_type' => 'business',
                ]);

                return $order->fresh();
            });
        } catch (QueryException $e) {
            if (AddonOrder::where('open_key', $key)->exists()) {
                throw new DomainException(__('لهذه الإضافة فاتورةُ تجديدٍ بانتظار السداد.'));
            }

            throw $e;
        }
    }

    /** إيقافُ التجديد أو إعادتُه — والاستحقاقُ ساريًا حتى نهاية دورته في الحالين */
    public static function setRenews(BusinessAddon $entitlement, bool $renews): BusinessAddon
    {
        if ($entitlement->cancelled_at !== null) {
            throw new DomainException(__('أُلغيت هذه الإضافة.'));
        }

        $entitlement->update(['renews' => $renews]);

        Activity::log('updated', ($renews ? 'أعاد تجديد' : 'أوقف تجديد').' الإضافة «'.$entitlement->addon->name.'» — سارية حتى '.($entitlement->ends_at?->format('Y-m-d') ?? '—'), [
            'business_id' => $entitlement->business_id, 'subject_id' => $entitlement->id, 'subject_type' => 'business_addon',
        ]);

        return $entitlement->fresh();
    }

    /**
     * منحةٌ يدويّة أو عرضٌ خاصّ — بسببٍ مكتوب وتاريخِ نهاية.
     *
     * والتاريخُ لازم: منحةٌ بلا نهاية بابٌ مفتوحٌ حول الفوترة لا يُغلقه أحد. ومن
     * أراد أطولَ كتب أبعدَ تاريخ — مكتوبًا يُقرأ في السجلّ.
     */
    public static function grant(Business $business, SubscriptionAddon $addon, int $quantity, ?string $endsAt, string $reason, ?User $by = null): BusinessAddon
    {
        if (mb_strlen(trim($reason)) < 5) {
            throw new DomainException(__('اكتب سبب المنحة.'));
        }
        // ما لم يُبنَ لا يُمنح، وما هو لكلّ الباقات لا يحتاج منحة — والموقوفُ بيعُه يُمنح باليد كما كان
        if (in_array(IntegrationApps::technical($addon), [IntegrationApps::PLANNED, IntegrationApps::OPEN], true)) {
            IntegrationApps::assertSellable($addon);
        }

        $quantity = Catalog::counted($addon->unit) ? $quantity : 1;
        if ($quantity < 1 || $quantity > Catalog::MAX_QUANTITY) {
            throw new DomainException(__('العدد بين 1 و:max.', ['max' => Catalog::MAX_QUANTITY]));
        }

        if (! filled($endsAt)) {
            throw new DomainException(__('حدّد تاريخ نهاية المنحة.'));
        }
        $ends = Carbon::parse($endsAt)->startOfDay();
        if ($ends->lt(now()->startOfDay())) {
            throw new DomainException(__('نهاية المنحة لا تكون قبل اليوم.'));
        }

        if (! Catalog::counted($addon->unit) && self::activeFor($business, $addon)) {
            throw new DomainException(__('«:n» مفعّلةٌ لهذا المتجر — أنهِها أوّلًا أو انتظر انقضاءها.', ['n' => $addon->name]));
        }

        $row = BusinessAddon::create([
            'business_id' => $business->id,
            'subscription_addon_id' => $addon->id,
            'quantity' => $quantity,
            'source' => BusinessAddon::GRANT,
            'cycle' => null,
            'unit_price' => 0,
            'starts_at' => now()->toDateString(),
            'ends_at' => $ends?->toDateString(),
            'renews' => false,
            'reason' => mb_substr(trim($reason), 0, 255),
            'created_by' => $by?->id,
        ]);
        Entitlements::flush();

        Activity::log('created', 'منح «'.$business->name.'» إضافة «'.$addon->name.'»'.($ends ? ' حتى '.$ends->format('Y-m-d') : ' بلا نهاية').' — '.mb_substr(trim($reason), 0, 120), [
            'business_id' => null, 'subject_id' => $business->id, 'subject_type' => 'business',
        ]);

        return $row;
    }

    /**
     * إنهاءُ استحقاقٍ الآن — بسبب. لا يُحذف صفٌّ ولا يُمحى ممّا بناه المتجر شيء.
     */
    public static function end(BusinessAddon $entitlement, string $reason): BusinessAddon
    {
        if (mb_strlen(trim($reason)) < 5) {
            throw new DomainException(__('اكتب سبب الإنهاء.'));
        }
        if ($entitlement->cancelled_at !== null) {
            return $entitlement;
        }

        $entitlement->update(['cancelled_at' => now(), 'renews' => false, 'reason' => mb_substr(trim($reason), 0, 255)]);
        Entitlements::flush();

        Activity::log('deleted', 'أنهى إضافة «'.$entitlement->addon->name.'» — '.mb_substr(trim($reason), 0, 120), [
            'business_id' => null, 'subject_id' => $entitlement->business_id, 'subject_type' => 'business',
        ]);

        return $entitlement->fresh();
    }

    /**
     * يفعّل الطلبَ المحسوم — تحت قفله ومعاملته، وبشروطه هو.
     *
     * ولا يُفعَّل طلبٌ حُسم من قبل، ولا طلبٌ بمبلغٍ لم تُسدَّد فاتورتُه: البابُ
     * الوحيدُ لاستحقاقٍ مدفوع فاتورةٌ مسدَّدة.
     */
    private static function activate(AddonOrder $order): BusinessAddon
    {
        if (! in_array($order->status, self::OPEN, true)) {
            throw new DomainException(__('حُسم هذا الطلب من قبل — لا يُفعَّل ثانيةً.'));
        }
        if ((float) $order->amount > 0
            && Invoice::whereKey($order->invoice_id ?? 0)->value('status') !== Billing::PAID) {
            throw new DomainException(__('لا تُفعَّل إضافةٌ مدفوعةٌ قبل سداد فاتورتها.'));
        }

        $today = now()->startOfDay();

        if ($order->kind === self::KIND_RENEWAL && $order->business_addon_id) {
            $row = BusinessAddon::whereKey($order->business_addon_id)->lockForUpdate()->firstOrFail();

            if ($row->cancelled_at !== null) {
                throw new DomainException(__('أُلغيت الإضافة قبل سداد تجديدها — لا تُمدّ.'));
            }

            $from = ($row->ends_at && $row->ends_at->isFuture()) ? $row->ends_at->copy() : $today;
            $row->update([
                'ends_at' => Billing::extend($from, $order->cycle)->toDateString(),
                'unit_price' => $order->unit_price,
            ]);
        } else {
            // مجّانيّةٌ يومَ طُلبت — لا يومَ سُدّدت
            $free = $order->pricing === Catalog::FREE;

            $row = BusinessAddon::create([
                'business_id' => $order->business_id,
                'subscription_addon_id' => $order->subscription_addon_id,
                'quantity' => $order->quantity,
                'source' => BusinessAddon::PURCHASE,
                'cycle' => $free ? null : $order->cycle,
                'unit_price' => (float) ($order->unit_price ?? 0),
                'starts_at' => $today->toDateString(),
                // والمجّانيّةُ بلا نهاية — لا دورةَ تُفوتَر
                'ends_at' => $free ? null : Billing::extend($today, $order->cycle)->toDateString(),
                'renews' => ! $free,
                'created_by' => $order->requested_by,
            ]);
        }

        $order->update([
            'status' => self::PAID,
            'open_key' => null,
            'decided_at' => now(),
            'business_addon_id' => $row->id,
        ]);
        Entitlements::flush();

        Activity::log('updated', 'فُعّلت إضافة «'.$order->addon->name.'»'.($row->ends_at ? ' حتى '.$row->ends_at->format('Y-m-d') : ''), [
            'business_id' => null, 'subject_id' => $order->business_id, 'subject_type' => 'business',
        ]);

        return $row;
    }

    /** فاتورةُ الإضافة — نوعُها «إضافة»، بلا باقة، وسطرُها يقول ما بيع */
    private static function invoice(AddonOrder $order, float $amount): Invoice
    {
        $addon = $order->addon;

        return PlatformPaper::freeze(Invoice::create([
            'number' => Billing::nextNumber((int) $order->business_id),
            'business_id' => $order->business_id,
            'plan_id' => null,
            'amount' => $amount,
            'issued_at' => now(),
            'status' => Billing::UNPAID,
            'kind' => Billing::KIND_ADDON,
            'note' => mb_substr($addon->name.((int) $order->quantity > 1 ? ' × '.$order->quantity : '')
                .' — '.Catalog::cycleLabel($order->cycle)
                .($order->kind === self::KIND_RENEWAL ? ' (تجديد)' : ''), 0, 160),
        ]), $order->kind === self::KIND_RENEWAL ? 'addon_renewal' : 'addon', [
            self::paperLine($order, PlatformInvoiceDesign::language() === 'en'),
        ], $order->cycle);
    }
}
