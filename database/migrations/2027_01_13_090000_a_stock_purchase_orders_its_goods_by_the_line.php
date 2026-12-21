<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * ‏‏المشتريات المخزونية بسند مورّد (`StockPurchases`): أمرُ شراءٍ مباشرٌ يُنشأ مع السند، وخصمٌ اختياريٌّ على البند.
 *
 * عمودان إضافيّان nullable بلا تعبئة: `purchase_orders.origin` (`invoice` = أمرٌ وُلد مع سند مخزونيّ) و
 * `purchase_order_items.discount` (خصمُ السطر بمجموعه، لا للوحدة). فلا أمرَ ولا بندَ قائمًا يتغيّر: NULL = ما كان.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('purchase_orders', 'origin')) {
            Schema::table('purchase_orders', function (Blueprint $table) {
                $table->string('origin', 10)->nullable();
            });
        }

        if (! Schema::hasColumn('purchase_order_items', 'discount')) {
            Schema::table('purchase_order_items', function (Blueprint $table) {
                $table->decimal('discount', 14, 3)->nullable();
            });
        }
    }

    public function down(): void
    {
        if (
            (Schema::hasColumn('purchase_orders', 'origin') && DB::table('purchase_orders')->whereNotNull('origin')->exists())
            || (Schema::hasColumn('purchase_order_items', 'discount') && DB::table('purchase_order_items')->whereNotNull('discount')->exists())
        ) {
            throw new RuntimeException('Refusing to drop the stock-purchase columns: purchase orders already carry them.');
        }

        if (Schema::hasColumn('purchase_orders', 'origin')) {
            Schema::table('purchase_orders', fn (Blueprint $table) => $table->dropColumn('origin'));
        }

        if (Schema::hasColumn('purchase_order_items', 'discount')) {
            Schema::table('purchase_order_items', fn (Blueprint $table) => $table->dropColumn('discount'));
        }
    }
};
