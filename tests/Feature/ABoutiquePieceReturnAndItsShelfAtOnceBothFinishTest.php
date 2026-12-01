<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueComponentDue;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerPayment;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueDues;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * قطعةُ بوتيكٍ تعود إلى الرفّ (`BoutiqueDues::returned`) وبابٌ آخر يمسّ رفَّها في اللحظة نفسها.
 *
 * كان الإرجاعُ يأخذ صفَّ المتجر (بعكس قيدها: `undo` ← `Ledger::reverse` ← `post`) قبل صفّ الصنف
 * (`StockLedger::move`)، والبيعُ والإلغاءُ والتصحيحُ تأخذ الصنفَ ثمّ المتجر. فيمسك كلٌّ ما يريده
 * الآخر — جمود (40P01) تُسقط فيه قاعدةُ البيانات أحدَهما. والترتيبُ الواحد: صفوفُ الأصناف بترتيب
 * الرقم ← المتجر (`StockLedger::lockShelves`).
 *
 * كلُّ يدٍ عمليّةُ PHP مستقلّة تدخل من بابها على الخادم، وتُبطَّأ وهي ممسكةٌ بأوّل أقفالها ليتداخل
 * الاثنان بالترتيبين. وما انتهى إليه السباق يُقارن بالبيسة بالعمليّتين نفسيهما متتاليتين في متجرٍ
 * توأم — فلا يتغيّر مبلغٌ ولا مخزونٌ ولا مستحقٌّ بتغيّر الترتيب. وعلى PostgreSQL وحدها.
 */
class ABoutiquePieceReturnAndItsShelfAtOnceBothFinishTest extends TestCase
{
    use DatabaseTruncation;

    /** يُبطئ الإرجاعَ بعد أن أخذ صفَّ المتجر — كما كان يقع قبل الإصلاح */
    private const SLOW_AT_SHOP = 'Illuminate\Support\Facades\DB::listen(function ($q) { static $done = false; if (! $done && str_contains($q->sql, \'"businesses"\') && str_contains(strtolower($q->sql), \'for update\')) { $done = true; usleep(900000); } });';

    /** يُبطئ البابَ الآخر بعد أن أخذ أوّلَ صفٍّ من أصنافه — بقفلٍ صريح (البيع) أو بتعديل الكمّيّة (`StockLedger::move`) */
    private const SLOW_AT_SHELF = 'Illuminate\Support\Facades\DB::listen(function ($q) { static $done = false; $sql = strtolower($q->sql); if (! $done && str_contains($q->sql, \'"products"\') && (str_contains($sql, \'for update\') || str_starts_with($sql, \'update\'))) { $done = true; usleep(900000); } });';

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

