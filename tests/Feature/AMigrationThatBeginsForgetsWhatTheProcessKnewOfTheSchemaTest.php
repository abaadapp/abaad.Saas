<?php

namespace Tests\Feature;

use App\Models\PlatformDocumentTemplate;
use Illuminate\Database\Events\MigrationsStarted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use ReflectionProperty;
use Tests\TestCase;

/**
 * هجرةٌ تبدأ تُنسي العمليّةَ ما عرفته عن المخطّط.
 *
 * `PlatformDocumentTemplate` يحفظ في ذاكرة العمليّة أنّ عمود `service_code` موجود، كي لا يسأل عنه مع كلّ
 * استعلام. وعمليّةٌ قرأت القوالبَ ثمّ أعادت بناء القاعدة كانت تمرّ بالهجرات الأقدم — وهي تقرأ القوالب قبل أن
 * يُضاف العمود — بشرطٍ على عمودٍ لم يوجد بعد، فتسقط إعادةُ البناء كلُّها.
 */
class AMigrationThatBeginsForgetsWhatTheProcessKnewOfTheSchemaTest extends TestCase
{
    use RefreshDatabase;

    public function test_templates_are_read_again_after_a_migration_began_and_the_column_went(): void
    {
        PlatformDocumentTemplate::query()->count();
        $this->assertNotSame([], $this->remembered(), 'الذاكرة لم تُملأ — الحارس لا يحرس شيئًا');

        event(new MigrationsStarted('up'));
        $this->assertSame([], $this->remembered());

        // والعمودُ ذهب (كما في أوّل إعادة البناء): القراءةُ تمضي بلا شرطٍ عليه
        Schema::table('platform_document_templates', function ($table) {
            $table->dropUnique(['service_code']);
        });
        Schema::table('platform_document_templates', function ($table) {
            $table->dropColumn('service_code');
        });

        $this->assertSame(0, PlatformDocumentTemplate::query()->whereRaw('1 = 0')->count());
        $this->assertSame([], $this->remembered());
    }

    private function remembered(): array
    {
        return (new ReflectionProperty(PlatformDocumentTemplate::class, 'hasCode'))->getValue();
    }
}
