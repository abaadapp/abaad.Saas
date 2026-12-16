<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\CustomerInvoiceRevision;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueInvoiceDues;
use App\Support\Boutiques;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * `boutique_invoice_dues` مطفأةٌ (لم تُشغَّل لأيّ متجر): لا رقمَ يتغيّر عمّا في main — إصدارٌ فتصحيحٌ فإرجاعٌ فإلغاءٌ فتحصيلٌ فورقة.
 * لا لقطةَ ولا قيدَ استحقاق ولا 4190، ويكتب الاختبارُ بصمةَ القيود والأوراق إلى LEDGER_DUMP لتُقارَن بين main والفرع حرفًا بحرف.
 */
class TheInvoiceNumbersDoNotMoveWhileTheDuesPolicyIsOffTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Boutique $lama;

    private Product $silver;

    private Customer $company;

    private int $tokens = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-02-10 10:00:00');
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر الحياة', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'life@dues.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true]);
        $this->silver = Product::create(['business_id' => $this->shop->id, 'name' => 'فضّة', 'price' => 10, 'cost' => 0, 'quantity' => 500, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $this->lama->id]);
        $this->company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92223399', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $this->policyOn((int) $this->shop->id, CustomerInvoiceEdits::POLICY);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function issued(?Customer $customer = null): CustomerInvoice
    {
        return CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $customer ?? $this->company, ['branch_id' => $this->branch->id], [
            ['product_id' => $this->silver->id, 'description' => 'فضّة', 'quantity' => 3, 'unit_price' => 10],
        ], $this->owner->id), $this->owner->id)->fresh();
    }

    private function net(string $code): float
    {
        foreach (Ledger::trialBalance($this->shop->id)['accounts'] as $a) {
            if ($a['code'] === $code) {
                return round($a['debit'] - $a['credit'], 3) + 0.0;
            }
        }

        return 0.0;
    }

    private function liveShare(): float
    {
        return round((float) BoutiqueInvoiceLine::where('business_id', $this->shop->id)->whereNull('voided_at')->get()->sum(fn ($l) => (float) $l->net - (float) $l->returned_net), 3);
    }

    private function check(string $step, ?float $expected = null): void
    {
        $this->assertSame($this->liveShare(), $this->net('4190') + $this->net('5900'), '4190 ≠ ما بقي حيًّا — '.$step);
        $this->assertSame(0.0, round($this->net('4190') + $this->net('5900') + $this->net('2160'), 3), '2160 ≠ الحصّة — '.$step);
        $debits = DB::table('journal_lines')->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')->where('journal_entries.business_id', $this->shop->id)
            ->where('journal_entries.source', BoutiqueInvoiceDues::ACCRUAL)->where('accounts.code', '4190')->where('journal_lines.debit', '>', 0)->count();
        $this->assertLessThanOrEqual(CustomerInvoice::where('business_id', $this->shop->id)->count(), $debits, 'قيدُ استحقاقٍ مكرّر — '.$step);
        $this->assertTrue(Ledger::trialBalance($this->shop->id)['balanced'], 'ميزانٌ مختلّ — '.$step);
        if ($expected !== null) {
            $this->assertSame($expected, $this->net('4190') + $this->net('5900'), $step);
        }
    }

    private function form(CustomerInvoice $invoice, float $qty): array
    {
        $invoice = $invoice->fresh('items');

        return [
            'expected_revision' => (int) $invoice->revision, 'edit_token' => 'life-'.(++$this->tokens), 'customer_id' => $invoice->customer_id,
            'issued_at' => $invoice->issued_at->toDateString(), 'due_at' => optional($invoice->due_at)->toDateString(),
            'payment_terms_days' => $invoice->payment_terms_days, 'branch_id' => $invoice->branch_id, 'reason' => 'تصحيح الكمية', 'basis' => CustomerInvoiceRevision::ERROR,
            'items' => $invoice->items->map(fn ($i) => ['item_id' => $i->id, 'description' => $i->description, 'quantity' => $qty,
                'unit_price' => (float) $i->unit_price, 'discount' => (float) $i->discount, 'tax_rate' => (float) $i->tax_rate])->all(),
        ];
    }

    public function test_the_whole_invoice_life_with_the_policy_off_writes_what_main_writes(): void
    {
        $a = $this->issued();
        CustomerInvoiceEdits::apply($a->fresh(), $this->form($a, 2), $this->owner);
        $b = $this->issued();
        $item = (int) $b->items()->value('id');
        $this->post('/admin/customer-invoices/'.$b->id.'/credit-note', ['amount' => 10, 'reason' => 'عادت', 'basis' => CustomerCreditNote::RETURN,
            'pieces' => [$item => ['quantity' => 1, 'sellable' => 1]], 'token' => 'off-1'])->assertSessionHasNoErrors();
        $c = $this->issued();
        CustomerInvoices::cancel($c->fresh(), 'خطأ', $this->owner->id);
        CustomerPayments::record($this->shop->id, $this->company, (float) $a->fresh()->total, ['method' => 'نقدي'], [$a->id => (float) $a->fresh()->total], $this->owner->id);

        $this->assertSame(0, BoutiqueInvoiceLine::where('business_id', $this->shop->id)->count(), 'لا لقطة');
        $this->assertSame(0, DB::table('journal_entries')->where('business_id', $this->shop->id)->where('source', BoutiqueInvoiceDues::ACCRUAL)->count());
        $this->assertSame([0.0, 0.0], [$this->net('4190'), $this->net('5110')]);
        try {
            Boutiques::settle($this->shop->fresh(), $this->lama, '2027-02');
        } catch (\Throwable) {
        }
        $this->assertSame([0.0, 0.0], [$this->net('4190'), $this->net('5110')]);
        $this->assertTrue(Ledger::trialBalance($this->shop->id)['balanced']);

        if ($path = getenv('LEDGER_DUMP')) {
            $entries = DB::table('journal_entries')->where('business_id', $this->shop->id)->orderBy('id')->get()->map(function ($e) {
                $lines = DB::table('journal_lines')->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')->where('journal_entry_id', $e->id)->orderBy('journal_lines.id')
                    ->get(['accounts.code', 'journal_lines.debit', 'journal_lines.credit'])->map(fn ($l) => [$l->code, round((float) $l->debit, 3), round((float) $l->credit, 3)])->all();

                return [$e->source, $lines];
            })->all();
            $sheets = DB::table('boutique_settlements')->where('business_id', $this->shop->id)->orderBy('id')->get(['gross', 'commission', 'net'])->map(fn ($s) => [(float) $s->gross, (float) $s->commission, (float) $s->net])->all();
            file_put_contents($path, json_encode(['entries' => $entries, 'sheets' => $sheets, 'trial' => Ledger::trialBalance($this->shop->id)['accounts']], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
        }
    }
}
