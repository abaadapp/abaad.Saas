<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * باسم من يبيع البوتيك — لجنة المحاسبة (ت7): `shop` (الفراغُ والافتراضيّ: المتجرُ وكيلٌ مستتر) أو `boutique`
 * (يبيع باسمه بوكالةٍ رسميّة: توريدُ الضريبة له، وهذا غيرُ مبنيّ).
 *
 * عمودٌ واحدٌ فارغٌ قابلٌ للفراغ، لا تعبئةَ ولا لمسَ لصفٍّ قائم: كلُّ بوتيكٍ قائمٍ يبقى كما كان.
 * وبه يُحصر قيدُ الحصّة يومَ البيع ومع الفاتورة (`boutique_sale_accrual` و`boutique_invoice_dues`) بما يبيعه المتجرُ باسمه.
 * ورجوعُ الكود وحده آمن: الكودُ القديم يتجاهل العمود.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('boutiques', function (Blueprint $table) {
            $table->string('sold_in_name', 16)->nullable();
        });
    }

    public function down(): void
    {
        if (DB::table('boutiques')->whereNotNull('sold_in_name')->exists()) {
            throw new RuntimeException('Refusing to drop boutiques.sold_in_name: boutiques already carry it.');
        }
        Schema::table('boutiques', function (Blueprint $table) {
            $table->dropColumn('sold_in_name');
        });
    }
};
