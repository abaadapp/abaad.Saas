<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use App\Support\BackupCipher;
use App\Support\BackupDecryptionFailed;
use App\Support\BackupService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * النسخُ اليوميّة للتجّار مشفَّرةٌ على القرص حين يُضبط مفتاحُها — ومطفأةٌ بدونه.
 *
 * ما يُحرَس: أنّ التشفيرَ لا يكسر التنزيلَ ولا الاستعادةَ ولا العزلَ ولا الاحتفاظَ،
 * وأنّ المفتاحَ المفقودَ أو الخاطئَ أو الملفَّ المُبدَّلَ يفشل بصوتٍ عالٍ بلا بقايا
 * نصٍّ صريحٍ على القرص، وأنّ التدويرَ يُبقي القديمَ مقروءًا.
 */
class EncryptedMerchantBackupsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('local');
        config(['backup.encryption_key' => null, 'backup.previous_keys' => []]);
    }

    private function key(): string
    {
        return base64_encode(random_bytes(32));
    }

    private function enable(?string $key = null): string
    {
        $key ??= $this->key();
        config(['backup.encryption_key' => $key]);

        return $key;
    }

    /** @return array{0: Business, 1: User} */
    private function shop(string $name = 'ورود', string $email = 'o@abaadapp.om'): array
    {
        $shop = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        $owner = User::create([
            'business_id' => $shop->id, 'name' => 'المالك', 'email' => $email,
            'password' => bcrypt('secret12345'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        DB::table('expenses')->insert([
            'business_id' => $shop->id, 'type' => 'إيجار-'.$shop->id, 'amount' => 150,
            'spent_at' => now()->toDateString(), 'created_at' => now(), 'updated_at' => now(),
        ]);

        return [$shop, $owner];
    }

    private function files(int $bid): array
    {
        return array_values(array_filter(
            Storage::disk('local')->allFiles('backups'),
            fn ($f) => str_starts_with(basename($f), "abadpos-backup-{$bid}-"),
        ));
    }

    public function test_without_a_key_the_backup_is_written_as_before(): void
    {
        [$shop] = $this->shop();

        $record = BackupService::store($shop->id);

        $this->assertStringEndsWith('.json.gz', $record['path']);
        $this->assertSame("\x1f\x8b", substr(Storage::disk('local')->get($record['path']), 0, 2));
    }

    public function test_with_a_key_the_backup_is_encrypted_and_reads_back(): void
    {
        $this->enable();
        [$shop] = $this->shop();

        $record = BackupService::store($shop->id);

        $this->assertStringEndsWith('.json.gz.enc', $record['path']);
        $raw = Storage::disk('local')->get($record['path']);
        $this->assertTrue(BackupCipher::isEncrypted($raw));
        $this->assertStringNotContainsString('إيجار', $raw);
        $this->assertStringNotContainsString('AbadPOS', $raw);
        $this->assertNotSame("\x1f\x8b", substr($raw, 0, 2));

        $data = BackupService::readFile($record['path']);
        $this->assertSame($shop->id, $data['meta']['business_id']);
        $this->assertSame('إيجار-'.$shop->id, $data['expenses'][0]['type']);

        // latest / protectedPaths يعرفان الامتداد الجديد
        $this->assertTrue(BackupService::latest($shop->id)['encrypted']);
        $this->assertArrayHasKey($record['path'], BackupService::protectedPaths());
    }

    public function test_a_missing_key_fails_loudly_and_leaves_no_plaintext(): void
    {
        $this->enable();
        [$shop] = $this->shop();
        $record = BackupService::store($shop->id);

        config(['backup.encryption_key' => null]);

        try {
            BackupService::readFile($record['path']);
            $this->fail('كان يجب أن يُرمى');
        } catch (BackupDecryptionFailed) {
            $this->assertTrue(true);
        }

        $this->assertSame([$record['path']], array_values(array_filter(
            Storage::disk('local')->allFiles('backups'),
            fn ($f) => str_contains($f, 'abadpos-'),
        )));
    }

    public function test_a_wrong_key_fails_loudly(): void
    {
        $this->enable();
        [$shop] = $this->shop();
        $record = BackupService::store($shop->id);

        $this->enable();

        $this->expectException(BackupDecryptionFailed::class);
        BackupService::readFile($record['path']);
    }

    public function test_a_tampered_file_is_detected(): void
    {
        $this->enable();
        [$shop] = $this->shop();
        $record = BackupService::store($shop->id);

        $raw = Storage::disk('local')->get($record['path']);
        $mid = intdiv(strlen($raw), 2);
        $raw[$mid] = $raw[$mid] ^ "\x01";
        Storage::disk('local')->put($record['path'], $raw);

        $this->expectException(BackupDecryptionFailed::class);
        BackupService::readFile($record['path']);
    }

    public function test_a_truncated_file_is_detected(): void
    {
        $this->enable();
        [$shop] = $this->shop();
        $record = BackupService::store($shop->id);

        Storage::disk('local')->put($record['path'], substr(Storage::disk('local')->get($record['path']), 0, -40));

        $this->expectException(BackupDecryptionFailed::class);
        BackupService::readFile($record['path']);
    }

    public function test_the_app_key_is_refused_as_the_backup_key_and_nothing_is_written_plain(): void
    {
        [$shop] = $this->shop();
        config(['backup.encryption_key' => config('app.key')]);

        try {
            BackupService::store($shop->id);
            $this->fail('كان يجب أن يُرفض APP_KEY');
        } catch (BackupDecryptionFailed) {
            $this->assertTrue(true);
        }

        $this->assertSame([], $this->files($shop->id), 'سقط التشفيرُ ولم يعد بصمتٍ إلى النصّ الصريح');
    }

    public function test_a_malformed_key_is_refused(): void
    {
        [$shop] = $this->shop();
        config(['backup.encryption_key' => 'not-a-key']);

        $this->expectException(BackupDecryptionFailed::class);
        BackupService::store($shop->id);
    }

    public function test_a_rotated_old_key_still_decrypts_old_files(): void
    {
        $old = $this->enable();
        [$shop] = $this->shop();
        $oldRecord = BackupService::store($shop->id);

        $new = $this->key();
        config(['backup.encryption_key' => $new, 'backup.previous_keys' => [$old]]);

        $this->assertSame($shop->id, BackupService::readFile($oldRecord['path'])['meta']['business_id']);

        $this->travel(1)->minutes();
        $newRecord = BackupService::store($shop->id);
        $this->assertSame($shop->id, BackupService::readFile($newRecord['path'])['meta']['business_id']);

        // وبلا القائمة يسقط القديمُ ويبقى الجديد
        config(['backup.previous_keys' => []]);
        $this->assertSame($shop->id, BackupService::readFile($newRecord['path'])['meta']['business_id']);
        $this->expectException(BackupDecryptionFailed::class);
        BackupService::readFile($oldRecord['path']);
    }

    public function test_an_old_plain_file_still_restores_after_encryption_is_on(): void
    {
        [$shop, $owner] = $this->shop();
        $old = BackupService::store($shop->id); // .json.gz قبل التفعيل
        $this->enable();

        DB::table('expenses')->where('business_id', $shop->id)->delete();

        $this->actingAs($owner)->post(route('admin.backup.latest.restore'), ['confirm' => true])
            ->assertSessionHas('toast.type', 'success');

        $this->assertSame(1, DB::table('expenses')->where('business_id', $shop->id)->count());
        $this->assertStringEndsWith('.json.gz', $old['path']);
    }

    public function test_restore_from_an_encrypted_latest_and_its_safety_copy_is_encrypted(): void
    {
        $this->enable();
        [$shop, $owner] = $this->shop();
        BackupService::store($shop->id);

        DB::table('expenses')->where('business_id', $shop->id)->delete();

        $this->actingAs($owner)->post(route('admin.backup.latest.restore'), ['confirm' => true])
            ->assertSessionHas('toast.type', 'success');

        $this->assertSame(1, DB::table('expenses')->where('business_id', $shop->id)->count());

        $safety = array_values(array_filter(
            Storage::disk('local')->allFiles('backups'),
            fn ($f) => str_starts_with(basename($f), "abadpos-safety-{$shop->id}-"),
        ));
        $this->assertCount(1, $safety);
        $this->assertStringEndsWith('.json.gz.enc', $safety[0]);
    }

    public function test_an_uploaded_encrypted_file_restores_and_a_wrong_key_wipes_nothing(): void
    {
        $this->enable();
        [$shop, $owner] = $this->shop();
        $blob = BackupCipher::encrypt(BackupService::gzip($shop->id));

        $this->actingAs($owner)->post(route('admin.backup.restore'), [
            'backup' => UploadedFile::fake()->createWithContent('b.json.gz.enc', $blob), 'confirm' => true,
        ])->assertSessionHas('toast.type', 'success');

        $this->enable(); // مفتاحٌ آخر: الملفُّ لم يعد يُفكّ
        DB::table('expenses')->insert([
            'business_id' => $shop->id, 'type' => 'بعد', 'amount' => 1,
            'spent_at' => now()->toDateString(), 'created_at' => now(), 'updated_at' => now(),
        ]);

        $this->actingAs($owner)->post(route('admin.backup.restore'), [
            'backup' => UploadedFile::fake()->createWithContent('b.json.gz.enc', $blob), 'confirm' => true,
        ])->assertSessionHasErrors('backup');

        $this->assertSame(2, DB::table('expenses')->where('business_id', $shop->id)->count(), 'مُحي المتجرُ بنسخةٍ لم تُفكّ');
    }

    public function test_download_latest_returns_a_usable_decrypted_backup(): void
    {
        $this->enable();
        [$shop, $owner] = $this->shop();
        $this->actingAs($owner)->post(route('admin.backup.create'))->assertRedirect();

        $response = $this->actingAs($owner)->get($this->exportRoute('admin.backup.latest.download'))->assertOk();

        $this->assertStringContainsString('.json.gz', $response->headers->get('Content-Disposition'));
        $this->assertStringNotContainsString('.enc', $response->headers->get('Content-Disposition'));

        $body = $response->getContent();
        $this->assertFalse(BackupCipher::isEncrypted($body));
        $this->assertSame($shop->id, BackupService::decode($body)['meta']['business_id']);
    }

    public function test_download_latest_with_a_lost_key_redirects_with_an_error_and_no_body(): void
    {
        $this->enable();
        [, $owner] = $this->shop();
        $this->actingAs($owner)->post(route('admin.backup.create'));

        config(['backup.encryption_key' => null]);

        $this->actingAs($owner)->get($this->exportRoute('admin.backup.latest.download'))
            ->assertRedirect()->assertSessionHas('toast.type', 'danger');
    }

    public function test_a_shop_never_reads_its_neighbours_encrypted_backup(): void
    {
        $this->enable();
        [$shop, $owner] = $this->shop();
        [$neighbour, $neighbourOwner] = $this->shop('الجار', 'j@abaadapp.om');
        $this->actingAs($neighbourOwner)->post(route('admin.backup.create'));

        // لا نسخةَ لمتجرنا: لا يُنزَّل ولا يُستعاد شيءٌ من نسخة الجار
        $this->actingAs($owner)->get($this->exportRoute('admin.backup.latest.download'))
            ->assertRedirect()->assertSessionHas('toast.type', 'danger');
        $this->actingAs($owner)->post(route('admin.backup.latest.restore'), ['confirm' => true])
            ->assertSessionHas('toast.type', 'danger');
        $this->assertSame(1, DB::table('expenses')->where('business_id', $shop->id)->count());

        // ونسخةُ الجار المشفَّرةُ المرفوعةُ تُردّ قبل أن يُمسّ متجرُنا
        $theirs = BackupCipher::encrypt(BackupService::gzip($neighbour->id));
        $this->actingAs($owner)->post(route('admin.backup.restore'), [
            'backup' => UploadedFile::fake()->createWithContent('t.json.gz.enc', $theirs), 'confirm' => true,
        ])->assertSessionHas('toast.type', 'danger');
        $this->assertSame(1, DB::table('expenses')->where('business_id', $shop->id)->count());

        // وحين تصير لمتجرنا نسخة، المُنزَّلةُ نسختُنا
        $this->travel(1)->minutes();
        $this->actingAs($owner)->post(route('admin.backup.create'));
        $body = $this->actingAs($owner)->get($this->exportRoute('admin.backup.latest.download'))->getContent();
        $this->assertSame($shop->id, BackupService::decode($body)['meta']['business_id']);
    }

    public function test_prune_keeps_the_last_encrypted_backup_and_removes_old_ones(): void
    {
        $this->enable();
        [$shop] = $this->shop();

        $this->travel(-40)->days();
        $a = BackupService::store($shop->id);
        $this->travel(1)->minutes();
        $b = BackupService::store($shop->id);
        $this->travel(40)->days();

        $this->artisan('backup:run', ['--force' => true])->assertSuccessful();

        $this->assertFalse(Storage::disk('local')->exists($a['path']), 'القديمةُ المشفَّرةُ لم تُحذف بعد المدّة');
        $this->assertFalse(Storage::disk('local')->exists($b['path']));
        $this->assertNotEmpty($this->files($shop->id));
    }
}
