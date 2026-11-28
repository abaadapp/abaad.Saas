<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * صلاحياتُ الموظّف تذكر مفرداتِ الأفعال التي حُفظت بها (#294، الخيار «هـ»).
 *
 * ═══ ما يُضاف — عمودٌ واحد، ولا يُكتب صفّ ═══
 *
 * `users.permissions_known`: نسخةُ مفردات الأفعال يومَ حفظ صاحبُ النشاط صلاحياتِ
 * الموظّف (`Permissions::ACTIONS_VERSION`). وفارغٌ — وهو حالُ كلّ موظّفٍ قائم —
 * يعني «كما كان»: عمليّةٌ كانت تُفتح بقسمها قبل أن تُسمّى فعلًا تبقى له ما دام
 * القسمُ في قائمته أو في دوره (`Permissions::inheritsFromSections`). فلا يتغيّر
 * أحدٌ صباحَ النشر، ولا يُكتب في `users.permissions` حرفٌ واحد.
 *
 * ويُكتب حين يُنشأ موظّفٌ، أو يغيّر صاحبُ النشاط صلاحياتِه بيده — فتُقرأ قائمتُه
 * بعدها حرفًا بحرف: ما لم يُؤشَّر مرفوض، ولا يعود بالوراثة.
 *
 * ولا يُحذف ولا يُعاد تسميةُ شيء.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('users', 'permissions_known')) {
            Schema::table('users', function (Blueprint $table) {
                $table->string('permissions_known', 10)->nullable();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('users', 'permissions_known')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropColumn('permissions_known');
            });
        }
    }
};
