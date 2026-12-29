<?php

namespace App\Support;

use App\Models\Business;
use App\Models\Plan;
use App\Models\Sector;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * القطاعات — وقاعدتُها الوحيدة: باقةُ الشركة من قطاع الشركة.
 *
 * والقاعدةُ تُسأل في الخادم عند كلّ بابٍ يختار باقة (`assertPlanFits`)، ثمّ
 * مرّةً أخيرةً عند حفظ الصفّ نفسه (`Business::booted`): إخفاءُ خيارٍ في
 * الشاشة ليس حراسة، وطلبٌ يُعدَّل باليد يصل كما كُتب.
 */
final class Sectors
{
    /**
     * القطاعُ التجاريّ — قطاعُ كلِّ ما بُني في أبعاد حتى اليوم.
     *
     * يزرعه الترحيل، ويُنشأ هنا إن غاب: قاعدةٌ أُفرغت بعد الترحيل (اختباراتُ
     * التفريغ) لا تُترك بلا قطاعٍ يُختم على صفٍّ جديد.
     */
    public static function retail(): Sector
    {
        return Sector::firstOrCreate(['code' => Sector::CODE_RETAIL], [
            'name' => 'التجارة والتجزئة',
            'name_en' => 'Retail & Commerce',
            'icon' => 'store',
            'sort' => 1,
            'active' => true,
            'system' => 'abaad',
        ]);
    }

    /** @return Collection<int, Sector> القطاعاتُ النشطة بترتيب عرضها */
    public static function active(): Collection
    {
        return Sector::where('active', true)->orderBy('sort')->orderBy('id')->get();
    }

    /**
     * القطاعُ الذي يُختار وحده — حين لا نشطَ غيرُه.
     *
     * وجدولٌ بلا قطاعٍ أصلًا (أُفرغ بعد الترحيل) قطاعُه التجاريّ كما في `retail()` —
     * ولا يُطفأ آخرُ نشط، فالفراغُ لا يعني قطاعاتٍ موقوفة.
     */
    public static function only(): ?Sector
    {
        $active = self::active();

        if ($active->isEmpty() && ! Sector::exists()) {
            return self::retail();
        }

        return $active->count() === 1 ? $active->first() : null;
    }

    /**
     * قطاعُ صفٍّ جديدٍ لم يُذكر قطاعُه — من باقته إن كانت، وإلّا التجاريّ.
     *
     * فالتسجيلُ الذاتيّ وكلُّ بابٍ قائمٍ لا يعرف القطاعات يبقى كما هو، ويُختم
     * قطاعُ ما يُنشئه من باقته.
     */
    public static function forNew(mixed $planId): int
    {
        $fromPlan = filled($planId) ? Plan::whereKey($planId)->value('sector_id') : null;

        return (int) ($fromPlan ?: self::retail()->id);
    }

    /** أهذه الباقةُ من هذا القطاع؟ — والفراغُ في أيٍّ منهما لا يُسأل عنه */
    public static function fits(mixed $sectorId, mixed $planId): bool
    {
        if (blank($sectorId) || blank($planId)) {
            return true;
        }

        $planSector = Plan::whereKey($planId)->value('sector_id');

        return $planSector === null || (int) $planSector === (int) $sectorId;
    }

    /**
     * ما اختير من القطاعات في نموذجٍ — قطاعٌ أو أكثر، والحقلُ القديمُ (`sector_id`) واحدٌ منها.
     *
     * @return list<int>
     */
    public static function chosen(array $business): array
    {
        $ids = array_filter([...array_map('intval', (array) ($business['sector_ids'] ?? [])), (int) ($business['sector_id'] ?? 0)]);

        return array_values(array_unique($ids));
    }