    /**
     * متجرٌ بقطعة بوتيكٍ بيعت في باقةٍ ثمّ أُلغيت الباقةُ بلا جواب — فبقيت القطعةُ «لم يُتحقَّق منها»
     * خارج الرفّ، ومستحقُّها قائم. وبيعةٌ ثانيةٌ للقطعة نفسها (منفردةً، قطعتين) تنتظر إلغاءً أو تصحيحًا.
     *
     * @return array{shop: Business, owner: User, branch: Branch, piece: Product, kept: Order, row: int, second: Order, customer: Customer, invoice: int}
     */
    private function shop(): array
    {
        $this->n++;
        Carbon::setTestNow('2027-02-10 10:00:00');
        $shop = Business::create(['name' => 'متجر '.$this->n, 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true, 'boutique_components_enabled' => true, 'order_notes_and_edits_enabled' => true]);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        $branch = Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => 'owner'.$this->n.'@shelves.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $boutique = Boutique::create(['business_id' => $shop->id, 'name' => 'بوتيك أ', 'commission_rate' => 20, 'active' => true]);
        $piece = Product::create(['business_id' => $shop->id, 'name' => 'قطعة فضّة', 'price' => 7, 'cost' => 3, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique->id]);
        $bouquet = Product::create(['business_id' => $shop->id, 'name' => 'باقة', 'price' => 20, 'cost' => 0, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        RecipeItem::create(['business_id' => $shop->id, 'product_id' => $bouquet->id, 'component_product_id' => $piece->id, 'quantity' => 1, 'wastage_percent' => 0]);
        $customer = Customer::create(['language' => 'ar', 'business_id' => $shop->id, 'name' => 'شركة', 'phone' => '9'.str_pad((string) (2222222 + $this->n), 7, '0', STR_PAD_LEFT), 'allow_credit_sales' => true, 'payment_terms_days' => 30]);

        $this->actingAs($owner);
        $kept = $this->sellIn($bouquet, 1);
        OrderCorrection::cancel($kept->fresh(), 'إلغاء بلا جواب');
        $second = $this->sellIn($piece, 2);
        $invoice = CustomerInvoices::issue(CustomerInvoices::create((int) $shop->id, $customer, ['branch_id' => $branch->id], [
            ['product_id' => $bouquet->id, 'description' => 'باقة', 'quantity' => 1, 'unit_price' => 20, 'discount' => 0],
        ], $owner->id), $owner->id);
        $row = (int) collect(BoutiqueDues::piecesOf($kept->fresh()))->first()['id'];
        $this->assertSame('unverified', BoutiqueComponentDue::find($row)->kept_state, 'الضابط: القطعةُ لم يُتحقَّق منها');

        return compact('shop', 'owner', 'branch', 'piece', 'kept', 'row', 'second', 'customer') + ['invoice' => (int) $invoice->id];
    }

    private function sellIn(Product $p, int $qty): Order
    {
        $this->postJson('/pos/checkout', [
            'items' => [['id' => $p->id, 'name' => $p->name, 'qty' => $qty, 'price' => (float) $p->price]],
            'payment_method' => 'نقدي', 'client_uuid' => uniqid('s', true),
        ])->assertOk();

        return Order::where('business_id', $p->business_id)->orderByDesc('id')->firstOrFail();
    }

    /** البابان لكلّ سيناريو — الإرجاعُ أوّلًا دائمًا، والآخرُ ثانيًا */
    private function doors(array $s, string $other): array
    {
        $return = ['POST', route('admin.orders.boutique-pieces', $s['kept']->number, false), ['action' => 'returned', 'pieces' => [$s['row'] => 1]]];
        $line = OrderItem::where('order_id', $s['second']->id)->value('id');

        return [$return, match ($other) {
            'sale' => ['POST', '/pos/checkout', ['items' => [['id' => $s['piece']->id, 'name' => 'قطعة فضّة', 'qty' => 1, 'price' => 7.0]], 'payment_method' => 'نقدي', 'client_uuid' => 'race-sale-'.$s['shop']->id]],
            'cancel' => ['DELETE', route('admin.orders.destroy', $s['second']->number, false), []],
            'correction' => ['PUT', route('admin.orders.items.update', [$s['second']->number, $line], false), ['quantity' => 1, 'reason' => 'أعاد قطعة', 'settle' => 'refunded', 'payment_method' => 'نقدي']],
            'collection' => ['POST', route('admin.customerPayments.store', [], false), ['customer_id' => $s['customer']->id, 'customer_invoice_id' => $s['invoice'], 'amount' => 20, 'method' => 'نقدي', 'occurred_at' => '2027-03-02', 'request_key' => 'race-pay-'.$s['shop']->id]],
        }];
    }

    /** ما انتهى إليه المتجر بالبيسة — الدفترُ حسابًا حسابًا، والرفّ، والمستحقّاتُ نوعًا نوعًا، والطلبات */
    private function state(array $s): array
    {
        $books = DB::table('journal_lines as l')->join('journal_entries as e', 'e.id', '=', 'l.journal_entry_id')
            ->join('accounts as a', 'a.id', '=', 'l.account_id')->where('e.business_id', $s['shop']->id)
            ->groupBy('a.code')->orderBy('a.code')->selectRaw('a.code, ROUND(SUM(l.debit) - SUM(l.credit), 3) AS bal')
            ->pluck('bal', 'code')->map(fn ($v) => number_format((float) $v, 3, '.', ''))->filter(fn ($v) => $v !== '0.000')->all();
        $dues = BoutiqueComponentDue::where('business_id', $s['shop']->id)->groupBy('kind')->orderBy('kind')
            ->selectRaw('kind, COUNT(*) AS n, ROUND(SUM(amount), 3) AS total')->get()
            ->mapWithKeys(fn ($r) => [$r->kind => [(int) $r->n, number_format((float) $r->total, 3, '.', '')]])->all();

        return [
            'books' => $books,
            'shelf' => (float) $s['piece']->fresh()->quantity,
            'dues' => $dues,
            'kept' => BoutiqueComponentDue::where('business_id', $s['shop']->id)->whereNotNull('kept_state')->whereNotNull('live_key')->count(),
            'orders' => Order::where('business_id', $s['shop']->id)->orderBy('id')->pluck('status')->all(),
            'payments' => CustomerPayment::where('business_id', $s['shop']->id)->count(),
            'entries' => DB::table('journal_entries')->where('business_id', $s['shop']->id)->count(),
        ];
    }

    /**
     * يدٌ تطلب بابًا على الخادم بالمالك — و`$slow` ما يُبطئها في موضعه.
     *
     * @return array{0: resource, 1: array<int, resource>, 2: string}
     */
    private function hand(array $s, array $door, float $at, string $slow): array
    {
        [$method, $uri, $payload] = $door;
        $c = DB::connection()->getConfig();
        $env = [
            'PATH' => (string) getenv('PATH'), 'HOME' => sys_get_temp_dir(),
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'), 'APP_DEBUG' => 'false', 'APP_TIMEZONE' => (string) config('app.timezone'),
            'DB_CONNECTION' => 'pgsql', 'DB_URL' => '', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            'CACHE_STORE' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array', 'SESSION_DRIVER' => 'array',
            'BROADCAST_CONNECTION' => 'null', 'LOG_CHANNEL' => 'stderr', 'LOG_LEVEL' => 'error', 'PULSE_ENABLED' => 'false', 'TELESCOPE_ENABLED' => 'false', 'NIGHTWATCH_ENABLED' => 'false',
        ];
        $script = (string) tempnam(sys_get_temp_dir(), 'shelf');
        file_put_contents($script, "<?php\n[\$self, \$root, \$at, \$job] = \$argv;\n\$job = json_decode(\$job, true);\n"
            ."require \$root.'/vendor/autoload.php';\n\$app = require \$root.'/bootstrap/app.php';\n"
            ."\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();\napp()->setLocale('ar');\n"
            ."Illuminate\\Support\\Carbon::setTestNow('2027-03-02 09:00:00');\n"
            ."auth()->setUser(App\\Models\\User::findOrFail(\$job['owner']));\napp('session')->put('current_branch', \$job['branch']);\n"
            .$slow."\n"
            ."while (microtime(true) < (float) \$at) { usleep(200); }\n"
            ."\$request = Illuminate\\Http\\Request::create(\$job['uri'], \$job['method'], [], [], [], ['HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'], json_encode(\$job['payload']));\n"
            ."\$response = app(Illuminate\\Contracts\\Http\\Kernel::class)->handle(\$request);\n"
            ."\$body = (string) \$response->getContent();\n"
            ."echo \$response->getStatusCode().(\$response->getStatusCode() >= 500 ? ' '.(str_contains(\$body, '40P01') || str_contains(\$body, 'deadlock') ? 'deadlock' : mb_substr(strip_tags(\$body), 0, 200)) : '');\n");
        $job = ['owner' => $s['owner']->id, 'branch' => $s['branch']->id, 'method' => $method, 'uri' => $uri, 'payload' => $payload];
        // والخطأُ إلى ملفٍّ لا إلى أنبوب: أثرُ استثناءٍ طويلٌ يملأ الأنبوبَ فتقف اليدُ على الكتابة والأبُ على القراءة
        $errFile = $script.'.err';
        $proc = proc_open([PHP_BINARY, $script, base_path(), (string) $at, json_encode($job)], [1 => ['pipe', 'w'], 2 => ['file', $errFile, 'w']], $pipes, base_path(), $env);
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
        foreach ($doors as [$method, $uri, $payload]) {
            $status = $this->json($method, $uri, $payload)->status();
            $this->assertContains($status, [200, 201, 302], 'الضابط: البابُ متتاليًا لم يمرّ — '.$uri);
        }

        return $this->state($s);
    }

    /**
     * الإرجاعُ والبابُ الآخر معًا — بالترتيبين — يمرّان كلاهما، وينتهيان إلى ما ينتهي إليه
     * الاثنان متتاليين، بالبيسة والقطعة.
     */
    private function bothFinish(string $other): void
    {
        $twin = $this->shop();
        $expected = $this->inTurn($twin, $this->doors($twin, $other));
        // والمتتاليان يُكتبان قبل السباق — ليُقارَن كودُ main بكود الإصلاح بالبيسة ولو سقط السباق على main
        if ($dump = getenv('SHELVES_STATE_OUT')) {
            $all = is_file($dump) ? (array) json_decode((string) file_get_contents($dump), true) : [];
            $all[$other] = $expected;
            file_put_contents($dump, json_encode($all, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
        }
        $proof = [];

        foreach (['الإرجاعُ يمسك المتجرَ أوّلًا' => true, 'الآخرُ يمسك الرفَّ أوّلًا' => false] as $order => $returnFirst) {
            $s = $this->shop();
            [$return, $door] = $this->doors($s, $other);
            [$x, $y, $err] = $returnFirst
                ? $this->race($s, $return, self::SLOW_AT_SHOP, $door, 0.3)
                : $this->race($s, $door, self::SLOW_AT_SHELF, $return, 0.3);
            [$returnStatus, $otherStatus] = $returnFirst ? [$x, $y] : [$y, $x];
            $proof[$order] = [$returnStatus, $otherStatus];

            $this->assertSame(['302', $other === 'sale' ? '200' : '302'], [$returnStatus, $otherStatus], "{$other} — {$order}: بابٌ سقط ({$err})");
            $this->assertEquals($expected, $this->state($s), "{$other} — {$order}: انتهى السباقُ إلى غير ما ينتهي إليه البابان متتاليين");
        }

        fwrite(STDERR, $other.' '.json_encode($proof, JSON_UNESCAPED_UNICODE).PHP_EOL);
    }

    public function test_a_piece_back_on_the_shelf_and_a_sale_of_it_at_once_both_finish(): void
    {
        $this->bothFinish('sale');
    }

    public function test_a_piece_back_on_the_shelf_and_a_cancel_of_another_sale_of_it_at_once_both_finish(): void
    {
        $this->bothFinish('cancel');
    }

    public function test_a_piece_back_on_the_shelf_and_a_correction_of_another_sale_of_it_at_once_both_finish(): void
    {
        $this->bothFinish('correction');
    }

    public function test_a_piece_back_on_the_shelf_and_a_collection_at_once_both_finish(): void
    {
        $this->bothFinish('collection');
    }
}
