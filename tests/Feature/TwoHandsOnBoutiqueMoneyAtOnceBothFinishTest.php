<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueDues;
use App\Support\BoutiqueReturns;
use App\Support\Boutiques;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * يدان تعملان على بوتيكين في متجرٍ واحد في اللحظة نفسها — استردادُ رصيد، واستلامُ مطالبة، وخصمُها من ورقة.
 *
 * ═══ الخلل المظنون ═══
 *
 * `BoutiqueDues::refund` و`BoutiqueReturns::receipt` و`::offset` تقفل صفوفَ البوتيك ثمّ تُدرج ورقةً
 * أو استردادًا (له `business_id` ⇒ قفلُ مشاركةٍ على صفّ المتجر) ثمّ تطلب `Ledger::post` قفلَه كاملًا.
 * بوتيكان مختلفان لا يتشاركان قفلَ صفوفٍ — فكلٌّ تمسك المشاركةَ وتنتظر الأخرى (40P01).
 *
 * عمليّاتٌ حقيقيّة باتّصالاتٍ مستقلّة على PostgreSQL، وكلُّ يدٍ تتمهّل بعد الإدراج فتتقاطع اليدان.
 * (مفتاحُ «صفوف الحركات» `CASH_ROWS` غيرُ متاحٍ في الكود كما يُشحن، فمسارُه لا يُقاس هنا.)
 */
class TwoHandsOnBoutiqueMoneyAtOnceBothFinishTest extends TestCase
{
    use DatabaseTruncation;

    private const PERIOD = '2027-02';

    private Business $shop;

    private User $owner;

    /** @var array<string, Boutique> */
    private array $boutiques = [];

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true, 'boutique_components_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@two-hands-btq.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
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

    private function boutique(string $name): Boutique
    {
        return $this->boutiques[$name] ??= Boutique::create([
            'business_id' => $this->shop->id, 'name' => $name, 'commission_rate' => 20, 'active' => true,
            'returns_terms' => 'all', 'returns_terms_ref' => 'عقد 7',
        ]);
    }

    /** قطعةٌ لهذا البوتيك — تُباع منفردةً أو داخل باقة */
    private function piece(Boutique $b, int $price = 12): Product
    {
        return Product::firstOrCreate(
            ['business_id' => $this->shop->id, 'name' => 'قطعة '.$b->name],
            ['price' => $price, 'cost' => 0, 'quantity' => 999, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $b->id],
        );
    }

    private function sellPiece(Boutique $b, int $qty): Order
    {
        $p = $this->piece($b);
        $this->postJson('/pos/checkout', ['items' => [['id' => $p->id, 'name' => $p->name, 'qty' => $qty, 'price' => 12]], 'payment_method' => 'نقدي', 'client_uuid' => uniqid('c', true)])->assertOk();

        return Order::where('business_id', $this->shop->id)->orderByDesc('id')->firstOrFail();
    }

    /** رصيدٌ للمتجر على البوتيك: باقةٌ فيها قطعتُه بيعت وسُدّدت ورقتُها ثمّ رُدّت — كما في الاختبار القائم */
    private function credit(Boutique $b): void
    {
        $silver = $this->piece($b, 7);
        $set = Product::create(['business_id' => $this->shop->id, 'name' => 'باقة '.$b->name, 'price' => 20, 'cost' => 1, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $set->id, 'component_product_id' => $silver->id, 'quantity' => 1, 'wastage_percent' => 0]);
        $this->postJson('/pos/checkout', [
            'items' => [['id' => $set->id, 'name' => $set->name, 'qty' => 1, 'price' => 20], ['id' => $silver->id, 'name' => $silver->name, 'qty' => 1, 'price' => 7]],
            'payment_method' => 'نقدي', 'client_uuid' => uniqid('c', true),
        ])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->orderByDesc('id')->firstOrFail();
        BoutiqueDues::pay(Boutiques::settle($this->shop->fresh(), $b, self::PERIOD)->fresh(), 'نقدي');
        $items = OrderItem::where('order_id', $order->id)->whereNotNull('boutique_id')->get();
        OrderCorrection::cancel($order->fresh(), 'رُدّ', boutiqueReturned: true, boutiqueLines: $items->mapWithKeys(fn ($i) => [$i->id => ['sellable' => (int) $i->quantity, 'damaged' => 0]])->all());
        $this->assertGreaterThan(0, array_sum(BoutiqueDues::credits($this->shop->id, $b->id)), 'لا رصيدَ للمتجر على '.$b->name);
    }

