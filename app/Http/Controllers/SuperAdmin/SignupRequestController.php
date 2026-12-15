<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\SignupRequest;
use App\Models\SignupRequestDocument;
use App\Models\SignupRequestSend;
use App\Models\SubscriptionAddon;
use App\Support\Addons\Catalog;
use App\Support\Agreements\Agreement;
use App\Support\PlanFeatures;
use App\Support\Search;
use App\Support\Signup\SignupDocuments;
use App\Support\Signup\SignupQuote;
use App\Support\Signup\SignupQuoteWhatsApp;
use App\Support\Signup\SignupRequests;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * طلباتُ التسجيل — إدارةُ الشركات قبل أن توجد الشركة. لمدير المنصّة وحده (`role:super_admin`).
 *
 * كلُّ فعلٍ هنا يرجع JSON: المعالجُ يحفظ ويُصدر ويرسل بلا تحميل صفحة. ولا مسارَ هنا يُنشئ شركةً
 * إلّا `createAccount` — وهو يطلب كلمةَ المرور في الخطوة نفسها ولا يحفظها.
 */
class SignupRequestController extends Controller
{
    private const SORTS = ['updated_at', 'company_name', 'total', 'status'];

    public function index(Request $request): Response
    {
        $q = SignupRequest::query()->with('plan:id,name', 'assignee:id,name');

        if ($search = Search::term($request)) {
            $like = Search::like();
            $digits = preg_replace('/\D+/', '', $search);
            // بحثٌ بلا أرقام لا يطابق كلَّ هاتفٍ (`%%`)
            $q->where(fn ($w) => $w->where('company_name', $like, "%{$search}%")->orWhere('owner_name', $like, "%{$search}%")
                ->when($digits !== '', fn ($w) => $w->orWhere('phone', $like, "%{$digits}%")));
        }
        foreach (['status', 'payment_status', 'document_status', 'approval_status'] as $f) {
            if ($v = $request->query($f)) {
                $q->where($f, $v);
            }
        }
        $sort = in_array($request->query('sort'), self::SORTS, true) ? $request->query('sort') : 'updated_at';
        $q->orderBy($sort, $request->query('dir') === 'asc' ? 'asc' : 'desc')->orderByDesc('id');

        $rows = $q->paginate(20)->withQueryString()->through(fn (SignupRequest $r) => $this->row($r));

        return Inertia::render('Platform/SignupRequests/Index', [
            'requests' => $rows,
            'filters' => $request->only(['q', 'status', 'payment_status', 'document_status', 'approval_status', 'sort', 'dir']),
            'statuses' => SignupRequests::STATUSES,
        ]);
    }

    public function wizard(Request $request, ?int $id = null): Response
    {
        $signup = $id ? SignupRequest::findOrFail($id) : null;
        $page = app(PageController::class);

        return Inertia::render('Platform/SignupRequests/Wizard', [
            'options' => $page->businessOptions(),
            'catalog' => $this->catalog(),
            'draft' => $signup ? $this->detail($signup) : null,
            'clientKey' => (string) Str::uuid(),
        ]);
    }

    /** يُنشئ مسوّدةً أو يحدّثها — ضغطتان بمفتاحٍ واحدٍ تُنتجان طلبًا واحدًا */
    public function save(Request $request, ?int $id = null): JsonResponse
    {
        $existing = $id ? SignupRequest::findOrFail($id) : null;

        return $this->guard(function () use ($request, $existing) {
            $r = SignupRequests::save((array) $request->input('payload', []), $request->user(), $existing, $request->input('client_key'));

            return $this->detail($r);
        });
    }

    /** حسابُ العرض بلا حفظ — الخادمُ هو المصدر، والشاشةُ تعرض */
    public function quote(Request $request): JsonResponse
    {
        return $this->guard(function () use ($request) {
            $payload = SignupRequests::clean((array) $request->input('payload', []));
            if (($payload['agreement']['custom'] ?? false)) {
                Agreement::validate((array) ($payload['agreement']['features'] ?? []), (array) ($payload['agreement']['limits'] ?? []), 'agreement');
            }

            return ['quote' => SignupQuote::build($payload)];
        });
    }

