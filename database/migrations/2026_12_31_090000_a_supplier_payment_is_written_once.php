<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * سدادُ المورّد يُكتب مرّةً واحدة — مفتاحُ المحاولة وبصمتُها على قيده، والمفتاحُ فريدٌ في متجره.
 *
 * نافذةُ السداد ترسل مفتاحًا خفيًّا يولد مع السداد الجديد ويبقى حتّى يُرى النجاح
 * (`lib/collection-attempt`). فضغطةٌ ثانية، أو إعادةُ إرسالٍ بعد ردٍّ ضاع، تحمل المفتاحَ نفسَه:
 * يجد الخادمُ قيدَه فيردّ ما ردّه أوّلَ مرّة ولا يكتب غيرَه. والمفتاحُ نفسُه بطلبٍ آخر (بصمةٌ
 * أخرى: سندٌ أو مبلغٌ أو تاريخٌ أو جهةٌ) يُردّ. وسدادان حقيقيّان متطابقان بمفتاحين يُكتبان كلاهما
 * (`SupplierInvoiceController::pay`).
 *
 * ═══ آمنةٌ على البيانات القديمة ═══
 *
 * العمودان يقبلان الفراغ ولا يُملآن لماضٍ: القيودُ القائمة تبقى بلا مفتاح، والفراغُ لا يصطدم
 * بالفراغ في الفهرس الفريد — فالفهرسُ يُبنى على قاعدةٍ قائمة بلا تعارض. ومع ذلك يُسأل قبل بنائه
 * عن مفتاحٍ مكرَّرٍ في متجرٍ واحد (عمودٌ أُضيف بيدٍ قبلها مثلًا): إن وُجد توقّفت الهجرة برسالةٍ
 * تسمّيه، ولا يُحذف صفٌّ ولا يُدمج.
 *
 * ينتظر موافقةَ المالك قبل أن يُشغَّل على الإنتاج. لا يُطبَّق إلّا على قواعد الاختبار المحلّيّة.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('journal_entries', function (Blueprint $table) {
            if (! Schema::hasColumn('journal_entries', 'request_key')) {
                $table->string('request_key', 64)->nullable();
            }
            if (! Schema::hasColumn('journal_entries', 'request_fingerprint')) {
                $table->char('request_fingerprint', 64)->nullable();
            }
        });

        $twice = DB::table('journal_entries')->whereNotNull('request_key')
            ->select('business_id', 'request_key')->groupBy('business_id', 'request_key')
            ->havingRaw('count(*) > 1')->limit(5)->get();

        if ($twice->isNotEmpty()) {
            throw new RuntimeException('لا يُبنى فهرسُ مفتاح السداد: في القاعدة مفاتيحُ مكرّرة في متجرٍ واحد ('
                .$twice->map(fn ($r) => $r->business_id.':'.$r->request_key)->implode('، ')
                .'). لم يُحذف شيءٌ ولم يُدمج — تُراجَع بيدٍ ثمّ تُعاد الهجرة.');
        }

        if (! Schema::hasIndex('journal_entries', ['business_id', 'request_key'], 'unique')) {
            Schema::table('journal_entries', function (Blueprint $table) {
                $table->unique(['business_id', 'request_key']);
            });
        }
    }

    /** ولا يُتراجع عنه وفيه مفاتيح — نزولُه يمحو ما يمنع كتابةَ السداد نفسِه مرّتين */
    public function down(): void
    {
        $held = DB::table('journal_entries')->whereNotNull('request_key')->count();

        if ($held > 0) {
            throw new RuntimeException('لا يُتراجع عن مفتاح السداد وفي القاعدة '.$held.' قيدًا يحمله — ارجع بالكود وحده فيبقى العمود.');
        }

        if (Schema::hasIndex('journal_entries', ['business_id', 'request_key'], 'unique')) {
            Schema::table('journal_entries', function (Blueprint $table) {
                $table->dropUnique(['business_id', 'request_key']);
            });
        }
        Schema::table('journal_entries', function (Blueprint $table) {
            $table->dropColumn(array_values(array_filter(
                ['request_key', 'request_fingerprint'],
                fn ($c) => Schema::hasColumn('journal_entries', $c),
            )));
        });
    }
};
