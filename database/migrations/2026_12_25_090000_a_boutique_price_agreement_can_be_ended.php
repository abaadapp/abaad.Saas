<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * إنهاءُ سعرٍ متّفقٍ عليه — سطرٌ جديدٌ يُضاف، وسطرُ الاتّفاق نفسُه لا يُمسّ.
 *
 * سطرُ الاتّفاق لا يُعدَّل ولا يُحذف (`BoutiquePriceAgreement`)، فنهايتُه تُكتب في جدولها:
 * `effective_on` أوّلُ يومٍ لا يسري فيه الاتّفاق، وآخرُ يومٍ له اليومُ السابق. وإنهاءٌ واحدٌ لكلّ اتّفاق.
 *
 * هجرةُ مخطّطٍ فقط: لا صفَّ يُكتب ولا يُنقل. وما بيع قبل الإنهاء يحفظ سعرَه على بنده.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('boutique_price_agreement_endings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('boutique_id');
            $table->unsignedBigInteger('boutique_price_agreement_id');
            $table->date('effective_on');
            $table->string('reference', 255);
            $table->unsignedBigInteger('created_by')->nullable();
            $table->timestamps();

            // إنهاءٌ واحدٌ لكلّ اتّفاق — وهو فهرسُ الاتّفاق في آنٍ واحد
            $table->unique('boutique_price_agreement_id');
            $table->index(['business_id', 'boutique_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('boutique_price_agreement_endings');
    }
};
