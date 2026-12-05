<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * بندٌ بيع يحفظ أيَّ اتّفاقٍ على سعرٍ سعّره — مرجعٌ للتدقيق فقط.
 *
 * عمودان فارغان قابلان للفراغ: `order_items.boutique_price_agreement_id` و`boutique_invoice_lines.price_agreement_id`.
 * يُكتبان ساعةَ البيع من الحلّ نفسِه الذي يختم السعر (`BoutiquePolicy::applying`)، ولا يقرؤهما حسابٌ:
 * المبلغُ يبقى من `boutique_agreed_price`. بلا قيدٍ أجنبيّ: الاتّفاقُ تاريخٌ لا يُحذف، والمرجعُ يبقى.
 *
 * هجرةُ مخطّطٍ فقط: لا تعبئةَ ولا لمسَ لصفٍّ قائم — ما بيع قبلها يبقى فارغًا = بالقاعدة القائمة أو غيرُ معروف.
 * ورجوعُ الكود وحده آمن: الكودُ القديم يتجاهل العمودين.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('order_items', function (Blueprint $table) {
            $table->unsignedBigInteger('boutique_price_agreement_id')->nullable();
            $table->index('boutique_price_agreement_id');
        });
        Schema::table('boutique_invoice_lines', function (Blueprint $table) {
            $table->unsignedBigInteger('price_agreement_id')->nullable();
            $table->index('price_agreement_id');
        });
    }

    public function down(): void
    {
        // ما كُتب فيهما أثرُ تدقيقٍ: لا يُسقط
        if (DB::table('order_items')->whereNotNull('boutique_price_agreement_id')->exists()
            || DB::table('boutique_invoice_lines')->whereNotNull('price_agreement_id')->exists()) {
            throw new RuntimeException('Refusing to drop the price-agreement references: sold items already carry them.');
        }
        Schema::table('order_items', function (Blueprint $table) {
            $table->dropIndex(['boutique_price_agreement_id']);
            $table->dropColumn('boutique_price_agreement_id');
        });
        Schema::table('boutique_invoice_lines', function (Blueprint $table) {
            $table->dropIndex(['price_agreement_id']);
            $table->dropColumn('price_agreement_id');
        });
    }
};
