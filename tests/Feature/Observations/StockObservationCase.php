<?php

namespace Tests\Feature\Observations;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Expense;
use App\Models\InventoryMovement;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Product;
use App\Models\Setting;
use App\Models\StockAdjustment;
use App\Models\User;
use App\Support\BooksPeriod;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * أساس اختبارات «رصد» ملاحظات المخزون (2026-12-20).
 *
 * ⚠ هذه الاختبارات توثّق السلوك **الحاليّ** لـLaravel كما رُصد، لا السلوك المقصود.
 * تنجح وهي تُثبت ما يحدث فعلًا (ولو كان خاطئًا). لا تُصلح شيئًا ولا تحرس قاعدةً مقصودة؛
 * غرضها أن يرى المالك أرقامًا قبل أن يقرّر ما يُنقل إلى Node. إن تغيّر السلوك بإصلاحٍ لاحق
 * فسقوط اختبارٍ هنا يعني «اعتمد القرار الجديد وحدّث الرصد»، لا أنّ الإصلاح خاطئ.
 *
 * PostgreSQL وحدها (التزامن الحقيقيّ يحتاج معاملتين مفتوحتين معًا)؛ DatabaseTruncation
 * لأنّ العمليّات الأخرى تقرأ ما أُودع فعلًا.
 */
abstract class StockObservationCase extends TestCase
{
    use DatabaseTruncation;

    protected Business $shop;

    protected User $owner;

    protected Branch $muscat;

    protected Branch $salalah;

    protected Business $other;

    protected User $otherOwner;

