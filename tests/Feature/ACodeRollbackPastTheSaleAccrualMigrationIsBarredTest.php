<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * ‏الرجوعُ بالكود إلى ما قبل 12_28 محجوزٌ باسمه (#369، بموافقة المالك).
 *
 * الكودُ القديم لا يقرأ `boutique_accrued`: بعد تشغيل مفتاح قيد يوم البيع تُقيّد ورقتُه صافيَ البنود كاملًا فوق قيد 4190/5110
 * مقابل 2160 القائم — ازدواجُ مستحقّ البوتيك والإيراد. فالرجوعُ يمرّ باسم الهجرة في ALLOW_SECURITY_ROLLBACK وحده.
 * (ورفضُ السكربت الحقيقيّ لها باسمها في `ARollbackReturnsTheCodeAndNeverTheDatabaseTest::test_every_listed_protection_is_refused_by_its_own_name`.)
 */
class ACodeRollbackPastTheSaleAccrualMigrationIsBarredTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_code_rollback_past_the_sale_accrual_migration_is_barred(): void
    {
        $migration = '2026_12_28_090000_a_boutique_sale_can_be_recognised_on_its_day';
        $file = (string) file_get_contents(base_path('deploy/rollback-barriers.txt'));
        $this->assertMatchesRegularExpression('/^'.$migration.' \S.*ازدواج.*ALLOW_SECURITY_ROLLBACK.*#369\)$/mu', $file);
        $this->assertSame(1, substr_count($file, $migration.' '));
        $this->assertFileExists(base_path('database/migrations/'.$migration.'.php'));
        // ما يتجاهله الكودُ القديم: ما قُيّد على البند يوم بيعه
        $this->assertTrue(Schema::hasColumn('order_items', 'boutique_accrued'));
        $this->assertTrue(Schema::hasColumn('order_items', 'boutique_accrual_entry_id'));
    }
}
