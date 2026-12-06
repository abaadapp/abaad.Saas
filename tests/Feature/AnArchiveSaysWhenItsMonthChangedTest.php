<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\BusinessArchive;
use App\Models\User;
use App\Support\Archive\Period;
use App\Support\Demo;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * أرشيفٌ كُتبت في شهره قيودٌ بعد تجهيزه يقول ذلك.
 *
 * الأرشيف الشهريّ يُبنى فجرَ اليوم الأوّل، قبل أن تُعتمد رواتبُ الشهر عادةً.
 * فكان يبقى ناقصًا بصمت. الآن يقول الجرس إنّه تغيّر بعد تجهيزه — ولا يُمسّ
 * الملفّ ولا الدفتر.
 */
class AnArchiveSaysWhenItsMonthChangedTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private BusinessArchive $archive;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-12-03 10:00:00');

        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Ledger::seedChart($this->shop->id);
        $owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->actingAs($owner);

        $this->archive = BusinessArchive::create([
            'business_id' => $this->shop->id, 'archive_type' => Period::MONTHLY,
            'period_start' => '2026-11-01', 'period_end' => '2026-11-30',
            'status' => BusinessArchive::READY, 'storage_path' => 'archives/x.zip',
            'completed_at' => '2026-12-01 03:00:00', 'expires_at' => '2027-12-01 00:00:00',
        ]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function rent(string $date): void
    {
        Ledger::post($this->shop->id, 'إيجار', [
            ['account' => 'rent', 'debit' => 300],
            ['account' => 'cash', 'credit' => 300],
        ], Carbon::parse($date));
    }

    /** @return list<string> */
    private function keys(): array
    {
        return array_values(array_map(fn ($r) => $r['key'], Demo::allNotifications()));
    }

    public function test_an_entry_dated_inside_the_month_after_the_build_marks_it(): void
    {
        $this->assertFalse($this->archive->changedSinceBuilt());
        $this->assertNotContains('archive-changed-'.$this->archive->id, $this->keys());

        // رواتبُ نوفمبر تُعتمد في 3 ديسمبر بتاريخ 30 نوفمبر — آخرُ يومٍ في المدى
        $this->rent('2026-11-30');

        $this->assertTrue($this->archive->fresh()->changedSinceBuilt());
        $this->assertContains('archive-changed-'.$this->archive->id, $this->keys());
        // والأرشيفُ نفسُه لا يُمسّ
        $this->assertSame(BusinessArchive::READY, $this->archive->fresh()->status);
        $this->assertSame('archives/x.zip', $this->archive->fresh()->storage_path);
    }

    public function test_an_entry_outside_the_month_does_not_mark_it(): void
    {
        $this->rent('2026-12-02');

        $this->assertFalse($this->archive->fresh()->changedSinceBuilt());
        $this->assertNotContains('archive-changed-'.$this->archive->id, $this->keys());
    }

    public function test_entries_written_before_the_build_do_not_mark_it(): void
    {
        Carbon::setTestNow('2026-11-20 10:00:00');
        $this->rent('2026-11-20');
        Carbon::setTestNow('2026-12-03 10:00:00');

        $this->assertFalse($this->archive->fresh()->changedSinceBuilt());
    }
}