    protected Branch $otherBranch;

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُرصد على PostgreSQL وحدها');
        }
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');

        [$this->shop, $this->owner, $branches] = $this->makeShop('متجر أ', 'a@obs.test');
        [$this->muscat, $this->salalah] = $branches;
        [$this->other, $this->otherOwner, $otherBranches] = $this->makeShop('متجر ب', 'b@obs.test');
        $this->otherBranch = $otherBranches[0];
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    /** @return array{0: Business, 1: User, 2: list<Branch>} */
    protected function makeShop(string $name, string $mail): array
    {
        $shop = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        $b1 = Branch::create(['business_id' => $shop->id, 'name' => 'مسقط']);
        $b2 = Branch::create(['business_id' => $shop->id, 'name' => 'صلالة']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'مالك '.$name, 'email' => $mail, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);

        return [$shop, $owner, [$b1, $b2]];
    }

    /** يضيف صنفًا من باب نموذج المنتج نفسه (فيُكتب قيد الرصيد الافتتاحيّ) */
    protected function addProduct(string $name, int $qty, string $cost = '5', ?User $as = null, bool $tracks = true): Product
    {
        $as ??= $this->owner;
        $this->actingAs($as)->post(route('admin.products.store'), [
            'name' => $name, 'sku' => 'SKU-'.md5($name.$as->id), 'price' => '9', 'cost' => $cost,
            'quantity' => $qty, 'tracks_stock' => $tracks ? 1 : 0,
        ])->assertSessionHasNoErrors();

        return Product::where('business_id', $as->business_id)->where('name', $name)->firstOrFail();
    }

    /** يقفل الدفاتر حتى تاريخٍ بعد «اليوم» فيصير كلّ قيدٍ جديد في فترة مقفلة */
    protected function closeBooks(string $through = '2027-02-28', ?Business $shop = null): void
    {
        Setting::updateOrCreate(['business_id' => ($shop ?? $this->shop)->id, 'key' => BooksPeriod::SETTING], ['value' => $through]);
    }

    protected function mils(string|float|int|null $v): int
    {
        return (int) round(((float) $v) * 1000);
    }

    /**
     * لقطة قبل/بعد — كلّ ما تقوم عليه الثوابت: الكمية مقابل مجموع الفروع، الحركات، التعديلات،
     * المصروفات، القيود، رصيد حساب المخزون (ملّيم) مقابل Σ الكمية×التكلفة، وتوازن ميزان المراجعة.
     *
     * @return array<string, mixed>
     */
    protected function snap(?Business $shop = null): array
    {
        $shop ??= $this->shop;
        $bid = $shop->id;
        $products = Product::where('business_id', $bid)->orderBy('id')->get();
        $per = [];
        foreach ($products as $p) {
            $per[$p->id] = [
                'qty' => (int) $p->quantity,
                'branches' => (int) BranchStock::where('product_id', $p->id)->sum('quantity'),
            ];
        }
        $tracked = $products->filter(fn ($p) => $p->tracksStock());
        $entryIds = JournalEntry::where('business_id', $bid)->pluck('id');
        $lines = JournalLine::whereIn('journal_entry_id', $entryIds)->get();
        $inv = Ledger::account($bid, 'inventory');
        $invLines = $lines->where('account_id', $inv->id);

        return [
            'products' => $per,
            'qty_total' => (int) $products->sum('quantity'),
            'branch_total' => $per ? array_sum(array_column($per, 'branches')) : 0,
            'movements' => InventoryMovement::where('business_id', $bid)->count(),
            'adjustments' => StockAdjustment::where('business_id', $bid)->count(),
            'expenses' => Expense::withTrashed()->where('business_id', $bid)->count(),
            'entries' => $entryIds->count(),
            'inventory_ledger_mils' => $this->mils($invLines->sum('debit')) - $this->mils($invLines->sum('credit')),
            'inventory_assets_mils' => (int) $tracked->sum(fn ($p) => $this->mils((float) $p->quantity * (float) $p->cost)),
            'tb_balanced' => $this->mils($lines->sum('debit')) === $this->mils($lines->sum('credit')),
        ];
    }

    /** سطر رصدٍ يُكتب في ملفّ إن ضُبط OBS_LOG (لتقرير الأرقام) — لا أثر على النجاح */
    protected function log(string $label, array $data): void
    {
        $file = getenv('OBS_LOG');
        if ($file) {
            file_put_contents($file, '['.static::class.'::'.$this->name().'] '.$label.' '.json_encode($data, JSON_UNESCAPED_UNICODE)."\n", FILE_APPEND);
        }
    }

    /* ═══════════════ عمليّاتٌ حقيقيّة متوازية (نمط TwoHandsOnStockAtOnceBothFinishTest) ═══════════════ */

    /**
     * يدٌ = عمليّة PHP مستقلّة باتّصالها. `$prelude` يُنفَّذ بعد تعريف `$hold` و`$post` وقبل بدء العمل.
     *
     * @return array{0: resource, 1: array<int, resource>}
     */
    protected function hand(int $userId, string $act, float $startAt, string $prelude = ''): array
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
            .' $post = function (array $input) { $request = Illuminate\Http\Request::create("/admin/x", "POST", $input);'
            .'   $request->setLaravelSession(app("session.store")); app()->instance("request", $request); return $request; };'
            .' %s'
            .' while (microtime(true) < %F) { usleep(500); }'
            .' try { %s $out = "ok"; }'
            .' catch (Illuminate\Validation\ValidationException $e) { $out = "refused: ".json_encode($e->errors(), JSON_UNESCAPED_UNICODE); }'
            .' catch (Throwable $e) { $out = "failed: ".get_class($e).": ".mb_substr($e->getMessage(), 0, 200); }'
            .' echo json_encode($out, JSON_UNESCAPED_UNICODE);',
            var_export(base_path('vendor/autoload.php'), true), var_export(base_path('bootstrap/app.php'), true),
            $userId, $prelude, $startAt, $act,
        );

        $proc = proc_open([PHP_BINARY, '-r', $code], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc, 'تعذّر تشغيل اليد');

        return [$proc, $pipes];
    }

    /** @return list<string> جواب كلّ يدٍ بترتيبها */
    protected function finish(array $hands): array
    {
        $said = [];
        foreach ($hands as [$proc, $pipes]) {
            $out = stream_get_contents($pipes[1]);
            $err = stream_get_contents($pipes[2]);
            $this->assertSame(0, proc_close($proc), 'سقطت يدٌ: '.mb_substr((string) $err.(string) $out, 0, 800));
            $said[] = json_decode((string) $out, true, flags: JSON_THROW_ON_ERROR);
        }

        return $said;
    }

    /** يُلقي إن كتبت الشاشةُ أخطاءً في الجلسة (فالرفضُ المنطقيّ لا يظهر استثناءً) */
    protected function throwIfErrors(): string
    {
        return ' if ($r->getSession()->has("errors")) { throw new RuntimeException(json_encode($r->getSession()->get("errors")->getMessages(), JSON_UNESCAPED_UNICODE)); }';
    }

    /** تمهّلٌ مرّةً واحدة عند أوّل قراءةٍ لصنف — أي بعد قراءة دفتر الفروع في بداية الجرد وقبل أيّ قفل */
    protected function holdOnFirstProductRead(int $ms): string
    {
        return sprintf('$held = false; App\Models\Product::retrieved(function () use (&$held) { if (! $held) { $held = true; usleep(%d * 1000); } });', $ms);
    }
}
