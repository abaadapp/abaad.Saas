<?php

namespace App\Support\Platform;

use App\Models\Business;
use App\Models\BusinessAddon;
use App\Models\Invoice;
use App\Models\Sector;
use App\Models\SignupRequest;
use App\Support\Addons\Catalog;
use App\Support\Billing;
use App\Support\Signup\SignupRequests;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * أرقامُ المنصّة — محسوبةٌ من جداول المنصّة وحدَها (`businesses` و`invoices` و`business_addons`)، لا من مبيعات تاجر.
 *
 * ═══ حالٌ وحصيلة ═══
 *
 * «حال» ما هو قائمٌ الآن (كم شركةً، كم تجربةً، ما لم يُسدَّد) لا تغيّره الفترة. و«حصيلة» ما وقع في الفترة
 * (ما حُصِّل، من سجّل، من تحوّل). والشاشةُ تفصلهما، فلا يُقرأ رقمُ اليوم على أنّه رقمُ الشهر الماضي.
 *
 * والتعاريفُ تعاريفُ النظام نفسُها: المشترك والمجرّب من `Business`، والمدفوع من `Billing::PAID`.
 */
final class PlatformInsights
{
    public const PERIODS = ['month', 'last_month', 'quarter', 'year', 'all', 'custom'];

    /** اشتراكٌ ينتهي خلالها «قريبُ الانتهاء» */
    public const EXPIRING_DAYS = 14;

    /**
     * الفترةُ من الطلب — وما لا يُفهم: هذا الشهر.
     *
     * @return array{key: string, from: ?Carbon, to: Carbon}
     */
    public static function period(?string $key, ?string $from = null, ?string $to = null): array
    {
        $today = now()->endOfDay();
        $date = function (?string $v): ?Carbon {
            return $v !== null && preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) && checkdate((int) substr($v, 5, 2), (int) substr($v, 8, 2), (int) substr($v, 0, 4))
                ? Carbon::createFromFormat('!Y-m-d', $v) : null;
        };

        if ($key === 'custom' && ($a = $date($from)) && ($b = $date($to)) && $a->lte($b)) {
            return ['key' => 'custom', 'from' => $a, 'to' => $b->endOfDay()];
        }

