<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\DeliveryNote;
use App\Models\Project;
use App\Models\Quotation;
use App\Support\Demo;
use App\Support\InvoiceDeliveries;
use App\Support\Projects;
use App\Support\Refusal;
use App\Support\Search;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

/**
 * المشاريع — قائمتُها وصفحةُ كلٍّ منها. والأرقامُ من أوراقها (`Projects::summary`).
 */
class ProjectController extends Controller
{
    private function bid(): int
    {
        return (int) (auth()->user()->business_id ?? Demo::bid());
    }

    private function find(int|string $id): Project
    {
        return Project::where('business_id', $this->bid())->whereKey((int) $id)->firstOrFail();
    }

    public function index(Request $request): Response
    {
        $bid = $this->bid();
        $status = (string) $request->query('status', '');

        $projects = Project::where('business_id', $bid)->with('customer:id,name')
            ->when(in_array($status, Project::STATUSES, true), fn ($q) => $q->where('status', $status))
            // والبحثُ بالقاعدة الواحدة: همزةٌ وحالةُ أحرفٍ وشكلُ رقمٍ لا تُفرّق
            ->tap(fn ($q) => Search::match($q, ['name', 'number'], Search::term($request)))
            ->orderByDesc('id')->limit(500)->get();

        $rows = $projects->map(fn (Project $p) => $this->row($p) + ['summary' => Projects::summary($p)])->all();

        return Inertia::render('Admin/Projects/Index', [
            'projects' => $rows,
            'filters' => $request->only('status', 'q'),
            'statuses' => Project::STATUSES,
            'kinds' => Projects::KINDS,
            'customers' => Customer::where('business_id', $bid)->orderBy('name')->get(['id', 'name'])->all(),
            'counts' => Project::where('business_id', $bid)->selectRaw('status, count(*) as n')->groupBy('status')->pluck('n', 'status'),
        ]);
    }

    /** @return array<string, mixed> */
    private function row(Project $p): array
    {
        return [
            'id' => $p->id,
            'number' => $p->number,
            'name' => $p->name,
            'kind' => $p->kind,
            'status' => $p->status,
            'customer' => $p->customer ? ['id' => $p->customer->id, 'name' => $p->customer->name] : null,
            'customer_id' => $p->customer_id,
            'location' => $p->location,
            'starts_at' => optional($p->starts_at)->format('Y-m-d'),
            'ends_at' => optional($p->ends_at)->format('Y-m-d'),
            'budget' => $p->budget !== null ? (float) $p->budget : null,
            'notes' => $p->notes,
        ];
    }

