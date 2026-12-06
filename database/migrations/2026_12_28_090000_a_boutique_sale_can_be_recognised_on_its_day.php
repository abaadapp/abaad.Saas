<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * حصّةُ البوتيك تُقيَّد يومَ البيع — خلف مفتاحٍ مطفأ (`boutique_sale_accrual`).
 *
 * ثلاثةُ أعمدةٍ فارغةٍ قابلةٍ للفراغ، لا قيدَ أجنبيّ ولا تعبئة:
 *
 * - `order_items.boutique_accrued`: المبلغُ الذي قُيّد يومَ البيع دائنًا في 2160 لهذا البند — بالبيسة الصحيحة.
 *   به تعرف الورقةُ ما اعتُرف به فلا تقيّده ثانيةً، وفراغُه = لم يُقيَّد (طريقُ الورقة القديم).
 * - `order_items.boutique_accrual_entry_id`: القيدُ الذي كتبه — لعكسه إن سقط البندُ قبل ورقته.
 * - `boutiques.presentation`: `agent` (4190، والفراغُ يعني هذا) أو `principal` (5110) — عرضٌ محاسبيٌّ لا غير.
 *
 * هجرةُ مخطّطٍ فقط: لا تعبئةَ ولا لمسَ لصفٍّ قائم، فما بيع قبلها يبقى فارغًا = على طريق الورقة.
 * ورجوعُ الكود وحده آمن: الكودُ القديم يتجاهل الأعمدة.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('order_items', function (Blueprint $table) {
            $table->decimal('boutique_accrued', 14, 3)->nullable();
            $table->unsignedBigInteger('boutique_accrual_entry_id')->nullable();
            $table->index('boutique_accrual_entry_id');
        });
        Schema::table('boutiques', function (Blueprint $table) {
            $table->string('presentation', 16)->nullable();
        });
    }

    public function down(): void
    {
        // ما كُتب فيهما أثرُ قيدٍ حقيقيّ: لا يُسقط
        if (DB::table('order_items')->whereNotNull('boutique_accrued')->exists()
            || DB::table('boutiques')->whereNotNull('presentation')->exists()) {
            throw new RuntimeException('Refusing to drop the sale-accrual columns: items already carry accrued shares.');
        }
        Schema::table('order_items', function (Blueprint $table) {
            $table->dropIndex(['boutique_accrual_entry_id']);
            $table->dropColumn(['boutique_accrued', 'boutique_accrual_entry_id']);
        });
        Schema::table('boutiques', function (Blueprint $table) {
            $table->dropColumn('presentation');
        });
    }
};
