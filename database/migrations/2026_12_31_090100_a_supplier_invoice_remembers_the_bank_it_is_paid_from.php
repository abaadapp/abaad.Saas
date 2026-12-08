<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * البنكُ الذي اختاره المعتمِدُ لسداد سند المورّد — لمتجر سعود وحده (`SaudPurchases`).
 *
 * عمودٌ واحدٌ فارغٌ قابلٌ للفراغ، لا تعبئةَ ولا لمسَ لصفٍّ قائم: كلُّ سندٍ قائمٍ يبقى كما كان،
 * ولا يكتبه إلّا بابُ سعود. وهو اختيارٌ يُعرض لا مالٌ يُقيَّد: ما خرج فعلًا يُقرأ من قيد السداد.
 * ورجوعُ الكود وحده آمن: الكودُ القديم يتجاهل العمود.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('supplier_invoices', function (Blueprint $table) {
            $table->foreignId('bank_account_id')->nullable()->index()->constrained()->nullOnDelete();
        });
    }

    public function down(): void
    {
        if (DB::table('supplier_invoices')->whereNotNull('bank_account_id')->exists()) {
            throw new RuntimeException('Refusing to drop supplier_invoices.bank_account_id: invoices already carry it.');
        }
        Schema::table('supplier_invoices', function (Blueprint $table) {
            // الفهرسُ قبل العمود: SQLite يرفض إسقاطَ عمودٍ عليه فهرس
            $table->dropForeign(['bank_account_id']);
            $table->dropIndex(['bank_account_id']);
            $table->dropColumn('bank_account_id');
        });
    }
};
