<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * مرتجعُ البوتيك الأصليّ يُكتب مرّةً واحدة لكلّ مستندٍ وبند — والأجزاءُ المقسومة أبناؤه.
 *
 * كلُّ صفٍّ أصليٍّ يكتبه `BoutiqueReturns::write` بعد هذه الهجرة يحمل مفتاحَه (`originKey`):
 * إشعارُ الإرجاع وبندُه، أو بندُ الإلغاء وحالُ قطعه، أو تعديلُ الإنقاص وبندُه. والجزءُ الذي
 * يولد من استلامٍ لاحق (`split`) لا يرثه — يسمّي أصلَه في `split_from_id`. فإعادةُ الإشعار نفسِه
 * أو الإلغاءِ نفسِه تصطدم بالفهرس الفريد ولا تكتب أصلًا ثانيًا.
 *
 * ═══ ولا يُمسّ تاريخ ═══
 *
 * الصفوفُ القائمة لا تُميَّز: أجزاؤها المقسومة كُتبت بلا `split_from_id` (الخطأ الذي يُصلحه هذا
 * التغيير)، فلا يُعرف منها أصلٌ من جزء ولا يُخمَّن. فالعمودُ يقبل الفراغ ولا يُملأ لماضٍ، والفراغُ
 * لا يصطدم بالفراغ في الفهرس الفريد على SQLite وPostgreSQL كليهما — فلا حاجةَ إلى فهرسٍ جزئيّ.
 * ومع ذلك يُسأل قبل بنائه عن مفتاحٍ مكرَّر (عمودٌ أُضيف بيدٍ قبلها مثلًا): إن وُجد توقّفت الهجرة
 * برسالةٍ تسمّيه، ولا يُحذف صفٌّ ولا يُدمج ولا يُعدَّل.
 *
 * ينتظر موافقةَ المالك قبل أن يُشغَّل على الإنتاج.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('boutique_returns', function (Blueprint $table) {
            if (! Schema::hasColumn('boutique_returns', 'origin_key')) {
                $table->string('origin_key', 120)->nullable();
            }
        });

        $twice = DB::table('boutique_returns')->whereNotNull('origin_key')
            ->select('origin_key')->groupBy('origin_key')->havingRaw('count(*) > 1')->limit(5)->pluck('origin_key');

        if ($twice->isNotEmpty()) {
            throw new RuntimeException('لا يُبنى فهرسُ أصل مرتجع البوتيك: في القاعدة مفاتيحُ مكرّرة ('
                .$twice->implode('، ').'). لم يُحذف شيءٌ ولم يُعدَّل — تُراجَع بيدٍ ثمّ تُعاد الهجرة.');
        }

        if (! Schema::hasIndex('boutique_returns', ['origin_key'], 'unique')) {
            Schema::table('boutique_returns', function (Blueprint $table) {
                $table->unique('origin_key');
            });
        }
    }

    /** ولا يُتراجع عنه وفيه مفاتيح — نزولُه يمحو ما يمنع كتابةَ المرتجع الأصليّ مرّتين */
    public function down(): void
    {
        if (! Schema::hasColumn('boutique_returns', 'origin_key')) {
            return;
        }

        $held = DB::table('boutique_returns')->whereNotNull('origin_key')->count();

        if ($held > 0) {
            throw new RuntimeException('لا يُتراجع عن أصل مرتجع البوتيك وفي القاعدة '.$held.' صفًّا يحمله — ارجع بالكود وحده فيبقى العمود.');
        }

        if (Schema::hasIndex('boutique_returns', ['origin_key'], 'unique')) {
            Schema::table('boutique_returns', function (Blueprint $table) {
                $table->dropUnique(['origin_key']);
            });
        }
        Schema::table('boutique_returns', function (Blueprint $table) {
            $table->dropColumn('origin_key');
        });
    }
};
