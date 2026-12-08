<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiquePriceAgreement;
use App\Models\BoutiquePriceAgreementEnding;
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
 * أيدٌ في اللحظة نفسها على السعر المتّفق عليه — إنهاءٌ وإضافةٌ وبيع (#349).
 *
 * والحكمُ للقاعدة لا لشاشةٍ قرأت قبل أن تكتب: الإضافةُ والإنهاءُ يقفلان صفَّ المتجر ثمّ البوتيك،
 * وفهرسٌ فريدٌ لإنهاءٍ واحدٍ لكلّ اتّفاق. وهنا عمليّاتٌ حقيقيّة باتّصالاتٍ مستقلّة على PostgreSQL —
 * فـSQLite لا تُبقي معاملتين معًا.
 */
class TwoHandsOnOneAgreedPriceKeepItConsistentTest extends TestCase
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

    /** لا مؤقّتان متقاطعان بآخر يومٍ فعليٍّ لكلٍّ منهما، ولا اتّفاقان من النوع نفسه ببداية واحدة */
    private function assertNoConflict(?Product $p = null): void
    {
        $lines = BoutiquePolicy::linesOf((int) $this->shop->id, (int) $this->boutique->id, (int) ($p ?? $this->ring)->id);
        $last = BoutiquePolicy::lastDays($lines);
        $temps = $lines->filter(fn ($r) => $r->ends_on !== null)->values();
        foreach ($temps as $i => $x) {
            foreach ($temps->slice($i + 1) as $y) {
                $xe = $last[$x->id] ?? $x->ends_on->toDateString();
                $ye = $last[$y->id] ?? $y->ends_on->toDateString();
                $this->assertFalse($x->starts_on->toDateString() <= $ye && $y->starts_on->toDateString() <= $xe, "مؤقّتان متقاطعان: {$x->id} و{$y->id}");
            }
        }
        $keys = $lines->map(fn ($r) => $r->starts_on->toDateString().'|'.($r->ends_on === null ? 'p' : 't'));
        $this->assertSame($keys->count(), $keys->unique()->count(), 'اتفاقان من النوع نفسه ببداية واحدة');
    }

    /* ═══════════ ١ — إنهاءان معًا ═══════════ */

    public function test_three_hands_ending_one_agreement_write_one_ending(): void
    {
        $a = $this->line('2027-02-10', null, 9);
        // الطلبُ نفسُه ثلاثًا: يُكتب مرّةً والبقيّةُ تردّه
        $out = $this->hands(array_fill(0, 3, $this->endCall($a->id, '2027-02-20')));
        $this->assertSame(['ok', 'ok', 'ok'], $out);
        $this->assertSame(1, BoutiquePriceAgreementEnding::count());
        $this->assertSame(1, DB::table('activity_logs')->where('description', 'like', 'إنهاء سعر متفق عليه%')->count(), 'سجلٌّ مكرَّر');
    }

    public function test_three_hands_ending_one_agreement_on_different_days_one_wins(): void
    {
        $a = $this->line('2027-02-10', null, 9);
        $out = $this->hands([$this->endCall($a->id, '2027-02-15'), $this->endCall($a->id, '2027-02-18'), $this->endCall($a->id, '2027-02-21')]);
        sort($out);
        $this->assertSame(['ok', 'refused', 'refused'], $out);
        $this->assertSame(1, BoutiquePriceAgreementEnding::count());
        $this->assertNull(BoutiquePolicy::agreed((int) $this->shop->id, $this->ring, null, Carbon::parse('2027-02-22')));
    }

    /* ═══════════ ٢ — إضافةٌ وإنهاءٌ معًا ═══════════ */

    public function test_a_create_and_an_end_at_once_never_leave_overlapping_offers(): void
    {
        foreach (range(1, 4) as $round) {
            $p = $this->product('خاتم '.$round);
            $t1 = $this->line('2027-02-15', '2027-02-25', 8, $p);
            // الإنهاءُ يُحرّر 02-18 فما بعد؛ والإضافةُ تتقاطع مع النافذة قبل الإنهاء وتتجاوره بعده
            $out = $this->hands([$this->endCall($t1->id, '2027-02-18'), $this->record('2027-02-20', '2027-02-22', 7, $p)]);
            $this->assertSame('ok', $out[0], "الإنهاء {$round}");
            $this->assertContains($out[1], ['ok', 'refused'], "الإضافة {$round}");
            $this->assertNoConflict($p);
            // والحالُ النهائيّةُ تفسّرها ترتيبٌ واحدٌ من اثنين
            $this->assertSame($out[1] === 'ok' ? 2 : 1, BoutiquePriceAgreement::where('product_id', $p->id)->count(), "الجولة {$round}");
        }
    }

    /* ═══════════ ٣ — اتفاقان متعارضان معًا ═══════════ */

    public function test_two_hands_creating_the_same_start_and_kind_one_succeeds(): void
    {
        foreach (range(1, 3) as $round) {
            $p = $this->product('سوار '.$round);
            $out = $this->hands([$this->record('2027-02-12', null, 9, $p), $this->record('2027-02-12', null, 10, $p)]);
            sort($out);
            $this->assertSame(['ok', 'refused'], $out, "الجولة {$round}");
            $this->assertSame(1, BoutiquePriceAgreement::where('product_id', $p->id)->count());
        }
    }

    public function test_three_hands_creating_overlapping_temporary_offers_one_succeeds(): void
    {
        $p = $this->product('قرط');
        $out = $this->hands([$this->record('2027-02-12', '2027-02-14', 9, $p), $this->record('2027-02-14', '2027-02-16', 8, $p), $this->record('2027-02-13', '2027-02-15', 7, $p)]);
        sort($out);
        $this->assertSame(['ok', 'refused', 'refused'], $out);
        $this->assertSame(1, BoutiquePriceAgreement::where('product_id', $p->id)->count());
        $this->assertNoConflict($p);
    }

    public function test_the_identical_price_sent_by_three_hands_is_written_once(): void
    {
        $p = $this->product('عقد');
        $out = $this->hands(array_fill(0, 3, $this->record('2027-02-12', null, 9, $p)));
        $this->assertSame(['ok', 'ok', 'ok'], $out);
        $this->assertSame(1, BoutiquePriceAgreement::where('product_id', $p->id)->count());
    }

    /* ═══════════ ٤ — بيعٌ مع تغيير السعر أو إنهائه ═══════════ */

    /** @return array{0: ?float, 1: ?string, 2: string} سعرُ البند وسياستُه وبصمةُ صفّه */
    private function itemOf(Product $p): array
    {
        $i = OrderItem::where('product_id', $p->id)->sole();

        return [$i->boutique_agreed_price === null ? null : (float) $i->boutique_agreed_price, $i->boutique_policy, md5(json_encode($i->getAttributes()))];
    }

    public function test_a_sale_at_once_with_a_price_change_stamps_the_old_price_or_the_new_one_and_is_never_rewritten(): void
    {
        foreach (range(1, 4) as $round) {
            $p = $this->product('فضة '.$round);
            $this->line('2027-02-01', null, 8, $p);
            // دائمٌ أحدثُ يبدأ اليومَ فيحلّ محلَّ الأوّل — والبيعُ في اللحظة نفسها
            $out = $this->hands([$this->record('2027-02-10', null, 9, $p), $this->saleCall($p)]);
            $this->assertSame(['ok', 'ok'], $out, "الجولة {$round}");

            [$price, $policy, $print] = $this->itemOf($p);
            $this->assertContains($price, [8.0, 9.0], "سعرٌ ليس القديمَ ولا الجديد في الجولة {$round}");
            $this->assertSame('collected', $policy);
            // وبعد الاستقرار: ما بعدَه يُباع بالجديد، والبندُ الأوّلُ لم يُمسّ
            $this->actingAs($this->owner)->postJson('/pos/checkout', ['items' => [['id' => $p->id, 'name' => 'x', 'qty' => 1, 'price' => 12]], 'payment_method' => 'نقدي', 'client_uuid' => uniqid('s', true)])->assertOk();
            $this->assertSame(9.0, (float) OrderItem::where('product_id', $p->id)->orderByDesc('id')->value('boutique_agreed_price'));
            $this->assertSame($print, md5(json_encode(OrderItem::where('product_id', $p->id)->orderBy('id')->first()->getAttributes())), 'أُعيدت كتابةُ بندٍ بيع');
        }
    }

    public function test_a_sale_at_once_with_an_ending_never_takes_a_price_from_after_the_ending_day(): void
    {
        foreach (range(1, 4) as $round) {
            $p = $this->product('ذهب '.$round);
            $a = $this->line('2027-02-01', null, 8, $p);
            // الإنهاءُ يسري من اليوم: آخرُ يومٍ له أمس — فمن يقرأ بعد اكتماله لا يرى 8
            $out = $this->hands([$this->endCall($a->id, '2027-02-11'), $this->saleCall($p)]);
            $this->assertSame(['ok', 'ok'], $out, "الجولة {$round}");
            // يسري من الغد: البيعُ اليومَ بالسعر المتّفق عليه في كلّ ترتيب
            [$price, , $print] = $this->itemOf($p);
            $this->assertSame(8.0, $price, "الجولة {$round}");
            $this->assertSame($print, $this->itemOf($p)[2]);
        }

        // والإنهاءُ الذي يسري اليوم لا يُقبل أصلًا (لا قبل اليوم، ولا في بداية الاتفاق): فلا بيعَ بعد يومه بسعره
        $p = $this->product('نحاس');
        $a = $this->line('2027-02-01', null, 8, $p);
        $this->hands([$this->endCall($a->id, '2027-02-11')]);
        Carbon::setTestNow('2027-02-11 10:00:00');
        $this->assertNull(BoutiquePolicy::agreed((int) $this->shop->id, $p, null));
    }
}
