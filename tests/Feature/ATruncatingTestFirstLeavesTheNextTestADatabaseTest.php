<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabaseState;
use Symfony\Component\Process\Process;
use Tests\TestCase;

/**
 * ‏‏اختبارُ تفريغٍ يبدأ التشغيلَ لا يترك الاختبارَ الذي يليه بقاعدةٍ فارغة.
 *
 * ═══ والعطب ═══
 *
 * على SQLite في الذاكرة: `DatabaseTruncation` إن سبق هاجر على اتّصاله ورفع
 * `RefreshDatabaseState::$migrated` ولم يحفظ الاتّصال — فيجد كلُّ `RefreshDatabase`
 * بعده العلامةَ مرفوعةً ولا اتّصالَ يُعيده: «no such table». ملفُّ سباقٍ ثمّ أيُّ ملفّ
 * كان يسقط كلُّه؛ والحزمةُ كاملةً تنجو لأنّ أوّلَ ما يمسّ القاعدةَ فيها `RefreshDatabase`.
 * والإصلاحُ في `Tests\TestCase::setUpTraits`.
 *
 * ═══ والإثبات ═══
 *
 * الأوّل التشغيلُ كما يقع: عمليّةٌ وحدها تبدأ بالتفريغ ثمّ `RefreshDatabase`.
 * والثاني شرطُ الإنزال: في الذاكرة وبلا اتّصالٍ محفوظ — لا PostgreSQL ولا ملفّ.
 */
class ATruncatingTestFirstLeavesTheNextTestADatabaseTest extends TestCase
{
    public function test_a_refreshing_test_after_a_truncating_one_finds_a_migrated_database(): void
    {
        if (config('database.connections.'.config('database.default').'.database') !== ':memory:') {
            $this->markTestSkipped('يُثبَت على SQLite في الذاكرة وحدها — قاعدةُ PostgreSQL تبقى بعد الاتّصال، وتفريغُها في عمليّةٍ أخرى يمسّ قاعدةَ هذا القسم');
        }

        $junit = tempnam(sys_get_temp_dir(), 'order-junit-');

        try {
            $run = new Process([
                PHP_BINARY, base_path('vendor/bin/phpunit'), '-c', base_path('phpunit.xml'), '--log-junit', $junit,
                base_path('tests/Support/InMemoryOrder/TruncatesFirstTest.php'),
                base_path('tests/Support/InMemoryOrder/RefreshesAfterTest.php'),
            ], base_path(), null, null, 180);
            $run->run();

            $suite = simplexml_load_file($junit)->testsuite;

            $this->assertSame(
                ['tests' => '2', 'failures' => '0', 'errors' => '0', 'skipped' => '0'],
                ['tests' => (string) $suite['tests'], 'failures' => (string) $suite['failures'], 'errors' => (string) $suite['errors'], 'skipped' => (string) $suite['skipped']],
                $run->getOutput().$run->getErrorOutput(),
            );
            $this->assertSame(0, $run->getExitCode(), $run->getOutput().$run->getErrorOutput());
        } finally {
            @unlink($junit);
        }
    }

    public function test_the_mark_is_lowered_only_for_an_in_memory_database_nobody_kept(): void
    {
        $kept = RefreshDatabaseState::$inMemoryConnections;
        $default = config('database.default');

        try {
            config(['database.default' => 'harness', 'database.connections.harness' => ['driver' => 'sqlite', 'database' => ':memory:']]);
            RefreshDatabaseState::$inMemoryConnections = [];
            $this->assertTrue(static::anInMemoryMigrationNobodyKept(), 'في الذاكرة وبلا اتّصالٍ محفوظ: تنزل العلامة');

            RefreshDatabaseState::$inMemoryConnections = ['harness' => new \PDO('sqlite::memory:')];
            $this->assertFalse(static::anInMemoryMigrationNobodyKept(), 'حفظه RefreshDatabase: تبقى العلامة ولا هجرةَ ثانية');

            RefreshDatabaseState::$inMemoryConnections = [];
            config(['database.connections.harness.database' => database_path('harness.sqlite')]);
            $this->assertFalse(static::anInMemoryMigrationNobodyKept(), 'قاعدةٌ في ملفّ تبقى بعد الاتّصال: تبقى العلامة');

            config(['database.connections.harness' => ['driver' => 'pgsql', 'database' => 'harness_test']]);
            $this->assertFalse(static::anInMemoryMigrationNobodyKept(), 'PostgreSQL: تبقى العلامة كما هي اليوم');
        } finally {
            RefreshDatabaseState::$inMemoryConnections = $kept;
            config(['database.default' => $default]);
        }
    }
}
