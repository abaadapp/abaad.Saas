<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * تصنيفُ البوتيك قبل أن تُقيَّد له حصّةٌ — لجنة المحاسبة (الجولة 3، G1/G2).
 *
 * لا حالةَ «غير مصنَّف» في المحرّك: بوتيكٌ لم يُسأل عنه كان يُقيَّد وكيلًا بمجرّد تشغيل المفتاح. فهنا إجاباتُ الاستبيان
 * (مرجعُ عقدٍ مكتوب + ثمانية أجوبة نعم/لا، والفراغُ = «لا أعرف») وتصنيفٌ **محسوب** منها (`accrual_class`):
 * `agent` أو `principal` أو `unclassified` — لا يُكتب يدويًّا (`Boutique::deriveClassification`).
 *
 * عمودٌ مسبوقٌ بافتراض `unclassified` لكلّ بوتيكٍ قائمٍ وجديد، وبقيةُ الأعمدة فارغة: لا تعبئةَ ولا لمسَ لصفٍّ قائم،
 * فلا قيدَ يومَ البيع ولا مع الفاتورة لأحد حتى يجيب المالكُ (حصّتُه تبقى على الورقة كما هي).
 * ورجوعُ الكود وحده آمن: الكودُ القديم يتجاهل الأعمدة.
 */
return new class extends Migration
{
    private const COLUMNS = [
        'contract_ref', 'accrual_q1', 'accrual_q2', 'accrual_q3', 'accrual_q4', 'accrual_q5', 'accrual_q6', 'accrual_q7', 'accrual_q8',
        'tax_registration_no', 'tax_registered_on', 'accrual_signoff_ref', 'accrual_class',
    ];

    public function up(): void
    {
        Schema::table('boutiques', function (Blueprint $table) {
            $table->string('contract_ref', 190)->nullable();
            foreach (range(1, 8) as $n) {
                $table->string('accrual_q'.$n, 8)->nullable();
            }
            $table->string('tax_registration_no', 60)->nullable();
            $table->date('tax_registered_on')->nullable();
            $table->string('accrual_signoff_ref', 190)->nullable();
            $table->string('accrual_class', 16)->default('unclassified');
        });
    }

    public function down(): void
    {
        if (DB::table('boutiques')->where('accrual_class', '<>', 'unclassified')->exists() || DB::table('boutiques')->whereNotNull('contract_ref')->exists()) {
            throw new RuntimeException('Refusing to drop the boutique classification columns: boutiques already carry answers.');
        }
        Schema::table('boutiques', function (Blueprint $table) {
            $table->dropColumn(self::COLUMNS);
        });
    }
};
