<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * المصروفُ اليدويّ يُكتب مرّةً واحدة — مفتاحُ المحاولة وبصمتُها على صفّه، والمفتاحُ فريدٌ في متجره.
 *
 * نموذجُ المصروف يرسل مفتاحًا خفيًّا يبقى حتّى يُرى النجاح (`lib/collection-attempt`). فضغطةٌ ثانية، أو إعادةُ
 * إرسالٍ بعد ردٍّ ضاع، تحمل المفتاحَ نفسَه: يجد الخادمُ صفَّه فيردّ ما ردّه أوّلَ مرّة ولا يكتب مصروفًا ولا حركةً
 * ولا قيدًا ولا خصمًا ثانيًا. ومصروفان حقيقيّان متطابقان بمفتاحين يُكتبان كلاهما (`ExpenseController::store`).
 *
 * ═══ آمنةٌ على البيانات القديمة ═══
 *
 * العمودان يقبلان الفراغ ولا يُملآن لماضٍ: المصروفاتُ القائمة تبقى بلا مفتاح، والفراغُ لا يصطدم بالفراغ في
 * الفهرس الفريد على المحرّكين. ويُسأل قبل بنائه عن مفتاحٍ مكرَّر في متجرٍ واحد: إن وُجد توقّفت الهجرة برسالةٍ
 * تسمّيه ولا يُحذف صفٌّ ولا يُدمج.
 *
 * ينتظر موافقةَ المالك قبل أن يُشغَّل على الإنتاج. لا يُطبَّق إلّا على قواعد الاختبار المحلّيّة.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('expenses', function (Blueprint $table) {
            if (! Schema::hasColumn('expenses', 'request_key')) {
                $table->string('request_key', 64)->nullable();
            }
            if (! Schema::hasColumn('expenses', 'request_fingerprint')) {
                $table->char('request_fingerprint', 64)->nullable();
            }
        });

        $twice = DB::table('expenses')->whereNotNull('request_key')
            ->select('business_id', 'request_key')->groupBy('business_id', 'request_key')
            ->havingRaw('count(*) > 1')->limit(5)->get();

        if ($twice->isNotEmpty()) {
            throw new RuntimeException('لا يُبنى فهرسُ مفتاح المصروف: في القاعدة مفاتيحُ مكرّرة في متجرٍ واحد ('
                .$twice->map(fn ($r) => $r->business_id.':'.$r->request_key)->implode('، ')
                .'). لم يُحذف شيءٌ ولم يُدمج — تُراجَع بيدٍ ثمّ تُعاد الهجرة.');
        }

        if (! Schema::hasIndex('expenses', ['business_id', 'request_key'], 'unique')) {
            Schema::table('expenses', function (Blueprint $table) {
                $table->unique(['business_id', 'request_key']);
            });
        }
    }

    /** ولا يُتراجع عنه وفيه مفاتيح — نزولُه يمحو ما يمنع كتابةَ المصروف نفسِه مرّتين */
    public function down(): void
    {
        $held = DB::table('expenses')->whereNotNull('request_key')->count();

        if ($held > 0) {
            throw new RuntimeException('لا يُتراجع عن مفتاح المصروف وفي القاعدة '.$held.' مصروفًا يحمله — ارجع بالكود وحده فيبقى العمود.');
        }

        // الفهرسُ قبل العمود: SQLite تُسقط عمودًا يشير إليه فهرسٌ بإعادة بناء الجدول وتفشل
        if (Schema::hasIndex('expenses', ['business_id', 'request_key'], 'unique')) {
            Schema::table('expenses', function (Blueprint $table) {
                $table->dropUnique(['business_id', 'request_key']);
            });
        }
        Schema::table('expenses', function (Blueprint $table) {
            $table->dropColumn(array_values(array_filter(
                ['request_key', 'request_fingerprint'],
                fn ($c) => Schema::hasColumn('expenses', $c),
            )));
        });
    }
};
