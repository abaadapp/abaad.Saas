<?php

namespace Tests\Feature;

use App\Console\Commands\BoutiqueBackfillInvoiceDues;
use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueInvoiceDues;
use App\Support\Boutiques;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * ثغرةُ مراجعة #368: لا حسابَ مزدوجًا بين سياسة `boutique_invoice_dues` (من الإصدار فصاعدًا) وتصحيحِ #397 (`boutique:backfill-invoice-dues`
 * لما صدر قبلها) — أيًّا سبق: التصحيحُ ثمّ التشغيل، أو التشغيلُ ثمّ التصحيح.
 *
 * يحتاج أمرَ #397: على شجرةٍ لم يُدمج فيها يُتخطّى الاختبارُ صراحةً (والتخطّي ليس نجاحًا — يُشغَّل على الدمج المحلّيّ المجمَّع).
 */
class TheInvoiceDuesPolicyAndTheBackfillNeverWriteTheSameShareTwiceTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Customer $customer;

    private Boutique $boutique;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();
        if (! class_exists(BoutiqueBackfillInvoiceDues::class)) {
            $this->markTestSkipped('أمرُ #397 غيرُ موجودٍ في هذه الشجرة — يُشغَّل على الدمج المحلّيّ المجمَّع.');
        }
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-20 10:00:00');
        $this->shop = Business::create(['name' => 'متجر الترتيب', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'ord@dues.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true]);
        $this->product = Product::create(['business_id' => $this->shop->id, 'name' => 'فضّة', 'price' => 10, 'cost' => 0, 'quantity' => 500, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $this->boutique->id]);
        $this->customer = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92223344', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        DB::table('boutiques')->update(['updated_at' => '2027-01-01 09:00:00']);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function invoice(string $day): CustomerInvoice
    {
        Carbon::setTestNow($day.' 11:00:00');
        $i = CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->customer, ['branch_id' => $this->branch->id],
            [['product_id' => $this->product->id, 'description' => 'فضّة', 'quantity' => 3, 'unit_price' => 10]], $this->owner->id), $this->owner->id);
        CustomerPayments::record($this->shop->id, $this->customer, 30, ['method' => 'نقدي'], [$i->id => 30], $this->owner->id);
        Carbon::setTestNow('2027-02-20 10:00:00');

        return $i->fresh();
    }

    private function backfill(bool $apply): int
    {
        Artisan::call('boutique:backfill-invoice-dues', ['business' => $this->shop->id, '--date' => 'original']);
        if (! $apply) {
            return 0;
        }
        preg_match('/رمزُ الخطّة: ([0-9a-f]{16})/u', Artisan::output(), $m);
        if (! isset($m[1])) {
            return 0; // لا خطّة: لا شيء يُكتب
        }

        return Artisan::call('boutique:backfill-invoice-dues', ['business' => $this->shop->id, '--date' => 'original', '--apply' => true, '--confirm' => $m[1], '--reason' => 'اعتماد م-ترتيب']);
    }

    private function net(string $code): float
    {
        foreach (Ledger::trialBalance((int) $this->shop->id)['accounts'] as $a) {
            if ($a['code'] === $code) {
                return round($a['debit'] - $a['credit'], 3) + 0.0;
            }
        }

        return 0.0;
    }

    /** @param  list<CustomerInvoice>  $invoices */
    private function assertEachShareOnce(array $invoices): void
    {
        foreach ($invoices as $i) {
            $this->assertSame(1, BoutiqueInvoiceLine::where('customer_invoice_id', $i->id)->count(), 'لقطةٌ واحدةٌ لكلّ بند — فاتورة '.$i->number);
            $this->assertSame(1, JournalEntry::where('business_id', $this->shop->id)->where('source', BoutiqueInvoiceDues::ACCRUAL)
                ->where('sourceable_type', BoutiqueInvoiceLine::class)->whereIn('sourceable_id', BoutiqueInvoiceLine::where('customer_invoice_id', $i->id)->pluck('id'))->count(), 'قيدُ اعترافٍ واحد — فاتورة '.$i->number);
        }
        $this->assertSame([72.0, -72.0], [$this->net('4190'), $this->net('2160')], '3 × 24 مرّةً واحدة');
        $t = Ledger::trialBalance((int) $this->shop->id);
        $this->assertSame(number_format($t['total_debit'], 3), number_format($t['total_credit'], 3));

        // والورقةُ تحمل المجموعَ مرّةً ولا تقيّده ثانيةً
        $sheet = Boutiques::settle($this->shop->fresh(), $this->boutique, '2027-02');
        $this->assertSame([72.0, 72.0], [(float) $sheet->net, (float) $sheet->accrued_at_sale]);
        $this->assertSame([72.0, -72.0], [$this->net('4190'), $this->net('2160')]);
        $this->assertSame(1, BoutiqueSettlement::where('business_id', $this->shop->id)->count());
    }

    public function test_backfill_first_then_the_policy_writes_each_share_once(): void
    {
        $x1 = $this->invoice('2027-02-01');
        $x2 = $this->invoice('2027-02-03');
        $this->assertSame(0, BoutiqueInvoiceLine::count(), 'السياسةُ مطفأة: لا مستحقَّ مكتوب');

        $this->assertSame(0, $this->backfill(true));
        $this->assertSame(2, BoutiqueInvoiceLine::count());

        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES);
        $x3 = $this->invoice('2027-02-10');

        $lines = BoutiqueInvoiceLine::count();
        $entries = JournalEntry::count();
        $this->backfill(true); // ثانيةً: لا خطّة، لا كتابة
        $this->assertSame([$lines, $entries], [BoutiqueInvoiceLine::count(), JournalEntry::count()]);
        $this->assertEachShareOnce([$x1, $x2, $x3]);
    }

    public function test_the_policy_first_then_the_backfill_writes_each_share_once(): void
    {
        $x1 = $this->invoice('2027-02-01');
        $x2 = $this->invoice('2027-02-03');
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES);
        $x3 = $this->invoice('2027-02-10');
        $this->assertSame(1, BoutiqueInvoiceLine::count(), 'ما بعد التشغيل وحده');

        $this->assertSame(0, $this->backfill(true));
        $this->assertSame(3, BoutiqueInvoiceLine::count(), 'التصحيحُ لا يلمس ما كُتب بالسياسة');

        $lines = BoutiqueInvoiceLine::count();
        $entries = JournalEntry::count();
        $this->backfill(true);
        $this->assertSame([$lines, $entries], [BoutiqueInvoiceLine::count(), JournalEntry::count()]);
        $this->assertEachShareOnce([$x1, $x2, $x3]);
    }
}
