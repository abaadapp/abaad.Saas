<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\InventoryMovement;
use App\Models\Order;
use App\Models\OrderEdit;
use App\Models\OrderItem;
use App\Models\OrderLineRemoval;
use App\Models\Product;
use App\Models\Setting;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * ‏يدان على بندٍ واحد في اللحظة نفسها — يُزال مرّةً ويُسجَّل مرّةً (موجز المالك W §3).
 *
 * ═══ ما يُحرس ═══
 *
 *   ١) **تصحيحان إلى صفر لبندٍ واحد معًا** (جهازان، أو نقرتان تسبق إحداهما الأخرى
 *      بأجزاء من الثانية): يمضي الأوّل، وينتظر الثاني قفلَ الطلب والبند ثمّ يجده
 *      ذهب فيُرفض برسالة بابه. سجلٌّ واحد، وأثرُ تصحيحٍ واحد، وردٌّ واحد، والرفُّ
 *      يستعيد البند مرّةً واحدة.
 *   ٢) **تصحيحٌ إلى صفر يسابق بيعةَ صندوقٍ على الصنف نفسِه**: ينتهيان كلاهما بلا
 *      جمود، في الترتيبين (التصحيحُ يُمسك أوّلًا، والبيعةُ تُمسك أوّلًا)، والرفُّ في
 *      آخرهما = ما كان − ما بيع + ما رُدّ، بالضبط.
 *
 * ترتيبُ الأقفال كما هو في main: السجلُّ قراءاتٌ بلا قفلٍ جديد تحت قفل الطلب
 * والبند الذي يأخذه البابُ أصلًا، ولا يمسّ الرفَّ بطريقٍ جديد.
 *
 * ═══ والإثبات عمليّاتٌ حقيقيّة ═══
 *
 * كلُّ يدٍ عمليّةُ PHP مستقلّةٌ تُقلع التطبيق باتّصالها، وتبدآن في اللحظة نفسها،
 * وتُبطئ إحداهما معاملتَها وهي ممسكةٌ بأقفالها فيتشابكان فعلًا. على PostgreSQL
 * وحدها: SQLite لا تُبقي معاملتين مفتوحتين معًا.
 */
class TwoHandsRemovingOneSaleLineAtOnceRecordItOnceTest extends TestCase
{
    use DatabaseTruncation;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Product $rose;

    private Product $vase;

    private Product $wrap;

    /** ‏يدٌ تُزيل بندًا إلى صفر — وتُبطئ معاملتَها بعد كتابة سجلّه إن طُلب */
    private const CORRECT = <<<'PHP'
auth()->setUser(App\Models\User::findOrFail($a['owner']));
if ($a['hold'] > 0) {
    App\Models\OrderLineRemoval::created(function () use ($a) { usleep($a['hold']); });
}
$order = App\Models\Order::findOrFail($a['order']);
$item = App\Models\OrderItem::findOrFail($a['item']);
while (microtime(true) < (float) $at) { usleep(200); }
try {
    App\Support\OrderCorrection::setQuantity($order, $item, 0, 'سباق', 'refunded', 'نقدي');
    echo 'ok';
} catch (RuntimeException $e) {
    echo 'refused: '.$e->getMessage();
}
PHP;

