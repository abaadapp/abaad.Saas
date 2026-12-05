<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * حركةُ نقاطٍ تقول كم لم يُعكس منها لأنّ الرصيد لم يكفِ (`EarnedPointsOnReturn::onShortfall`).
 *
 * إرجاعٌ على فاتورةٍ من طلب يعكس من نقاط البيع بنسبة ما رُدّ. فإن كان العميل أنفقها عُكس المتاحُ وسُجّل
 * العجزُ حركةً بصفر نقطةٍ. وعددُ العجز كان في نصّ الملاحظة وحده — لا يُحسب منه. فيُعرف لكلّ طلبٍ: ما اكتُسب
 * وما عُكس وما عُجز عن عكسه وما بقي، ويُحسب تصحيحُ الطلب على هذا (`OrderCorrection::syncLoyalty`).
 *
 * عمودٌ واحدٌ فارغٌ: لا يُكتب في صفٍّ قائم، ولا يُعاد حسابُ شيء — والصفُّ بلا قيمةٍ لا عجزَ فيه.
 *
 * ═══ حمايةٌ لا يُرجَع عنها بالكود وحده ═══
 *
 * الكودُ الأقدم لا يقرأ ما عُكس بالإرجاع: يسحب عند إلغاء الطلب كلَّ ما اكتُسب فيسحب مرّتين، ويقارن
 * تصحيحَ الطلب بالمكتسَب كاملًا فيمنح من جديد ما عُكس. فاسمُ هذه الهجرة في deploy/rollback-barriers.txt.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('point_transactions', function (Blueprint $table) {
            $table->unsignedInteger('shortfall')->nullable();
        });
    }

    /** ولا يُتراجع عنه وعليه ما كُتب — نزولُه يمحو ما عُجز عن عكسه */
    public function down(): void
    {
        $written = DB::table('point_transactions')->whereNotNull('shortfall')->count();

        if ($written > 0) {
            throw new RuntimeException('لا يُتراجع عن عجز عكس النقاط وعليه '.$written.' حركة — نزولُه يمحو ما عُجز عن عكسه. ارجع بالكود وحده فيبقى العمود.');
        }

        Schema::table('point_transactions', function (Blueprint $table) {
            $table->dropColumn('shortfall');
        });
    }
};
