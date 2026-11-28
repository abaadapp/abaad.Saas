<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * مرتجعُ قطعة البوتيك يسمّي إشعارَ الإرجاع الذي ردّ مالَها — كما يسمّي تعديلَ الطلب.
 *
 * طلبٌ صدرت له فاتورةُ عميل لا تُعدَّل بنودُه (`OrderCorrection::assertLinesMayChange`):
 * مالُه على الفاتورة، ويُردّ بإشعار إرجاعٍ بالبنود. فمرتجعُ القطعة بعد ورقتها
 * (`BoutiqueReturns::onCreditNote`) يُربط بذلك الإشعار لا بتعديلٍ لم يقع.
 *
 * عمودٌ فارغٌ إضافيّ: لا يُكتب في صفٍّ قائم شيء، والكودُ القديم لا يقرؤه.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('boutique_returns', function (Blueprint $table) {
            if (! Schema::hasColumn('boutique_returns', 'customer_credit_note_id')) {
                $table->unsignedBigInteger('customer_credit_note_id')->nullable()->after('order_edit_id');
                $table->index('customer_credit_note_id');
            }
        });
    }

    public function down(): void
    {
        if (Schema::hasColumn('boutique_returns', 'customer_credit_note_id')
            && DB::table('boutique_returns')->whereNotNull('customer_credit_note_id')->exists()) {
            throw new RuntimeException('مرتجعات البوتيك بإشعار: في القاعدة مرتجعاتٌ سمّت إشعارَها — لا يُسقط العمود. أرجِع الكود وحده.');
        }

        Schema::table('boutique_returns', function (Blueprint $table) {
            if (Schema::hasColumn('boutique_returns', 'customer_credit_note_id')) {
                $table->dropIndex(['customer_credit_note_id']);
                $table->dropColumn('customer_credit_note_id');
            }
        });
    }
};
