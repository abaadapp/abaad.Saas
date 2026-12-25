<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * ما أبلغت به Paymob من ردٍّ أو إلغاءٍ على دفعة الموقع — بمعرّف عمليّته.
 *
 * الردُّ قد يصل قبل إشعار الدفعة أو بدونه، ومكرّرًا وبأجزاء. فيُحفظ ما وصل كما وصل، ويُحكم به
 * حين تُعرف الدفعة (`IntentRefunds`). والفراغُ: لم يصل شيء. ولا صفَّ قائمٌ يُكتب.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('store_payment_intents', function (Blueprint $table) {
            $table->json('gateway_returns')->nullable()->after('refund_error');
        });
    }

    public function down(): void
    {
        Schema::table('store_payment_intents', function (Blueprint $table) {
            $table->dropColumn('gateway_returns');
        });
    }
};
