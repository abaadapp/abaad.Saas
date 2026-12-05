<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiquePriceAgreement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiquePolicy;
use App\Support\BoutiqueSwitches;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * بيعٌ وتغييرُ اتّفاقٍ في اللحظة نفسها: المرجعُ المحفوظ على البند هو الاتّفاقُ الذي سعّره (#350).
 *
 * والحكمُ للقاعدة لا لشاشةٍ قرأت قبل أن تكتب: الإضافةُ والإنهاءُ يقفلان صفَّ المتجر ثمّ البوتيك،
 * وفهرسٌ فريدٌ لإنهاءٍ واحدٍ لكلّ اتّفاق. وهنا عمليّاتٌ حقيقيّة باتّصالاتٍ مستقلّة على PostgreSQL —
 * فـSQLite لا تُبقي معاملتين معًا.
 */
class TwoHandsASaleAndAnAgreementChangeNameOneAgreementTest extends TestCase
{
    use DatabaseTruncation, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Boutique $boutique;

    private Product $ring;

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك أ', 'commission_rate' => 20, 'active' => true]);
        $this->ring = $this->product('خاتم');
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::AGREED_PRICE, since: '2027-01-01');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    private function product(string $name): Product
    {
        return Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => 12, 'cost' => 0, 'quantity' => 1000, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $this->boutique->id]);
    }

    private function line(string $from, ?string $to, float $price, ?Product $p = null): BoutiquePriceAgreement
    {
        return BoutiquePolicy::record((int) $this->shop->id, $this->boutique, ['product_id' => ($p ?? $this->ring)->id, 'price' => $price, 'starts_on' => $from, 'ends_on' => $to, 'reference' => 'م'], $this->owner->id);
    }

    /** نصُّ الاستدعاء داخل اليد الأخرى */
    private function record(string $from, ?string $to, float $price, ?Product $p = null): string
    {
        return sprintf('App\Support\BoutiquePolicy::record(%d, App\Models\Boutique::find(%d), ["product_id" => %d, "price" => %s, "starts_on" => "%s", "ends_on" => %s, "reference" => "م"], %d);',
            $this->shop->id, $this->boutique->id, ($p ?? $this->ring)->id, $price, $from, $to === null ? 'null' : '"'.$to.'"', $this->owner->id);
    }

    private function endCall(int $agreement, string $on, string $ref = 'قرار'): string
    {
        return sprintf('App\Support\BoutiquePolicy::end(%d, App\Models\Boutique::find(%d), %d, "%s", "%s", %d);', $this->shop->id, $this->boutique->id, $agreement, $on, $ref, $this->owner->id);
    }

    /** بيعٌ حقيقيّ من الصندوق باليد الأخرى — بالمسار نفسِه الذي يختم البند */
    private function saleCall(Product $p): string
    {
        return sprintf('Illuminate\Support\Facades\Auth::guard()->setUser(App\Models\User::find(%d));'
            .' $r = Illuminate\Http\Request::create("/pos/checkout", "POST", [], [], [], ["CONTENT_TYPE" => "application/json", "HTTP_ACCEPT" => "application/json"],'
            .' json_encode(["items" => [["id" => %d, "name" => "x", "qty" => 1, "price" => 12]], "payment_method" => "نقدي", "client_uuid" => uniqid("s", true)]));'
            .' $resp = $app->make(Illuminate\Contracts\Http\Kernel::class)->handle($r);'
            .' if ($resp->getStatusCode() !== 200) { throw new Exception("status ".$resp->getStatusCode().substr($resp->getContent(), 0, 300)); }',
            $this->owner->id, $p->id);
    }

    /** @return array{0: resource, 1: array<int, resource>} */
    private function hand(string $body, float $startAt): array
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
            .' Illuminate\Support\Carbon::setTestNow("2027-02-10 10:00:00");'
            // السجلُّ بنسخته المتاحة — كما يفعل `policyOn` في هذه العمليّة
            .' App\Support\AccountingPolicies::fake(array_map(fn ($e) => ["available" => true] + $e, App\Support\AccountingPolicies::REGISTRY));'
            .' while (microtime(true) < %F) { usleep(300); }'
            .' $out = "ok"; try { %s } catch (Illuminate\Validation\ValidationException $e) { $out = "refused"; } catch (Throwable $e) { $out = get_class($e).": ".$e->getMessage(); }'
            .' echo json_encode($out);',
            var_export(base_path('vendor/autoload.php'), true), var_export(base_path('bootstrap/app.php'), true), $startAt, $body,
        );
        $proc = proc_open([PHP_BINARY, '-r', $code], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc, 'تعذّر تشغيل اليد الأخرى');

        return [$proc, $pipes];
    }

    /**
     * أيدٌ بأجسامها معًا — ردُّ كلٍّ منها بترتيب الأجسام.
     *
     * @param  list<string>  $bodies
     * @return list<string>
     */
    private function hands(array $bodies): array
    {
        $start = microtime(true) + 1.5;
        $running = array_map(fn (string $b) => $this->hand($b, $start), $bodies);
        $out = [];
        foreach ($running as [$proc, $pipes]) {
            $out[] = (string) json_decode(stream_get_contents($pipes[1]));
            $err = stream_get_contents($pipes[2]);
            proc_close($proc);
            $this->assertSame('', trim($err), 'يدٌ انهارت: '.$err);
        }

        return $out;
    }

    /** البندُ: [معرّفُ الاتّفاق، السعرُ] — وبصمةُ صفّه */
    private function itemOf(Product $p): array
    {
        $i = OrderItem::where('product_id', $p->id)->sole();

        return [[(int) $i->boutique_price_agreement_id, (float) $i->boutique_agreed_price], md5(json_encode($i->getAttributes()))];
    }

    public function test_a_sale_racing_a_new_permanent_price_names_the_agreement_whose_price_it_stamped(): void
    {
        foreach (range(1, 4) as $round) {
            $p = $this->product('فضة '.$round);
            $old = $this->line('2027-02-01', null, 8, $p);
            $out = $this->hands([$this->record('2027-02-10', null, 9, $p), $this->saleCall($p)]);
            $this->assertSame(['ok', 'ok'], $out, "الجولة {$round}");
            $new = BoutiquePriceAgreement::where('product_id', $p->id)->where('id', '!=', $old->id)->sole();

            [$pair, $print] = $this->itemOf($p);
            // إمّا القديمُ كلُّه أو الجديدُ كلُّه: المرجعُ والسعرُ من اتّفاقٍ واحد
            $this->assertContains($pair, [[(int) $old->id, 8.0], [(int) $new->id, 9.0]], "مرجعٌ لا يطابق سعرَه في الجولة {$round}");
            // ولا يُعاد كتابةُ البند بعدها
            $this->assertSame($print, $this->itemOf($p)[1]);
        }
    }

    public function test_a_sale_racing_an_ending_names_the_agreement_that_still_priced_it(): void
    {
        foreach (range(1, 3) as $round) {
            $p = $this->product('ذهب '.$round);
            $a = $this->line('2027-02-01', null, 8, $p);
            $out = $this->hands([$this->endCall($a->id, '2027-02-11'), $this->saleCall($p)]);
            $this->assertSame(['ok', 'ok'], $out, "الجولة {$round}");
            // الإنهاءُ من الغد: البيعُ اليومَ باتّفاقه في كلّ ترتيب
            $this->assertSame([[(int) $a->id, 8.0]], [$this->itemOf($p)[0]], "الجولة {$round}");
        }
    }

    public function test_the_settlement_trigger_still_works_on_an_item_that_names_an_agreement(): void
    {
        $p = $this->product('فضة');
        $a = $this->line('2027-02-01', null, 8, $p);
        $this->hands([$this->saleCall($p)]);
        $item = OrderItem::where('product_id', $p->id)->sole();
        $this->assertSame((int) $a->id, (int) $item->boutique_price_agreement_id);
        // قادحُ «بندُ سياسةٍ لا يحمله إلّا ورقةٌ تقرأ التحصيل» يعمل والعمودُ الجديد حاضر: ورقةٌ لا تقرأه تُرفض
        $sheet = DB::table('boutique_settlements')->insertGetId([
            'business_id' => $this->shop->id, 'boutique_id' => $this->boutique->id, 'number' => 'BQ-T-1', 'period' => '2027-02',
            'covered_from' => now(), 'covered_to' => now(), 'gross' => 8, 'commission' => 1.6, 'net' => 6.4, 'lines_count' => 1,
            'kind' => 'settlement', 'issued_at' => now(), 'reads_collection' => false, 'created_at' => now(), 'updated_at' => now(),
        ]);
        // يُتخطّى الصفُّ بلا خطأ (`RETURN NULL`): البندُ لا يلتصق بورقةٍ لا تقرأ التحصيل
        $this->assertSame(0, DB::table('order_items')->where('id', $item->id)->update(['boutique_settlement_id' => $sheet]));
        $this->assertNull(OrderItem::whereKey($item->id)->value('boutique_settlement_id'));
        // وورقةٌ تقرؤه تحمله — والمرجعُ باقٍ
        DB::table('boutique_settlements')->where('id', $sheet)->update(['reads_collection' => true]);
        $this->assertSame(1, DB::table('order_items')->where('id', $item->id)->update(['boutique_settlement_id' => $sheet]));
        $this->assertSame((int) $a->id, (int) OrderItem::whereKey($item->id)->value('boutique_price_agreement_id'));
    }
}
