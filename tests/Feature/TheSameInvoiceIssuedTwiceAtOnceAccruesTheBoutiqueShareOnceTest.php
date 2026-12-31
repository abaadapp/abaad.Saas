<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueInvoiceDues;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\RacesInRealProcesses;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * `boutique_invoice_dues` مشغّلةً (في الاختبار وحده): الفاتورةُ نفسُها تُصدر من عمليّتين حقيقيّتين باتّصالين منفصلين
 * من حاجزٍ زمنيّ واحد — فاتورة 30.000 لوكيلٍ عمولتُه 20٪ — فيُقيَّد نصيبُ البوتيك 24.000 مدين 4190 / دائن 2160 مرّةً واحدة.
 * وفاتورتان مختلفتان معًا لبوتيكٍ واحد: لكلٍّ قيدُها، والمجموعُ 48.000. وعلى PostgreSQL وحدها.
 */
class TheSameInvoiceIssuedTwiceAtOnceAccruesTheBoutiqueShareOnceTest extends TestCase
{
    use DatabaseTruncation, RacesInRealProcesses, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Customer $company;

    private Product $silver;

    private const ISSUE = 'try { App\Support\CustomerInvoices::issue(App\Models\CustomerInvoice::findOrFail($ids["invoices"][$hand] ?? $ids["invoices"][0]), $ids["owner"]); return "issued"; } catch (Illuminate\Validation\ValidationException|RuntimeException $e) { return "refused"; }';

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'استحقاقٌ مرّتين', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'dues@conc.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true]);
        $this->silver = Product::create(['business_id' => $this->shop->id, 'name' => 'فضّة', 'price' => 10, 'cost' => 0, 'quantity' => 500, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique->id]);
        $this->company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222224', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            Artisan::call('migrate:fresh', ['--force' => true]);
        }
        parent::tearDown();
    }

    private function draft(): CustomerInvoice
    {
        return CustomerInvoices::create($this->shop->id, $this->company, [], [
            ['product_id' => $this->silver->id, 'description' => 'فضّة', 'quantity' => 3, 'unit_price' => 10],
        ], $this->owner->id);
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

    private function accruals(): int
    {
        return DB::table('journal_entries')->where('business_id', $this->shop->id)->where('source', BoutiqueInvoiceDues::ACCRUAL)->count();
    }

    private function assertBooksBalanced(): void
    {
        $this->assertSame(0, DB::table('journal_lines')->selectRaw('journal_entry_id')->groupBy('journal_entry_id')->havingRaw('ROUND(SUM(debit) - SUM(credit), 3) <> 0')->get()->count(), 'قيدٌ غير متوازن');
        $t = Ledger::trialBalance($this->shop->id);
        $this->assertSame(number_format($t['total_debit'], 3), number_format($t['total_credit'], 3));
    }

    public function test_the_same_invoice_issued_twice_at_once_accrues_twenty_four_once(): void
    {
        foreach ([0.0, 0.004, 0.012] as $round => $gap) {
            $invoice = $this->draft();
            $outs = $this->raceInProcesses([self::ISSUE, self::ISSUE], ['invoices' => [$invoice->id], 'owner' => $this->owner->id], [BoutiqueSwitches::INVOICE_DUES], [0.0, $gap]);

            $this->assertNotContains('deadlock', $outs);
            foreach ($outs as $o) {
                $this->assertContains($o, ['issued', 'refused'], 'جولة '.$round.': '.$o);
            }
            $this->assertContains('issued', $outs);
            $this->assertSame(CustomerInvoice::ISSUED, $invoice->fresh()->status);
            $this->assertSame($round + 1, $this->accruals(), 'قيدُ استحقاقٍ واحدٌ للفاتورة — جولة '.$round);
            $this->assertSame(1, BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->whereNotNull('accrued_on')->count());
            // 24.000 لكلّ فاتورةٍ مرّةً واحدة: بعد n جولات 24n في 4190 و−24n في 2160
            $this->assertSame([24.0 * ($round + 1), -24.0 * ($round + 1)], [$this->net('4190'), $this->net('2160')], 'جولة '.$round);
        }
        $this->assertBooksBalanced();
    }

    public function test_two_different_invoices_of_one_boutique_issued_at_once_accrue_twenty_four_each(): void
    {
        $a = $this->draft();
        $b = $this->draft();
        $outs = $this->raceInProcesses([self::ISSUE, self::ISSUE], ['invoices' => [$a->id, $b->id], 'owner' => $this->owner->id], [BoutiqueSwitches::INVOICE_DUES]);

        $this->assertSame(['issued', 'issued'], $outs);
        $this->assertSame(2, $this->accruals());
        $this->assertSame([48.0, -48.0], [$this->net('4190'), $this->net('2160')]);
        $this->assertBooksBalanced();
    }
}
