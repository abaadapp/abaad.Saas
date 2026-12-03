<?php

namespace Tests\Feature;

use App\Console\Commands\MoneyOnceAudit;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Coupon;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerPaymentLink;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\StorePaymentIntent;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Books;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * ═══ تدقيقُ «المالُ مرّةً» يجد ما بقي نصفُه — ولا يكتب شيئًا ═══
 *
 * شرطُ المالك: لا يُمسّ تاريخٌ ولا رصيد؛ وإن احتُمل أن مضت عملياتٌ ناقصة فأداةٌ للقراءة وحدها
 * تُعرض نتيجتُها وطريقةُ علاجها قبل أن يُشغَّل شيء. فمتجرٌ فيه بيعةٌ بلا قيد، ودفعةُ موقعٍ بلا
 * طلب، وكوبونٌ عدّادُه غيرُ استعمالاته، وحسابُ نظامٍ مغلق، وقيدٌ مكرّر، وقيدٌ غيرُ متوازن، وحركتا
 * نقدٍ بمفتاحٍ واحد، ورابطٌ مدفوعٌ بلا تحصيل — يُرى كلٌّ منها؛ ومتجرٌ سليمٌ لا يُرى؛
 * ولا أمرَ غيرُ القراءة يجري.
 */
class TheMoneyOnceAuditFindsWhatWasLeftHalfAndWritesNothingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-05-04 10:00:00');
        $this->app->setLocale('ar');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** @return array{0: Business, 1: User, 2: Branch, 3: Product} */
    private function shop(string $email): array
    {
        $shop = Business::create(['name' => 'متجر', 'type' => 'محل ورد', 'status' => 'نشط']);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        $branch = Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => $email, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $rose = Product::create(['business_id' => $shop->id, 'name' => 'وردة', 'price' => 2.5, 'cost' => 1, 'quantity' => 10, 'tracks_stock' => true, 'active' => true]);

        return [$shop, $owner, $branch, $rose];
    }

    private function sell(User $owner, Branch $branch, Product $rose): void
    {
        $this->actingAs($owner)->withSession(['current_branch' => $branch->id])->postJson('/pos/checkout', [
            'items' => [['id' => $rose->id, 'name' => 'وردة', 'qty' => 1, 'price' => 2.5]],
            'payment_method' => 'نقدي', 'client_uuid' => uniqid('audit', true),
        ])->assertOk();
    }

    public function test_it_finds_each_half_written_operation_in_its_shop_and_nothing_in_a_sound_one(): void
    {
        [$broken, $owner, $branch, $rose] = $this->shop('owner@audit-broken.om');
        [$sound, $soundOwner, $soundBranch, $soundRose] = $this->shop('owner@audit-sound.om');
        $this->sell($soundOwner, $soundBranch, $soundRose);

        // حسابُ المبيعات أُغلق فمضت البيعةُ بلا قيد (`LedgerRefused`)
        DB::table('accounts')->where('business_id', $broken->id)->where('system_key', 'sales')->update(['active' => false]);
        $this->sell($owner, $branch, $rose);
        $number = (string) Order::where('business_id', $broken->id)->value('number');
        StorePaymentIntent::forceCreate([
            'business_id' => $broken->id, 'reference' => 'web-audit-1', 'amount' => 25, 'currency' => 'OMR',
            'status' => StorePaymentIntent::PAID, 'provider_transaction_id' => 'TX-AUDIT-1', 'paid_at' => now(), 'payload' => [],
        ]);
        Coupon::create(['business_id' => $broken->id, 'code' => 'HALF', 'type' => 'مبلغ', 'value' => 1, 'min_order' => 0, 'active' => true, 'used_count' => 3]);

        // ثمّ أُعيد فتحُه، وبيعةٌ ثانيةٌ بقيدها — كُتب قيدُها مرّتين، ونقص سطرٌ من توازنه
        DB::table('accounts')->where('business_id', $broken->id)->where('system_key', 'sales')->update(['active' => true]);
        $this->sell($owner, $branch, $rose);
        $second = Order::where('business_id', $broken->id)->latest('id')->firstOrFail();
        $entry = JournalEntry::where('business_id', $broken->id)->where('sourceable_id', $second->id)->where('source', Books::SALE)->firstOrFail();
        $copy = $entry->replicate();
        $copy->number = $entry->number.'-نسخة';
        $copy->save();
        $line = JournalLine::where('journal_entry_id', $entry->id)->where('debit', '>', 0)->firstOrFail()->replicate();
        $line->debit = 1;
        $line->save();

        // وحركتا نقدٍ بمعرّف المتصفّح نفسِه، ورابطٌ حيٌّ مدفوعٌ بلا تحصيل
        $cash = Transaction::where('business_id', $broken->id)->firstOrFail();
        foreach ([1, 2] as $_) {
            $twin = $cash->replicate();
            $twin->client_uuid = 'movement-twice';
            $twin->save();
        }
        $customer = Customer::create(['business_id' => $broken->id, 'name' => 'عميل', 'phone' => '95004412']);
        CustomerPaymentLink::forceCreate([
            'business_id' => $broken->id, 'customer_id' => $customer->id, 'reference' => 'pay-audit-1',
            'amount' => 30, 'currency' => 'OMR', 'status' => CustomerPaymentLink::PAID, 'provider_link_id' => '1',
            'provider_order_id' => '661299', 'provider_transaction_id' => 'TX-LINK-AUDIT', 'is_live' => true, 'expires_at' => now()->addDays(7),
        ]);

        // والحسابُ أُغلق ثانيةً — حسابُ نظامٍ يردّ الترحيل
        DB::table('accounts')->where('business_id', $broken->id)->where('system_key', 'sales')->update(['active' => false]);

        $found = MoneyOnceAudit::collect(null);

        $this->assertSame([$number], $this->only($found['no-entry'], $broken)['sample'], 'لم تُرَ البيعةُ التي بلا قيد');
        $this->assertSame(['web-audit-1'], $this->only($found['paid-no-order'], $broken)['sample']);
        $this->assertSame(['HALF'], $this->only($found['coupon-count'], $broken)['sample']);
        $this->assertSame(1, $this->only($found['accounts'], $broken)['count']);
        foreach ($found as $check => $rows) {
            $this->assertNotContains((int) $sound->id, array_column($rows, 'business_id'), "رُئي المتجرُ السليم في «{$check}»");
        }
        $this->assertSame([(string) $second->number], $this->only($found['twice'], $broken)['sample'], 'لم يُرَ القيدُ المكرّر');
        $this->assertSame([(string) $entry->number], $this->only($found['unbalanced'], $broken)['sample'], 'لم يُرَ القيدُ غيرُ المتوازن');
        $this->assertSame(['movement-twice'], $this->only($found['movement-twice'], $broken)['sample']);
        $this->assertSame(['pay-audit-1'], $this->only($found['link-no-collection'], $broken)['sample']);

        // ومتجرٌ واحد: لا يُقرأ غيرُه
        $this->assertSame([], array_merge(...array_values(MoneyOnceAudit::collect((int) $sound->id))));
    }

    public function test_it_runs_only_reads_and_changes_no_row(): void
    {
        [$broken, $owner, $branch, $rose] = $this->shop('owner@audit-reads.om');
        DB::table('accounts')->where('business_id', $broken->id)->where('system_key', 'sales')->update(['active' => false]);
        $this->sell($owner, $branch, $rose);

        $count = fn () => collect(DB::select("select name from sqlite_master where type = 'table' and name not like 'sqlite_%'"))
            ->mapWithKeys(fn ($t) => [$t->name => DB::table($t->name)->count()])->all();
        $before = DB::connection()->getDriverName() === 'sqlite' ? $count() : [];

        $said = [];
        DB::listen(function ($q) use (&$said) {
            $said[] = strtolower(ltrim($q->sql));
        });
        $this->assertSame(0, Artisan::call('finance:money-once-audit'));
        $this->assertStringContainsString('لم يُكتب شيء', Artisan::output());

        $writes = array_filter($said, fn (string $sql) => ! str_starts_with($sql, 'select')
            && ! str_starts_with($sql, 'pragma query_only') && ! str_starts_with($sql, 'set ')
            && ! str_starts_with($sql, 'savepoint') && ! str_starts_with($sql, 'release savepoint'));
        $this->assertSame([], array_values($writes), 'جرى أمرٌ غيرُ القراءة');
        $this->assertNotEmpty($said, 'الضابط: لم يُقرأ شيء');
        if ($before !== []) {
            $this->assertSame($before, $count(), 'تغيّر صفٌّ في القاعدة');
        }
    }

    /** @param  list<array{business_id: int}>  $rows */
    private function only(array $rows, Business $shop): array
    {
        $mine = array_values(array_filter($rows, fn ($r) => $r['business_id'] === (int) $shop->id));
        $this->assertCount(1, $mine, 'لم يُرَ المتجرُ في الفحص');

        return $mine[0];
    }
}
