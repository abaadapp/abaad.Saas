<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Invoice;
use App\Models\PlatformInvoiceSend;
use App\Models\User;
use App\Support\Billing;
use App\Support\Platform\InvoiceSends;
use App\Support\Platform\PlatformPaper;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;
use Tests\Support\SubscriptionAddons;
use Tests\TestCase;

/**
 * يدان على فاتورة منصّةٍ واحدةٍ في اللحظة نفسها — إرسالٌ واحد، ورابطٌ آمنٌ واحد.
 *
 * نافذةٌ أولى باتّصالها تكتب وتُمسك معاملتها، والثانيةُ تصل وهي مفتوحة:
 *
 *   - الإرسال: الأولى تأخذ قفلَ الشركة (كما يأخذه `InvoiceSends::send`) وتكتب طلبَ إرسالها؛ الثانيةُ تنتظرها
 *     ثمّ تجد طلبَها فتعيده ولا تكتب ثانيًا ولا تضع مهمّةً في الطابور.
 *   - الرابط: الأولى تكتب رمزَ الرابط؛ الثانيةُ تنتظر صفَّ الفاتورة ثمّ تعيد رابطَ الأولى — لا رمزَ ثانٍ يُبطل الأوّل.
 *
 * بياناتٌ وهميّة؛ `Http::fake` و`Queue::fake` فلا رسالةَ تخرج.
 */
class TwoHandsOnOnePlatformInvoiceMakeOneSendAndOneLinkTest extends TestCase
{
    use DatabaseTruncation;
    use SubscriptionAddons;

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }

        Http::fake();
        Queue::fake();
        $this->seedPlans();
        $this->launch();
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    /** @return resource */
    private function aFirstWindow(string $sql)
    {
        $c = DB::connection()->getConfig();
        $dsn = sprintf('pgsql:host=%s;port=%s;dbname=%s', $c['host'], $c['port'] ?? 5432, $c['database']);
        $code = sprintf(
            '$p = new PDO(%s, %s, %s); $p->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);'
            .' $p->beginTransaction(); $p->exec(%s); usleep(1500000); $p->commit();',
            var_export($dsn, true), var_export((string) $c['username'], true), var_export((string) ($c['password'] ?? ''), true),
            var_export($sql, true),
        );

        $proc = proc_open([PHP_BINARY, '-r', $code], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
        $this->assertIsResource($proc, 'تعذّر تشغيل النافذة الأخرى');
        usleep(600_000);

        return $proc;
    }

    /** @return array{0: Business, 1: Invoice} */
    private function aFrozenInvoice(string $email): array
    {
        [$business] = $this->shop('basic', $email);
        $invoice = Billing::renew($business, 'monthly')['invoice']->fresh();
        $this->assertNotNull($invoice->paper, 'فاتورةُ التجديد لم تُجمَّد ورقتُها');

        return [$business, $invoice];
    }

    public function test_the_second_send_waits_for_the_shop_lock_and_returns_the_first(): void
    {
        [$business, $invoice] = $this->aFrozenInvoice('send-race@shop.om');
        $admin = User::factory()->create(['role' => 'super_admin', 'business_id' => null]);

        // بساعة التطبيق لا ساعة القاعدة: نافذةُ «قبل لحظات» تُقاس بها
        $at = now()->toDateTimeString();

        $proc = $this->aFirstWindow(
            "SELECT id FROM businesses WHERE id = {$business->id} FOR UPDATE;"
            .'INSERT INTO platform_invoice_sends (business_id, invoice_id, kind, language, phone, status, attempts, created_at, updated_at)'
            ." VALUES ({$business->id}, {$invoice->id}, 'link', 'ar', '96890000001', 'queued', 0, '{$at}', '{$at}');"
        );
        $started = microtime(true);

        $out = InvoiceSends::send($business, $invoice, InvoiceSends::LINK, $admin);

        $waited = microtime(true) - $started;
        $this->assertSame(0, proc_close($proc), 'سقطت النافذةُ الأولى');
        $this->assertGreaterThan(0.4, $waited, 'لم تنتظر الثانيةُ الأولى — لم يُثبَت السباق');

        $this->assertSame(1, PlatformInvoiceSend::where('invoice_id', $invoice->id)->count(), 'طلبا إرسالٍ لفاتورةٍ واحدة');
        $this->assertSame($out['send']->id, PlatformInvoiceSend::where('invoice_id', $invoice->id)->value('id'));
        Queue::assertNothingPushed();
        Http::assertNothingSent();
    }

    public function test_the_second_link_waits_for_the_invoice_row_and_returns_the_first_token(): void
    {
        [, $invoice] = $this->aFrozenInvoice('link-race@shop.om');
        // الرابطُ للفاتورة النهائيّة المدفوعة وحدَها
        Billing::markPaid($invoice);
        $invoice = $invoice->fresh();
        $until = now()->addDays(30)->toDateTimeString();
        $token = Str::random(48);
        $hash = hash('sha256', $token);
        $enc = Crypt::encryptString($token);

        $proc = $this->aFirstWindow(
            "UPDATE invoices SET share_token_hash = '{$hash}', share_token_enc = '{$enc}', share_expires_at = '{$until}' WHERE id = {$invoice->id} AND share_token_hash IS NULL;"
        );
        $started = microtime(true);

        $url = PlatformPaper::shareUrl($invoice);

        $waited = microtime(true) - $started;
        $this->assertSame(0, proc_close($proc), 'سقطت النافذةُ الأولى');
        $this->assertGreaterThan(0.4, $waited, 'لم تنتظر الثانيةُ الأولى — لم يُثبَت السباق');

        $this->assertNotNull($url);
        $this->assertStringEndsWith('/'.$token, (string) $url, 'كتبت الثانيةُ رمزًا آخر فأبطلت رابطَ الأولى');
        $this->assertSame($hash, Invoice::whereKey($invoice->id)->value('share_token_hash'));
        $this->assertSame($invoice->id, PlatformPaper::findShared($token)?->id);
    }
}
