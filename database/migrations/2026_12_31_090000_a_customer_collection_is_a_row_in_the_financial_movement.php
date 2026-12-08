<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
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
        // صفوفُ التحصيل بلا ربطها تبقى دخلًا يتيمًا لا يمنع تكرارَه شيء: الرجوعُ بالكود وحده
        if (DB::table('transactions')->whereNotNull('customer_payment_id')->exists()) {
            throw new RuntimeException('Refusing to drop transactions.customer_payment_id: collection rows exist. Roll back the code only.');
        }
        Schema::table('transactions', function (Blueprint $table) {
            $table->dropUnique('transactions_customer_payment_unique');
            $table->dropColumn('customer_payment_id');
        });
    }
};
