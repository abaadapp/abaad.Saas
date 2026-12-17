<?php

namespace Tests\Feature;

use Illuminate\Console\Scheduling\Event;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * ما لا يُقرأ بعد اليوم يُكنس كلَّ ليلة — وما زال حيًّا لا يُمسّ.
 *
 * جدولُ الكاش في القاعدة يحمل صفًّا لكلّ زائرٍ مرّ بحدّ المحاولات ولا يمحوه
 * أحد، وجدولُ المهامّ الفاشلة يحمل كلَّ فشلٍ منذ أوّل يوم. والحارسُ هنا على
 * الجهتين: أنّ المنتهي يذهب، وأنّ الحيَّ يبقى بقيمته.
 */
class WhatNoOneReadsAgainIsSweptEachNightTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config(['cache.default' => 'database']);
    }

    public function test_an_expired_cache_row_goes_and_a_live_one_keeps_its_value(): void
    {
        Cache::put('alive', 'kept', 3600);
        Cache::forever('for-good', 'kept too');
        Cache::put('dead-a', 'x', 3600);
        Cache::put('dead-b', 'y', 3600);
        DB::table('cache')->where('key', 'like', '%dead-%')->update(['expiration' => now()->subMinute()->getTimestamp()]);

        $this->assertSame(4, DB::table('cache')->count());

        $this->artisan('cache:prune-expired')->expectsOutput('pruned expired cache rows: 2')->assertSuccessful();

        $this->assertSame(2, DB::table('cache')->count());
        $this->assertSame('kept', Cache::get('alive'));
        $this->assertSame('kept too', Cache::get('for-good'));
    }

    public function test_a_dry_run_counts_and_removes_nothing(): void
    {
        Cache::put('dead', 'x', 3600);
        DB::table('cache')->update(['expiration' => now()->subMinute()->getTimestamp()]);

        $this->artisan('cache:prune-expired', ['--dry-run' => true])->expectsOutput('expired rows: 1')->assertSuccessful();

        $this->assertSame(1, DB::table('cache')->count());
    }

    public function test_more_rows_than_one_batch_all_go(): void
    {
        $past = now()->subMinute()->getTimestamp();
        $rows = [];
        for ($i = 0; $i < 2300; $i++) {
            $rows[] = ['key' => "k$i", 'value' => 'v', 'expiration' => $past];
        }
        foreach (array_chunk($rows, 300) as $chunk) {
            DB::table('cache')->insert($chunk);
        }
        Cache::put('alive', 1, 3600);

        $this->artisan('cache:prune-expired')->expectsOutput('pruned expired cache rows: 2300')->assertSuccessful();

        $this->assertSame(1, DB::table('cache')->count());
    }

    public function test_a_cache_that_is_not_in_the_database_is_left_alone(): void
    {
        DB::table('cache')->insert(['key' => 'old', 'value' => 'v', 'expiration' => 1]);
        config(['cache.default' => 'array']);

        $this->artisan('cache:prune-expired')->assertSuccessful();

        $this->assertSame(1, DB::table('cache')->count());
    }

    public function test_a_failed_job_goes_after_thirty_days_and_not_before(): void
    {
        foreach ([29 => 'recent', 31 => 'old'] as $days => $uuid) {
            DB::table('failed_jobs')->insert([
                'uuid' => $uuid, 'connection' => 'database', 'queue' => 'default',
                'payload' => '{}', 'exception' => 'x', 'failed_at' => now()->subDays($days),
            ]);
        }

        $event = $this->scheduled('queue:prune-failed');
        $this->assertStringContainsString('--hours=720', $event->command);
        $this->artisan('queue:prune-failed', ['--hours' => 720])->assertSuccessful();

        $this->assertSame(['recent'], DB::table('failed_jobs')->pluck('uuid')->all());
    }

    public function test_both_sweeps_run_each_night_after_the_backup(): void
    {
        $backup = $this->scheduled('backup:run');
        $this->assertSame('0 2 * * *', $backup->expression);
        $this->assertSame('30 3 * * *', $this->scheduled('queue:prune-failed')->expression);
        $this->assertSame('40 3 * * *', $this->scheduled('cache:prune-expired')->expression);
    }

    private function scheduled(string $command): Event
    {
        $found = collect(app(Schedule::class)->events())
            ->filter(fn ($e) => str_contains((string) $e->command, $command));

        $this->assertCount(1, $found, "$command يجب أن يُجدول مرّةً واحدة");

        return $found->first();
    }
}