    public function issue(Request $request, int $id): JsonResponse
    {
        return $this->guard(function () use ($request, $id) {
            $signup = SignupRequest::findOrFail($id);
            SignupDocuments::issue($signup, $request->user(), $request->input('reason'));

            return $this->detail($signup->fresh());
        });
    }

    public function approve(Request $request, int $id): JsonResponse
    {
        return $this->guard(fn () => $this->detail(SignupRequests::approve(SignupRequest::findOrFail($id), $request->user())));
    }

    public function payment(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:0', 'max:1000000'],
            'method' => ['required', 'string', 'max:40'],
            'reference' => ['nullable', 'string', 'max:80'],
        ]);

        return $this->guard(fn () => $this->detail(SignupRequests::recordPayment(
            SignupRequest::findOrFail($id), (float) $data['amount'], $data['method'], $data['reference'] ?? null, $request->user()
        )));
    }

    public function cancel(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['reason' => ['required', 'string', 'min:3', 'max:255']]);

        return $this->guard(fn () => $this->detail(SignupRequests::cancel(SignupRequest::findOrFail($id), $data['reason'], $request->user())));
    }

    public function send(Request $request, int $id): JsonResponse
    {
        return $this->guard(function () use ($request, $id) {
            $signup = SignupRequest::findOrFail($id);
            $doc = $signup->currentDocument();
            if (! $doc) {
                throw new DomainException(__('أصدر الوثيقة أوّلًا.'));
            }
            $out = SignupQuoteWhatsApp::send($doc, $request->user(), $request->input('language', 'ar'));

            return ['send' => ['state' => $out['state'], 'message' => $out['message'], 'manual_url' => $out['manual_url']]] + $this->detail($signup->fresh());
        });
    }

    public function link(Request $request, int $id): JsonResponse
    {
        return $this->guard(function () use ($request, $id) {
            $signup = SignupRequest::findOrFail($id);
            $doc = $signup->currentDocument() ?? throw new DomainException(__('أصدر الوثيقة أوّلًا.'));
            $request->boolean('revoke') ? SignupDocuments::revokeLink($doc) : SignupDocuments::reissueLink($doc);

            return $this->detail($signup->fresh());
        });
    }

    public function createAccount(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['login_username' => ['required', 'string', 'max:60'], 'login_password' => ['required', 'string', 'min:8', 'max:200']]);

        return $this->guard(function () use ($request, $id, $data) {
            $out = SignupRequests::create(SignupRequest::findOrFail($id), $data['login_username'], $data['login_password'], $request->user());

            return [
                'business_id' => $out['business']->id,
                'invoice' => $out['invoice']?->number,
                'redirect' => route('super-admin.businesses.show', $out['business']->id),
            ];
        });
    }

    /** ملفُّ الوثيقة (PDF) — من الأرشيف كما صدر، وإلّا يُرسم من لقطته */
    public function pdf(int $id, int $docId)
    {
        $doc = SignupRequestDocument::where('signup_request_id', $id)->findOrFail($docId);

        if ($doc->pdf_path && Storage::disk('local')->exists($doc->pdf_path)) {
            return response(Storage::disk('local')->get($doc->pdf_path), 200, [
                'Content-Type' => 'application/pdf', 'Content-Disposition' => 'inline; filename="'.$doc->number.'.pdf"',
            ]);
        }

        return SignupDocuments::render($doc);
    }

    /** يحوّل نتيجةَ فعلٍ إلى JSON — أخطاءُ التحقّق بحقولها، وأخطاءُ القاعدة برسالتها */
    private function guard(callable $do): JsonResponse
    {
        try {
            return response()->json($do());
        } catch (ValidationException $e) {
            return response()->json(['message' => $e->getMessage(), 'errors' => $e->errors()], 422);
        } catch (DomainException $e) {
            return response()->json(['message' => $e->getMessage(), 'errors' => ['_' => [$e->getMessage()]]], 422);
        }
    }

    /** @return array<string, mixed> */
    private function row(SignupRequest $r): array
    {
        return [
            'id' => $r->id, 'ref' => $r->ref, 'company_name' => $r->company_name, 'owner_name' => $r->owner_name, 'phone' => $r->phone,
            'plan' => $r->plan?->name, 'total' => $r->total, 'status' => $r->status, 'approval_status' => $r->approval_status,
            'payment_status' => $r->payment_status, 'document_status' => $r->document_status, 'send_status' => $r->send_status,
            'assignee' => $r->assignee?->name, 'updated_at' => $r->updated_at?->toIso8601String(), 'business_id' => $r->business_id,
        ];
    }

    /** الطلبُ كاملًا للمعالج — بلا رمزٍ خام ولا كلمةِ مرور */
    private function detail(SignupRequest $r): array
    {
        $doc = $r->currentDocument();

        return [
            'id' => $r->id, 'ref' => $r->ref, 'payload' => $r->payload ?? new \stdClass,
            'status' => $r->status, 'approval_status' => $r->approval_status, 'payment_status' => $r->payment_status,
            'document_status' => $r->document_status, 'send_status' => $r->send_status,
            'total' => $r->total, 'paid_amount' => $r->paid_amount, 'business_id' => $r->business_id,
            'crm_lead_id' => $r->crm_lead_id, 'cancel_reason' => $r->cancel_reason,
            'document' => $doc ? [
                'id' => $doc->id, 'number' => $doc->number, 'revision' => $doc->revision, 'total' => $doc->total,
                'issued_at' => $doc->issued_at?->toIso8601String(), 'valid_until' => $doc->valid_until?->toDateString(),
                'url' => SignupDocuments::url($doc), 'link_open' => SignupDocuments::open($doc),
                'pdf' => route('super-admin.signup-requests.pdf', [$r->id, $doc->id]),
            ] : null,
            'revisions' => $r->documents()->get()->map(fn ($d) => [
                'id' => $d->id, 'number' => $d->number, 'revision' => $d->revision, 'status' => $d->status, 'total' => $d->total,
                'reason' => $d->change_reason, 'issued_at' => $d->issued_at?->toIso8601String(),
                'pdf' => route('super-admin.signup-requests.pdf', [$r->id, $d->id]),
            ])->all(),
            'sends' => SignupRequestSend::where('signup_request_id', $r->id)->latest('id')->limit(10)->get(['status', 'phone', 'error', 'created_at'])->all(),
        ];
    }

    /**
     * ما يُخصَّص: القدراتُ التي لها حارسٌ فعليّ فقط، وحدودُ الاشتراك، والإضافاتُ المدفوعة.
     *
     * @return array<string, mixed>
     */
    private function catalog(): array
    {
        return [
            'features' => collect(Agreement::customizable())->map(fn ($k) => [
                'key' => $k,
                'label' => __(PlanFeatures::CAPABILITIES[$k]['label'] ?? Catalog::CAPABILITIES[$k] ?? $k),
                'hint' => isset(PlanFeatures::CAPABILITIES[$k]) ? __(PlanFeatures::CAPABILITIES[$k]['hint']) : null,
                'enterprise' => in_array($k, PlanFeatures::ENTERPRISE, true),
            ])->values()->all(),
            'limits' => collect(Agreement::LIMIT_KEYS)->map(fn ($k) => ['key' => $k, 'label' => __(['branches' => 'الفروع', 'employees' => 'المستخدمون', 'products' => 'المنتجات'][$k])])->all(),
            'addons' => SubscriptionAddon::where('for_sale', true)->orderBy('sort')->get()
                ->map(fn ($a) => [
                    'id' => $a->id, 'name' => $a->name, 'capability' => $a->capability, 'pricing' => $a->pricing,
                    'counted' => Catalog::counted($a->unit),
                    'prices' => $a->pricing === Catalog::PAID ? ['monthly' => Catalog::unitPrice($a, 'monthly'), 'semiannual' => Catalog::unitPrice($a, 'semiannual'), 'yearly' => Catalog::unitPrice($a, 'yearly')] : null,
                ])->all(),
        ];
    }
}
