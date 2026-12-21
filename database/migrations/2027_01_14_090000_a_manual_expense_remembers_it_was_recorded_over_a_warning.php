<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * مصروفٌ يدويٌّ سُجّل رغم تنبيه «قد يغطّي سندات مورّدين سُجّلت» يحفظ إقرارَ من سجّله — JSON (سنداتٌ، من، متى، سبب).
 *
 * عمودٌ واحدٌ قابلٌ للفراغ، بلا تعبئةٍ لصفٍّ قائم: فارغٌ = لم يُنبَّه صاحبُه. ورجوعُ الكود وحده آمن (القديم يتجاهله).
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('expenses', 'overlap_ack')) {
            Schema::table('expenses', function (Blueprint $table) {
                $table->text('overlap_ack')->nullable();
            });
        }
    }

    public function down(): void
    {
        if (! Schema::hasColumn('expenses', 'overlap_ack')) {
            return;
        }

        if (DB::table('expenses')->whereNotNull('overlap_ack')->exists()) {
            throw new RuntimeException('Refusing to drop expenses.overlap_ack: expenses already carry an acknowledgement.');
        }

        Schema::table('expenses', function (Blueprint $table) {
            $table->dropColumn('overlap_ack');
        });
    }
};
