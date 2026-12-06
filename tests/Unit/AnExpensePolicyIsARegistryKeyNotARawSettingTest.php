<?php

namespace Tests\Unit;

use App\Support\AccountingPolicies;
use PHPUnit\Framework\TestCase;

/**
 * مفاتيحُ المصروفات (المستحقّ والمقدَّم واختيارُ البنك) كانت صفوفًا خامًا في `settings` خارج سجلّ السياسات.
 * الآن هي مفاتيحُ السجلّ: مطفأةٌ وغيرُ متاحةٍ كما تُشحن، ولا يقرأ صفَّها الخامَّ أحدٌ في الكود.
 */
class AnExpensePolicyIsARegistryKeyNotARawSettingTest extends TestCase
{
    private const KEYS = ['expense_accrual', 'expense_prepaid', 'outflow_bank_choice'];

    public function test_each_expense_key_is_in_the_registry_unavailable_and_explained(): void
    {
        foreach (self::KEYS as $key) {
            $this->assertArrayHasKey($key, AccountingPolicies::REGISTRY, $key.' خارج السجلّ');
            $entry = AccountingPolicies::REGISTRY[$key];
            $this->assertFalse($entry['available'], $key.' أُتيحت قبل اعتمادها');
            $this->assertGreaterThan(80, mb_strlen($entry['warning']), $key.' بلا تحذيرٍ يشرح الأثر');
        }
    }

    public function test_nothing_in_the_code_reads_the_raw_settings_row_of_an_expense_key(): void
    {
        $offenders = APayrollPolicyIsARegistryKeyNotARawSettingTest::rawReaders(dirname(__DIR__, 2).'/app', self::KEYS);
        $this->assertSame([], $offenders, 'مفتاحٌ يُقرأ خامًا من settings: '.implode(' | ', $offenders));
    }
}
