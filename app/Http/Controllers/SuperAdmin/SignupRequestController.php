<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Models\PlatformAttachment;
use App\Models\SignupRequest;
use App\Models\SignupRequestDocument;
use App\Models\SignupRequestSend;
use App\Models\SubscriptionAddon;
use App\Support\Addons\Catalog;
use App\Support\Agreements\Agreement;
use App\Support\Demo;
use App\Support\PlanFeatures;
use App\Support\Platform\SubscriptionFile;
use App\Support\Search;
use App\Support\Signup\SignupDocuments;
use App\Support\Signup\SignupFile;
use App\Support\Signup\SignupQuote;
use App\Support\Signup\SignupQuoteWhatsApp;
use App\Support\Signup\SignupRequests;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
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

        if (($search = Search::term($request)) !== '') {
            $like = Search::like();
            $digits = preg_replace('/\D+/', '', $search);
            $q->where(fn ($w) => $w->where('company_name', $like, "%{$search}%")->orWhere('owner_name', $like, "%{$search}%")
                ->when($digits !== '', fn ($p) => $p->orWhere('phone', $like, '%'.$digits.'%')));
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
            // العملةُ التي تُعرض بها المبالغ — الصفحةُ تقرؤها من خصائصها، وبدونها تنهار أوّلَ ما تطبع سعرًا
            'currency' => Demo::displayCurrency(),
            'requests' => $rows,
            'filters' => $request->only(['q', 'status', 'payment_status', 'document_status', 'approval_status', 'sort', 'dir']),
            'statuses' => SignupRequests::STATUSES,
        ]);
    }

    public function wizard(Request $request, ?int $id = null): Response
    {
        $signup = $id ? SignupRequest::findOrFail($id) : null;
        $page = app(PageController::class);
        $options = $page->businessOptions();

        return Inertia::render('Platform/SignupRequests/Wizard', [
            // القطاعُ المحدَّد سلفًا لطلبٍ جديد — من صفحة القطاع (`?sector=`)، ولا يُقرأ إلّا إن كان بين النشطة
            'sectorId' => $signup ? null : (collect($options['sectors'])->firstWhere('id', (int) $request->query('sector'))['id'] ?? null),
            // العملةُ التي تُعرض بها المبالغ — الصفحةُ تقرؤها من خصائصها، وبدونها تنهار أوّلَ ما تطبع سعرًا
            'currency' => Demo::displayCurrency(),
            'options' => $options,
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
            'accept_overpayment' => ['nullable', 'boolean'],
        ]);

        return $this->guard(fn () => $this->detail(SignupRequests::recordPayment(
            SignupRequest::findOrFail($id), (float) $data['amount'], $data['method'], $data['reference'] ?? null, $request->user(),
            (bool) ($data['accept_overpayment'] ?? false),
        )));
    }

    public function cancel(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['reason' => ['required', 'string', 'min:3', 'max:255']]);

        return $this->guard(fn () => $this->detail(SignupRequests::cancel(SignupRequest::findOrFail($id), $data['reason'], $request->user())));
    }

    /** تسويةُ المبلغ المستحقّ الردّ — زائدٌ عن السداد أو سدادُ طلبٍ أُلغي */
    public function settle(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'method' => ['required', 'string', 'max:40'],
            'reference' => ['nullable', 'string', 'max:80'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        return $this->guard(fn () => $this->detail(SignupRequests::settle(
            SignupRequest::findOrFail($id), $data['method'], $data['reference'] ?? null, $data['note'] ?? null, $request->user()
        )));
    }

    /** يعيد أرشفةَ ملفّ وثيقةٍ فشلت أرشفتُه */
    public function archive(int $id, int $docId): JsonResponse
    {
        return $this->guard(function () use ($id, $docId) {
            $doc = SignupRequestDocument::where('signup_request_id', $id)->findOrFail($docId);
            $doc = SignupDocuments::archive($doc);
            if ($doc->pdf_status !== SignupDocuments::PDF_ARCHIVED) {
                throw new DomainException(__('تعذّرت الأرشفة: :e', ['e' => $doc->pdf_error ?: '—']));
            }

            return $this->detail(SignupRequest::findOrFail($id));
        });
    }

    public function send(Request $request, int $id): JsonResponse
    {
        return $this->guard(function () use ($request, $id) {
            $signup = SignupRequest::findOrFail($id);
            $doc = $request->filled('document_id')
                ? SignupRequestDocument::where('signup_request_id', $id)->findOrFail((int) $request->input('document_id'))
                : $signup->currentDocument();
            if (! $doc) {
                throw new DomainException(__('أصدر الوثيقة أوّلًا.'));
            }
            // «الفاتورة والاتفاقية معًا» صفّان: لكلّ ملفٍّ حالُه الحقيقيّة عند Meta
            $kinds = array_values(array_unique(array_filter((array) $request->input('kinds', [$request->input('kind', SignupQuoteWhatsApp::LINK)]), 'is_string')));
            $kinds = array_slice($kinds ?: [SignupQuoteWhatsApp::LINK], 0, 3);
            $results = [];
            foreach ($kinds as $kind) {
                $out = SignupQuoteWhatsApp::send($doc, $request->user(), (string) $request->input('language', 'ar'), $kind);
                $results[] = ['kind' => $out['send']->kind, 'state' => $out['state'], 'message' => $out['message'], 'manual_url' => $out['manual_url']];
            }

            return ['send' => ['state' => $results[0]['state'], 'message' => $results[0]['message'], 'manual_url' => $results[0]['manual_url']], 'sends_made' => $results] + $this->detail($signup->fresh());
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

    /**
     * ملفُّ الوثيقة (PDF) — **الأصلُ المؤرشف** إن وُجد وسلمت بصمتُه.
     *
     * وما لم يُؤرشف تُحاوَل أرشفتُه الآن؛ فإن تعذّرت رُسم من لقطته وقيل في ترويسة الردّ إنّه
     * «مُعاد رسمُه» لا أصلٌ مؤرشف — لا يُقدَّم ما رُسم اليوم على أنّه ما صدر يومَها.
     */
    public function pdf(Request $request, int $id, int $docId)
    {
        $doc = SignupRequestDocument::where('signup_request_id', $id)->findOrFail($docId);

        return self::servePdf($doc, $request->boolean('download'));
    }

    public static function servePdf(SignupRequestDocument $doc, bool $download = false)
    {
        $bytes = SignupDocuments::archived($doc);
        $origin = 'archived';
        if ($bytes === null) {
            $doc = SignupDocuments::archive($doc);
            $bytes = SignupDocuments::archived($doc);
        }
        if ($bytes === null) {
            $bytes = (string) SignupDocuments::render($doc)->getContent();
            $origin = 'regenerated';
        }

        return response($bytes, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => ($download ? 'attachment' : 'inline').'; filename="'.$doc->number.'.pdf"',
            'X-Document-Origin' => $origin,
            'Cache-Control' => 'private, no-store',
        ]);
    }

    /** مرفقٌ على طلب التسجيل قبل أن توجد الشركة — ينتقل إلى ملفّها عند الإنشاء */
    public function attach(Request $request, int $id): JsonResponse
    {
        $signup = SignupRequest::findOrFail($id);
        PlatformAttachmentController::store($request, null, $signup);

        return response()->json($this->detail($signup->fresh()));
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
            // مبلغٌ مستحقُّ الردّ (زائدٌ أو سدادُ طلبٍ أُلغي) يظهر في القائمة حتى يُسوّى
            'settlement_status' => $r->settlement_status, 'settlement_amount' => $r->settlement_amount !== null ? (float) $r->settlement_amount : null,
        ];
    }

    /** مساراتُ الوثيقة لمدير المنصّة */
    public static function routes(): callable
    {
        return fn (SignupRequestDocument $d) => [
            'pdf' => route('super-admin.signup-requests.pdf', [$d->signup_request_id, $d->id]),
            'send' => route('super-admin.signup-requests.send', $d->signup_request_id),
            'archive' => route('super-admin.signup-requests.archive', [$d->signup_request_id, $d->id]),
            'edit' => route('super-admin.signup-requests.edit', $d->signup_request_id),
        ];
    }

    /** الطلبُ كاملًا للمعالج — بلا رمزٍ خام ولا كلمةِ مرور */
    private function detail(SignupRequest $r): array
    {
        $file = SignupFile::request($r, self::routes());
        $doc = collect($file['documents'])->firstWhere('is_current', true);

        return $file + [
            'payload' => $r->payload ?? new \stdClass,
            'paid_amount' => $r->paid_amount,
            'document' => $doc,
            'revisions' => $file['documents'],
            'sends' => SignupRequestSend::where('signup_request_id', $r->id)->latest('id')->limit(10)->get(['kind', 'status', 'phone', 'error', 'created_at'])->all(),
            'phone_matches' => SignupRequests::phoneMatches($r),
            'attachments' => SignupFile::attachments(PlatformAttachment::where('signup_request_id', $r->id)),
            'send_ready' => $doc ? [
                'link' => SignupQuoteWhatsApp::unavailable(SignupRequestDocument::find($doc['id']), $r->phone, $doc['url'], 'ar', SignupQuoteWhatsApp::LINK),
                'pdf' => SignupQuoteWhatsApp::unavailable(SignupRequestDocument::find($doc['id']), $r->phone, $doc['url'], 'ar', SignupQuoteWhatsApp::PDF),
            ] + ($r->business_id ? collect(SignupQuoteWhatsApp::AFTER_PAYMENT)->mapWithKeys(fn ($k) => [
                $k => SignupQuoteWhatsApp::unavailable(SignupRequestDocument::find($doc['id']), $r->phone, $doc['url'], 'ar', $k),
            ])->all() : []) : null,
            'subscription_file' => $r->business_id ? SubscriptionFile::summary(Business::find($r->business_id)) : null,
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
            // المعروضةُ للبيع، ومعها «حسب الطلب» غيرُ المعروضة (تكاملاتُ واتساب وإنستقرام): تدخل العرضَ بسعرٍ صريحٍ وحدَه
            'addons' => SubscriptionAddon::where(fn ($q) => $q->where('for_sale', true)->orWhere('pricing', Catalog::QUOTE))->orderBy('sort')->get()
                ->map(fn ($a) => [
                    'id' => $a->id, 'name' => $a->name, 'capability' => $a->capability, 'pricing' => $a->pricing,
                    'for_sale' => (bool) $a->for_sale, 'needs_price' => ! $a->for_sale || $a->pricing === Catalog::QUOTE,
                    'plan_ids' => $a->plans()->wherePivot('mode', Catalog::ELIGIBLE)->pluck('plans.id')->all(),
                    'included_plan_ids' => $a->plans()->wherePivot('mode', Catalog::INCLUDED)->pluck('plans.id')->all(),
                    'counted' => Catalog::counted($a->unit),
                    'prices' => $a->pricing === Catalog::PAID ? ['monthly' => Catalog::unitPrice($a, 'monthly'), 'semiannual' => Catalog::unitPrice($a, 'semiannual'), 'yearly' => Catalog::unitPrice($a, 'yearly')] : null,
                ])->all(),
        ];
    }
}
