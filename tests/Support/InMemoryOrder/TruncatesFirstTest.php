<?php

namespace Tests\Support\InMemoryOrder;

use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * ‏‏نصفُ تجربةٍ لا يعمل في الحزمة — خارج `tests/Feature` و`tests/Unit`.
 *
 * يشغّله `ATruncatingTestFirstLeavesTheNextTestADatabaseTest` أوّلًا في عمليّةٍ
 * وحده، كما يبدأ ملفُّ سباقٍ تشغيلًا: يفرّغ، فيهاجر على اتّصاله هو.
 */
class TruncatesFirstTest extends TestCase
{
    use DatabaseTruncation;

    public function test_it_migrates_its_own_connection(): void
    {
        $this->assertTrue(Schema::hasTable('sectors'));
    }
}
