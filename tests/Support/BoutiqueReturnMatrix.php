<?php

namespace Tests\Support;

use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\BoutiqueInvoiceReturn;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueReturnNetting;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Bank;
use App\Support\BoutiquePartialReturns;
use App\Support\BoutiqueReturns;
use App\Support\Boutiques;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\InvoiceLoyalty;
use App\Support\Ledger;
use App\Support\Receivables;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * أدواتُ مصفوفة مرتجع البوتيك — بيانات اصطناعيّة وحدها، والمفاتيحُ تُشغَّل داخل الاختبار وحده
 * (`TurnsAccountingPoliciesOn`)؛ والإنتاجُ مطفأٌ كلُّه ولا يُمسّ هنا.
 *
 * المتجرُ: بوتيكٌ واحد عمولتُه ١٠٪، وحقيبتُه ٥٠ ر.ع، وورقُ المتجر ١٠. المفاتيح:
 *  - `keysOn()`: قواعدُ نقاط الإرجاع + إرجاعُ القطع + الخصمُ من الورقة القادمة + تقريبُ البند (ما يعمل به المتجرُ الحقيقيّ للتقريب).
 *  - `keysOn(dues: true, accrual: true)`: ومعها مستحقُّ الفواتير وقيدُ يوم البيع.
 */
trait BoutiqueReturnMatrix
{
    private Business $shop;

    private Branch $branch;

    private User $owner;

    private Customer $hotel;

    private Boutique $lama;

    private Product $bag;

    private Product $rose;

    private int $sellSeq = 0;

