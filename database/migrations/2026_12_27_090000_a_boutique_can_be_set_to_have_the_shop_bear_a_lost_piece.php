<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * هل يتحمّل المحلُّ فقدَ قطعة أمانةٍ هذا البوتيك؟ — بنصّ الاتّفاق، والأصلُ لا: كميةٌ فقط.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('boutiques', function (Blueprint $table) {
            $table->boolean('shop_bears_loss')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('boutiques', function (Blueprint $table) {
            $table->dropColumn('shop_bears_loss');
        });
    }
};