        return match ($key) {
            'last_month' => ['key' => 'last_month', 'from' => now()->subMonthNoOverflow()->startOfMonth(), 'to' => now()->subMonthNoOverflow()->endOfMonth()],
            'quarter' => ['key' => 'quarter', 'from' => now()->startOfQuarter(), 'to' => $today],
            'year' => ['key' => 'year', 'from' => now()->startOfYear(), 'to' => $today],
            'all' => ['key' => 'all', 'from' => null, 'to' => $today],
            default => ['key' => 'month', 'from' => now()->startOfMonth(), 'to' => $today],
        };
    }

    /** @param  array{key: string, from: ?Carbon, to: Carbon}  $period */
    public static function build(array $period): array
    {
        [$from, $to] = [$period['from'], $period['to']];
        $within = fn ($q, string $column) => $q->when($from, fn ($w) => $w->where($column, '>=', $from))->where($column, '<=', $to);
        // عمودُ الإصدار تاريخٌ بلا ساعة — يُقارن بتاريخين
        $issued = fn ($q) => $q->when($from, fn ($w) => $w->whereDate('issued_at', '>=', $from->toDateString()))->whereDate('issued_at', '<=', $to->toDateString());

        $unpaid = Invoice::where('status', Billing::UNPAID);
        $today = now()->startOfDay();
        $trial = self::conversion($from, $to);

        return [
            'period' => ['key' => $period['key'], 'from' => $from?->toDateString(), 'to' => $to->toDateString()],
            // ── حالٌ الآن ──
            'now' => [
                'companies' => Business::real()->count(),
                'active' => Business::subscribed()->count(),
                'trials' => Business::trialing()->count(),
                'expired' => Business::real()->whereNotNull('ends_at')->where('ends_at', '<', $today)->count(),
                'expiring' => Business::live()->whereNotNull('ends_at')->where('ends_at', '<=', $today->copy()->addDays(self::EXPIRING_DAYS))->count(),
                'expiring_days' => self::EXPIRING_DAYS,
                'open_requests' => SignupRequest::whereNotIn('status', [SignupRequests::COMPLETED, SignupRequests::CANCELLED])->count(),
                'unpaid_count' => (clone $unpaid)->count(),
                'unpaid_amount' => round((float) (clone $unpaid)->sum('amount'), 3),
            ],
            // ── حصيلةُ الفترة ──
            'during' => [
                'collected' => round((float) $issued(Invoice::where('status', Billing::PAID))->sum('amount'), 3),
                'new_companies' => $within(Business::real(), 'created_at')->count(),
                'new_requests' => $within(SignupRequest::query(), 'created_at')->count() + $within(Business::selfSignup(), 'created_at')->count(),
                'trials_started' => $trial['started'],
                'trials_converted' => $trial['converted'],
                'conversion_rate' => $trial['started'] > 0 ? round($trial['converted'] / $trial['started'] * 100, 1) : null,
            ],
            'by_sector' => self::bySector(),
            'by_plan' => Business::subscribed()->leftJoin('plans', 'plans.id', '=', 'businesses.plan_id')
                ->selectRaw('plans.name as name, COUNT(*) as n')->groupBy('plans.name')->orderByDesc('n')->get()
                ->map(fn ($r) => ['name' => $r->name ?? __('بدون باقة'), 'count' => (int) $r->n])->all(),
            'apps' => BusinessAddon::with('addon:id,name')->active()->whereHas('business', fn ($q) => $q->where('is_demo', false))
                ->whereHas('addon', fn ($q) => $q->where('kind', Catalog::KIND_INTEGRATION))->get(['subscription_addon_id', 'business_id'])
                ->groupBy('subscription_addon_id')
                ->map(fn ($rows) => ['name' => $rows->first()->addon->name, 'count' => $rows->unique('business_id')->count()])
                ->sortByDesc('count')->values()->all(),
        ];
    }

    /** المشتركون في كلّ قطاع — ومن هو في قطاعين يُعدّ في كليهما */
    private static function bySector(): array
    {
        $live = Business::subscribed()->pluck('sector_id', 'id');
        $extra = DB::table('business_sectors')->whereIn('business_id', $live->keys())->get(['business_id', 'sector_id']);

        return Sector::orderBy('sort')->orderBy('id')->get(['id', 'name', 'name_en'])->map(fn (Sector $s) => [
            'name' => app()->getLocale() === 'en' && filled($s->name_en) ? $s->name_en : $s->name,
            'count' => $live->filter(fn ($id) => (int) $id === $s->id)->keys()
                ->merge($extra->where('sector_id', $s->id)->pluck('business_id'))->unique()->count(),
        ])->all();
    }

    /**
     * من بدأ تجربةً في الفترة، وكم منهم دفع اشتراكًا بعدها (ولو بعد انتهاء الفترة).
     *
     * التجربةُ: من سجّل بنفسه (`self_signup`)، ومن فُتحت له تجربةٌ من معالج المنصّة (طلبٌ أُنجز بطريقة
     * «تجربة»). ومن أُضيف مدفوعًا من يومه ليس تجربةً تحوّلت، فلا يدخل النسبةَ من طرفيها.
     *
     * @return array{started: int, converted: int}
     */
    private static function conversion(?Carbon $from, Carbon $to): array
    {
        $trials = Business::real()->where('created_at', '<=', $to)->when($from, fn ($q) => $q->where('created_at', '>=', $from))
            ->where(fn ($q) => $q->where('registration_source', Business::SOURCE_SELF_SIGNUP)
                ->orWhereIn('id', SignupRequest::whereNotNull('business_id')->where('subscription_mode', 'trial')->select('business_id')));

        return [
            'started' => (clone $trials)->count(),
            'converted' => (clone $trials)->whereExists(fn ($q) => $q->selectRaw('1')->from('invoices')
                ->whereColumn('invoices.business_id', 'businesses.id')
                ->where('invoices.status', Billing::PAID)->where('invoices.kind', Billing::KIND_SUBSCRIPTION))->count(),
        ];
    }
}
