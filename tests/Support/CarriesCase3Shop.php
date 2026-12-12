<?php

namespace Tests\Support;

use App\Models\Boutique;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\BoutiqueAmountCap;
use App\Support\CustomerInvoices;
use App\Support\DocumentPaper;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use App\Support\Profitability;
use App\Support\Receivables;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * متجرٌ وأدواتٌ مشتركةٌ لاختبارات الحالة ٣ (خصمٌ أو تصحيحٌ على البنود العاديّة لطلبٍ فيه قطعةُ بوتيك):
 * بيعٌ من الصندوق، فاتورةٌ، إشعارٌ من الشاشة، إلغاء، ولقطةٌ كاملةٌ من الدفتر والمستندات.
 */
trait CarriesCase3Shop
{
    private Business $shop;

    private Branch $branch;

    private User $owner;

    private Customer $hotel;

    private Boutique $lama;

    private Product $bag;

    private Product $rose;

    private int $n = 0;

    /** المعالجة (ب) مشغّلةٌ في هذه الاختبارات (الإتاحةُ بسجلٍّ بديل) — إلّا ما يثبت حالةَ الإطفاء فيمرّر `$scoped = false` */
    protected function case3Shop(string $name = 'متجر الحالة ٣', bool $scoped = true): void
    {
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');

        $this->shop = Business::create(['name' => $name, 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true, 'boutique_components_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'c3-'.uniqid().'@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'phone' => '92111171', 'language' => 'ar', 'allow_credit_sales' => true]);
        if ($scoped) {
            $this->c3PolicyOn();
        }
        $this->actingAs($this->owner);

        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->bag = $this->c3Product('حقيبة لمى', 80, $this->lama->id);
        $this->rose = $this->c3Product('ورد', 10);
    }

