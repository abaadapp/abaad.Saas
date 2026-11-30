<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Customer;
use App\Models\Order;
use App\Models\PointTransaction;
use App\Models\Product;
use App\Models\Setting;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Ledger;
use App\Support\TillTicket;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * ‏بيعةُ أحمد المعلّقة يرسلها صاحبُ النشاط وأحمدُ في اللحظة نفسها — من جهازين.
 *
 * عمليّتان مستقلّتان باتّصالين مستقلّين، وكلٌّ يُبطئ كتابةَ الطلب ثانيةً فيتشابكان
 * فعلًا. فاتورةٌ واحدة باسم أحمد، ومخزونٌ يُخصم مرّةً، ومعاملةٌ واحدة، وقيدٌ
 * واحد، ونقاطٌ تُكسب مرّةً — ومرسلُها أحدُهما لا كلاهما. على PostgreSQL وحدها.
 */
class AQueuedSaleSentByTwoPeopleAtOnceKeepsItsCashierTest extends TestCase
{
    use DatabaseTruncation;

    private Business $shop;

    private User $owner;

    private User $ahmed;

    private Branch $branch;

    private Customer $customer;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }

        $this->shop = Business::create(['name' => 'ورود الطابور', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        foreach (['loyalty_enabled' => '1', 'loyalty_earn_rate' => '1', 'vat_enabled' => '0'] as $key => $value) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $key, 'value' => $value]);
        }
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@cashier.test',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->ahmed = User::create([
            'business_id' => $this->shop->id, 'name' => 'أحمد', 'email' => 'ahmed@cashier.test',
            'password' => bcrypt('x'), 'role' => 'cashier', 'status' => 'نشط',
        ]);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->customer = Customer::create([
            'business_id' => $this->shop->id, 'name' => 'مريم', 'phone' => '92222223', 'points' => 0, 'language' => 'ar',
        ]);
        $this->product = Product::create([
            'business_id' => $this->shop->id, 'name' => 'باقة', 'price' => 50, 'cost' => 20,
            'quantity' => 10, 'alert_qty' => 1, 'active' => true,
        ]);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    /** ‏مرسلٌ بجلسته — بالمعرّف والتذكرة نفسيهما في الاثنين، ويُبطئ كتابةَ الطلب */
    private const SENDER = <<<'PHP'
