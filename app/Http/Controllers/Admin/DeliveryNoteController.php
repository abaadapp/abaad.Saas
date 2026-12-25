<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CustomerInvoice;
use App\Models\DeliveryNote;
use App\Support\Activity;
use App\Support\Demo;
use App\Support\DocumentPaper;
use App\Support\DocumentRenderer;
use App\Support\InvoiceDeliveries;
use App\Support\Pagination;
use App\Support\Refusal;
use App\Support\Search;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

/**
 * مذكّراتُ التسليم من فواتير العملاء — والمنطقُ في `InvoiceDeliveries`.
 */
class DeliveryNoteController extends Controller
{
    private function bid(): int
    {
        return (int) (auth()->user()->business_id ?? Demo::bid());
    }

    private function find(int|string $id): DeliveryNote
    {
        return DeliveryNote::where('business_id', $this->bid())->whereNotNull('customer_invoice_id')
            ->whereKey((int) $id)->firstOrFail();
    }

    public function index(Request $request): Response
    {
        $bid = $this->bid();

        $page = DeliveryNote::where('business_id', $bid)->whereNotNull('customer_invoice_id')
            ->with('invoice:id,number,customer_name', 'project:id,name', 'customer:id,name')
            ->withSum('items', 'quantity')
            // رقمُ المذكّرة، أو رقمُ فاتورتها واسمُ عميلها — بالقاعدة الواحدة
            ->tap(fn ($q) => Search::match($q, ['number'], Search::term($request),
                fn ($w, string $word) => $w->orWhereHas('invoice', fn ($i) => Search::any($i, ['number', 'customer_name'], $word))))
            ->orderByDesc('id')->paginate(20)->withQueryString();

        return Inertia::render('Admin/DeliveryNotes/Index', [
            'notes' => collect($page->items())->map(fn (DeliveryNote $n) => [
                'id' => $n->id,
                'number' => $n->number,
                'status' => $n->status,
                'delivered_at' => optional($n->delivered_at)->format('Y-m-d'),
                'customer' => $n->customer?->name ?? $n->invoice?->customer_name ?? '—',
                'invoice' => $n->invoice ? ['id' => $n->invoice->id, 'number' => $n->invoice->number] : null,
                'project' => $n->project ? ['id' => $n->project->id, 'name' => $n->project->name] : null,
                'recipient' => $n->recipient,
                'driver' => $n->driver,
                'quantity' => round((float) $n->items_sum_quantity, 3),
            ])->all(),
            'pagination' => Pagination::meta($page),
            'filters' => $request->only('q'),
        ]);
    }

    public function store(Request $request, int|string $invoice)
    {
        $invoice = CustomerInvoice::where('business_id', $this->bid())->whereKey((int) $invoice)->with('items')->firstOrFail();

        $data = $request->validate([
            'quantities' => ['required', 'array'],
            'quantities.*' => ['nullable', 'numeric', 'min:0'],
            'delivered_at' => ['nullable', 'date'],
            'recipient' => ['nullable', 'string', 'max:255'],
            'driver' => ['nullable', 'string', 'max:255'],
            'address' => ['nullable', 'string', 'max:1000'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        try {
            $note = InvoiceDeliveries::create($invoice, $data['quantities'], $data, auth()->id(), auth()->user()?->name);
        } catch (RuntimeException $e) {
            return back()->withErrors(['quantities' => Refusal::message($e)]);
        }

        return back()->with('toast', ['msg' => __('كُتبت مذكّرة التسليم :n', ['n' => $note->number]), 'type' => 'success']);
    }

    public function cancel(int|string $id)
    {
        InvoiceDeliveries::cancel($this->find($id), auth()->id(), auth()->user()?->name);

        return back()->with('toast', ['msg' => __('أُلغيت مذكّرة التسليم وعادت البضاعة إلى المخزن'), 'type' => 'success']);
    }

    public function pdf(int|string $id)
    {
        $bid = $this->bid();
        $note = $this->find($id)->load('items', 'invoice', 'project', 'branch', 'customer');

        Activity::log('report', 'طبع مذكّرة التسليم: '.$note->number, ['subject_id' => $note->id, 'subject_type' => 'delivery_note']);

        return DocumentRenderer::pdf(
            DocumentRenderer::generic($bid, 'delivery', DocumentPaper::forInvoiceDelivery($note), ['show_prices' => false]),
            'delivery-note-'.$note->number,
            __('مذكرة تسليم').' '.$note->number,
        );
    }
}
