<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * يدان تفوتران طلباتٍ آجلةً (فوترةُ الشهر) في اللحظة نفسها في متجرٍ واحد — تصدر الفاتورتان.
 *
 * ═══ الخلل ═══
 *
 * `CustomerInvoices::consolidate` يقفل الطلبات ثمّ يُدرج الفاتورة (قفلُ مشاركةٍ على صفّ المتجر
 * بالمفتاح الأجنبيّ) ثمّ يطلب `issue` ← `lockInOrder` قفلَه كاملًا. يدان معًا: كلٌّ تمسك المشاركةَ
 * وتنتظر الأخرى فتُسقط PostgreSQL إحداهما (40P01). والفاتورةُ المولودة من طلبٍ لا قيدَ لها (`post`
 * تعود مبكّرًا) — فالتصادمُ من `lockInOrder` لا من الدفتر.
 *
 * ═══ ما يثبته ═══
 * عمليّاتٌ حقيقيّةٌ باتّصالاتٍ مستقلّة على PostgreSQL؛ كلُّ يدٍ تتمهّل بعد إدراج فاتورتها:
 * كلُّ الفواتير تصدر بأرقامٍ فريدة، وكلُّ طلبٍ في فاتورةٍ واحدةٍ لا غير، ولا قيدَ ثانٍ للإيراد.
 */
class TwoHandsBillingTheMonthAtOnceBothFinishTest extends TestCase
{
    use DatabaseTruncation;

    private Business $shop;

    private Customer $company;

    private User $owner;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
        Carbon::setTestNow('2027-02-10 10:00:00');