App\Models\Order::creating(function () { usleep(1000000); });
$user = App\Models\User::findOrFail($ids['sender']);
auth()->setUser($user);
app('session')->put('current_branch', $ids['branch']);
$request = Illuminate\Http\Request::create('/pos/checkout', 'POST', [], [], [], [
    'HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1',
], json_encode($ids['payload']));
$response = app(Illuminate\Contracts\Http\Kernel::class)->handle($request);
echo $response->getStatusCode().' '.$response->getContent();
PHP;

    /** @param list<array<string, mixed>> $senders */
    private function race(array $senders): array
    {
        $c = DB::connection()->getConfig();
        $env = [
            'PATH' => getenv('PATH'), 'HOME' => sys_get_temp_dir(),
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'), 'APP_DEBUG' => 'false',
            'DB_CONNECTION' => 'pgsql', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            'CACHE_STORE' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array', 'SESSION_DRIVER' => 'array',
            'BROADCAST_CONNECTION' => 'null', 'LOG_CHANNEL' => 'null',
        ];
        $at = microtime(true) + 2.0;
        $runs = [];
        foreach ($senders as $ids) {
            $script = tempnam(sys_get_temp_dir(), 'cashier');
            file_put_contents($script, "<?php\n[\$self, \$root, \$at, \$ids] = \$argv;\n\$ids = json_decode(\$ids, true);\n"
                ."require \$root.'/vendor/autoload.php';\n\$app = require \$root.'/bootstrap/app.php';\n"
                ."\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();\napp()->setLocale('ar');\n"
                ."while (microtime(true) < (float) \$at) { usleep(200); }\n".self::SENDER."\n");
            $proc = proc_open([PHP_BINARY, $script, base_path(), (string) $at, json_encode($ids)],
                [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path(), $env);
            $this->assertIsResource($proc);
            $runs[] = [$proc, $pipes, $script];
        }

        $outs = [];
        foreach ($runs as [$proc, $pipes, $script]) {
            $out = trim(stream_get_contents($pipes[1]).stream_get_contents($pipes[2]));
            fclose($pipes[1]);
            fclose($pipes[2]);
            $code = proc_close($proc);
            @unlink($script);
            $this->assertSame(0, $code, 'سقطت عمليّة: '.$out);
            $outs[] = $out;
        }

        return $outs;
    }

    public function test_the_owner_and_ahmed_sending_ahmeds_sale_at_once_write_it_once_in_ahmeds_name(): void
    {
        // ‏تذكرةُ أحمد كما أصدرها الخادمُ لصفحة صندوقه
        $this->actingAs($this->ahmed);
        session(['current_branch' => $this->branch->id]);
        $ticket = TillTicket::issue();
        $this->assertIsString($ticket);

        $payload = [
            'items' => [['id' => $this->product->id, 'name' => 'باقة', 'qty' => 2]],
            'payment_method' => 'نقدي',
            'customer_id' => $this->customer->id,
            'client_uuid' => 'ahmed-once',
            'replay' => true,
            'queued_at' => now()->getTimestampMs(),
            'till_ticket' => $ticket,
            'till_ticket_seen' => now()->getTimestampMs(),
        ];

        $outs = $this->race([
            ['sender' => $this->owner->id, 'branch' => $this->branch->id, 'payload' => $payload],
            ['sender' => $this->ahmed->id, 'branch' => $this->branch->id, 'payload' => $payload],
        ]);

        $invoices = [];
        foreach ($outs as $out) {
            [$status, $body] = explode(' ', $out, 2);
            $this->assertSame('200', $status, 'كلا الطلبين يُجاب بنجاح: '.$out);
            $invoices[] = json_decode($body, true)['invoice'] ?? null;
        }

        $order = Order::where('business_id', $this->shop->id)->where('client_uuid', 'ahmed-once')->sole();
        $this->assertSame([$order->number, $order->number], $invoices, 'والفاتورةُ نفسُها للاثنين');
        $this->assertSame(1, Order::where('business_id', $this->shop->id)->count());
        $this->assertSame($this->ahmed->id, (int) $order->user_id, 'باسم أحمد أيًّا كان من سبق');
        $this->assertSame('أحمد', $order->employee_name);
        $this->assertSame(TillTicket::VERIFIED, $order->attribution);
        $this->assertContains((int) $order->sent_by_user_id, [$this->owner->id, $this->ahmed->id]);
        $this->assertSame(8, (int) $this->product->fresh()->quantity, 'المخزونُ خُصم مرّةً واحدة');
        $this->assertSame(1, Transaction::where('order_id', $order->id)->count(), 'ومعاملةٌ واحدة');
        // ‏قيدُ البيع وقيدُ تكلفته — كلٌّ مرّةً واحدة
        $entries = DB::table('journal_entries')
            ->where('business_id', $this->shop->id)->where('sourceable_type', Order::class)->where('sourceable_id', $order->id)
            ->groupBy('source')->selectRaw('source, count(*) as n')->pluck('n', 'source')->map(fn ($n) => (int) $n)->all();
        ksort($entries);
        $expected = ['مبيعات' => 1, 'تكلفة مبيعات' => 1];
        ksort($expected);
        $this->assertSame($expected, $entries, 'وقيدٌ واحد لكلّ أثر');
        $this->assertSame(1, PointTransaction::where('customer_id', $this->customer->id)->where('type', 'earn')->count(), 'والنقاطُ كُسبت مرّةً');
    }
    /**
     * ‏والمشروعةُ التي تعذّر إثباتُ بائعها (الصنف أ — في الطابور قبل التذاكر) ترسلها يدان معًا:
     * تُكتب مرّةً بلا بائع — طلبٌ وقيدٌ ومخزونٌ ونقاطٌ مرّةً واحدة.
     */
    public function test_a_legacy_sale_sent_by_two_at_once_is_written_once_without_a_cashier(): void
    {
        $payload = [
            'items' => [['id' => $this->product->id, 'name' => 'باقة', 'qty' => 2]],
            'payment_method' => 'نقدي',
            'customer_id' => $this->customer->id,
            'client_uuid' => 'legacy-once',
            'replay' => true,
            'queued_at' => now()->getTimestampMs(),
        ];

        $outs = $this->race([
            ['sender' => $this->owner->id, 'branch' => $this->branch->id, 'payload' => $payload],
            ['sender' => $this->ahmed->id, 'branch' => $this->branch->id, 'payload' => $payload],
        ]);
        foreach ($outs as $out) {
            $this->assertStringStartsWith('200 ', $out, 'كلا الطلبين يُجاب بنجاح: '.$out);
        }

        $order = Order::where('business_id', $this->shop->id)->where('client_uuid', 'legacy-once')->sole();
        $this->assertSame(1, Order::where('business_id', $this->shop->id)->count());
        $this->assertNull($order->user_id, 'بلا بائع — لا يُنسب إلى أيٍّ من المرسلَين');
        $this->assertSame(TillTicket::UNVERIFIED, $order->attribution);
        $this->assertSame(8, (int) $this->product->fresh()->quantity, 'المخزونُ خُصم مرّةً واحدة');
        $this->assertSame(1, Transaction::where('order_id', $order->id)->count(), 'ومعاملةٌ واحدة');
        $this->assertSame(2, DB::table('journal_entries')->where('business_id', $this->shop->id)
            ->where('sourceable_type', Order::class)->where('sourceable_id', $order->id)->count(), 'قيدُ البيع وقيدُ تكلفته، كلٌّ مرّةً');
        $this->assertSame(1, PointTransaction::where('customer_id', $this->customer->id)->where('type', 'earn')->count(), 'والنقاطُ كُسبت مرّةً');
    }

    /**
     * ‏والمزوّرةُ (الصنف ب — تذكرةٌ نُزعت بعد أن بدأت التذاكر) ترسلها يدان معًا: تُردّ في
     * الاثنين قبل أيّ كتابة — لا طلبَ ولا معاملةَ ولا قيدَ ولا مخزونَ ولا نقاط.
     */
    public function test_a_forged_sale_sent_by_two_at_once_is_refused_in_both_and_writes_nothing(): void
    {
        $this->actingAs($this->ahmed);
        session(['current_branch' => $this->branch->id]);
        $this->assertIsString(TillTicket::issue());
        // ‏أوّلُ تذكرةٍ للمتجر قبل عشر دقائق — والعمليّتان بساعةٍ حقيقيّة لا تُسافر
        DB::table('pos_till_tickets')->update(['issued_at' => now()->subMinutes(10)]);

        $payload = [
            'items' => [['id' => $this->product->id, 'name' => 'باقة', 'qty' => 2]],
            'payment_method' => 'نقدي',
            'customer_id' => $this->customer->id,
            'client_uuid' => 'stripped-twice',
            'replay' => true,
            'queued_at' => now()->getTimestampMs(),
        ];

        $outs = $this->race([
            ['sender' => $this->owner->id, 'branch' => $this->branch->id, 'payload' => $payload],
            ['sender' => $this->ahmed->id, 'branch' => $this->branch->id, 'payload' => $payload],
        ]);
        foreach ($outs as $out) {
            $this->assertStringStartsWith('422 ', $out, 'كلاهما يُردّ: '.$out);
        }

        $this->assertSame(0, Order::where('business_id', $this->shop->id)->count());
        $this->assertSame(10, (int) $this->product->fresh()->quantity);
        $this->assertSame(0, Transaction::count());
        $this->assertSame(0, DB::table('journal_entries')->where('business_id', $this->shop->id)->where('sourceable_type', Order::class)->count());
        $this->assertSame(0, PointTransaction::count());
        $this->assertSame(2, DB::table('activity_logs')->where('subject_type', TillTicket::REVIEW_SUBJECT)
            ->where('description', 'like', '%(no_ticket)%stripped-twice%')->count(), 'وكلُّ ردٍّ مقيَّدٌ بسببه');
    }
}
