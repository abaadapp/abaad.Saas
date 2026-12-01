<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * ‏الرجوعُ بالكود إلى ما قبل 12_22 محجوزٌ باسمه (#272).
 *
 * تمرينُ الرجوع (round16/migrations/ROLLBACK-DRILL.md، صفّ #272) وجد بعد استعمالٍ حقيقيّ: متجرٌ بضريبةٍ شغّل
 * التقريبَ على البند والعمولةَ قبل الضريبة، فبيعت قطعةٌ بـ3.333 على ثلاثة بنود؛ ثمّ رُجع بالكود إلى #271
 * فقرأ مستحقُّ البوتيك عن نوفمبر 25.399 لا 25.398 — الكودُ القديم يتجاهل القاعدةَ المحفوظةَ على البند ويُعيد
 * التقريب. فالرجوعُ يمرّ باسم الهجرة في ALLOW_SECURITY_ROLLBACK وحده، وما سواه إصلاحٌ إلى الأمام.
 * (ورفضُ السكربت الحقيقيّ لها باسمها في `ARollbackReturnsTheCodeAndNeverTheDatabaseTest`.)
 */
class ACodeRollbackPastTheOnceRoundingMigrationIsBarredTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_code_rollback_past_the_once_rounding_migration_is_barred(): void
    {
        $migration = '2026_12_22_090000_a_boutique_line_is_rounded_once';
        $this->assertMatchesRegularExpression('/^'.$migration.' \S.*ALLOW_SECURITY_ROLLBACK.*#272\)$/mu', (string) file_get_contents(base_path('deploy/rollback-barriers.txt')));
        $this->assertFileExists(base_path('database/migrations/'.$migration.'.php'));
        // وما يحفظه البندُ والورقةُ من قاعدتهما قائمٌ — هو ما يتجاهله الكودُ القديم
        $this->assertTrue(Schema::hasColumn('order_items', 'boutique_vat_rate'));
        $this->assertTrue(Schema::hasColumn('boutique_settlements', 'rounding'));
    }
}
