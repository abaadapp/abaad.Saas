<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\JobTitle;
use App\Models\Order;
use App\Models\PointTransaction;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\InvoiceLoyalty;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * يدان على نقاط عميلٍ واحد في اللحظة نفسها — لا خصمَ مرّتين ولا إعادةَ مرّتين،
 * ولا يتجاوز ما رُدّ من الفاتورة قيمتَها، ولا يقف طلبٌ على طلب.
 *
 * عمليّاتٌ مستقلّة باتّصالاتٍ مستقلّة تبدأ عند لحظةٍ واحدة. وحيث يلزم تشابكٌ
 * بعينه يُمسك الطرفُ الأوّل قفلَه برهةً (`usleep` في حدث نموذج) فيصل الثاني
 * وهو ممسوك — فيُختبر ترتيبُ الأقفال لا الحظّ.
 *
 * ═══ ترتيبُ الأقفال ═══
 *
 * المتجرُ قبل العميل. بيعةُ الصندوق تُمسك صفَّ المتجر من أوّل صفٍّ تكتبه
 * (مفتاحُه الأجنبيّ يأخذ FOR KEY SHARE)، ثمّ صفَّ العميل حين تكتب طلبَه.
 * والإشعارُ الدائنُ والإلغاءُ يأخذان المتجرَ (الترقيمُ/عكسُ القيد) ثمّ الورقةَ
 * ثمّ العميل. والإصدارُ كان يُمسك العميلَ (`spendPoints`) ثمّ يطلب المتجر —
 * عكسَ الصندوق، فتُسقط PostgreSQL أحدَهما بـ deadlock. وصار يأخذ المتجرَ أوّلًا.
 *
 * ═══ والسياستان مشغّلتان هنا ═══
 *
 * هذه نسخةُ السباقات التي تتغيّر حين تُشغَّل سياستا تصحيح الفواتير (#195) وقواعد نقاط
 * الإرجاع (#292): خصمٌ بمبلغٍ لا يحرّك نقطة، وإرجاعُ النصف بتصحيحٍ يسمّي بنودَه. وملفُّ
 * main (`TwoHandsOnOneCustomersPointsAtOnceTest`) باقٍ كما هو حرفًا ويمرّ والسياستان
 * مطفأتان — فالمطفأُ هو main. والسياستان تُشغَّلان للمتجر في القاعدة (تراهما اليدان)،
 * وتُتاحان في كلّ عمليّةٍ مستقلّة كما أُتيحتا هنا: العمليّةُ لا ترث سجلَّ الاختبار البديل.
 *
 * على PostgreSQL وحدها: SQLite لا تُبقي معاملتين مفتوحتين معًا. ولا
 * `RefreshDatabase`: معاملتُها تُخفي الصفوفَ عن العمليّات، فتُودَع وتُكنَس بعده.
 */
class TwoHandsOnOneCustomersPointsAtOnceWithThePoliciesOnTest extends TestCase
{
    use DatabaseTruncation;
    use TurnsOnAccountingPolicies;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Customer $customer;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }

        app()->setLocale('ar');

        $this->shop = Business::create(['name' => 'ورود التزامن', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        // الاكتسابُ صفر: النقاطُ هنا استبدالٌ وإعادةٌ لا غير، فيُقرأ الرصيدُ بلا ضجيج
        foreach (['loyalty_enabled' => '1', 'loyalty_earn_rate' => '0', 'vat_enabled' => '0'] as $key => $value) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $key, 'value' => $value]);
        }
        JobTitle::create(['business_id' => $this->shop->id, 'name' => 'مدير', 'role' => 'admin']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'race@loyalty.test',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->customer = Customer::create([
            'business_id' => $this->shop->id, 'name' => 'مريم', 'phone' => '91111111',
            'points' => 500, 'language' => 'ar', 'allow_credit_sales' => true,
        ]);
        $this->product = Product::create([
            'business_id' => $this->shop->id, 'name' => 'باقة', 'price' => 100, 'cost' => 40,
            'quantity' => 1000, 'alert_qty' => 1, 'active' => true,
        ]);

        $this->turnOnPolicy($this->shop->id, CustomerInvoiceEdits::POLICY, InvoiceLoyalty::RETURN_RULES);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    /** مسودّةٌ بمئة تطلب `$points` نقطة — خمسمئةٍ بخمسة، فإجماليُّها ٩٥ */
    private function draft(int $points = 500): CustomerInvoice
    {
        return CustomerInvoices::create($this->shop->id, $this->customer, [
            'issued_at' => now()->toDateString(), 'redeem_points' => $points,
        ], [['description' => 'باقة ورد', 'quantity' => 1, 'unit_price' => 100]], $this->owner->id);
    }

    private function issued(int $points = 500): CustomerInvoice
    {
        return CustomerInvoices::issue($this->draft($points), $this->owner->id)->fresh();
    }

    /** عمليّةٌ مستقلّة: تُقلع التطبيق، وتنتظر اللحظة، ثمّ تُنفّذ `$body` — و`$ids` بين يديها */
    private function child(string $body): string
    {
        $script = tempnam(sys_get_temp_dir(), 'points');
        file_put_contents($script, <<<PHP
<?php
[\$self, \$root, \$at, \$ids] = \$argv;
\$ids = json_decode(\$ids, true);
require \$root.'/vendor/autoload.php';
\$app = require \$root.'/bootstrap/app.php';
\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();
app()->setLocale('ar');
// والسياستان متاحتان في هذه العمليّة كما في الاختبار — لا ترث سجلَّه البديل
\$policies = App\\Support\\AccountingPolicies::registry();
foreach ([App\\Support\\CustomerInvoiceEdits::POLICY, App\\Support\\InvoiceLoyalty::RETURN_RULES] as \$key) { \$policies[\$key]['available'] = true; }
App\\Support\\AccountingPolicies::fake(\$policies);
while (microtime(true) < (float) \$at) { usleep(200); }
{$body}
PHP);

        return $script;
    }

    /**
     * يُشغّل العمليّاتِ معًا — وما في `$meanwhile` يجري هنا بعد اللحظة بنصف ثانية.
     *
     * عمليّةٌ تسقط بخطأٍ غير متوقَّع (ومنه deadlock) تُسقط الاختبار بنصّها.
     *
     * @return array{0: array<int, string>, 1: mixed}
     */
    private function race(array $bodies, array $ids, ?\Closure $meanwhile = null): array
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
        foreach ($bodies as $body) {
            $script = $this->child($body);
            $proc = proc_open([PHP_BINARY, $script, base_path(), (string) $at, json_encode($ids)],
                [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path(), $env);
            $this->assertIsResource($proc);
            $runs[] = [$proc, $pipes, $script];
        }

        $result = null;
        if ($meanwhile) {
            while (microtime(true) < $at + 0.5) {
                usleep(1000);
            }
            $result = $meanwhile();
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

        return [$outs, $result];
    }

    /** بيعةُ صندوقٍ بما عرضته الشاشة: مئةُ نقطةٍ بريال — و`$replay` بيعةٌ اكتملت ووصلت من الطابور */
    private function sell(int $redeem, bool $replay = false): TestResponse
    {
        return $this->actingAs($this->owner)->withSession(['current_branch' => $this->branch->id])
            ->postJson(route('pos.checkout'), [
                'items' => [['id' => $this->product->id, 'name' => 'باقة', 'qty' => 1]],
                'payment_method' => 'نقدي',
                'customer_id' => $this->customer->id,
                'client_uuid' => uniqid('race', true),
                'redeem_points' => $redeem,
                'redeem_discount' => round($redeem / 100, 3),
            ] + ($replay ? ['replay' => true] : []));
    }

    /** @return array{sales: float, ar: float, vat: float} */
    private function books(): array
    {
        $b = $this->shop->id;

        return [
            'sales' => round(Ledger::balance($b, 'sales'), 3),
            'ar' => round(Ledger::balance($b, 'receivable'), 3),
            'vat' => round(Ledger::balance($b, 'tax_payable'), 3),
        ];
    }

    /**
     * حين يفوز الإشعار: النقاطُ نصيبُه بالضبط، والدفترُ ينقص مرّةً — لا قيدَ عكسٍ للأصل (#338).
     * الذمّةُ تنقص بقيمة الإشعار وحدها، والمبيعاتُ والضريبةُ كما كانتا قبله.
     */
    private function assertOnlyTheCreditShowed(CustomerInvoice $invoice, array $before, float $credit): void
    {
        $returned = CustomerInvoices::pointsReturned($invoice);
        $this->assertSame(CustomerInvoices::pointsDueBack(500, $credit, (float) $invoice->total), $returned, 'نقاطُ الإشعار بالضبط');
        $this->assertSame(0, PointTransaction::where('customer_invoice_id', $invoice->id)->where('source_key', 'like', '%:reverse')->count());
        $this->assertSame($returned, $this->points());

        $after = $this->books();
        $this->assertSame($before['sales'], $after['sales'], 'المبيعات لم يمسّها عكس');
        $this->assertSame($before['vat'], $after['vat'], 'الضريبةُ لم يمسّها عكس');
        $this->assertSame(round($before['ar'] - $credit, 3), $after['ar'], 'الذمّةُ نقصت بقيمة الإشعار مرّةً');
    }

    private function points(): int
    {
        return (int) DB::table('customers')->where('id', $this->customer->id)->value('points');
    }

    private function spends(): int
    {
        return PointTransaction::where('customer_id', $this->customer->id)->where('type', 'redeem')->count();
    }

    private const ISSUE = <<<'PHP'
// يُمسك صفَّ العميل برهةً بعد الخصم — فيصل الآخرُ وهو ممسوك
App\Models\PointTransaction::created(function () { usleep(800000); });
try {
    App\Support\CustomerInvoices::issue(App\Models\CustomerInvoice::findOrFail(%d));
    echo 'issued';
} catch (RuntimeException $e) {
    echo 'refused';
}
PHP;

    /**
     * إشعاران معًا بأكثرَ من نصف الورقة: يمرّ واحد ويُردّ الآخر.
     *
     * كان الحدُّ يُقرأ قبل المعاملة: يقرأ الاثنان «الباقي ٩٥» فيمرّان، ومجموعُهما
     * ١٢٠ على ورقةٍ بـ٩٥.
     */
    public function test_two_credit_notes_at_once_never_exceed_the_invoice(): void
    {
        $invoice = $this->issued();
        $credit = <<<'PHP'
// يُمسك ما يمسكه برهةً قبل أن يكتب الإشعار — فيصل الآخرُ وقد قرأ حدَّه
App\Models\CustomerCreditNote::creating(function () { usleep(800000); });
try {
    // خصمٌ بمبلغٍ بلا بنود: حدُّ الإشعار يُحرس — ولا يحرّك نقطة (قرارُ المالك 2026-11-28)
    Tests\Support\ReturnNote::discount(App\Models\CustomerInvoice::findOrFail($ids['invoice']), 60);
    echo 'credited';
} catch (RuntimeException|Illuminate\Validation\ValidationException $e) {
    echo 'refused';
}
PHP;

        [$outs] = $this->race([$credit, $credit], ['invoice' => $invoice->id]);

        sort($outs);
        $this->assertSame(['credited', 'refused'], $outs, 'مرّ الإشعاران فوق قيمة الفاتورة');
        $this->assertEqualsWithDelta(60.0, (float) CustomerCreditNote::where('customer_invoice_id', $invoice->id)->sum('amount'), 0.0001);
        // ومبلغٌ بلا بنود لا تُخمَّن منه نقطة — كانت ⌊٥٠٠ × ٦٠ ÷ ٩٥⌋ = ٣١٥ بالنسبة
        $this->assertSame(0, CustomerInvoices::pointsReturned($invoice));
        $this->assertSame(0, $this->points());
    }

    /**
     * إشعارٌ دائن وبيعةُ صندوقٍ للعميل نفسِه معًا — تنتهيان كلتاهما.
     *
     * الإشعارُ يُمسك المتجرَ برهةً قبل أن يعيد النقاط، والصندوقُ يصل في
     * الأثناء فيصرف نقاطًا. وكلاهما يأخذ المتجرَ قبل العميل، فينتظر الثاني
     * الأوّلَ ولا ينتظره الأوّل.
     */
    public function test_a_credit_note_and_a_till_sale_for_one_customer_at_once_both_finish(): void
    {
        $this->customer->update(['points' => 1000]);
        $invoice = $this->issued(); // ٥٠٠ صُرفت، والرصيدُ ٥٠٠
        $credit = <<<'PHP'
App\Models\CustomerCreditNote::created(function () { usleep(1500000); });
// تصحيحٌ بنصف البند يسمّي بنودَه — إشعارُه ٤٧٫٥ ويعيد ⌊٥٠٠ × ٢٫٥ ÷ ٥⌋ = ٢٥٠ كما كانت النسبة
Tests\Support\ReturnNote::byLines(App\Models\CustomerInvoice::findOrFail($ids['invoice']), $ids['owner'], 0.5);
echo 'credited';
PHP;

        [$outs, $sale] = $this->race([$credit], ['invoice' => $invoice->id, 'owner' => $this->owner->id], fn () => $this->sell(300));

        $this->assertSame(['credited'], $outs);
        $sale->assertOk();
        // ٥٠٠ − ٣٠٠ بالصندوق + ٢٥٠ بالإشعار
        $this->assertSame(450, $this->points());
        $this->assertSame(300, (int) Order::where('business_id', $this->shop->id)->value('redeemed_points'));
        $this->assertSame(250, CustomerInvoices::pointsReturned($invoice));
    }

    /**
     * إلغاءٌ وإشعارٌ على الورقة نفسِها معًا: يفوز أحدُهما ويُرفض الآخر — ولا شيءَ يتكرّر.
     * (إلغاءُ ورقةٍ عليها إشعارٌ مرفوض لأنه يعكس قيدَها كلَّه مرّةً ثانية — #338. فمن سبق فاز.)
     */
    public function test_a_cancel_and_a_credit_note_at_once_one_wins_and_points_return_once(): void
    {
        $invoice = $this->issued();
        $cancel = <<<'PHP'
App\Models\PointTransaction::created(function () { usleep(800000); });
try {
    App\Support\CustomerInvoices::cancel(App\Models\CustomerInvoice::findOrFail($ids['invoice']), 'أُلغيت');
    echo 'cancelled';
} catch (RuntimeException $e) {
    echo 'refused';
}
PHP;
        $credit = <<<'PHP'
try {
    // تصحيحٌ بنصف البند يسمّي بنودَه — إشعارُه ٤٧٫٥ ويعيد ⌊٥٠٠ × ٢٫٥ ÷ ٥⌋ = ٢٥٠ كما كانت النسبة
    Tests\Support\ReturnNote::byLines(App\Models\CustomerInvoice::findOrFail($ids['invoice']), $ids['owner'], 0.5);
    echo 'credited';
} catch (RuntimeException|Illuminate\Validation\ValidationException $e) {
    echo 'refused';
}
PHP;

        $before = $this->books();
        [$outs] = $this->race([$cancel, $credit], ['invoice' => $invoice->id, 'owner' => $this->owner->id]);

        $notes = CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count();
        $returned = CustomerInvoices::pointsReturned($invoice);

        if ($outs[0] === 'cancelled') {
            $this->assertSame('refused', $outs[1]);
            $this->assertSame(0, $notes, 'إشعارٌ على فاتورةٍ ملغاة');
            $this->assertSame(CustomerInvoice::CANCELLED, $invoice->fresh()->status);
            $this->assertSame(500, $returned);
            $this->assertSame(500, $this->points());
        } else {
            $this->assertSame(['refused', 'credited'], $outs);
            $this->assertSame(1, $notes);
            $this->assertSame(CustomerInvoice::ISSUED, $invoice->fresh()->status, 'أُلغيت ورقةٌ عليها إشعار');
            $this->assertOnlyTheCreditShowed($invoice, $before, 47.5);
        }
    }

    /**
     * إلغاءٌ وإشعارٌ تتقاطع أقفالُهما — فلا يُسقط أحدُهما الآخر.
     *
     * الإشعارُ يقفل المتجرَ ثمّ الورقة (كتابتُه تطلب صفَّها بمفتاحها الأجنبيّ، ثمّ
     * `returnPointsForCredit`). فإلغاءٌ يقفل الورقةَ ثمّ المتجر (`Ledger::reverse`) ينتظر كلٌّ منهما ما في
     * يد الآخر، فتُسقط القاعدةُ أحدَهما (40P01) ويرى الموظّفُ خطأً لا سببَ له.
     * والترتيبُ الواحد — المتجرُ ثمّ الورقةُ ثمّ العميل — يجعلهما ينتظران ولا
     * يتعارضان: الإشعارُ يصدر، ثمّ يرى الإلغاءُ الإشعارَ فيُرفض بسببه (#338؛ كان ينجح ويعيد الباقي).
     */
    public function test_a_cancel_and_a_credit_note_crossing_their_locks_both_finish(): void
    {
        $invoice = $this->issued();
        $cancel = <<<'PHP'
// يدُ الإلغاء تبدأ بعد أن يمسك الإشعارُ المتجرَ — فتمسك الورقةَ وهو ممسكٌ به
usleep(250000);
try {
    App\Support\CustomerInvoices::cancel(App\Models\CustomerInvoice::findOrFail($ids['invoice']), 'أُلغيت');
    echo 'cancelled';
} catch (Illuminate\Database\QueryException $e) {
    echo 'lock-error:'.$e->getCode();
} catch (RuntimeException $e) {
    echo 'refused';
}
PHP;
        $credit = <<<'PHP'
// يدُ الإشعار تمسك المتجرَ ثمّ تتمهّل قبل أن تكتب الإشعار (والكتابةُ تطلب صفَّ الورقة بمفتاحها الأجنبيّ)
App\Models\Business::retrieved(function () { usleep(1000000); });
try {
    // تصحيحٌ بنصف البند يسمّي بنودَه — إشعارُه ٤٧٫٥ ويعيد ⌊٥٠٠ × ٢٫٥ ÷ ٥⌋ = ٢٥٠ كما كانت النسبة
    Tests\Support\ReturnNote::byLines(App\Models\CustomerInvoice::findOrFail($ids['invoice']), $ids['owner'], 0.5);
    echo 'credited';
} catch (Illuminate\Database\QueryException $e) {
    echo 'lock-error:'.$e->getCode();
} catch (RuntimeException|Illuminate\Validation\ValidationException $e) {
    echo 'refused';
}
PHP;

        $before = $this->books();
        [$outs] = $this->race([$cancel, $credit], ['invoice' => $invoice->id, 'owner' => $this->owner->id]);

        $this->assertSame(['refused', 'credited'], $outs, 'تقاطعُ الأقفال أسقط إحدى اليدين، أو أُلغيت ورقةٌ عليها إشعار');
        $this->assertSame(CustomerInvoice::ISSUED, $invoice->fresh()->status);
        $this->assertSame(1, CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count());
        $this->assertOnlyTheCreditShowed($invoice, $before, 47.5);
    }
}