        $this->shop = Business::create(['name' => 'زهور مسقط', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@two-hands-recv.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->product = Product::create(['business_id' => $this->shop->id, 'name' => 'باقة ورد', 'price' => 10, 'cost' => 4, 'quantity' => 500, 'active' => true]);
        $this->company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة ABC', 'allow_credit_sales' => true, 'monthly_billing' => true, 'payment_terms_days' => 30]);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    /** بيعٌ آجل على الصندوق — طلبٌ غير مفوتَر */
    private function sell(int $qty, ?Product $product = null): int
    {
        $this->postJson('/pos/checkout', [
            'items' => [['id' => ($product ?? $this->product)->id, 'name' => 'باقة ورد', 'qty' => $qty, 'price' => 10]],
            'payment_method' => 'نقدي',
            'credit' => true,
            'customer_id' => $this->company->id,
        ])->assertOk();

        return (int) Order::latest('id')->value('id');
    }

    /**
     * يدٌ تعمل `$count` مرّة — عمليّةٌ أخرى بتطبيقها واتّصالها، وتتمهّل (`$holdMs`) بعد إدراج كلّ فاتورة.
     *
     * @return array{0: resource, 1: array<int, resource>}
     */
    private function hand(int $userId, string $act, int $count, float $startAt, int $holdMs): array
    {
        $c = DB::connection()->getConfig();
        $env = [
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'),
            'DB_CONNECTION' => 'pgsql', 'DB_URL' => '', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            'CACHE_STORE' => 'array', 'SESSION_DRIVER' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array',
            'BROADCAST_CONNECTION' => 'null', 'PULSE_ENABLED' => 'false', 'TELESCOPE_ENABLED' => 'false', 'NIGHTWATCH_ENABLED' => 'false',
        ];
        $code = sprintf(
            'require %s; $app = require %s; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();'
            .' Illuminate\Support\Carbon::setTestNow("2027-02-10 10:00:00");'
            .' $user = App\Models\User::findOrFail(%d); auth()->setUser($user);'
            .' $hold = function () { usleep(%d * 1000); }; App\Models\CustomerInvoice::created($hold);'
            .' $post = function (array $input) { $request = Illuminate\Http\Request::create("/admin/receivables", "POST", $input);'
            .'   $request->setLaravelSession(app("session.store")); app()->instance("request", $request); return $request; };'
            .' while (microtime(true) < %F) { usleep(500); }'
            .' $out = []; for ($i = 0; $i < %d; $i++) {'
            .'   try { %s $out[] = "ok"; }'
            .'   catch (Illuminate\Validation\ValidationException $e) { $out[] = "refused: ".json_encode($e->errors(), JSON_UNESCAPED_UNICODE); }'
            .'   catch (Throwable $e) { $out[] = "failed: ".get_class($e).": ".mb_substr($e->getMessage(), 0, 160); }'
            .' } echo json_encode($out, JSON_UNESCAPED_UNICODE);',
            var_export(base_path('vendor/autoload.php'), true), var_export(base_path('bootstrap/app.php'), true),
            $userId, $holdMs, $startAt, $count, $act,
        );

        $proc = proc_open([PHP_BINARY, '-r', $code], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc, 'تعذّر تشغيل اليد الأخرى');

        return [$proc, $pipes];
    }

    /** @return list<string> */
    private function finish(array $hands): array
    {
        $said = [];
        foreach ($hands as [$proc, $pipes]) {
            $out = stream_get_contents($pipes[1]);
            $err = stream_get_contents($pipes[2]);
            $this->assertSame(0, proc_close($proc), 'سقطت يدٌ: '.mb_substr((string) $err.(string) $out, 0, 800));
            $said = [...$said, ...json_decode((string) $out, true, flags: JSON_THROW_ON_ERROR)];
        }

        return $said;
    }

    private function mils(string|float|null $value): int
    {
        return (int) round(((float) $value) * 1000);
    }

    /** فوترةُ طلبٍ واحدٍ من شاشة الذمم — الطلبُ رقم `$ids[$i]` */
    private function billing(array $ids): string
    {
        return sprintf('$ids = %s; $r = app(App\Http\Controllers\Admin\ReceivablesController::class)->bill($post(["order_ids" => [$ids[$i]]]), %d);'
            .' if ($r->getSession()->has("errors")) { throw new RuntimeException(json_encode($r->getSession()->get("errors")->getMessages(), JSON_UNESCAPED_UNICODE)); }', var_export($ids, true), $this->company->id);
    }

    /** @return array{0: list<int>, 1: list<int>} طلباتُ صنفٍ أوّل وطلباتُ صنفٍ ثانٍ — لا يشتركان في صنف */
    private function orders(): array
    {
        $second = Product::create(['business_id' => $this->shop->id, 'name' => 'باقة ياسمين', 'price' => 10, 'cost' => 4, 'quantity' => 500, 'active' => true]);

        return [[$this->sell(8), $this->sell(12)], [$this->sell(5, $second), $this->sell(7, $second)]];
    }

    private function assertBilledOnceEach(array $ids, int $entriesBefore): void
    {
        $invoices = CustomerInvoice::where('business_id', $this->shop->id)->orderBy('id')->get();
        $this->assertCount(4, $invoices);
        $this->assertCount(4, array_unique($invoices->pluck('number')->all()), 'رقمُ فاتورةٍ مكرّر: '.$invoices->pluck('number')->implode(','));
        foreach ($invoices as $invoice) {
            $this->assertSame(CustomerInvoice::ISSUED, $invoice->status);
            $this->assertSame(1, $invoice->orders()->count());
        }
        // وكلُّ طلبٍ في فاتورةٍ واحدةٍ — بمجموعها بالبيسة
        $this->assertEqualsCanonicalizing($ids, DB::table('customer_invoice_orders')->pluck('order_id')->map(fn ($v) => (int) $v)->all());
        $this->assertSame(320000, (int) round($invoices->sum('total') * 1000));
        // ولا قيدَ ثانٍ للإيراد: ما كُتب عند البيع وحده
        $this->assertSame($entriesBefore, \App\Models\JournalEntry::where('business_id', $this->shop->id)->count());
        $numbers = \App\Models\JournalEntry::where('business_id', $this->shop->id)->pluck('number')->all();
        $this->assertCount(count($numbers), array_unique($numbers), 'رقمُ JV مكرّر');
    }

    public function test_two_hands_billing_orders_of_one_product_at_the_same_moment_both_finish(): void
    {
        $ids = [$this->sell(8), $this->sell(12), $this->sell(5), $this->sell(7)];
        $entriesBefore = \App\Models\JournalEntry::where('business_id', $this->shop->id)->count();

        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($this->owner->id, $this->billing([$ids[0], $ids[1]]), 2, $startAt, 400),
            $this->hand($this->owner->id, $this->billing([$ids[2], $ids[3]]), 2, $startAt, 400),
        ]);

        $this->assertSame(['ok', 'ok', 'ok', 'ok'], $said, 'فوترةٌ رُفضت');
        $this->assertBilledOnceEach($ids, $entriesBefore);
    }

    public function test_two_hands_billing_orders_of_different_products_at_the_same_moment_both_finish(): void
    {
        [$first, $second] = $this->orders();
        $entriesBefore = \App\Models\JournalEntry::where('business_id', $this->shop->id)->count();

        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($this->owner->id, $this->billing($first), 2, $startAt, 400),
            $this->hand($this->owner->id, $this->billing($second), 2, $startAt, 400),
        ]);

        $this->assertSame(['ok', 'ok', 'ok', 'ok'], $said, 'فوترةٌ رُفضت');
        $this->assertBilledOnceEach([...$first, ...$second], $entriesBefore);
    }
}
