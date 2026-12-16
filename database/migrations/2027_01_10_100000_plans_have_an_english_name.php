<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * للباقة اسمٌ إنجليزيّ بجانب العربيّ — لتخرج الفاتورة والعرضُ والاتفاقيةُ بلغتها.
 *
 * ═══ up ═══
 *
 * يضيف عمودًا واحدًا فارغًا `plans.name_en` (حتى 100 حرف). ويملؤه للباقات المعروفة برمزها وحده —
 * أساسيّة واحترافيّة ومؤسسات — وحيث هو فارغ فقط: ما كتبه مديرُ المنصّة بيده لا يُمسّ. وما لا رمزَ له يبقى فارغًا
 * فيُكتب بالعربيّة كما كان.
 *
 * لا يمسّ سعرًا ولا حدًّا ولا ميزةً ولا صلاحيّةً، ولا ورقةً صدرت: الفواتيرُ القديمةُ تحمل اسمها في لقطتها.
 *
 * ═══ down ═══
 *
 * يُسقط العمودَ — وهو لا يحمل شيئًا غيرَ الاسم الإنجليزيّ.
 */
return new class extends Migration
{
    /** @var array<string, string> */
    private const NAMES = [
        'basic' => 'Basic plan',
        'professional' => 'Professional plan',
        'enterprise' => 'Enterprise plan',
    ];

    public function up(): void
    {
        if (! Schema::hasColumn('plans', 'name_en')) {
            Schema::table('plans', function (Blueprint $table) {
                $table->string('name_en', 100)->nullable()->after('name');
            });
        }

        foreach (self::NAMES as $code => $name) {
            DB::table('plans')->where('code', $code)->whereNull('name_en')->update(['name_en' => $name]);
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('plans', 'name_en')) {
            Schema::table('plans', function (Blueprint $table) {
                $table->dropColumn('name_en');
            });
        }
    }
};