    protected function buildShop(string $email): void
    {
        foreach (array_keys((array) config('storefront')) as $key) {
            if (str_starts_with($key, 'ribbon_') && str_ends_with($key, '_businesses')) {
                config(['storefront.'.$key => []]);
            }
        }
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = Business::create(['name' => 'متجر المصفوفة', 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true, 'order_notes_and_edits_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => $email, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'phone' => '92111111', 'language' => 'ar', 'allow_credit_sales' => true]);
        $this->actingAs($this->owner);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 10, 'active' => true]);
        foreach (['bag' => ['حقيبة لمى', 50, $this->lama->id], 'rose' => ['ورد', 10, null]] as $k => [$name, $price, $b]) {
            $this->{$k} = Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 1, 'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $b]);
            BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $this->{$k}->id, 'quantity' => 50]);
        }
        $this->post(route('admin.finance.banks.store'), ['bank_name' => 'بنك مسقط', 'opening_balance' => 1000, 'opening_date' => '2027-01-01'])->assertSessionHasNoErrors();
    }

    /** المفاتيحُ مشغّلةً من بداية الشهر — داخل الاختبار وحده */
    protected function keysOn(bool $dues = false, bool $accrual = false): void
    {
        $keys = [InvoiceLoyalty::RETURN_RULES, BoutiquePartialReturns::POLICY, BoutiquePartialReturns::NETTING, BoutiqueSwitches::LINE_ROUNDING];
        $dues && $keys[] = BoutiqueSwitches::INVOICE_DUES;
        $accrual && $keys[] = BoutiqueSwitches::SALE_ACCRUAL;
        foreach ($keys as $key) {
            $this->policyOn((int) $this->shop->id, $key, true, '2027-02-01');
        }
    }

    protected function bal(string $key): float
    {
        return round(Ledger::balance($this->shop->id, $key), 3) + 0.0;
    }

    protected function bank(): float
    {
        return round(Bank::leaf($this->shop->id)->balance(), 3);
    }

    protected function shelf(Product $p): int
    {
        return (int) BranchStock::where('branch_id', $this->branch->id)->where('product_id', $p->id)->value('quantity');
    }

    /** ما يُرى في كشف البوتيك لشهر فبراير ممّا لم تحمله ورقة بعد */
    protected function statement(): array
    {
        $st = Boutiques::statement($this->shop->id, $this->lama->id, '2027-02');

        return ['qty' => (float) $st['quantity'], 'gross' => (float) $st['gross'], 'commission' => (float) $st['commission'], 'net' => (float) $st['net'], 'lines' => (int) $st['lines_count']];
    }

    /** الورقاتُ كما صدرت: [إجماليّ، عمولة، صافٍ، مصروف] لكلّ ورقة */
    protected function sheets(): array
    {
        return BoutiqueSettlement::where('business_id', $this->shop->id)->orderBy('id')->get()
            ->map(fn ($s) => [(float) $s->gross, (float) $s->commission, (float) $s->net, (float) Expense::find($s->expense_id)?->amount, Expense::find($s->expense_id)?->status])->all();
    }

    /** كلُّ ما قد يكتبه بابُ مرتجع — لتُقارَن قبلُ وبعدُ */
    protected function snap(): array
    {
        return [
            'statement' => $this->statement(),
            'sheets' => $this->sheets(),
            '2160' => $this->bal('boutique_payable'), '1370' => $this->bal('boutique_receivable'),
            'sales' => $this->bal('sales'), 'sales_returns' => $this->bal('sales_returns'), 'tax' => $this->bal('tax_payable'),
            'receivable' => $this->bal('receivable'),
            'customer' => round(Receivables::customerOutstanding($this->shop->id, $this->hotel->id), 3) + 0.0,
            'cash' => $this->bal('cash'), 'bank' => $this->bank(),
            'bag' => $this->shelf($this->bag), 'rose' => $this->shelf($this->rose),
            'entries' => JournalEntry::where('business_id', $this->shop->id)->count(),
            'journal_lines' => DB::table('journal_lines')->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')->where('journal_entries.business_id', $this->shop->id)->count(),
            'notes' => CustomerCreditNote::where('business_id', $this->shop->id)->count(),
            'boutique_returns' => BoutiqueReturn::where('business_id', $this->shop->id)->count(),
            'nettings' => BoutiqueReturnNetting::where('business_id', $this->shop->id)->count(),
            'invoice_returns' => BoutiqueInvoiceReturn::where('business_id', $this->shop->id)->count(),
            'invoice_lines' => BoutiqueInvoiceLine::where('business_id', $this->shop->id)->orderBy('id')->get(['returned_quantity', 'returned_net', 'voided_at', 'boutique_settlement_id'])
                // PostgreSQL يُرجع الأعمدة العشرية نصًّا ('1.000') وSQLite رقمًا: نوحّدها عددًا عشريًّا
                ->map(fn ($l) => ['returned_quantity' => (float) $l->returned_quantity, 'returned_net' => (float) $l->returned_net] + $l->only(['voided_at', 'boutique_settlement_id']))->all(),
            'expenses' => Expense::where('business_id', $this->shop->id)->count(),
            // ما يُدفع فعلًا لكلّ ورقة بعد ما خُفّض عنها، ومرتجعاتُ ما بعد الورقة: [حالة، مبلغ، شرط]
            'payable' => BoutiqueSettlement::where('business_id', $this->shop->id)->orderBy('id')->get()->map(fn ($s) => BoutiqueReturns::payable(Expense::findOrFail($s->expense_id)))->all(),
            'return_notes' => BoutiqueReturn::where('business_id', $this->shop->id)->orderBy('id')->get()->map(fn ($n) => [$n->status, (float) $n->amount, $n->condition])->all(),
        ];
    }

    /** الفرقُ بين لقطتين — ما تحرّك وحده */
    protected function moved(array $before, array $after): array
    {
        $out = [];
        foreach ($after as $k => $v) {
            if ($before[$k] !== $v) {
                $out[$k] = [$before[$k], $v];
            }
        }

        return $out;
    }

    protected function assertBooksSound(string $when): void
    {
        $tb = Ledger::trialBalance($this->shop->id);
        $this->assertSame(round(array_sum(array_column($tb['accounts'], 'debit')), 3), round(array_sum(array_column($tb['accounts'], 'credit')), 3), 'ميزانُ المراجعة مختلٌّ '.$when);
        $dupes = JournalEntry::where('business_id', $this->shop->id)->whereNotNull('sourceable_id')
            // الحيُّ وحده: ما عُكس وعاكسُه زوجٌ مشروع (تصحيحُ فاتورةٍ يعكس قيدَها ويكتب بديلًا)، والمكرَّرُ هو حيّان لمصدرٍ واحد
            ->whereNull('reversed_at')->whereNull('reverses_id')
            ->select('source', 'sourceable_type', 'sourceable_id', DB::raw('COUNT(*) as n'))
            ->groupBy('source', 'sourceable_type', 'sourceable_id')->havingRaw('COUNT(*) > 1')->get();
        $this->assertCount(0, $dupes, 'قيدٌ مكرَّر '.$when.': '.$dupes->toJson());
    }

    /** بيعٌ من الصندوق — نقديٌّ، أو آجلٌ للفندق */
    protected function till(array $lines, bool $credit = false): Order
    {
        $items = array_map(fn ($l) => ['id' => $this->{$l[0]}->id, 'name' => $this->{$l[0]}->name, 'qty' => $l[1], 'price' => (float) $this->{$l[0]}->price], $lines);
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => $items, 'payment_method' => 'نقدي', 'client_uuid' => 'mx-'.(++$this->sellSeq),
        ] + ($credit ? ['credit' => true, 'paid_now' => 0, 'customer_id' => $this->hotel->id] : []))->assertOk();

        return Order::where('business_id', $this->shop->id)->where('is_held', false)->latest('id')->firstOrFail();
    }

    /** فاتورةُ عميلٍ صادرةٌ عن بيعٍ آجل: حقيبتان وورد (٢٠) = ١٢٠ */
    protected function creditInvoice(array $lines = [['bag', 2], ['rose', 2]]): CustomerInvoice
    {
        $order = $this->till($lines, true);

        return CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();
    }

    /** ورقةُ فبراير تصدر في ٢ مارس */
    protected function issueSheet(): BoutiqueSettlement
    {
        Carbon::setTestNow('2027-03-02 09:00:00');
        $this->post(route('admin.boutiques.settle', $this->lama->id), ['period' => '2027-02'])->assertSessionHasNoErrors();

        return BoutiqueSettlement::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    protected function payExpense(BoutiqueSettlement $sheet): void
    {
        Carbon::setTestNow('2027-03-05 11:00:00');
        $this->post(route('admin.expenses.paid', $sheet->expense_id), ['method' => 'تحويل بنكي'])->assertSessionHasNoErrors();
    }

    /** إلى يوم الإرجاع: قبل الورقة (١٢ فبراير) أو بعدها (١٠ مارس) */
    protected function returnDay(bool $afterSheet): void
    {
        Carbon::setTestNow($afterSheet ? '2027-03-10 12:00:00' : '2027-02-12 12:00:00');
    }

    /** إشعارٌ بمبلغٍ وسببُه «إرجاع» — من الباب نفسِه، بالرمز نفسِه لتكراره */
    protected function moneyNote(CustomerInvoice $invoice, float $amount, string $token, string $basis = CustomerCreditNote::RETURN)
    {
        return $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', ['amount' => $amount, 'tax_amount' => 0, 'reason' => 'إرجاع', 'basis' => $basis, 'token' => $token]);
    }

    /** مفتاحُ بندٍ في الفاتورة (الحقيبةُ أو الورد) كما تعرفه شاشةُ الإشعار */
    protected function lineKey(CustomerInvoice $invoice, string $product): string
    {
        return (string) collect(CustomerInvoiceEdits::state($invoice->fresh())['lines'])
            ->first(fn ($l) => $l['description'] === $this->{$product}->name && $l['parent_key'] === null)['key'];
    }

    /** إرجاعٌ بالبنود من الباب نفسِه: `$back` قطعٌ عادت سليمةً إلى الرفّ */
    protected function linesNote(CustomerInvoice $invoice, int $qty, string $token, int $back = -1)
    {
        return $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'reason' => 'أعاد الفندق', 'basis' => CustomerCreditNote::RETURN, 'token' => $token,
            'lines' => [['key' => $this->lineKey($invoice, 'bag'), 'quantity' => $qty, 'pieces' => [['due' => null, 'back' => $back < 0 ? $qty : $back]]]],
        ]);
    }
}
