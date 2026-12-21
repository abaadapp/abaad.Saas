<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * سندُ المورّد يقول ما يشتريه وكيف يُسوّى — أعمدةٌ فارغةٌ قابلةٌ للفراغ، لا تعبئةَ ولا لمسَ لصفٍّ قائم.
 *
 * `purchase_nature` فارغٌ = غيرُ مصنَّف = ما كان (مدين المخزون). ولا هجرةٌ تكتب إعدادًا ولا سياسة:
 * اختيارُ الطريقة قرارُ صاحب المتجر وحده (`SupplierBillMode`). ورجوعُ الكود وحده آمن: القديم يتجاهل الأعمدة.
 */
return new class extends Migration
{
    private const COLUMNS = ['purchase_nature', 'branch_id', 'settlement_mode', 'expense_type', 'paid_from', 'product_id'];

    public function up(): void
    {
        Schema::table('supplier_invoices', function (Blueprint $table) {
            if (! Schema::hasColumn('supplier_invoices', 'purchase_nature')) {
                $table->string('purchase_nature', 20)->nullable();
            }
            if (! Schema::hasColumn('supplier_invoices', 'branch_id')) {
                $table->foreignId('branch_id')->nullable()->index()->constrained()->nullOnDelete();
            }
            if (! Schema::hasColumn('supplier_invoices', 'settlement_mode')) {
                $table->string('settlement_mode', 10)->nullable();
            }
            if (! Schema::hasColumn('supplier_invoices', 'expense_type')) {
                $table->string('expense_type', 255)->nullable();
            }
            if (! Schema::hasColumn('supplier_invoices', 'paid_from')) {
                $table->string('paid_from', 5)->nullable();
            }
            if (! Schema::hasColumn('supplier_invoices', 'product_id')) {
                $table->foreignId('product_id')->nullable()->index()->constrained()->nullOnDelete();
            }
        });
    }

    public function down(): void
    {
        $held = DB::table('supplier_invoices')->where(function ($q) {
            foreach (self::COLUMNS as $c) {
                if (Schema::hasColumn('supplier_invoices', $c)) {
                    $q->orWhereNotNull($c);
                }
            }
        })->exists();

        if ($held) {
            throw new RuntimeException('Refusing to drop the supplier bill nature columns: invoices already carry them.');
        }

        Schema::table('supplier_invoices', function (Blueprint $table) {
            foreach (['branch_id', 'product_id'] as $fk) {
                if (Schema::hasColumn('supplier_invoices', $fk)) {
                    // الفهرسُ قبل العمود: SQLite يرفض إسقاطَ عمودٍ عليه فهرس
                    $table->dropForeign([$fk]);
                    $table->dropIndex([$fk]);
                }
            }
        });
        Schema::table('supplier_invoices', function (Blueprint $table) {
            $table->dropColumn(array_values(array_filter(self::COLUMNS, fn ($c) => Schema::hasColumn('supplier_invoices', $c))));
        });
    }
};
