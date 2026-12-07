<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * تحصيلُ فاتورةِ عميلٍ صفٌّ في «الحركة المالية» — مربوطٌ بتحصيله.
 *
 * العمودُ فريدٌ: تحصيلٌ واحدٌ صفٌّ واحد، فلا يُكرَّر الدخلُ مهما أُعيد الترحيلُ أو
 * شُغّل أمرُ الاستدراك. والفراغاتُ لا تتصادم في SQLite ولا PostgreSQL.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('transactions', function (Blueprint $table) {
            $table->unsignedBigInteger('customer_payment_id')->nullable()->after('order_id');
            $table->unique('customer_payment_id', 'transactions_customer_payment_unique');
        });
    }

    public function down(): void
    {
        Schema::table('transactions', function (Blueprint $table) {
            $table->dropUnique('transactions_customer_payment_unique');
            $table->dropColumn('customer_payment_id');
        });
    }
};
