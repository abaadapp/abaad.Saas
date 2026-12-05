<?php

namespace Tests\Unit;

use App\Support\AccountingPolicies;
use PHPUnit\Framework\TestCase;

/**
 * `period_cards_bounded` كان صفًّا خامًا في `settings` خارج سجلّ السياسات. الآن هو مفتاحُ السجلّ:
 * مطفأٌ وغيرُ متاحٍ كما يُشحن، ولا يقرأ صفَّه الخامَّ أحدٌ في الكود.
 */
class TheCardsPolicyIsARegistryKeyNotARawSettingTest extends TestCase
{
    public function test_the_key_is_in_the_registry_unavailable_and_explained(): void
    {
        $this->assertArrayHasKey('period_cards_bounded', AccountingPolicies::REGISTRY);
        $entry = AccountingPolicies::REGISTRY['period_cards_bounded'];
        $this->assertFalse($entry['available']);
        $this->assertGreaterThan(80, mb_strlen($entry['warning']));
    }

    public function test_nothing_reads_the_raw_settings_row_of_the_key(): void
    {
        $dir = dirname(__DIR__, 2).'/app';
        $offenders = [];
        foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($dir, \RecursiveDirectoryIterator::SKIP_DOTS)) as $file) {
            if ($file->getExtension() !== 'php' || $file->getFilename() === 'AccountingPolicies.php') {
                continue;
            }
            foreach (file($file->getPathname()) as $n => $line) {
                if (preg_match('/[\'"]period_cards_bounded[\'"]/', $line) && preg_match('/Setting::|settings|[\'"]key[\'"]/i', $line)) {
                    $offenders[] = str_replace($dir.'/', '', $file->getPathname()).':'.($n + 1);
                }
            }
        }

        $this->assertSame([], $offenders, 'مفتاحٌ يُقرأ خامًا من settings: '.implode(' | ', $offenders));
    }
}
