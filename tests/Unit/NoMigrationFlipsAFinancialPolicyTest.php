<?php

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * لا هجرةَ تقلب سياسةً ماليّةً ولا مفتاحَ متجر.
 *
 * النشر يُشغّل الهجرات على كل المتاجر. فهجرةٌ تكتب في جدول `settings` مفتاحًا
 * محاسبيًّا (ضريبة، إقفال، مستحقّ بوتيك، تكلفة من الدفتر…) تُغيّر سلوك كل تاجرٍ
 * يوم النشر دون أن يطلب ودون موافقة المالك. والتفعيل إجراءٌ إداريّ منفصل بنصّه.
 *
 * الحارس نصّيّ: يقرأ ملفّات الهجرات ويرفض أي هجرة تلمس جدول الإعدادات **وتذكر**
 * مفتاحًا من القائمة المحميّة. وقائمةُ الاستثناء فارغةٌ اليوم (لا هجرةَ قائمة تفعل ذلك).
 * وإضافةُ مفتاحٍ ماليٍّ جديد تعني إضافته إلى هذه القائمة في الـPR نفسه.
 */
class NoMigrationFlipsAFinancialPolicyTest extends TestCase
{
    /** هجرات قائمة مستثناة بالاسم، وكلُّ إضافةٍ هنا تحتاج موافقةَ المالك وسببًا مكتوبًا. */
    private const FROZEN_ALLOWLIST = [];

    private const PROTECTED_KEYS = 'vat_enabled|vat_rate|vat_number|tax_mode|tax_rate|vat_filed_through|books_closed_through|payroll_deduction_treatment|payroll_auto_draft|payroll_proration|employee_advances_enabled'
        .'|boutique_components_enabled|loyalty_[a-z_]+|invoice_stock[a-z_]*'
        .'|(?:accounting|payroll|pnl|vat|inventory|boutique|credit|statements|paymob|opening|pos|receivables|stocktake|expense|asset|tax)\.[a-z_.]+';

    public static function touchesAProtectedKey(string $code): bool
    {
        $touchesSettings = (bool) preg_match(
            '/table\(\s*[\'"]settings[\'"]|Setting::|\binto\s+settings\b|\bupdate\s+settings\b|\bfrom\s+settings\b/i',
            $code,
        );

        return $touchesSettings
            && (bool) preg_match('/[\'"](?:'.self::PROTECTED_KEYS.')[\'"]/', $code);
    }

    public function test_no_migration_writes_a_protected_finance_key(): void
    {
        $offenders = [];
        foreach (glob(dirname(__DIR__, 2).'/database/migrations/*.php') as $file) {
            if (in_array(basename($file), self::FROZEN_ALLOWLIST, true)) {
                continue;
            }
            if (self::touchesAProtectedKey(file_get_contents($file))) {
                $offenders[] = basename($file);
            }
        }

        $this->assertSame([], $offenders, 'A migration must not flip a financial policy or a shop key: '.implode(', ', $offenders));
    }

    public function test_the_guard_sees_the_ways_a_migration_could_flip_a_key(): void
    {
        $bad = [
            "DB::table('settings')->where('key', 'vat_enabled')->update(['value' => '1']);",
            "Setting::updateOrCreate(['key' => 'pnl.cogs_from_ledger'], ['value' => '1']);",
            "DB::statement(\"update settings set value = '1' where key = 'books_closed_through'\");",
            "DB::table('settings')->insert(['key' => 'accounting.advances', 'value' => 'on']);",
            "DB::table('settings')->insert(['key' => 'loyalty_redeem_points', 'value' => '5']);",
        ];
        foreach ($bad as $code) {
            $this->assertTrue(self::touchesAProtectedKey($code), 'must be caught: '.$code);
        }

        $fine = [
            "DB::table('settings')->where('key', 'decimals')->delete();",
            "Schema::table('transactions', fn (\$t) => \$t->string('request_key')->nullable());",
            "DB::table('orders')->where('tax_mode', 'x')->update([]);",
        ];
        foreach ($fine as $code) {
            $this->assertFalse(self::touchesAProtectedKey($code), 'must not be flagged: '.$code);
        }
    }
}
