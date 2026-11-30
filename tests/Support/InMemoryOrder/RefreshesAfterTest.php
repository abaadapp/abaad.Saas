<?php

namespace Tests\Support\InMemoryOrder;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * ‏‏نصفُ التجربة الثاني — بعد `TruncatesFirstTest` في العمليّة نفسها.
 *
 * يجد قاعدةً مهاجَرة: جداولُها قائمة وما زرعته الهجرةُ فيها.
 */
class RefreshesAfterTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_finds_a_migrated_database(): void
    {
        $this->assertTrue(Schema::hasTable('sectors'));
        $this->assertSame(1, DB::table('sectors')->where('code', 'retail')->count());
    }
}
