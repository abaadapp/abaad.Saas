<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * الإشعارُ الدائن يقول كيف حرّك نقاطَ الولاء (#292).
 *
 * قرارُ المالك (2026-11-28): النقاطُ تتبع البنود — تعود المستبدلةُ وتُسحب المكتسبةُ
 * بحصّة البنود المسمّاة — ولا تُحسب من مبلغ إشعارٍ بلا بنود. فيُكتب على كلّ إشعارٍ
 * يصدر بعد هذا بأيّ القاعدتين حُرّكت نقاطُه:
 *
 *   - `lines`: إشعارُ تصحيحٍ أو إرجاعٌ يسمّي بنودَه — حُرّكت النقاطُ بحصّتها.
 *   - `none`: إشعارٌ يدويّ بمبلغٍ بلا بنود — لم يحرّك نقطة، وكُتب ذلك في سجلّ النشاط.
 *
 * وما صدر قبله فارغ: لا يُكتب في صفٍّ قائم، ولا يُعاد حسابُ نقاطٍ قديمة.
 *
 * ═══ حمايةٌ لا يُرجَع عنها بالكود وحده ═══
 *
 * الكودُ قبل #292 يعيد النقاطَ بنسبة مبلغ كلّ إشعار — ومنه خصمٌ بلا بنود — فرجوعٌ إليه
 * يُعيد القاعدةَ التي رفضها المالك على كلّ إشعارٍ يصدر بعده. فاسمُ هذه الهجرة في
 * deploy/rollback-barriers.txt، و`scripts/rollback-code.sh` يردّ رجوعًا يعبرها.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('customer_credit_notes', function (Blueprint $table) {
            $table->string('points_rule', 8)->nullable();
        });
    }

    /** ولا يُتراجع عنه وعليه ما كُتب — نزولُه يمحو كيف حُرّكت نقاطُ إشعاراتٍ صدرت */
    public function down(): void
    {
        $written = DB::table('customer_credit_notes')->whereNotNull('points_rule')->count();

        if ($written > 0) {
            throw new RuntimeException('لا يُتراجع عن قاعدة نقاط الإشعار وعليها '.$written.' إشعارًا — نزولُه يمحو كيف حُرّكت نقاطها. ارجع بالكود وحده فيبقى العمود.');
        }

        Schema::table('customer_credit_notes', function (Blueprint $table) {
            $table->dropColumn('points_rule');
        });
    }
};