    /** @return array<string, mixed> */
    private function validated(Request $request): array
    {
        $bid = $this->bid();

        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'customer_id' => ['nullable', 'integer', Rule::exists('customers', 'id')->where('business_id', $bid)],
            'kind' => ['nullable', 'string', 'max:60'],
            'status' => ['nullable', Rule::in(Project::STATUSES)],
            'location' => ['nullable', 'string', 'max:255'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'budget' => ['nullable', 'numeric', 'min:0', 'max:999999999'],
            'notes' => ['nullable', 'string', 'max:5000'],
        ], [], ['name' => __('اسم المشروع'), 'ends_at' => __('تاريخ الانتهاء')]);
    }

    public function store(Request $request)
    {
        try {
            $project = Projects::save($this->bid(), null, $this->validated($request), auth()->id());
        } catch (RuntimeException $e) {
            return back()->withErrors(['name' => Refusal::message($e)]);
        }

        return redirect()->route('admin.projects.show', $project->id)->with('toast', [
            'msg' => __('أُنشئ المشروع :n', ['n' => $project->number]), 'type' => 'success',
        ]);
    }

    public function update(Request $request, int|string $id)
    {
        try {
            Projects::save($this->bid(), $this->find($id), $this->validated($request), auth()->id());
        } catch (RuntimeException $e) {
            return back()->withErrors(['name' => Refusal::message($e)]);
        }

        return back()->with('toast', ['msg' => __('حُفظ المشروع'), 'type' => 'success']);
    }

    public function destroy(int|string $id)
    {
        try {
            Projects::delete($this->find($id));
        } catch (RuntimeException $e) {
            return back()->withErrors(['project' => Refusal::message($e)]);
        }

        return redirect()->route('admin.projects.index')->with('toast', ['msg' => __('حُذف المشروع'), 'type' => 'success']);
    }

    public function show(int|string $id): Response
    {
        $bid = $this->bid();
        $project = $this->find($id)->load('customer');

        $invoices = CustomerInvoice::where('business_id', $bid)->where('project_id', $project->id)
            ->orderByDesc('id')->get();

        return Inertia::render('Admin/Projects/Show', [
            'project' => $this->row($project),
            'summary' => Projects::summary($project),
            'statuses' => Project::STATUSES,
            'kinds' => Projects::KINDS,
            'customers' => Customer::where('business_id', $bid)->orderBy('name')->get(['id', 'name'])->all(),
            'quotations' => Quotation::where('business_id', $bid)->where('project_id', $project->id)
                ->orderByDesc('id')->get()->map(fn (Quotation $q) => [
                    'id' => $q->id, 'number' => $q->number, 'subject' => $q->subject,
                    'issued_at' => optional($q->issued_at)->format('Y-m-d'),
                    'state' => $q->state(), 'total' => (float) $q->total,
                ])->all(),
            'invoices' => $invoices->map(fn (CustomerInvoice $i) => [
                'id' => $i->id, 'number' => $i->number, 'status' => $i->status,
                'state' => $i->paymentState(),
                'issued_at' => optional($i->issued_at)->format('Y-m-d'),
                'total' => (float) $i->total, 'paid' => $i->paidTotal(), 'outstanding' => $i->outstanding(),
            ])->all(),
            'deliveries' => DeliveryNote::where('business_id', $bid)->where('project_id', $project->id)
                ->with('invoice:id,number')->withCount('items')->orderByDesc('id')->get()
                ->map(fn (DeliveryNote $n) => [
                    'id' => $n->id, 'number' => $n->number, 'status' => $n->status,
                    'delivered_at' => optional($n->delivered_at)->format('Y-m-d'),
                    'invoice' => $n->invoice?->number, 'items_count' => $n->items_count,
                    'cancelled' => $n->status === InvoiceDeliveries::CANCELLED,
                ])->all(),
            // فواتيرُ العميل الصادرة بلا مشروع — تُربط به من هنا
            'attachable' => $project->customer_id
                ? CustomerInvoice::where('business_id', $bid)->where('customer_id', $project->customer_id)
                    ->whereNull('project_id')->where('status', '!=', CustomerInvoice::CANCELLED)
                    ->orderByDesc('id')->limit(100)->get(['id', 'number', 'total', 'status'])
                    ->map(fn ($i) => ['id' => $i->id, 'label' => ($i->number ?? __('مسودة').' #'.$i->id).' — '.$i->total])->all()
                : [],
        ]);
    }

    /** يربط فاتورةً بالمشروع أو يفكّها (`invoice_id` مع `detach`) */
    public function attachInvoice(Request $request, int|string $id)
    {
        $project = $this->find($id);
        $data = $request->validate([
            'invoice_id' => ['required', 'integer'],
            'detach' => ['nullable', 'boolean'],
        ]);
        $invoice = CustomerInvoice::where('business_id', $this->bid())->whereKey($data['invoice_id'])->firstOrFail();

        try {
            if ($request->boolean('detach')) {
                abort_unless((int) $invoice->project_id === (int) $project->id, 404);
                Projects::attachInvoice($invoice, null);
            } else {
                Projects::attachInvoice($invoice, $project);
            }
        } catch (RuntimeException $e) {
            return back()->withErrors(['invoice_id' => Refusal::message($e)]);
        }

        return back()->with('toast', ['msg' => __('حُدّثت فواتير المشروع'), 'type' => 'success']);
    }
}
