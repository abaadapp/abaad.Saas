<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Models\CrmLead;
use App\Models\PlatformAttachment;
use App\Models\Sector;
use App\Models\SignupRequest;
use App\Models\SignupRequestDocument;
use App\Models\SignupRequestSend;
use App\Models\SubscriptionAddon;
use App\Support\Addons\Catalog;
use App\Support\Addons\IntegrationApps;
use App\Support\Addons\Modules;
use App\Support\Agreements\Agreement;
use App\Support\Agreements\FeatureDependencies;
use App\Support\Billing;
use App\Support\Crm;
use App\Support\Demo;
use App\Support\Lists\SelfSignupsList;
use App\Support\Pagination;
use App\Support\PlanFeatures;
use App\Support\Platform\SubscriptionFile;
use App\Support\Search;
use App\Support\Sectors;
use App\Support\Signup\SignupDocuments;
use App\Support\Signup\SignupFile;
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

    /** ما يجمعه القسم: طلباتُ المنصّة، ومن سجّل بنفسه، ومن استفسر من الموقع */
    public const TABS = ['requests', 'self', 'inquiries'];

    public function index(Request $request): Response
    {
        $tab = in_array($request->query('tab'), self::TABS, true) ? $request->query('tab') : 'requests';
        $q = SignupRequest::query()->with('plan:id,name', 'assignee:id,name');

        if (($search = Search::term($request)) !== '') {
            $like = Search::like();
            $digits = preg_replace('/\D+/', '', $search);
            $q->where(fn ($w) => $w->where('company_name', $like, "%{$search}%")->orWhere('owner_name', $like, "%{$search}%")
                ->when($digits !== '', fn ($p) => $p->orWhere('phone', $like, '%'.$digits.'%')));
        }
        foreach (['status', 'payment_status', 'document_status', 'approval_status', 'source', 'subscription_mode'] as $f) {
            if ($v = $request->query($f)) {
                $q->where($f, $v);
            }
        }
        $sort = in_array($request->query('sort'), self::SORTS, true) ? $request->query('sort') : 'updated_at';
        $q->orderBy($sort, $request->query('dir') === 'asc' ? 'asc' : 'desc')->orderByDesc('id');

        $rows = $q->paginate(20)->withQueryString()->through(fn (SignupRequest $r) => $this->row($r));

        return Inertia::render('Platform/SignupRequests/Index', [
            'tab' => $tab,
            'counts' => [
                'requests' => SignupRequest::whereNotIn('status', [SignupRequests::COMPLETED, SignupRequests::CANCELLED])->count(),
                'self' => SelfSignupsList::stats()['trialing'],
                'inquiries' => self::inquiries()->count(),
            ],
            'selfSignups' => $tab === 'self' ? $this->selfSignups($request) : null,
            'inquiries' => $tab === 'inquiries' ? $this->inquiryRows($request) : null,
            // العملةُ التي تُعرض بها المبالغ — الصفحةُ تقرؤها من خصائصها، وبدونها تنهار أوّلَ ما تطبع سعرًا
            'currency' => Demo::displayCurrency(),
            'requests' => $rows,
            'filters' => $request->only(['q', 'status', 'payment_status', 'document_status', 'approval_status', 'source', 'subscription_mode', 'sort', 'dir']),
            'statuses' => SignupRequests::STATUSES,
        ]);
    }

    /**
     * من سجّل بنفسه من صفحة التسجيل — صفوفُ الشركات نفسُها (`SelfSignupsList`)، ومعها ما ينقصها.
     *
     * النموذجُ العامّ لا يسأل عن قطاعٍ ولا باقة، ولا يُزاد عليه حقل: ما نقص يُستكمل من ملفّ الشركة هنا.
     */
    private function selfSignups(Request $request): array
    {
        $page = SelfSignupsList::query($request)->with('sector:id,name')->paginate(SelfSignupsList::PER_PAGE)->withQueryString();
        $open = SignupRequest::whereIn('converts_business_id', $page->pluck('id'))
            ->whereNotIn('status', [SignupRequests::COMPLETED, SignupRequests::CANCELLED])->pluck('id', 'converts_business_id');
        $sectors = $page->getCollection()->pluck('sector.name', 'id');

        return [
            'rows' => array_map(fn (array $r) => $r + [
                'sector' => $sectors[$r['id']] ?? null, 'conversionId' => $open[$r['id']] ?? null,
                'missing' => array_keys(array_filter(['owner' => blank($r['owner']), 'phone' => blank($r['phone']), 'type' => blank($r['type']), 'city' => blank($r['city'])])),
            ], SelfSignupsList::rows($page->getCollection())),
            'pagination' => Pagination::meta($page),
            'state' => SelfSignupsList::state($request),
        ];
    }

    /** استفساراتُ الموقع في دفتر المبيعات التي لم يُفتح لها طلبٌ ولم تصر شركة */
    private static function inquiries()
    {
        return CrmLead::where('source', Crm::SOURCE_WEBSITE)->where('status', Crm::ACTIVE)->whereNull('converted_business_id')
            ->whereNotExists(fn ($q) => $q->selectRaw('1')->from('signup_requests')->whereColumn('signup_requests.crm_lead_id', 'crm_leads.id'));
    }

    private function inquiryRows(Request $request): array
    {
        $q = self::inquiries();
        if (($s = Search::term($request)) !== '') {
            $like = Search::like();
            $q->where(fn ($w) => $w->where('name', $like, "%{$s}%")->orWhere('phone', $like, "%{$s}%")->orWhere('business_name', $like, "%{$s}%"));
        }
        $page = $q->latest('id')->paginate(20)->withQueryString();

        return [
            'rows' => $page->getCollection()->map(fn (CrmLead $l) => [
                'id' => $l->id, 'name' => $l->name, 'company' => $l->business_name, 'phone' => $l->phone, 'city' => $l->wilayat,
                'created_at' => $l->created_at?->format('Y-m-d H:i'), 'url' => route('super-admin.crm.leads.show', $l->id),
            ])->all(),
            'pagination' => Pagination::meta($page),
        ];
    }

    /** ما يُعرف عن عميلٍ محتملٍ يُملأ في طلبه — وملفُّه يُربط بالرقم عند الإصدار (`linkLead`) */
    private static function prefill(Request $request): ?array
    {
        $lead = $request->integer('lead') ? CrmLead::find($request->integer('lead')) : null;

        return $lead ? [
            'business' => array_filter(['name' => $lead->business_name, 'city' => $lead->wilayat], 'filled'),
            'owner' => array_filter(['name' => $lead->name, 'phone' => $lead->phone], 'filled'),
        ] : null;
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
            // مسارٌ يُختار قبل المعالج: تجربةٌ بثلاث خطوات أو اشتراكٌ بسبع
            'mode' => $signup ? null : (in_array($request->query('mode'), ['trial', 'paid'], true) ? $request->query('mode') : null),
            'prefill' => $signup ? null : self::prefill($request),
            'clientKey' => (string) Str::uuid(),
        ]);
    }

    /** يُنشئ مسوّدةً أو يحدّثها — ضغطتان بمفتاحٍ واحدٍ تُنتجان طلبًا واحدًا */
    public function save(Request $request, ?int $id = null): JsonResponse
    {
        $existing = $id ? SignupRequest::findOrFail($id) : null;

        return $this->guard(function () use ($request, $existing) {
            $r = SignupRequests::save((array) $request->input('payload', []), $request->user(), $existing, $request->input('client_key'),
                $request->input('source') === SignupRequests::SOURCE_CRM ? SignupRequests::SOURCE_CRM : SignupRequests::SOURCE_PLATFORM);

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

            $quote = SignupQuote::build($payload);
            $cycle = $quote['cycle'] ?? null;

            // المدّةُ كما ستكون لو فُعّل اليوم — تُعرض ولا تدخل الوثيقة: وثيقةٌ صدرت لا يغيّرها مرورُ يوم
            return ['quote' => $quote + ['period' => $quote['mode'] === 'paid' && $cycle
                ? ['starts' => now()->toDateString(), 'ends' => Billing::extend(now()->startOfDay(), $cycle)->toDateString()] : null]];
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

    /** ينفّذ ترقيةَ شركةٍ قائمة — بلا اسم مستخدمٍ ولا كلمة مرور: الحسابُ حسابُها */
    public function convert(Request $request, int $id): JsonResponse
    {
        return $this->guard(function () use ($request, $id) {
            $out = SignupRequests::convert(SignupRequest::findOrFail($id), $request->user());

            return [
                'business_id' => $out['business']->id, 'invoice' => $out['invoice']?->number,
                'redirect' => route('super-admin.businesses.show', $out['business']->id),
            ];
        });
    }

    /** شعارُ الشركة في المسوّدة — يُحفظ خاصًّا مع الطلب ويُنقل إلى الشركة يومَ تُنشأ */
    public function logo(Request $request, int $id): JsonResponse
    {
        $signup = SignupRequest::findOrFail($id);
        abort_if(in_array($signup->status, [SignupRequests::COMPLETED, SignupRequests::CANCELLED], true), 422);
        $data = $request->validate(['file' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096']], [], ['file' => __('الشعار')]);

        $file = $data['file'];
        $path = $file->storeAs('platform-attachments/r'.$signup->id, Str::random(40).'.'.$file->extension(), 'local');
        PlatformAttachment::where('signup_request_id', $signup->id)->where('kind', SignupRequests::LOGO)->get()->each(function (PlatformAttachment $old) {
            Storage::disk('local')->delete($old->path);
            $old->delete();
        });
        PlatformAttachment::create([
            'signup_request_id' => $signup->id, 'name' => mb_substr($file->getClientOriginalName(), 0, 190), 'path' => $path,
            'mime' => $file->getMimeType(), 'size' => $file->getSize(), 'kind' => SignupRequests::LOGO,
            'uploaded_by' => $request->user()->id, 'uploaded_by_name' => $request->user()->name,
        ]);

        return response()->json($this->detail($signup->fresh()));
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
            'email' => $r->email, 'mode' => $r->subscription_mode, 'cycle' => $r->cycle, 'source' => $r->source, 'created_at' => $r->created_at?->toIso8601String(),
            'type' => $r->payload['business']['type'] ?? null,
            'sectors' => array_values(array_intersect_key($this->sectorNames(), array_flip(Sectors::chosen((array) ($r->payload['business'] ?? []))))),
            'wanted' => array_values(array_intersect_key($this->addonNames(), array_flip([
                ...array_map('intval', array_column((array) ($r->payload['addons'] ?? []), 'addon_id')), ...array_map('intval', (array) ($r->payload['interests']['addons'] ?? [])),
            ]))),
            'converts_business_id' => $r->converts_business_id,
            'assignee' => $r->assignee?->name, 'updated_at' => $r->updated_at?->toIso8601String(), 'business_id' => $r->business_id,
            // مبلغٌ مستحقُّ الردّ (زائدٌ أو سدادُ طلبٍ أُلغي) يظهر في القائمة حتى يُسوّى
            'settlement_status' => $r->settlement_status, 'settlement_amount' => $r->settlement_amount !== null ? (float) $r->settlement_amount : null,
        ];
    }

    private ?array $sectorNames = null;

    private ?array $addonNames = null;

    private function sectorNames(): array
    {
        return $this->sectorNames ??= Sector::pluck('name', 'id')->all();
    }

    private function addonNames(): array
    {
        return $this->addonNames ??= SubscriptionAddon::pluck('name', 'id')->all();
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
            'logo' => ($logo = PlatformAttachment::where('signup_request_id', $r->id)->where('kind', SignupRequests::LOGO)->latest('id')->first()) ? route('super-admin.platform-attachments.show', $logo->id) : null,
            'converts' => $r->converts_business_id ? ['id' => $r->converts_business_id, 'name' => Business::whereKey($r->converts_business_id)->value('name')] : null,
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
            ] + FeatureDependencies::describe($k))->values()->all(),
            // أقسامُ النظام المشمولة في كلّ باقة — يُغلق منها لهذه الشركة ما لا تحتاجه؛ وما لا يُغلق يُعرض اسمًا
            'modules' => collect(Modules::MODULES)->map(fn ($m, $k) => ['key' => $k, 'label' => __($m['label']), 'hint' => __($m['hint'])] + FeatureDependencies::describe($k))->values()->all(),
            'core' => array_map(fn ($l) => __($l), Modules::CORE),
            'limits' => collect(Agreement::LIMIT_KEYS)->map(fn ($k) => ['key' => $k, 'label' => __(['branches' => 'الفروع', 'employees' => 'المستخدمون', 'products' => 'المنتجات'][$k])])->all(),
            // المعروضةُ للبيع، ومعها «حسب الطلب» غيرُ المعروضة (تكاملاتُ واتساب وإنستقرام): تدخل العرضَ بسعرٍ صريحٍ وحدَه
            'addons' => SubscriptionAddon::with(['plans:id', 'sectors:id'])->where(fn ($q) => $q->where('for_sale', true)->orWhere('pricing', Catalog::QUOTE)->orWhere('kind', Catalog::KIND_INTEGRATION))->orderBy('sort')->get()
                // الإضافةُ القديمةُ التي تفتح تطبيقَي واتساب معًا ليست للشركة الجديدة (`AddonOrders::offeredTo`)
                ->reject(fn ($a) => $a->capability === Catalog::OWN_NUMBER)->values()
                ->map(fn ($a) => [
                    'id' => $a->id, 'name' => $a->name, 'capability' => $a->capability, 'pricing' => $a->pricing,
                    'for_sale' => (bool) $a->for_sale, 'needs_price' => ! $a->for_sale || $a->pricing === Catalog::QUOTE,
                    'kind' => $a->kind, 'technical' => IntegrationApps::technical($a), 'sellable' => IntegrationApps::sellable($a),
                    'app_status' => $a->app_status, 'sector_ids' => $a->sectors->pluck('id')->all(),
                    'setup_fee' => $a->setup_fee !== null ? (float) $a->setup_fee : null, 'description' => Catalog::describe($a, app()->getLocale() === 'en'),
                    'plan_ids' => $a->plans->where('pivot.mode', Catalog::ELIGIBLE)->pluck('id')->values()->all(),
                    'included_plan_ids' => $a->plans->where('pivot.mode', Catalog::INCLUDED)->pluck('id')->values()->all(),
                    'counted' => Catalog::counted($a->unit),
                    'prices' => $a->pricing === Catalog::PAID ? Catalog::prices($a) : null,
                ])->all(),
        ];
    }
}
