<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Models\SignupRequest;
use App\Models\SubscriptionAddon;
use App\Support\Activity;
use App\Support\Addons\IntegrationApps;
use App\Support\Billing;
use App\Support\NewMerchantSubscription;
use App\Support\Pagination;
use App\Support\Search;
use App\Support\Signup\SignupRequests;
use App\Support\Tenancy;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/**
 * التجاربُ المجّانيّة — من سجّل بنفسه ومن فُتحت له تجربةٌ من المنصّة، ولم يدفع أيٌّ منهما بعد.
 *
 * نافذةٌ على صفوف الشركات لا جدولٌ ثانٍ. والترقيةُ في الحساب نفسِه (`SignupRequests::startConversion`)،
 * والتمديدُ بسببٍ مكتوب يُقيَّد.
 */
class TrialController extends Controller
{
    public const STATES = ['running', 'ending', 'expired'];

    private const ENDING_DAYS = 3;

    private const MAX_EXTENSION = 60;

    private static function query()
    {
        return Business::real()
            ->whereNotIn('status', ['معطل', 'معطّل', Business::AWAITING_PAYMENT])
            ->whereNotExists(fn ($q) => $q->selectRaw('1')->from('invoices')->whereColumn('invoices.business_id', 'businesses.id')
                ->where('invoices.status', Billing::PAID)->where('invoices.kind', Billing::KIND_SUBSCRIPTION))
            ->where(fn ($q) => $q->where('registration_source', Business::SOURCE_SELF_SIGNUP)
                ->orWhereIn('id', SignupRequest::whereNotNull('business_id')->where('subscription_mode', NewMerchantSubscription::TRIAL)->select('business_id')));
    }

    private static function whereState($q, ?string $state)
    {
        $today = now()->startOfDay();

        return match ($state) {
            'running' => $q->where(fn ($w) => $w->whereNull('ends_at')->orWhere('ends_at', '>=', $today)),
            'ending' => $q->whereBetween('ends_at', [$today, $today->copy()->addDays(self::ENDING_DAYS)]),
            'expired' => $q->where('ends_at', '<', $today),
            default => $q,
        };
    }

    public function index(Request $request): Response
    {
        $state = in_array($request->query('state'), self::STATES, true) ? $request->query('state') : null;
        $q = self::whereState(self::query()->with(['plan:id,name', 'sector:id,name']), $state);
        if ($s = Search::term($request)) {
            $op = Search::like();
            $q->where(fn ($w) => $w->where('name', $op, "%{$s}%")->orWhere('owner_name', $op, "%{$s}%")->orWhere('phone', $op, "%{$s}%"));
        }

        $page = $q->orderBy('ends_at')->orderByDesc('id')->paginate(20)->withQueryString();
        $requests = SignupRequest::whereIn('business_id', $page->pluck('id'))->get()->keyBy('business_id');
        $open = SignupRequest::whereIn('converts_business_id', $page->pluck('id'))
            ->whereNotIn('status', [SignupRequests::COMPLETED, SignupRequests::CANCELLED])->pluck('id', 'converts_business_id');
        $names = SubscriptionAddon::pluck('name', 'id');

        return Inertia::render('Platform/Trials/Index', [
            'rows' => $page->getCollection()->map(fn (Business $b) => [
                'id' => $b->id, 'name' => $b->name, 'owner' => $b->owner_name, 'phone' => $b->phone, 'type' => $b->type,
                'sector' => $b->sector?->name, 'plan' => $b->plan?->name,
                'source' => $b->registration_source, 'started' => $b->starts_at?->format('Y-m-d'), 'ends' => $b->ends_at?->format('Y-m-d'),
                'days_left' => Tenancy::daysLeft($b), 'expired' => Tenancy::expired($b),
                'interests' => collect($requests[$b->id]?->payload['interests']['addons'] ?? [])->map(fn ($id) => $names[$id] ?? null)->filter()->values()->all(),
                'conversion_id' => $open[$b->id] ?? null,
            ])->all(),
            'pagination' => Pagination::meta($page),
            'filters' => ['q' => Search::term($request), 'state' => $state],
            'stats' => collect(self::STATES)->mapWithKeys(fn ($s) => [$s => self::whereState(self::query(), $s)->count()])->all(),
            'maxDays' => self::MAX_EXTENSION,
        ]);
    }

    /** يمدّد التجربةَ أيّامًا بسببٍ مكتوب — بلا فاتورةٍ ولا إضافةٍ تُفتح */
    public function extend(Request $request, int $id): RedirectResponse
    {
        $data = $request->validate([
            'days' => ['required', 'integer', 'min:1', 'max:'.self::MAX_EXTENSION],
            'reason' => ['required', 'string', 'min:5', 'max:255'],
        ], [], ['days' => __('عدد الأيام'), 'reason' => __('السبب')]);

        $until = DB::transaction(function () use ($id, $data) {
            $business = Business::whereKey($id)->lockForUpdate()->firstOrFail();
            if (! IntegrationApps::onTrial($business) || $business->is_demo || in_array($business->status, ['معطل', 'معطّل', Business::AWAITING_PAYMENT], true)) {
                return null;
            }

            $from = $business->ends_at?->isFuture() ? $business->ends_at->copy() : now()->startOfDay();
            $until = $from->addDays((int) $data['days']);
            $business->update(['ends_at' => $until->toDateString(), 'status' => 'نشط']);

            Activity::log('updated', 'مدّد تجربة «'.$business->name.'» '.$data['days'].' يومًا حتى '.$until->toDateString().' — '.mb_substr(trim($data['reason']), 0, 150), [
                'business_id' => null, 'subject_id' => $business->id, 'subject_type' => 'business',
            ]);

            return $until;
        });

        return back()->with('toast', $until
            ? ['msg' => __('مُدّدت التجربة حتى :d', ['d' => $until->toDateString()]), 'type' => 'success']
            : ['msg' => __('هذه الشركة ليست في تجربة — جدّد اشتراكها بفاتورته.'), 'type' => 'warning']);
    }

    /** يفتح معالجَ الاشتراك المدفوع على هذه الشركة نفسِها */
    public function convert(Request $request, int $id): RedirectResponse
    {
        try {
            $signup = SignupRequests::startConversion(Business::findOrFail($id), $request->user());
        } catch (DomainException $e) {
            return back()->with('toast', ['msg' => $e->getMessage(), 'type' => 'warning']);
        }

        return redirect()->route('super-admin.signup-requests.edit', $signup->id);
    }
}