    /**
     * الباقاتُ المعروضة لمن اختار هذه القطاعات — للاشتراك الجديد وحدَه.
     *
     * قطاعٌ واحد: باقاتُه. وأكثرُ من قطاع: اشتراكٌ **واحد** على باقةٍ أُشِّر أنّها تُعرض للقطاعين
     * (`plans.for_combined`) — فلا اشتراكان ولا ميزةٌ تُحسب مرّتين. وإن لم يؤشّر المديرُ شيئًا عُرضت باقاتُها.
     *
     * @param  list<int>  $sectorIds
     * @return Collection<int, Plan>
     */
    public static function plansFor(array $sectorIds): Collection
    {
        $plans = Plan::offered()->when($sectorIds !== [], fn ($q) => $q->whereIn('sector_id', $sectorIds))
            ->orderBy('monthly_price')->orderBy('id')->get();
        $combined = $plans->where('for_combined', true)->values();

        return count($sectorIds) > 1 && $combined->isNotEmpty() ? $combined : $plans;
    }

    /** لا يُصدَر اشتراكٌ جديدٌ على باقةٍ أُوقف عرضُها، ولا على باقةٍ ليست لهذه القطاعات */
    public static function assertOffered(array $sectorIds, Plan $plan): void
    {
        if (! $plan->for_new_subscriptions) {
            throw new \DomainException(__('«:p» موقوفةٌ عن الاشتراكات الجديدة.', ['p' => $plan->name]));
        }
        if ($sectorIds !== [] && ! self::plansFor($sectorIds)->contains('id', $plan->id)) {
            throw new \DomainException(count($sectorIds) > 1
                ? __('«:p» لا تُعرض لمن اختار أكثر من قطاع — اختر الباقة المشتركة بينها.', ['p' => $plan->name])
                : self::refusal());
        }
    }

    /**
     * باقةُ التجربة لهذه القطاعات — أساسيّتُها هي؛ والتجزئةُ (ومن لا قطاعَ له) على الأساسيّة كما كانت.
     */
    public static function trialPlan(array $sectorIds): ?Plan
    {
        $basic = Plan::where('code', Plan::CODE_BASIC)->first();
        if ($sectorIds === [] || ($basic && count($sectorIds) === 1 && (int) $basic->sector_id === $sectorIds[0])) {
            return $basic;
        }

        $plans = self::plansFor($sectorIds);

        return $plans->first(fn (Plan $p) => $p->isBasic()) ?? $plans->first() ?? $basic;
    }

    /**
     * قطاعُ الصفّ الأوّل: قطاعُ باقته — فتبقى القاعدةُ «باقةُ الشركة من قطاعها» — وإلّا أوّلُ ما اختير.
     */
    public static function primary(array $sectorIds, mixed $planId): ?int
    {
        $plan = filled($planId) ? (int) Plan::whereKey($planId)->value('sector_id') : 0;

        return $plan && in_array($plan, $sectorIds, true) ? $plan : ($sectorIds[0] ?? null);
    }

    /** قطاعاتُ شركةٍ كلُّها — الأوّلُ ثمّ ما أُضيف إليه */
    public static function of(Business $business): array
    {
        return array_values(array_unique(array_filter([
            (int) $business->sector_id,
            ...DB::table('business_sectors')->where('business_id', $business->id)->orderBy('id')->pluck('sector_id')->map(fn ($id) => (int) $id)->all(),
        ])));
    }

    /** يكتب القطاعاتِ الأخرى غيرَ الأوّل — تصنيفٌ لا يفتح شيئًا ولا يُغلقه */
    public static function sync(Business $business, array $sectorIds): void
    {
        $others = array_values(array_diff($sectorIds, [(int) $business->sector_id]));

        DB::table('business_sectors')->where('business_id', $business->id)->whereNotIn('sector_id', $others)->delete();
        DB::table('business_sectors')->insertOrIgnore(array_map(fn (int $id) => [
            'business_id' => $business->id, 'sector_id' => $id, 'created_at' => now(), 'updated_at' => now(),
        ], $others));
    }

    /** الباقةُ من قطاع الشركة — أو يُردّ الطلبُ تحت حقله */
    public static function assertPlanFits(mixed $sectorId, mixed $planId, string $field = 'plan_id'): void
    {
        if (! self::fits($sectorId, $planId)) {
            throw ValidationException::withMessages([$field => self::refusal()]);
        }
    }

    public static function refusal(): string
    {
        return __('هذه الباقة ليست من قطاع الشركة — اختر من باقات قطاعها.');
    }
}