    /** ‏يدٌ تبيع من الصندوق — وتُبطئ كتابةَ طلبها إن طُلب */
    private const SELL = <<<'PHP'
if ($a['hold'] > 0) {
    App\Models\Order::creating(function () use ($a) { usleep($a['hold']); });
}
$user = App\Models\User::findOrFail($a['owner']);
auth()->setUser($user);
app('session')->put('current_branch', $a['branch']);
$request = Illuminate\Http\Request::create('/pos/checkout', 'POST', [], [], [], [
    'HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1',
], json_encode($a['payload']));
while (microtime(true) < (float) $at) { usleep(200); }
$response = app(Illuminate\Contracts\Http\Kernel::class)->handle($request);
echo $response->getStatusCode().' '.$response->getContent();
PHP;

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }

        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر اليدين', 'type' => 'محل ورد', 'status' => 'نشط']);
        $this->shop->forceFill(['order_notes_and_edits_enabled' => true])->save();
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'two-hands-zero@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);

        $this->rose = $this->product('وردة', 10, 4);
        $this->vase = $this->product('مزهرية', 7, 3);
        $this->wrap = $this->product('غلاف', 5, 1);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    private function product(string $name, float $price, float $cost): Product
    {
        $product = Product::create([
            'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => $cost,
            'quantity' => 20, 'alert_qty' => 1, 'active' => true,
        ]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $product->id, 'quantity' => 20]);

        return $product;
    }

    /** بيعةٌ بثلاثة أسطر: وردتان، ومزهرية، وغلاف */
    private function sale(): Order
    {
        $this->actingAs($this->owner)->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => [
                ['id' => $this->rose->id, 'name' => 'وردة', 'qty' => 2, 'price' => 10],
                ['id' => $this->vase->id, 'name' => 'مزهرية', 'qty' => 1, 'price' => 7],
                ['id' => $this->wrap->id, 'name' => 'غلاف', 'qty' => 1, 'price' => 5],
            ],
            'payment_method' => 'نقدي', 'client_uuid' => uniqid('hands', true),
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function shelf(Product $product): float
    {
        return (float) BranchStock::where('branch_id', $this->branch->id)->where('product_id', $product->id)->value('quantity');
    }

    /**
     * يشغّل الأيدي معًا — كلٌّ عمليّةٌ تُقلع التطبيق وتنتظر اللحظةَ نفسها.
     *
     * @param  list<array{0: string, 1: array<string, mixed>, 2?: float}>  $hands  [النصّ، معطياته، تأخيرُ بدئه بالثواني]
     * @return list<string>
     */
    private function hands(array $hands): array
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
        $base = microtime(true) + 2.5;
        $runs = [];
        foreach ($hands as $hand) {
            [$body, $args] = $hand;
            $at = $base + ($hand[2] ?? 0.0);
            $script = tempnam(sys_get_temp_dir(), 'hands');
            file_put_contents($script, "<?php\n[\$self, \$root, \$at, \$a] = \$argv;\n\$a = json_decode(\$a, true);\n"
                ."require \$root.'/vendor/autoload.php';\n\$app = require \$root.'/bootstrap/app.php';\n"
                ."\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();\napp()->setLocale('ar');\n"
                .$body."\n");
            $proc = proc_open([PHP_BINARY, $script, base_path(), (string) $at, json_encode($args)],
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
            $this->assertStringNotContainsString('40P01', $out, 'جمود: '.$out);
            $this->assertStringNotContainsString('deadlock', strtolower($out), 'جمود: '.$out);
            $outs[] = $out;
        }

        return $outs;
    }

    public function test_two_hands_sending_one_line_to_zero_at_once_remove_and_record_it_once(): void
    {
        $order = $this->sale();
        $vase = OrderItem::where('order_id', $order->id)->where('product_id', $this->vase->id)->firstOrFail();
        $this->assertSame(19.0, $this->shelf($this->vase));

        // ‏كلتاهما تُبطئ معاملتَها بعد السجلّ ثانية — من سبق يُمسك والآخر ينتظره
        $args = ['owner' => $this->owner->id, 'order' => $order->id, 'item' => $vase->id, 'hold' => 1_000_000];
        $outs = $this->hands([[self::CORRECT, $args], [self::CORRECT, $args]]);

        sort($outs);
        $this->assertSame('ok', $outs[0], implode(' | ', $outs));
        $this->assertSame('refused: '.__('حُذف هذا البند من الفاتورة قبل أن يصل تصحيحك.'), $outs[1], 'الثانيةُ لم تُرفض برسالة بابها');

        $this->assertNull(OrderItem::find($vase->id));
        $this->assertSame(1, OrderLineRemoval::where('business_id', $this->shop->id)->count(), 'سجلّان لبندٍ واحد');
        $this->assertSame(1, OrderEdit::where('order_id', $order->id)->where('kind', OrderEdit::LINE)->count(), 'أثرا تصحيحٍ لبندٍ واحد');
        $this->assertSame(20.0, $this->shelf($this->vase), 'المزهريةُ عادت إلى الرفّ مرّتين أو لم تعد');
        $this->assertSame(2, InventoryMovement::where('business_id', $this->shop->id)->where('product_id', $this->vase->id)->count(), 'حركتا المزهرية: بيعُها وردُّها مرّةً — لا ردٌّ ثانٍ');
        $this->assertSame(7.0, round((float) Transaction::where('order_id', $order->id)->where('kind', Transaction::ORDER_REFUND)->sum('amount'), 3), 'رُدّ ثمنُ المزهرية مرّتين');
        $this->assertSame(25.0, (float) $order->fresh()->total);
    }

    /** @return array<string, array{0: string}> */
    public static function whoHoldsFirst(): array
    {
        return [
            'التصحيحُ يُمسك أوّلًا' => ['correction'],
            'البيعةُ تُمسك أوّلًا' => ['sale'],
        ];
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('whoHoldsFirst')]
    public function test_a_line_to_zero_and_a_till_sale_of_the_same_product_both_finish_in_either_order(string $first): void
    {
        $order = $this->sale();
        $vase = OrderItem::where('order_id', $order->id)->where('product_id', $this->vase->id)->firstOrFail();
        $this->assertSame(19.0, $this->shelf($this->vase));

        $correct = ['owner' => $this->owner->id, 'order' => $order->id, 'item' => $vase->id, 'hold' => $first === 'correction' ? 1_500_000 : 0];
        $sell = ['owner' => $this->owner->id, 'branch' => $this->branch->id, 'hold' => $first === 'sale' ? 1_500_000 : 0, 'payload' => [
            'items' => [['id' => $this->vase->id, 'name' => 'مزهرية', 'qty' => 3, 'price' => 7]],
            'payment_method' => 'نقدي', 'client_uuid' => 'hands-sale-'.$first,
        ]];
        // ‏من يُمسك أوّلًا يبدأ أوّلًا، والآخر بعده بثلث ثانية وهو ممسك
        $outs = $first === 'correction'
            ? $this->hands([[self::CORRECT, $correct, 0.0], [self::SELL, $sell, 0.35]])
            : $this->hands([[self::SELL, $sell, 0.0], [self::CORRECT, $correct, 0.35]]);

        [$correction, $sale] = $first === 'correction' ? $outs : [$outs[1], $outs[0]];
        $this->assertSame('ok', $correction, 'التصحيحُ لم يمضِ: '.$correction);
        $this->assertStringStartsWith('200 ', $sale, 'البيعةُ لم تمضِ: '.$sale);

        // ‏الرفُّ: ٢٠ − ١ (البيعةُ الأولى) + ١ (التصحيح) − ٣ (البيعةُ الجديدة) = ١٧
        $this->assertSame(17.0, $this->shelf($this->vase), 'الرفُّ لا يساوي ما بيع وما رُدّ');
        $this->assertSame(17, (int) $this->vase->fresh()->quantity);
        $this->assertSame(1, OrderLineRemoval::where('business_id', $this->shop->id)->count());
        $this->assertSame(2, Order::where('business_id', $this->shop->id)->count());
        $this->assertSame(1, Order::where('business_id', $this->shop->id)->where('client_uuid', 'hands-sale-'.$first)->count());
        $this->assertSame(7.0, round((float) Transaction::where('order_id', $order->id)->where('kind', Transaction::ORDER_REFUND)->sum('amount'), 3));
    }
}
