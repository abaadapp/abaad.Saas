<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Product;
use App\Models\Project;
use App\Models\Quotation;
use App\Models\QuotationItem;
use App\Support\Activity;
use App\Support\Demo;
use App\Support\DocumentPaper;
use App\Support\DocumentRenderer;
use App\Support\Pagination;
use App\Support\Quotations;
use App\Support\Refusal;
use App\Support\Vat;
use App\Support\Search;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

/**
 * عروضُ الأسعار — شاشتُها وأفعالُها. والمنطقُ كلُّه في `Quotations`.
 *
 * وتحت قسم «الطلبات» كفواتير العملاء (`Permissions::SECTION_ALIASES`): من
 * يكتب فاتورةً لجهة يكتب لها عرضَ سعرٍ قبلها.
 */
class QuotationController extends Controller
{
    private const PER_PAGE = [20, 50, 100];

    private function bid(): int
    {
        return (int) (auth()->user()->business_id ?? Demo::bid());
    }

    private function find(int|string $id): Quotation
    {
        return Quotation::where('business_id', $this->bid())->whereKey((int) $id)->firstOrFail();
    }

    public function index(Request $request): Response
    {
        $bid = $this->bid();
        $per = in_array((int) $request->integer('per_page'), self::PER_PAGE, true) ? (int) $request->integer('per_page') : self::PER_PAGE[0];

        $q = Quotation::where('business_id', $bid)->with('customer:id,name', 'project:id,name,number');

        // والبحثُ بالقاعدة الواحدة: همزةٌ وحالةُ أحرفٍ وشكلُ رقمٍ لا تُفرّق
        Search::match($q, ['number', 'customer_name', 'subject'], Search::term($request));
        if (filled($customer = $request->query('customer_id'))) {
            $q->where('customer_id', (int) $customer);
        }
        if (filled($project = $request->query('project_id'))) {
            $q->where('project_id', (int) $project);
        }
        $state = (string) $request->query('state', '');
        if ($state === Quotation::EXPIRED) {
            $q->whereIn('status', [Quotation::DRAFT, Quotation::SENT])->whereDate('valid_until', '<', today());
        } elseif (in_array($state, [Quotation::DRAFT, Quotation::SENT], true)) {
            $q->where('status', $state)->where(fn ($w) => $w->whereNull('valid_until')->orWhereDate('valid_until', '>=', today()));
        } elseif (in_array($state, Quotation::STATUSES, true)) {
            $q->where('status', $state);
        }

        $page = $q->orderByDesc('id')->paginate($per)->withQueryString();

        $all = Quotation::where('business_id', $bid);
        $open = (clone $all)->whereIn('status', [Quotation::DRAFT, Quotation::SENT])
            ->where(fn ($w) => $w->whereNull('valid_until')->orWhereDate('valid_until', '>=', today()));
        $decided = (clone $all)->whereIn('status', [Quotation::ACCEPTED, Quotation::REJECTED, Quotation::INVOICED])->count();
        $won = (clone $all)->whereIn('status', [Quotation::ACCEPTED, Quotation::INVOICED])->count();

        return Inertia::render('Admin/Quotations/Index', [
            'quotations' => collect($page->items())->map(fn (Quotation $x) => $this->row($x))->all(),
            'pagination' => Pagination::meta($page),
            'filters' => $request->only('q', 'customer_id', 'project_id', 'state', 'per_page'),
            'states' => [Quotation::DRAFT, Quotation::SENT, Quotation::ACCEPTED, Quotation::INVOICED, Quotation::REJECTED, Quotation::EXPIRED],
            'customers' => Customer::where('business_id', $bid)->orderBy('name')->get(['id', 'name'])->all(),
            'projects' => Project::where('business_id', $bid)->orderByDesc('id')->get(['id', 'name', 'number'])->all(),
            'stats' => [
                'count' => (clone $all)->count(),
                'open_count' => (clone $open)->count(),
                'open_amount' => round((float) (clone $open)->sum('total'), 3),
                'won_amount' => round((float) (clone $all)->whereIn('status', [Quotation::ACCEPTED, Quotation::INVOICED])->sum('total'), 3),
                // ونسبةُ الفوز ممّا بُتّ فيه — العروضُ المفتوحة لم تُحسم بعد
                'win_rate' => $decided > 0 ? round($won / $decided * 100) : null,
            ],
        ]);
    }

