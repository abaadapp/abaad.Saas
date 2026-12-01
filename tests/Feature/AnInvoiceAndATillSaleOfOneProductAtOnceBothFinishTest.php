<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Models\WhatsAppChat;
use App\Models\WhatsAppOrderSession;
use App\Support\Ledger;
use App\Support\MarketingSettings;
use App\Support\WhatsAppOrderCheckout;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * فاتورةُ عميلٍ تُكتب لصنفٍ يبيعه الصندوقُ في اللحظة نفسها — من شاشة الفواتير أو من طلب واتساب.
 *
 * كتابةُ الورقة (والزبونِ الجديد) تطلب صفَّ المتجر بمفتاحها الأجنبيّ، ثمّ كتابةُ بندها تطلب صفَّ
 * الصنف. والبيعُ يقفل الصنفَ أوّلًا ثمّ يطلب المتجر. فكان كلٌّ منهما يمسك ما ينتظره الآخر: جمود
 * (40P01) يُسقط البيعَ بخطأ خادم (500). والترتيبُ الواحد: صفوفُ الأصناف بترتيب الرقم ← المتجر
 * (`StockLedger::lockShelves`).
 *
 * كلُّ يدٍ عمليّةُ PHP مستقلّة، وتُبطَّأ وهي ممسكةٌ بأوّل ما يتقاطع ليتداخل الاثنان بالترتيبين.
 * وما انتهى إليه السباق يُقارن بالبيسة بالبابين نفسيهما متتاليين في متجرٍ توأم. وعلى PostgreSQL وحدها.
 */
class AnInvoiceAndATillSaleOfOneProductAtOnceBothFinishTest extends TestCase
{
    use DatabaseTruncation;

    /** يُبطئ الورقةَ بعد أن كُتب صفُّها — وهي ممسكةٌ بصفّ المتجر بمفتاحها */
    private const SLOW_AFTER_PAPER = 'Illuminate\Support\Facades\DB::listen(function ($q) { static $done = false; if (! $done && str_starts_with(strtolower($q->sql), \'insert into "customer_invoices"\')) { $done = true; usleep(900000); } });';

