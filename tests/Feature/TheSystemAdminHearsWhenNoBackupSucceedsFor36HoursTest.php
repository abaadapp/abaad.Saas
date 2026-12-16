<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use App\Support\BackupHealth;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * جرسُ مدير المنصّة: لا نسخةَ احتياطيّةً ناجحةً منذ 36 ساعة. يقرأ ملفًّا فقط (BackupHealth)، ولا يراه تاجر.
 */
class TheSystemAdminHearsWhenNoBackupSucceedsFor36HoursTest extends TestCase
{
    use RefreshDatabase;

    private string $file;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        $this->file = sys_get_temp_dir().'/backup-status-'.uniqid().'.txt';
        config(['backup_status.path' => $this->file]);
    }

    protected function tearDown(): void
    {
        @unlink($this->file);
        parent::tearDown();
    }

    private function writeStatus(string $text): void
    {
        file_put_contents($this->file, $text);
    }

    private function utc(string $ago): string
    {
        return CarbonImmutable::now('UTC')->sub($ago)->format('Y-m-d H:i:s');
    }

    private function boss(): User
    {
        return User::create(['name' => 'م', 'email' => 'boss@abaad.om', 'password' => bcrypt('x'), 'role' => 'super_admin', 'status' => 'نشط']);
    }

    private function keys(User $u): array
    {
        $door = $u->isSuperAdmin() ? 'super-admin.notifications.feed' : 'admin.notifications.feed';

        return array_column($this->actingAs($u)->getJson(route($door))->assertOk()->json('items'), 'key');
    }

    public function test_no_file_means_not_installed_and_no_alert(): void
    {
        $this->assertNull(BackupHealth::problem());
        $this->assertEmpty(preg_grep('/^backup-stale-/', $this->keys($this->boss())));
    }

    public function test_a_recent_success_is_quiet_even_after_a_failure_since(): void
    {
        $this->writeStatus("FAIL verify checksum {$this->utc('3 hours')}\nLAST_OK {$this->utc('20 hours')}\n");
        $this->assertNull(BackupHealth::problem());
        $this->writeStatus("OK abaad-x.dump.cms 1500000 {$this->utc('2 hours')}\n");
        $this->assertNull(BackupHealth::problem());
    }

    public function test_no_success_for_36_hours_rings_for_the_system_admin(): void
    {
        $this->writeStatus("FAIL run exit-1 {$this->utc('1 hour')}\nLAST_OK {$this->utc('40 hours')}\n");
        $p = BackupHealth::problem();
        $this->assertSame('failed', $p['reason']);
        $this->assertSame('run', $p['detail']);
        $this->assertNotEmpty(preg_grep('/^backup-stale-/', $this->keys($this->boss())));
    }

    public function test_a_silent_scheduler_is_caught_too(): void
    {
        $this->writeStatus("OK abaad-x.dump.cms 1500000 {$this->utc('50 hours')}\n");
        $this->assertSame('stale', BackupHealth::problem()['reason']);
    }

    public function test_a_merchant_never_sees_it_and_no_free_text_from_the_server_reaches_the_screen(): void
    {
        $this->writeStatus("FAIL run <script>alert(1)</script>boom {$this->utc('1 hour')}\nLAST_OK {$this->utc('60 hours')}\n");
        $shop = Business::create(['name' => 'متجر', 'type' => 'محل ورود', 'owner_name' => 'م', 'phone' => '+96890000000', 'status' => 'نشط']);
        $merchant = User::create(['business_id' => $shop->id, 'name' => 'ت', 'email' => 'm@shop.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->assertEmpty(preg_grep('/^backup-stale-/', $this->keys($merchant)));

        $items = $this->actingAs($this->boss())->getJson(route('super-admin.notifications.feed'))->json('items');
        $text = collect($items)->firstWhere(fn ($i) => str_starts_with($i['key'], 'backup-stale-'))['text'];
        $this->assertStringNotContainsString('script', $text);
        $this->assertStringContainsString('(run)', $text);
    }

    public function test_a_good_database_backup_with_a_failed_documents_backup_is_not_a_full_success(): void
    {
        $boss = $this->boss();

        // قبل تحديث الأداة لا سطرَ DOCS: لا تنبيه
        $this->writeStatus("OK abaad-x.dump.cms 1500000 {$this->utc('2 hours')}\nLAST_OK {$this->utc('2 hours')}\n");
        $this->assertNull(BackupHealth::documents());

        // الزوجُ كامل
        $this->writeStatus("OK abaad-x.dump.cms 1500000 {$this->utc('2 hours')}\nLAST_OK {$this->utc('2 hours')}\nDOCS OK abaad-docs-x.tar.enc 900 files=3 refs=3 verified=decrypted pair=abaad-x.dump.cms {$this->utc('2 hours')}\n");
        $this->assertNull(BackupHealth::problem());
        $this->assertNull(BackupHealth::documents());
        $this->assertEmpty(preg_grep('/^backup-docs-/', $this->keys($boss)));

        // القاعدةُ سليمة والمستنداتُ ينقصها ملفّ
        $this->writeStatus("OK abaad-x.dump.cms 1500000 {$this->utc('2 hours')}\nLAST_OK {$this->utc('2 hours')}\nDOCS INCONSISTENT abaad-docs-x.tar.enc missing=1 hash_mismatch=0 refs=3 pair=abaad-x.dump.cms {$this->utc('2 hours')}\n");
        $this->assertNull(BackupHealth::problem(), 'نسخةُ القاعدة نفسُها سليمة');
        $this->assertSame('inconsistent', BackupHealth::documents()['state']);
        $this->assertNotEmpty(preg_grep('/^backup-docs-/', $this->keys($boss)));

        // والمستنداتُ لم تكتمل أصلًا — ولا نصَّ حرًّا من الخادم يبلغ الشاشة، ولا يراه تاجر
        $this->writeStatus("OK abaad-x.dump.cms 1500000 {$this->utc('2 hours')}\nDOCS FAIL docs <script>x</script> {$this->utc('1 hour')}\n");
        $this->assertSame('failed', BackupHealth::documents()['state']);
        $items = $this->actingAs($boss)->getJson(route('super-admin.notifications.feed'))->json('items');
        $text = collect($items)->firstWhere(fn ($i) => str_starts_with($i['key'], 'backup-docs-'))['text'];
        $this->assertStringNotContainsString('script', $text);

        $shop = Business::create(['name' => 'متجر', 'type' => 'محل ورود', 'owner_name' => 'م', 'phone' => '+96890000001', 'status' => 'نشط']);
        $merchant = User::create(['business_id' => $shop->id, 'name' => 'ت', 'email' => 'm2@shop.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->assertEmpty(preg_grep('/^backup-docs-/', $this->keys($merchant)));
    }
}