    /** مطالبةٌ مفتوحة على البوتيك: قطعتان بيعتا وسُدّدت ورقتُهما ثمّ رُدّتا سليمتين */
    private function claim(Boutique $b): void
    {
        $order = $this->sellPiece($b, 2);
        $sheet = Boutiques::settle($this->shop->fresh(), $b, self::PERIOD);
        $this->post(route('admin.expenses.paid', $sheet->expense_id), ['method' => 'نقدي'])->assertSessionHasNoErrors();
        OrderCorrection::cancel($order->fresh(), 'أُعيدتا', null, [(int) OrderItem::where('order_id', $order->id)->value('id') => ['sellable' => 2]]);
        $this->assertSame(BoutiqueReturn::CLAIM, BoutiqueReturn::where('boutique_id', $b->id)->latest('id')->firstOrFail()->status);
    }

    /** يدٌ: عمليّةٌ أخرى بتطبيقها واتّصالها، تتمهّل `$holdMs` بعد إدراج `$holdModel` فيبقى قفلُ المشاركة ممسوكًا */
    private function hand(string $body, string $holdModel, int $holdMs, float $startAt): array
    {
        $c = DB::connection()->getConfig();
        $env = [
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'), 'APP_TIMEZONE' => (string) config('app.timezone'),
            'DB_CONNECTION' => 'pgsql', 'DB_URL' => '', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            'CACHE_STORE' => 'array', 'SESSION_DRIVER' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array',
            'BROADCAST_CONNECTION' => 'null', 'PULSE_ENABLED' => 'false', 'TELESCOPE_ENABLED' => 'false', 'NIGHTWATCH_ENABLED' => 'false',
        ];
        $code = sprintf(
            'require %s; $app = require %s; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();'
            .' Illuminate\Support\Carbon::setTestNow("2027-02-10 10:00:00"); app()->setLocale("ar");'
            .' Illuminate\Support\Facades\Auth::loginUsingId(%d);'
            .' %s::created(function () { usleep(%d * 1000); });'
            .' while (microtime(true) < %F) { usleep(300); }'
            .' $out = "ok"; try { %s } catch (App\Exceptions\SettlementRefused $e) { $out = "refused: ".$e->getMessage(); } catch (Throwable $e) { $out = "failed: ".get_class($e).": ".mb_substr($e->getMessage(), 0, 160); }'
            .' echo json_encode($out, JSON_UNESCAPED_UNICODE);',
            var_export(base_path('vendor/autoload.php'), true), var_export(base_path('bootstrap/app.php'), true),
            $this->owner->id, $holdModel, $holdMs, $startAt, $body,
        );
        $proc = proc_open([PHP_BINARY, '-r', $code], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc, 'تعذّر تشغيل اليد الأخرى');

        return [$proc, $pipes];
    }

    /** @param  list<string>  $bodies  يدٌ لكلّ جسم */
    private function hands(array $bodies, string $holdModel, int $holdMs = 500): array
    {
        $start = microtime(true) + 4;
        $running = array_map(fn (string $b) => $this->hand($b, $holdModel, $holdMs, $start), $bodies);
        $out = [];
        foreach ($running as [$proc, $pipes]) {
            $said = stream_get_contents($pipes[1]);
            $err = stream_get_contents($pipes[2]);
            $this->assertSame(0, proc_close($proc), 'سقطت يدٌ: '.mb_substr((string) $err.(string) $said, 0, 800));
            $out[] = (string) json_decode((string) $said);
        }

        return $out;
    }

    /** الدفترُ بعد السباق: كلُّ قيدٍ متوازنٌ ورقمُه فريد */
    private function assertLedgerIsWhole(): void
    {
        $entries = JournalEntry::where('business_id', $this->shop->id)->get();
        $numbers = $entries->pluck('number')->all();
        $this->assertCount(count($numbers), array_unique($numbers), 'رقمُ JV مكرّر');
        foreach ($entries as $e) {
            $lines = JournalLine::where('journal_entry_id', $e->id)->get();
            $this->assertSame((int) round($lines->sum('debit') * 1000), (int) round($lines->sum('credit') * 1000), 'قيدٌ غيرُ متوازن '.$e->number);
        }
    }