    /** @return array<string, mixed> */
    private function row(Quotation $x): array
    {
        return [
            'id' => $x->id,
            'number' => $x->number,
            'customer' => $x->customer?->name ?? $x->customer_name ?? '—',
            'customer_id' => $x->customer_id,
            'project' => $x->project ? ['id' => $x->project->id, 'name' => $x->project->name] : null,
            'subject' => $x->subject,
            'status' => $x->status,
            'state' => $x->state(),
            'issued_at' => optional($x->issued_at)->format('Y-m-d'),
            'valid_until' => optional($x->valid_until)->format('Y-m-d'),
            'total' => (float) $x->total,
            'invoice_id' => $x->customer_invoice_id,
        ];
    }

    public function create(Request $request): Response
    {
        $bid = $this->bid();

        return Inertia::render('Admin/Quotations/Form', $this->formProps($bid, null) + [
            'preset' => [
                'customer_id' => $request->integer('customer_id') ?: null,
                'project_id' => $request->integer('project_id') ?: null,
            ],
        ]);
    }

    public function edit(int|string $id): Response
    {
        $quotation = $this->find($id)->load('items');
        abort_unless($quotation->isOpen(), 403, __('لا يُعدَّل عرض سعرٍ بُتّ فيه.'));

        return Inertia::render('Admin/Quotations/Form', $this->formProps($this->bid(), $quotation));
    }

    /** @return array<string, mixed> */
    private function formProps(int $bid, ?Quotation $quotation): array
    {
        return [
            'quotation' => $quotation ? [
                'id' => $quotation->id,
                'number' => $quotation->number,
                'customer_id' => $quotation->customer_id,
                'project_id' => $quotation->project_id,
                'issued_at' => optional($quotation->issued_at)->format('Y-m-d'),
                'valid_until' => optional($quotation->valid_until)->format('Y-m-d'),
                'attention_to' => $quotation->attention_to,
                'subject' => $quotation->subject,
                'notes' => $quotation->notes,
                'terms' => $quotation->terms,
                'items' => $quotation->items->map(fn (QuotationItem $i) => [
                    'product_id' => $i->product_id,
                    'description' => $i->description,
                    'quantity' => (float) $i->quantity,
                    'unit' => $i->unit,
                    'unit_price' => (float) $i->unit_price,
                    'discount' => (float) $i->discount,
                ])->all(),
            ] : null,
            'customers' => Customer::where('business_id', $bid)->orderBy('name')
                ->get(['id', 'name', 'contact_person'])->all(),
            'projects' => Project::where('business_id', $bid)
                ->whereNotIn('status', [Project::DONE, Project::CANCELLED])
                ->orWhere(fn ($w) => $w->where('business_id', $bid)->whereKey($quotation?->project_id ?? 0))
                ->orderByDesc('id')->get(['id', 'name', 'number', 'customer_id'])->all(),
            'products' => Product::where('business_id', $bid)->where('active', true)->orderBy('name')
                ->limit(1000)->get(['id', 'name', 'sku', 'price'])
                ->map(fn (Product $p) => ['id' => $p->id, 'name' => $p->name, 'sku' => $p->sku, 'price' => (float) $p->price])->all(),
            'vat' => ['rate' => Vat::rate($bid), 'inclusive' => Vat::inclusive($bid)],
            'validity' => Quotations::DEFAULT_VALIDITY,
            'units' => ['حبة', 'لتر', 'كغ', 'طن', 'برميل', 'جالون', 'كيس', 'كرتون', 'عبوة', 'متر'],
        ];
    }

    /** @return array{0: array<string, mixed>, 1: array<int, array<string, mixed>>} */
    private function validated(Request $request): array
    {
        $bid = $this->bid();
        $data = $request->validate([
            'customer_id' => ['required', 'integer', Rule::exists('customers', 'id')->where('business_id', $bid)],
            'project_id' => ['nullable', 'integer', Rule::exists('projects', 'id')->where('business_id', $bid)],
            'issued_at' => ['nullable', 'date'],
            'valid_until' => ['nullable', 'date', 'after_or_equal:issued_at'],
            'attention_to' => ['nullable', 'string', 'max:255'],
            'subject' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:5000'],
            'terms' => ['nullable', 'string', 'max:5000'],
            'items' => ['required', 'array', 'min:1', 'max:200'],
            'items.*.product_id' => ['nullable', 'integer'],
            'items.*.description' => ['required', 'string', 'max:255'],
            'items.*.quantity' => ['required', 'numeric', 'gt:0', 'max:9999999'],
            'items.*.unit' => ['nullable', 'string', 'max:30'],
            'items.*.unit_price' => ['required', 'numeric', 'min:0', 'max:99999999'],
            'items.*.discount' => ['nullable', 'numeric', 'min:0'],
        ], [], [
            'customer_id' => __('العميل'),
            'items' => __('البنود'),
            'valid_until' => __('صالح حتى'),
        ]);

        $lines = $data['items'];
        unset($data['items']);

        return [$data, $lines];
    }

