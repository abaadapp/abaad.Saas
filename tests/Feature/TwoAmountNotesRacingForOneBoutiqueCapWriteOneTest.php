<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\RacesInRealProcesses;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * إشعاران بمبلغٍ وحده — «خصم» و«تصحيح خطأ» برمزين مختلفين — يصلان في اللحظة نفسِها من عمليّتين حقيقيّتين على فاتورةٍ
 * فيها قطعةُ بوتيكٍ حيّة: كلٌّ منهما داخل السقف وحده (60.000 من 100.000)، ومعًا فوقه — فيصدر واحدٌ ويُردّ الآخر.
 *
 * السقفُ (`BoutiqueAmountCap`) يُقرأ تحت قفل المتجر والفاتورة بعد أن يُقرأ ما سبق من إشعارات، فالثاني يرى الأوّل.
 * وسياسةُ مستحقّات الفواتير مشغّلةٌ في الاختبار وحده. وعلى PostgreSQL وحدها.
 */
class TwoAmountNotesRacingForOneBoutiqueCapWriteOneTest extends TestCase
{
    use DatabaseTruncation, RacesInRealProcesses, TurnsOnAccountingPolicies;

    private Business $shop;

    private User $owner;

    private Customer $hotel;

    private Boutique $lama;

    private Product $silver;

    private Product $vase;

    private const POST = <<<'PHP'
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
app('session')->put('current_branch', $ids['branch']);
$request = Illuminate\Http\Request::create('/admin/customer-invoices/'.$ids['invoice'].'/credit-note', 'POST', [], [], [],
    ['HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'], json_encode($ids['payloads'][$hand]));
$response = app(Illuminate\Contracts\Http\Kernel::class)->handle($request);
return 'http '.$response->getStatusCode();
PHP;

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'سقفٌ يتسابق عليه', 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'cap@race.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'phone' => '92111115', 'language' => 'ar', 'allow_credit_sales' => true]);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->silver = Product::create(['business_id' => $this->shop->id, 'name' => 'قطعة فضّة', 'price' => 10, 'cost' => 0, 'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $this->lama->id]);
        $this->vase = Product::create(['business_id' => $this->shop->id, 'name' => 'مزهريّة', 'price' => 10, 'cost' => 4, 'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        $this->turnOnPolicy($this->shop->id, BoutiqueSwitches::INVOICE_DUES);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            Artisan::call('migrate:fresh', ['--force' => true]);
        }
        parent::tearDown();
    }

    private function invoice(Product $p, int $qty): CustomerInvoice
    {
        return CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->hotel, [], [
            ['product_id' => $p->id, 'description' => $p->name, 'quantity' => $qty, 'unit_price' => 10],
        ], $this->owner->id), $this->owner->id)->fresh();
    }

    private function assertBooksBalanced(): void
    {
        $this->assertSame(0, DB::table('journal_lines')->selectRaw('journal_entry_id')->groupBy('journal_entry_id')->havingRaw('ROUND(SUM(debit) - SUM(credit), 3) <> 0')->get()->count(), 'قيدٌ غير متوازن');
    }

    public function test_two_amount_notes_that_together_pass_the_cap_write_one_note(): void
    {
        foreach ([0.0, 0.004, 0.012] as $round => $gap) {
            // خمسُ قطع فضّة (50.000 للبوتيك) وعشرُ مزهريّات (100.000): ما بقي للبنود العاديّة 100.000
            $invoice = CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->hotel, [], [
                ['product_id' => $this->silver->id, 'description' => $this->silver->name, 'quantity' => 5, 'unit_price' => 10],
                ['product_id' => $this->vase->id, 'description' => $this->vase->name, 'quantity' => 10, 'unit_price' => 10],
            ], $this->owner->id), $this->owner->id)->fresh();
            $due = Ledger::balance($this->shop->id, 'boutique_payable');
            $notes = CustomerCreditNote::count();
            $ids = ['invoice' => $invoice->id, 'owner' => $this->owner->id, 'branch' => (int) Branch::value('id')];
            $ids['payloads'] = array_map(fn ($b) => ['reason' => 'سباق', 'basis' => $b[0], 'token' => $b[1], 'amount' => 60, 'tax_amount' => 0],
                [[CustomerCreditNote::DISCOUNT, 'cap-a-'.$round], [CustomerCreditNote::ERROR, 'cap-b-'.$round]]);

            $outs = $this->raceInProcesses([self::POST, self::POST], $ids,
                [BoutiqueSwitches::INVOICE_DUES], [0.0, $gap]);

            $this->assertSame(['http 302', 'http 302'], $outs, 'لا خطأَ خادمٍ ولا جمود — جولة '.$round);
            $this->assertSame($notes + 1, CustomerCreditNote::count(), 'إشعارٌ واحد لا اثنان — جولة '.$round);
            $this->assertEqualsWithDelta(90.0, $invoice->fresh()->outstanding(), 0.0005, '150 − 60 — جولة '.$round);
            $this->assertEqualsWithDelta($due, Ledger::balance($this->shop->id, 'boutique_payable'), 0.0005, 'مستحقُّ البوتيك لا يتحرّك بإشعار مبلغ');
        }
        $this->assertBooksBalanced();
    }
}
