<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * مرفقُ ملفّ الشركة يقول ما هو — ليُحفظ فيه ما يُصدره النظامُ نفسُه لا ما يرفعه المديرُ وحدَه.
 *
 * `kind`: فارغٌ لما رُفع باليد (كلُّ ما كان قبل هذه الهجرة — لا يُمسّ)، و`final_invoice` لنسخة الفاتورة النهائيّة
 * المدفوعة، و`subscription_file` لملفّ الاشتراك الكامل. و`sha256` بصمةُ الملفّ يومَ حُفظ: ملفٌّ تغيّر على القرص
 * لا يُقدَّم على أنّه الأصل. و`ref` ما يُعرَّف به (رقمُ الفاتورة، أو بصمةُ أجزاء الملفّ الكامل) فلا يُحفظ مرّتين.
 *
 * التراجع: إسقاطُ الأعمدة الثلاثة — والملفّاتُ على القرص تبقى، وصفوفُها تعود مرفقاتٍ عاديّة.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('platform_attachments', function (Blueprint $table) {
            $table->string('kind', 24)->nullable()->after('signup_request_id');
            $table->string('ref', 100)->nullable()->after('kind');
            $table->string('sha256', 64)->nullable()->after('size');
            $table->index(['business_id', 'kind', 'ref']);
        });
    }

    public function down(): void
    {
        Schema::table('platform_attachments', function (Blueprint $table) {
            $table->dropIndex(['business_id', 'kind', 'ref']);
            $table->dropColumn(['kind', 'ref', 'sha256']);
        });
    }
};