    protected function c3PolicyOn(): void
    {
        $registry = AccountingPolicies::registry();
        $registry[BoutiqueAmountCap::POLICY]['available'] = true;
        AccountingPolicies::fake($registry);
        DB::table('settings')->where('business_id', $this->shop->id)->where('key', AccountingPolicies::PREFIX.BoutiqueAmountCap::POLICY)->delete();
        DB::table('settings')->insert([
            'business_id' => $this->shop->id, 'key' => AccountingPolicies::PREFIX.BoutiqueAmountCap::POLICY,
            'value' => now()->subMinute()->startOfSecond()->format('Y-m-d\TH:i:sP'), 'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    protected function tearDownCarriesCase3Shop(): void
    {
        AccountingPolicies::fake(null);
    }

    protected function c3Product(string $name, float $price, ?int $boutique = null): Product
    {
        $p = Product::create([
            'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 1,
            'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique,
        ]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $p->id, 'quantity' => 50]);

        return $p;
    }

    /** بيعٌ آجلٌ من الصندوق بلا فاتورة */
    protected function c3Sale(array $lines, ?Customer $customer = null, array $extra = []): Order
    {
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => array_map(fn ($l) => ['id' => $l[0]->id, 'name' => $l[0]->name, 'qty' => $l[1], 'price' => (float) $l[0]->price], $lines),
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => ($customer ?? $this->hotel)->id, 'client_uuid' => uniqid('c3', true),
        ] + $extra)->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    protected function c3Billed(array $lines): CustomerInvoice
    {
        $order = $this->c3Sale($lines);

        return CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();
    }

    /** إشعارٌ من شاشته — يُرجع أخطاءه */
    protected function c3Door(CustomerInvoice $invoice, array $form): array
    {
        session()->forget('errors');
        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', $form + ['reason' => 'سبب', 'token' => 'c3-'.(++$this->n).uniqid()] + (isset($form['amount']) ? ['tax_amount' => 0] : []));
        $errors = session('errors');

        return match (true) {
            $errors === null => [],
            is_array($errors) => collect($errors)->flatten()->filter(fn ($v) => $v !== ':message')->values()->all(),
            default => collect($errors->getBag('default')->toArray())->flatten()->all(),
        };
    }

    protected function c3Cancel(Order $order, bool|array|null $returned = null, ?array $lines = null): ?string
    {
        try {
            OrderCorrection::cancel($order->fresh(), 'ألغت الشركة الطلب', $returned, $lines);
        } catch (RuntimeException $e) {
            return $e->getMessage();
        }

        return null;
    }

    protected function c3Book(string $key): float
    {
        return round(Ledger::balance((int) $this->shop->id, $key), 3);
    }

    /**
     * لقطةٌ كاملة: الدفتر بالحساب، وكلُّ قيدٍ بسطوره، والإشعاراتُ وقيودُها، والفاتورة، والعميل، والتقرير، والمخزون وحالُ القطع.
     *
     * @return array<string, mixed>
     */
    protected function c3Snap(CustomerInvoice $invoice, ?Order $order = null): array
    {
        $bid = (int) $this->shop->id;
        $accounts = DB::table('journal_lines as l')->join('journal_entries as e', 'e.id', '=', 'l.journal_entry_id')->join('accounts as a', 'a.id', '=', 'l.account_id')
            ->where('e.business_id', $bid)->groupBy('a.code', 'a.name', 'a.system_key')->orderBy('a.code')
            ->selectRaw('a.code, a.name, a.system_key, sum(l.debit) as debit, sum(l.credit) as credit')->get()
            ->mapWithKeys(fn ($r) => [$r->code => ['name' => $r->name, 'key' => $r->system_key, 'debit' => round((float) $r->debit, 3), 'credit' => round((float) $r->credit, 3), 'net' => round((float) $r->debit - (float) $r->credit, 3)]])->all();

        $entries = JournalEntry::where('business_id', $bid)->orderBy('id')->with('lines.account')->get()->map(fn (JournalEntry $e) => [
            'id' => $e->id, 'source' => $e->source, 'description' => $e->description, 'for' => class_basename((string) $e->sourceable_type).'#'.$e->sourceable_id,
            'reversed' => $e->reversed_at !== null, 'reverses' => $e->reverses_id, 'date' => (string) $e->entry_date,
            'lines' => $e->lines->map(fn ($l) => ['code' => $l->account->code, 'debit' => round((float) $l->debit, 3), 'credit' => round((float) $l->credit, 3), 'memo' => $l->memo])->all(),
        ])->all();

        $notes = CustomerCreditNote::where('business_id', $bid)->orderBy('id')->get()->map(function (CustomerCreditNote $note) use ($entries) {
            $mine = collect($entries)->filter(fn ($e) => $e['for'] === 'CustomerCreditNote#'.$note->id);

            return [
                'number' => $note->number, 'source' => $note->source, 'basis' => $note->basis, 'printed' => round((float) $note->amount, 3), 'tax' => round((float) $note->tax_amount, 3),
                'named_order' => DB::table('customer_credit_note_orders')->where('customer_credit_note_id', $note->id)->value('order_id'),
                'entries' => $mine->map(fn ($e) => '#'.$e['id'].($e['reversed'] ? ' (reversed)' : ($e['reverses'] ? ' (reversal)' : ' (live)')))->values()->all(),
                'live_effect_on_receivable' => round($mine->filter(fn ($e) => ! $e['reversed'])->sum(fn ($e) => collect($e['lines'])->where('code', '1300')->sum(fn ($l) => $l['debit'] - $l['credit'])), 3),
            ];
        })->all();

        $inv = $invoice->fresh();
        $p = Profitability::summary($bid, null);

        return [
            'accounts' => $accounts, 'entries' => $entries, 'notes' => $notes,
            'invoice' => ['status' => $inv->status, 'total' => round((float) $inv->total, 3), 'effective_total' => round($inv->effectiveTotal(), 3), 'paid' => round($inv->paidTotal(), 3), 'outstanding' => round($inv->outstanding(), 3), 'amount_left' => round($inv->amountLeft(), 3)],
            'customer_receivable' => $this->c3Book('receivable'),
            'cash' => $this->c3Book('cash'), 'bank' => $this->c3Book('bank'),
            'sales_4100' => $this->c3Book('sales'), 'returns_4900' => $this->c3Book('sales_returns'), 'shares_4190' => $this->c3Book('boutique_shares'),
            'boutique_payable_2160' => $this->c3Book('boutique_payable'), 'inventory_1400' => $this->c3Book('inventory'), 'tax_payable' => $this->c3Book('tax_payable'),
            'report' => ['net_revenue' => $p['net_revenue'], 'cogs' => $p['cogs'], 'gross_profit' => $p['gross_profit'], 'net_profit' => $p['net_profit']],
            'payments' => DB::table('customer_payments')->where('business_id', $bid)->whereNull('cancelled_at')->count(),
            'refund_rows' => DB::getSchemaBuilder()->hasTable('customer_refunds') ? DB::table('customer_refunds')->where('business_id', $bid)->count() : 0,
            'order_status' => $order?->fresh()->status,
            'bag_shelf' => (float) BranchStock::where('business_id', $bid)->where('product_id', $this->bag->id)->value('quantity'),
            'bag_stock' => (float) Product::whereKey($this->bag->id)->value('quantity'),
            'rose_shelf' => (float) BranchStock::where('business_id', $bid)->where('product_id', $this->rose->id)->value('quantity'),
            'component_dues' => DB::table('boutique_component_dues')->where('business_id', $bid)->orderBy('id')->get(['quantity', 'amount', 'live_key', 'kept_reason'])->map(fn ($r) => (array) $r)->all(),
            'invoice_lines' => DB::table('boutique_invoice_lines')->where('business_id', $bid)->orderBy('id')->get(['quantity', 'returned_quantity', 'voided_at'])->map(fn ($r) => (array) $r)->all(),
            'entry_count' => count($entries), 'note_count' => count($notes),
            'reconcile' => Receivables::reconcile($bid),
            'customer_credit' => Receivables::customerCredit($bid, (int) $this->hotel->id),
            'customer_outstanding' => Receivables::customerOutstanding($bid, (int) $this->hotel->id),
            'trial' => collect(Ledger::trialBalance($bid))->only(['total_debit', 'total_credit', 'balanced'])->all(),
            'paper' => CustomerCreditNote::where('business_id', $bid)->orderBy('id')->get()->mapWithKeys(fn ($n) => [$n->number => collect(DocumentPaper::forCreditNote($n->load('invoice'))['totals'] ?? [])->last()['value'] ?? null])->all(),
            'activity' => DB::table('activity_logs')->where('business_id', $bid)->orderBy('id')->pluck('description')->all(),
        ];
    }
}
