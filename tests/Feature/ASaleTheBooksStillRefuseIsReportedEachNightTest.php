<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Books;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Tests\TestCase;

/**
 * ═══ بيعةٌ مضت بلا قيدها لأنّ الدفاترَ ردّته — يُقال عنها كلَّ ليلةٍ حتّى تُرحَّل ═══
 *
 * الصندوقُ يُمضي البيعةَ إن ردّت الدفاترُ قيدَها (`LedgerRefused`)، ويستدركه `finance:post-missing-sales`
 * كلَّ ليلة. وكان ما يبقى بلا قيدٍ يُطبع في طرفيّةٍ لا يقرؤها أحد. والآن سطرٌ لكلّ متجرٍ في سجلّ
 * الخادم بمستوى «خطأ»، حتّى يُرحَّل — ولا يمسّ دفترًا ولا شاشة.
 */
class ASaleTheBooksStillRefuseIsReportedEachNightTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Product $rose;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-05-04 10:00:00');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'محل ورد', 'status' => 'نشط']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@nightly-backlog.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->rose = Product::create(['business_id' => $this->shop->id, 'name' => 'وردة', 'price' => 2.5, 'cost' => 1, 'quantity' => 10, 'tracks_stock' => true, 'active' => true]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function salesAccount(bool $active): void
    {
        DB::table('accounts')->where('business_id', $this->shop->id)->where('system_key', 'sales')->update(['active' => $active]);
    }

    private function saleEntries(): int
    {
        return JournalEntry::where('business_id', $this->shop->id)->where('source', Books::SALE)->count();
    }

    public function test_a_sale_still_refused_is_reported_with_its_reason_and_posts_once_the_chart_is_fixed(): void
    {
        $this->salesAccount(false);
        $this->actingAs($this->owner)->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => [['id' => $this->rose->id, 'name' => 'وردة', 'qty' => 1, 'price' => 2.5]],
            'payment_method' => 'نقدي', 'client_uuid' => uniqid('nightly', true),
        ])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->firstOrFail();
        $this->assertSame(0, $this->saleEntries(), 'الضابط: مضت البيعةُ بلا قيد');

        Log::spy();
        $this->artisan('finance:post-missing-sales')->assertSuccessful();

        Log::shouldHaveReceived('error')->withArgs(fn (string $message, array $context = []) => str_contains($message, 'بيعاتٌ ما زالت بلا قيد')
            && $context['business'] === (int) $this->shop->id
            && $context['failed'] === 1
            && $context['orders'] === [(string) $order->number]
            && str_contains((string) array_key_first($context['why']), 'لا يُرحَّل'))->once();
        $this->assertSame(0, $this->saleEntries());

        // أُصلحت الشجرة: يُرحَّل في الليلة التالية مرّةً، ولا يُقال عنه شيء
        $this->salesAccount(true);
        $this->artisan('finance:post-missing-sales')->assertSuccessful();
        $this->artisan('finance:post-missing-sales')->assertSuccessful();

        // والخطأُ الوحيدُ ما قيل في الليلة الأولى — لا شيءَ بعد أن رُحّلت
        Log::shouldHaveReceived('error')->once();
        $this->assertSame(1, $this->saleEntries(), 'لم يُرحَّل مرّةً واحدة');
        $entry = JournalEntry::where('business_id', $this->shop->id)->where('source', Books::SALE)->with('lines')->firstOrFail();
        $this->assertSame(2.5, round((float) $entry->lines->sum('debit'), 3));
        $this->assertSame(2.5, round((float) $entry->lines->sum('credit'), 3));
    }
}