    public function store(Request $request)
    {
        [$data, $lines] = $this->validated($request);
        $bid = $this->bid();

        try {
            $quotation = Quotations::save($bid, null, Customer::where('business_id', $bid)->findOrFail($data['customer_id']), $data, $lines, auth()->id());
        } catch (RuntimeException $e) {
            return back()->withErrors(['items' => Refusal::message($e)]);
        }

        return redirect()->route('admin.quotations.show', $quotation->id)->with('toast', [
            'msg' => __('حُفظ عرض السعر :n', ['n' => $quotation->number]), 'type' => 'success',
        ]);
    }

    public function update(Request $request, int|string $id)
    {
        $quotation = $this->find($id);
        [$data, $lines] = $this->validated($request);
        $bid = $this->bid();

        try {
            Quotations::save($bid, $quotation, Customer::where('business_id', $bid)->findOrFail($data['customer_id']), $data, $lines, auth()->id());
        } catch (RuntimeException $e) {
            return back()->withErrors(['items' => Refusal::message($e)]);
        }

        return redirect()->route('admin.quotations.show', $quotation->id)->with('toast', [
            'msg' => __('حُفظت تعديلات عرض السعر'), 'type' => 'success',
        ]);
    }

    public function show(int|string $id): Response
    {
        $quotation = $this->find($id)->load('items', 'customer', 'project', 'invoice');

        return Inertia::render('Admin/Quotations/Show', [
            'quotation' => $this->row($quotation) + [
                'attention_to' => $quotation->attention_to,
                'notes' => $quotation->notes,
                'terms' => $quotation->terms,
                'subtotal' => (float) $quotation->subtotal,
                'discount_total' => (float) $quotation->discount_total,
                'tax_total' => (float) $quotation->tax_total,
                'open' => $quotation->isOpen(),
                'decided_at' => optional($quotation->decided_at)->format('Y-m-d H:i'),
                'customer_phone' => $quotation->customer?->phone,
                'invoice' => $quotation->invoice ? [
                    'id' => $quotation->invoice->id,
                    'number' => $quotation->invoice->number,
                    'status' => $quotation->invoice->status,
                ] : null,
                'items' => $quotation->items->map(fn (QuotationItem $i) => [
                    'id' => $i->id,
                    'description' => $i->description,
                    'quantity' => (float) $i->quantity,
                    'unit' => $i->unit,
                    'unit_price' => (float) $i->unit_price,
                    'discount' => (float) $i->discount,
                    'tax_rate' => (float) $i->tax_rate,
                    'tax_amount' => (float) $i->tax_amount,
                    'line_total' => (float) $i->line_total,
                ])->all(),
            ],
        ]);
    }

    public function status(Request $request, int|string $id)
    {
        $data = $request->validate([
            'status' => ['required', Rule::in([Quotation::SENT, Quotation::ACCEPTED, Quotation::REJECTED, Quotation::DRAFT])],
        ]);

        try {
            Quotations::mark($this->find($id), $data['status']);
        } catch (RuntimeException $e) {
            return back()->withErrors(['quotation' => Refusal::message($e)]);
        }

        return back()->with('toast', ['msg' => __('عرض السعر: :s', ['s' => __($data['status'])]), 'type' => 'success']);
    }

    public function convert(int|string $id)
    {
        try {
            $invoice = Quotations::convert($this->find($id), auth()->id());
        } catch (RuntimeException $e) {
            return back()->withErrors(['quotation' => Refusal::message($e)]);
        }

        return redirect()->route('admin.customerInvoices.show', $invoice->id)->with('toast', [
            'msg' => __('كُتبت فاتورة مسودّة من عرض السعر — راجعها وأصدرها.'), 'type' => 'success',
        ]);
    }

    public function destroy(int|string $id)
    {
        try {
            Quotations::delete($this->find($id));
        } catch (RuntimeException $e) {
            return back()->withErrors(['quotation' => Refusal::message($e)]);
        }

        return redirect()->route('admin.quotations.index')->with('toast', ['msg' => __('حُذفت مسودّة عرض السعر'), 'type' => 'success']);
    }

    public function pdf(int|string $id)
    {
        $bid = $this->bid();
        $quotation = $this->find($id)->load('items', 'customer', 'project');

        Activity::log('report', 'طبع عرض السعر: '.$quotation->number, ['subject_id' => $quotation->id, 'subject_type' => 'quotation']);

        return DocumentRenderer::pdf(
            DocumentRenderer::generic($bid, 'quotation', DocumentPaper::forQuotation($quotation)),
            'quotation-'.$quotation->number,
            __('عرض سعر').' '.$quotation->number,
        );
    }
}