    public function test_two_hands_refunding_two_boutiques_at_the_same_moment_both_finish(): void
    {
        $a = $this->boutique('لمى');
        $b = $this->boutique('سلمى');
        $this->credit($a);
        $this->credit($b);
        $credits = [$a->id => array_sum(BoutiqueDues::credits($this->shop->id, $a->id)), $b->id => array_sum(BoutiqueDues::credits($this->shop->id, $b->id))];

        $refund = fn (Boutique $x) => sprintf('App\\Support\\BoutiqueDues::refund(App\\Models\\Business::find(%d), App\\Models\\Boutique::find(%d), "نقدي");', $this->shop->id, $x->id);
        $said = $this->hands([$refund($a), $refund($b)], 'App\\Models\\BoutiqueSettlement');

        $this->assertSame(['ok', 'ok'], $said, 'استردادٌ لم يكتمل');
        $docs = BoutiqueSettlement::where('business_id', $this->shop->id)->where('kind', BoutiqueSettlement::REFUND)->get();
        $this->assertCount(2, $docs);
        $this->assertCount(2, array_unique($docs->pluck('number')->all()), 'رقمُ سند استردادٍ مكرّر: '.$docs->pluck('number')->implode(','));
        foreach ([$a, $b] as $x) {
            $this->assertSame([], BoutiqueDues::credits($this->shop->id, $x->id), 'بقي رصيدٌ لم يُستردّ');
            $this->assertEquals($credits[$x->id], round((float) $docs->firstWhere('boutique_id', $x->id)->components_credit, 3));
        }
        $this->assertLedgerIsWhole();
    }

    public function test_two_hands_receiving_two_boutiques_claims_at_the_same_moment_both_finish(): void
    {
        $a = $this->boutique('لمى');
        $b = $this->boutique('سلمى');
        $this->claim($a);
        $this->claim($b);
        $open = fn (Boutique $x) => round(BoutiqueReturns::claims($this->shop->id, $x->id)->sum(fn ($c) => BoutiqueReturns::remaining($c)), 3);
        $this->assertGreaterThan(0, $open($a));

        $receipt = fn (Boutique $x) => sprintf('App\\Support\\BoutiqueReturns::receipt(App\\Models\\Business::find(%d), App\\Models\\Boutique::find(%d), %s, "نقدي", "إيصال %d");', $this->shop->id, $x->id, var_export($open($x), true), $x->id);
        $bodies = [$receipt($a), $receipt($b)];
        $said = $this->hands($bodies, 'App\\Models\\BoutiqueReturnRecovery');

        $this->assertSame(['ok', 'ok'], $said, 'استلامٌ لم يكتمل');
        foreach ([$a, $b] as $x) {
            $this->assertSame(0.0, $open($x), 'بقيت مطالبةٌ مفتوحة');
        }
        $this->assertSame(2, DB::table('boutique_return_recoveries')->where('kind', 'receipt')->count());
        $this->assertLedgerIsWhole();
    }

    public function test_two_hands_offsetting_claims_of_two_boutiques_at_the_same_moment_both_finish(): void
    {
        $a = $this->boutique('لمى');
        $b = $this->boutique('سلمى');
        $this->claim($a);
        $this->claim($b);
        $targets = [];
        foreach ([$a, $b] as $x) {
            $this->sellPiece($x, 3);
            $targets[$x->id] = Boutiques::settle($this->shop->fresh(), $x, self::PERIOD);
        }

        $offset = fn (Boutique $x) => sprintf('App\\Support\\BoutiqueReturns::offset(App\\Models\\Business::find(%d), App\\Models\\Boutique::find(%d), App\\Models\\BoutiqueSettlement::find(%d));', $this->shop->id, $x->id, $targets[$x->id]->id);
        $said = $this->hands([$offset($a), $offset($b)], 'App\\Models\\BoutiqueReturnRecovery');

        $this->assertSame(['ok', 'ok'], $said, 'خصمٌ لم يكتمل');
        $this->assertSame(2, DB::table('boutique_return_recoveries')->where('kind', 'offset')->count());
        $this->assertLedgerIsWhole();
    }
}
