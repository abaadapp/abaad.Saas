<?php

namespace Tests\Unit;

use App\Support\AccountingPolicies;
use PHPUnit\Framework\TestCase;

/**
 * `period_cards_bounded` كانت سياسةً مطفأة تعطي الأزرارَ السريعة حدًّا أعلى. بقرار المالك
 * (2026-12-08) صار الحدُّ لجميع التجار (`ReportingPeriod::preset`)، فرُفعت من السجلّ:
 * لا مفتاحَ يُشغَّل ولا يُقرأ — صفٌّ قديمٌ باسمها لا يغيّر شيئًا.
 */
class TheCardsPolicyIsARegistryKeyNotARawSettingTest extends TestCase
{
    public function test_the_key_is_gone_from_the_registry(): void
    {
        $this->assertArrayNotHasKey('period_cards_bounded', AccountingPolicies::REGISTRY);
    }

    public function test_nothing_in_app_reads_the_key_any_more(): void
    {
        $dir = dirname(__DIR__, 2).'/app';
        $offenders = [];
        foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($dir, \RecursiveDirectoryIterator::SKIP_DOTS)) as $file) {
            if ($file->getExtension() !== 'php') {
                continue;
            }
            foreach (file($file->getPathname()) as $n => $line) {
                if (preg_match('/[\'"]period_cards_bounded[\'"]/', $line)) {
                    $offenders[] = str_replace($dir.'/', '', $file->getPathname()).':'.($n + 1);
                }
            }
        }

        $this->assertSame([], $offenders, 'مفتاحٌ مرفوعٌ ما زال يُقرأ: '.implode(' | ', $offenders));
    }
}
