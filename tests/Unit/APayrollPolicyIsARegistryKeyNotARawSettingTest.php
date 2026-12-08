<?php

namespace Tests\Unit;

use App\Support\AccountingPolicies;
use PHPUnit\Framework\TestCase;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;

/**
 * مفاتيحُ الرواتب كانت صفوفًا خامًا في `settings` خارج سجلّ السياسات: بلا «متاح» ولا إيقافِ منصّة ولا شاشة.
 * الآن هي مفاتيحُ السجلّ، مطفأةٌ وغيرُ متاحةٍ كما تُشحن، ولا يقرأ صفَّها الخامَّ أحدٌ في الكود.
 */
class APayrollPolicyIsARegistryKeyNotARawSettingTest extends TestCase
{
    private const KEYS = [
        'payroll_deduction_treatment',
        'employee_advances_enabled',
        'payroll_auto_draft',
        'payroll_proration',
        'payroll_part_payment',
        'payroll_eosb',
        'payroll_social_protection',
        'payroll_penalty_liability',
    ];

    public function test_each_payroll_key_is_in_the_registry_unavailable_and_explained(): void
    {
        foreach (self::KEYS as $key) {
            $this->assertArrayHasKey($key, AccountingPolicies::REGISTRY, $key.' خارج السجلّ');
            $entry = AccountingPolicies::REGISTRY[$key];
            $this->assertFalse($entry['available'], $key.' أُتيحت قبل اعتمادها');
            $this->assertNotSame('', trim($entry['label']));
            $this->assertGreaterThan(80, mb_strlen($entry['warning']), $key.' بلا تحذيرٍ يشرح الأثر');
        }
        // لا تُصرف سلفةٌ قبل معالجة الخصومات — شرطٌ يُسأل في الخادم لا في الصدفة
        $this->assertSame(['payroll_deduction_treatment'], AccountingPolicies::REGISTRY['employee_advances_enabled']['depends_on']);
    }

    public function test_nothing_in_the_code_reads_the_raw_settings_row_of_a_payroll_key(): void
    {
        $offenders = self::rawReaders(dirname(__DIR__, 2).'/app', self::KEYS);
        $this->assertSame([], $offenders, 'مفتاحٌ يُقرأ خامًا من settings: '.implode(' | ', $offenders));
    }

    public function test_the_scanner_sees_a_raw_read(): void
    {
        $this->assertTrue(self::lineReadsRaw("Setting::where('business_id', \$b)->where('key', 'payroll_part_payment')->value('value')", ['payroll_part_payment']));
        $this->assertTrue(self::lineReadsRaw("DB::table('settings')->where('key', \"payroll_auto_draft\")->first();", ['payroll_auto_draft']));
        $this->assertFalse(self::lineReadsRaw("PayrollSwitches::on(\$b, PayrollSwitches::PART_PAYMENT);", ['payroll_part_payment']));
        $this->assertFalse(self::lineReadsRaw("public const AUTO_DRAFT = 'payroll_auto_draft';", ['payroll_auto_draft']));
    }

    /** @param list<string> $keys */
    public static function lineReadsRaw(string $line, array $keys): bool
    {
        foreach ($keys as $key) {
            if (preg_match('/[\'"]'.preg_quote($key, '/').'[\'"]/', $line)
                && preg_match('/Setting::|settings|[\'"]key[\'"]/i', $line)) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param  list<string>  $keys
     * @return list<string>
     */
    public static function rawReaders(string $dir, array $keys): array
    {
        $out = [];
        foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir, RecursiveDirectoryIterator::SKIP_DOTS)) as $file) {
            if ($file->getExtension() !== 'php' || $file->getFilename() === 'AccountingPolicies.php') {
                continue;
            }
            foreach (file($file->getPathname()) as $n => $line) {
                if (self::lineReadsRaw($line, $keys)) {
                    $out[] = str_replace($dir.'/', '', $file->getPathname()).':'.($n + 1);
                }
            }
        }

        return $out;
    }
}