    /** يُبطئ البيعَ بعد أن أقفل صنفَه */
    private const SLOW_AT_SHELF = 'Illuminate\Support\Facades\DB::listen(function ($q) { static $done = false; $sql = strtolower($q->sql); if (! $done && str_contains($q->sql, \'"products"\') && str_contains($sql, \'for update\')) { $done = true; usleep(900000); } });';

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    /** @return array{shop: Business, owner: User, branch: Branch, item: Product, company: Customer, session: WhatsAppOrderSession} */
    private function shop(): array
    {
        $this->n++;
        Carbon::setTestNow('2027-02-10 10:00:00');
        $shop = Business::create(['name' => 'متجر '.$this->n, 'type' => 'عام', 'status' => 'نشط']);
        $shop->forceFill(['site_slug' => 'paper-shelf-'.$this->n, 'customer_invoice_preparation_enabled' => true, 'customer_invoice_preparation_enabled_at' => now()->subDay()])->save();
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        $branch = Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        MarketingSettings::save($shop->id, 'website', ['store_on' => '1', 'store_pay_cod' => '1', 'store_delivery_fee' => '0']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => 'owner'.$this->n.'@paper-shelf.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $item = Product::create(['business_id' => $shop->id, 'name' => 'مزهريّة', 'price' => 10, 'cost' => 4, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        $company = Customer::create(['language' => 'ar', 'business_id' => $shop->id, 'name' => 'شركة', 'phone' => '9'.str_pad((string) (2222222 + $this->n), 7, '0', STR_PAD_LEFT), 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        // وطلبُ واتساب من رقمٍ لا زبونَ له — فيُكتب زبونٌ جديد مع ورقته
        $phone = '968912345'.str_pad((string) $this->n, 2, '0', STR_PAD_LEFT);
        $chat = WhatsAppChat::create(['business_id' => $shop->id, 'phone_number_id' => 'PN-'.$this->n, 'source_mode' => 'own', 'customer_phone' => $phone]);
        $session = WhatsAppOrderSession::create([
            'business_id' => $shop->id, 'chat_id' => $chat->id, 'customer_phone' => $phone, 'state' => WhatsAppOrderSession::CONFIRMING,
            'cart' => [['product_id' => $item->id, 'qty' => 1, 'addons' => []]],
            'details' => ['fulfil' => 'pickup', 'branch_id' => $branch->id, 'name' => 'مريم', 'recipient_self' => true], 'total' => 10,
        ]);

        return compact('shop', 'owner', 'branch', 'item', 'company', 'session');
    }

    /** البابان: الصندوقُ يبيع الصنف، والورقةُ تُكتب له — من الشاشة أو من واتساب */
    private function doors(array $s, string $paper): array
    {
        $till = ['http', 'POST', '/pos/checkout', ['items' => [['id' => $s['item']->id, 'name' => 'مزهريّة', 'qty' => 1, 'price' => 10.0]], 'payment_method' => 'نقدي', 'client_uuid' => 'race-till-'.$s['shop']->id]];

        return [$till, match ($paper) {
            'screen' => ['http', 'POST', route('admin.customerInvoices.store', [], false), [
                'customer_id' => $s['company']->id, 'payment_method' => 'آجل', 'issued_at' => '2027-03-02', 'issue' => true,
                'items' => [['product_id' => $s['item']->id, 'description' => 'مزهريّة', 'quantity' => 1, 'unit_price' => 10]],
            ]],
            'whatsapp' => ['php', '$i = App\Support\WhatsAppOrderCheckout::invoice(App\Models\Business::findOrFail('.$s['shop']->id.'), App\Models\WhatsAppOrderSession::findOrFail('.$s['session']->id.')); echo "invoice ".$i->status;'],
        }];
    }

    /** ما انتهى إليه المتجر بالبيسة — الدفترُ حسابًا حسابًا، والرفّ، والطلبات، والأوراق، والزبائن */
    private function state(array $s): array
    {
        $bid = (int) $s['shop']->id;
        $books = DB::table('journal_lines as l')->join('journal_entries as e', 'e.id', '=', 'l.journal_entry_id')
            ->join('accounts as a', 'a.id', '=', 'l.account_id')->where('e.business_id', $bid)
            ->groupBy('a.code')->orderBy('a.code')->selectRaw('a.code, ROUND(SUM(l.debit) - SUM(l.credit), 3) AS bal')
            ->pluck('bal', 'code')->map(fn ($v) => number_format((float) $v, 3, '.', ''))->filter(fn ($v) => $v !== '0.000')->all();

        return [
            'books' => $books,
            'shelf' => (float) $s['item']->fresh()->quantity,
            'orders' => Order::where('business_id', $bid)->orderBy('id')->get(['number', 'status', 'total'])->map(fn ($o) => [$o->number, $o->status, number_format((float) $o->total, 3, '.', '')])->all(),
            'papers' => CustomerInvoice::where('business_id', $bid)->orderBy('number')->get(['number', 'status', 'total'])->map(fn ($i) => [$i->number, $i->status, number_format((float) $i->total, 3, '.', '')])->all(),
            'paper_lines' => DB::table('customer_invoice_items as ci')->join('customer_invoices as i', 'i.id', '=', 'ci.customer_invoice_id')->where('i.business_id', $bid)->count(),
            'movements' => DB::table('inventory_movements')->where('business_id', $bid)->orderBy('id')->pluck('quantity')->map(fn ($q) => (float) $q)->all(),
            'customers' => Customer::where('business_id', $bid)->count(),
            'entries' => DB::table('journal_entries')->where('business_id', $bid)->count(),
        ];
    }

    /**
     * يدٌ تطلب بابًا على الخادم بالمالك، أو تنادي خدمةً كما ينادي طلبُ واتساب — و`$slow` ما يُبطئها في موضعه.
     *
     * @return array{0: resource, 1: array<int, resource>, 2: string}
     */
    private function hand(array $s, array $door, float $at, string $slow): array
    {
        $c = DB::connection()->getConfig();
        $env = [
            'PATH' => (string) getenv('PATH'), 'HOME' => sys_get_temp_dir(),
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'), 'APP_DEBUG' => 'false', 'APP_TIMEZONE' => (string) config('app.timezone'),
            'DB_CONNECTION' => 'pgsql', 'DB_URL' => '', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            'CACHE_STORE' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array', 'SESSION_DRIVER' => 'array',
            'BROADCAST_CONNECTION' => 'null', 'LOG_CHANNEL' => 'stderr', 'LOG_LEVEL' => 'error', 'PULSE_ENABLED' => 'false', 'TELESCOPE_ENABLED' => 'false', 'NIGHTWATCH_ENABLED' => 'false',
        ];
        $run = $door[0] === 'http'
            ? "\$request = Illuminate\\Http\\Request::create(\$job['uri'], \$job['method'], [], [], [], ['HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'], json_encode(\$job['payload']));\n"
                ."\$response = app(Illuminate\\Contracts\\Http\\Kernel::class)->handle(\$request);\n"
                ."\$body = (string) \$response->getContent();\n"
                ."echo \$response->getStatusCode().(\$response->getStatusCode() >= 500 ? ' '.(str_contains(\$body, '40P01') || str_contains(\$body, 'deadlock') ? 'deadlock' : mb_substr(strip_tags(\$body), 0, 200)) : '');\n"
            : 'try { '.$door[1]." } catch (Throwable \$e) { echo str_contains(\$e->getMessage(), '40P01') || str_contains(\$e->getMessage(), 'deadlock') ? 'deadlock' : get_class(\$e).': '.mb_substr(\$e->getMessage(), 0, 200); }\n";
        $script = (string) tempnam(sys_get_temp_dir(), 'paper');
        file_put_contents($script, "<?php\n[\$self, \$root, \$at, \$job] = \$argv;\n\$job = json_decode(\$job, true);\n"
            ."require \$root.'/vendor/autoload.php';\n\$app = require \$root.'/bootstrap/app.php';\n"
            ."\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();\napp()->setLocale('ar');\n"
            ."Illuminate\\Support\\Carbon::setTestNow('2027-03-02 09:00:00');\n"
            ."auth()->setUser(App\\Models\\User::findOrFail(\$job['owner']));\napp('session')->put('current_branch', \$job['branch']);\n"
            .$slow."\n"
            ."while (microtime(true) < (float) \$at) { usleep(200); }\n"
            .$run);
        $job = ['owner' => $s['owner']->id, 'branch' => $s['branch']->id] + ($door[0] === 'http' ? ['method' => $door[1], 'uri' => $door[2], 'payload' => $door[3]] : []);
        // والخطأُ إلى ملفٍّ لا إلى أنبوب: أثرُ استثناءٍ طويلٌ يملأ الأنبوبَ فتقف اليدُ على الكتابة والأبُ على القراءة
        $proc = proc_open([PHP_BINARY, $script, base_path(), (string) $at, json_encode($job)], [1 => ['pipe', 'w'], 2 => ['file', $script.'.err', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc);

        return [$proc, $pipes, $script];
    }

    /** @return array{0: string, 1: string, 2: string} */
    private function race(array $s, array $first, string $slowFirst, array $second, float $gap): array
    {
        $at = microtime(true) + 2.0;
        $running = [$this->hand($s, $first, $at, $slowFirst), $this->hand($s, $second, $at + $gap, '')];
        $out = [];
        $errors = '';
        foreach ($running as [$proc, $pipes, $script]) {
            $out[] = trim((string) stream_get_contents($pipes[1]));
            fclose($pipes[1]);
            proc_close($proc);
            $log = (string) @file_get_contents($script.'.err');
            $errors .= preg_match('/(SQLSTATE\[[^\]]+\][^\n]{0,160})/', $log, $m) ? $m[1].' ' : mb_substr($log, 0, 300);
            @unlink($script);
            @unlink($script.'.err');
        }

        return [$out[0], $out[1], $errors];
    }

    /** البابان متتاليين في المتجر التوأم — ما يجب أن ينتهي إليه السباق */
    private function inTurn(array $s, array $doors): array
    {
        Carbon::setTestNow('2027-03-02 09:00:00');
        $this->actingAs($s['owner']);
        foreach ($doors as $door) {
            if ($door[0] === 'http') {
                $status = $this->json($door[1], $door[2], $door[3])->status();
                $this->assertContains($status, [200, 201, 302], 'الضابط: البابُ متتاليًا لم يمرّ — '.$door[2]);
            } else {
                $this->assertSame(CustomerInvoice::ISSUED, WhatsAppOrderCheckout::invoice($s['shop']->fresh(), $s['session']->fresh())->status, 'الضابط: ورقةُ واتساب متتاليةً لم تصدر');
            }
        }

        return $this->state($s);
    }

    /**
     * البيعُ والورقةُ معًا — بالترتيبين — يمرّان كلاهما، وينتهيان إلى ما ينتهي إليه الاثنان
     * متتاليين، بالبيسة والقطعة.
     */
    private function bothFinish(string $paper): void
    {
        $twin = $this->shop();
        $expected = $this->inTurn($twin, $this->doors($twin, $paper));
        $this->assertSame(99.0, $expected['shelf'], 'الضابط: البيعُ متتاليًا خصم القطعة');
        $this->assertCount(1, $expected['papers'], 'الضابط: الورقةُ متتاليةً كُتبت');
        if ($dump = getenv('PAPER_STATE_OUT')) {
            $all = is_file($dump) ? (array) json_decode((string) file_get_contents($dump), true) : [];
            $all[$paper] = $expected;
            file_put_contents($dump, json_encode($all, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
        }
        $proof = [];
        $ok = $paper === 'screen' ? '302' : 'invoice صادرة';

        foreach (['الورقةُ تمسك المتجرَ أوّلًا' => true, 'البيعُ يمسك الصنفَ أوّلًا' => false] as $order => $paperFirst) {
            $s = $this->shop();
            [$till, $door] = $this->doors($s, $paper);
            [$x, $y, $err] = $paperFirst
                ? $this->race($s, $door, self::SLOW_AFTER_PAPER, $till, 0.3)
                : $this->race($s, $till, self::SLOW_AT_SHELF, $door, 0.3);
            [$paperOut, $tillOut] = $paperFirst ? [$x, $y] : [$y, $x];
            $proof[$order] = [$paperOut, $tillOut];

            $this->assertSame([$ok, '200'], [$paperOut, $tillOut], "{$paper} — {$order}: بابٌ سقط ({$err})");
            $this->assertEquals($expected, $this->state($s), "{$paper} — {$order}: انتهى السباقُ إلى غير ما ينتهي إليه البابان متتاليين");
        }

        fwrite(STDERR, $paper.' '.json_encode($proof, JSON_UNESCAPED_UNICODE).PHP_EOL);
    }

    public function test_an_invoice_from_the_screen_and_a_till_sale_of_its_product_at_once_both_finish(): void
    {
        $this->bothFinish('screen');
    }

    public function test_a_whatsapp_invoice_and_a_till_sale_of_its_product_at_once_both_finish(): void
    {
        $this->bothFinish('whatsapp');
    }
}
