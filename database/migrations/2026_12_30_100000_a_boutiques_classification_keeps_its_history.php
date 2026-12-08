<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * سجلُّ تصنيفات البوتيك — يُضاف إليه ولا يُعدَّل ولا يُحذف: صفٌّ لكلّ تغيّرٍ في الإجابات أو التصنيف المحسوب، بلقطة الإجابات
 * ومرجع العقد وتاريخ السريان وسببه ومن كتبه. والتصنيفُ النافذ لبندٍ هو الأحدثُ سريانًا حتى يوم بيعه أو إصدار فاتورته،
 * ويُختم على البند أو سطر الفاتورة ساعةَ قيده فلا يغيّر إعادةُ التصنيف لاحقًا معاملةَ ما مضى.
 *
 * جدولٌ وعمودان فارغان فقط، لا تعبئةَ: بوتيكٌ بلا صفٍّ هنا غيرُ مصنَّف كما هو اليوم، وما قُيّد سابقًا (لا شيءَ في الإنتاج: المفاتيح غيرُ متاحة)
 * لا ختمَ عليه. ورجوعُ الكود وحده آمن.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('boutique_classifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->index()->constrained()->cascadeOnDelete();
            $table->foreignId('boutique_id')->constrained()->cascadeOnDelete();
            $table->string('accrual_class', 16);
            $table->json('answers')->nullable();
            $table->string('contract_reference', 190)->nullable();
            $table->date('effective_from');
            $table->text('reason')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->timestamps();
            $table->index(['boutique_id', 'effective_from', 'id']);
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->string('boutique_accrual_class', 16)->nullable();
        });
        Schema::table('boutique_invoice_lines', function (Blueprint $table) {
            $table->string('accrued_class', 16)->nullable();
        });
    }

    public function down(): void
    {
        if (DB::table('boutique_classifications')->exists()) {
            throw new RuntimeException('Refusing to drop boutique_classifications: it already holds history.');
        }
        Schema::table('boutique_invoice_lines', fn (Blueprint $table) => $table->dropColumn('accrued_class'));
        Schema::table('order_items', fn (Blueprint $table) => $table->dropColumn('boutique_accrual_class'));
        Schema::dropIfExists('boutique_classifications');
    }
};
