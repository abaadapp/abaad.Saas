<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\SubscriptionAddon;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * ‏‏اختبارُ تفريغٍ لا يترك لمن بعده قاعدةً بلا بذور هجراتها.
 *
 * ═══ والعطب ═══
 *
 * `DatabaseTruncation` يفرّغ كلَّ جدولٍ إلّا `migrations` — ومعه ما زرعته الهجرات (كتالوجُ الإضافات، قوالبُ
 * المستندات وشروطُ الخدمات، القطاع، الإعدادات). على PostgreSQL القاعدةُ تبقى بعد الاختبار، فكان الملفُّ الذي
 * يليه يجد الجداولَ فارغة: `WhatWasIssuedIsWhatTheShopGetsTest` ينجح وحده ويسقط بعد أيّ ملفّ سباق.
 * والإصلاحُ في `Tests\TestCase::keepMigrationSeedsThroughTruncation`.
 *
 * ═══ والإثبات ═══
 *
 * اختبارُ التفريغ نفسُه يبدأ بقاعدةٍ مفرَّغة كما كان (يزرع ما يحتاجه)، ويكتب فيها. ثمّ عمليّةٌ ثانيةٌ في
 * الاختبار التالي — بلا تفريغٍ بينهما سوى ما يجري عند هدم الأوّل — تقرأ القاعدةَ من اتّصالٍ خام: البذورُ فيها
 * كما في صفّ الهجرات (`subscription_addons` بأرقامها)، ولا أثرَ لما كتبه الأوّل. ثمّ شرطُ العمل.
 */
class ATruncatingTestLeavesTheMigrationSeedsBehindTest extends TestCase
{
    use DatabaseTruncation;

    /**
     * ما في القاعدة الآن، من اتّصالٍ خامٍ لا يمرّ بسمات الاختبار.
     *
     * @return array<string, mixed>
     */
    private function raw(): array
    {
        $c = DB::connection()->getConfig();
        $pdo = new \PDO(sprintf('pgsql:host=%s;port=%s;dbname=%s', $c['host'], $c['port'] ?? 5432, $c['database']), (string) $c['username'], (string) ($c['password'] ?? ''));
        $col = fn (string $sql) => $pdo->query($sql)->fetchAll(\PDO::FETCH_COLUMN);

        return [
            'addons' => $col('select id || \':\' || code || \':\' || for_sale::int from subscription_addons order by id'),
            'templates' => $col('select id from platform_document_templates order by id'),
            'versions' => $col('select count(*) from platform_document_template_versions'),
            'sectors' => $col('select id from sectors order by id'),
            'settings' => $col('select key from settings order by id'),
            'businesses' => $col('select count(*) from businesses'),
        ];
    }

    private function onPostgres(): bool
    {
        return DB::connection()->getDriverName() === 'pgsql';
    }

    public function test_a_truncating_test_starts_empty_and_writes_what_it_needs(): void
    {
        if (! $this->onPostgres()) {
            $this->markTestSkipped('يُثبَت على PostgreSQL — قاعدةٌ تبقى بعد الاتّصال؛ التي في الذاكرة لها حارسُها');
        }

        // بذورُ الهجرات محفوظةٌ قبل أن تُفرَّغ — وهي ما يُردّ
        $this->assertNotEmpty(static::$migrationSeeds['subscription_addons'] ?? [], 'لم تُحفظ بذورُ كتالوج الإضافات قبل التفريغ');
        $this->assertNotEmpty(static::$migrationSeeds['platform_document_templates'] ?? []);

        Business::create(['name' => 'متجرٌ يُفرَّغ', 'status' => 'نشط']);
        SubscriptionAddon::create(['code' => 'left_by_a_truncating_test', 'name' => 'يُمحى', 'pricing' => 'paid']);
        DB::table('settings')->insert(['business_id' => null, 'key' => 'left_by_a_truncating_test', 'value' => '1']);
    }

    public function test_after_it_the_database_holds_the_migration_seeds_and_nothing_it_wrote(): void
    {
        if (! $this->onPostgres()) {
            $this->markTestSkipped('يُثبَت على PostgreSQL — قاعدةٌ تبقى بعد الاتّصال؛ التي في الذاكرة لها حارسُها');
        }

        // هذا الاختبارُ نفسُه فرّغ عند بدئه؛ يُهدَم تطبيقٌ مثلُه الآن فيُردّ ما يُردّ بعد كلّ اختبار تفريغ
        $this->callBeforeApplicationDestroyedCallbacks();
        $after = $this->raw();

        $seeds = static::$migrationSeeds;
        $this->assertSame(
            array_map(fn ($r) => $r['id'].':'.$r['code'].':'.(int) $r['for_sale'], $seeds['subscription_addons']),
            $after['addons'],
            'كتالوجُ الإضافات لم يعد كما زرعته الهجرة',
        );
        $this->assertNotContains('left_by_a_truncating_test', array_map(fn ($a) => explode(':', $a)[1], $after['addons']));
        $this->assertEquals(array_column($seeds['platform_document_templates'], 'id'), $after['templates']);
        $this->assertEquals([count($seeds['platform_document_template_versions'])], $after['versions']);
        $this->assertEquals(array_column($seeds['sectors'], 'id'), $after['sectors']);
        $this->assertEquals(array_column($seeds['settings'], 'key'), $after['settings']);
        $this->assertEquals([0], $after['businesses'], 'بقي ما كتبه اختبارُ التفريغ');

        // والعدّادُ بعد آخر بذرة: صفٌّ جديدٌ لا يصطدم برقمٍ مزروع
        $new = SubscriptionAddon::create(['code' => 'after_truncation', 'name' => 'بعد التفريغ', 'pricing' => 'paid']);
        $this->assertGreaterThan(max(array_column($seeds['subscription_addons'], 'id')), $new->id);
    }

    public function test_only_a_truncating_test_on_a_database_that_outlives_it_restores_seeds(): void
    {
        $default = config('database.default');
        $plain = new class('x') extends TestCase
        {
            public static function restores(): bool
            {
                return self::aTruncationEmptiesAPersistentDatabase();
            }
        };

        try {
            config(['database.default' => 'harness', 'database.connections.harness' => ['driver' => 'pgsql', 'database' => 'harness_test']]);
            $this->assertTrue(static::aTruncationEmptiesAPersistentDatabase(), 'PostgreSQL بعد تفريغ: تُردّ البذور');
            $this->assertFalse($plain::restores(), 'اختبارٌ لا يفرّغ: لا شيءَ يُردّ');

            config(['database.connections.harness' => ['driver' => 'sqlite', 'database' => database_path('harness.sqlite')]]);
            $this->assertTrue(static::aTruncationEmptiesAPersistentDatabase(), 'قاعدةٌ في ملفّ مثلُها');

            config(['database.connections.harness' => ['driver' => 'sqlite', 'database' => ':memory:']]);
            $this->assertFalse(static::aTruncationEmptiesAPersistentDatabase(), 'في الذاكرة: لها قاعدتُها الأخرى');
        } finally {
            config(['database.default' => $default]);
        }
    }
}
