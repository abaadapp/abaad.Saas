<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * جدولان جديدان فارغان — نسبُ الحماية الاجتماعية يُدخلها المحاسب، وتسويات مكافأة نهاية الخدمة.
 *
 * لا صفَّ يُزرع: لا نسبةَ ولا سقفَ ولا تاريخَ في الكود ولا في الهجرة. والتواريخ إعداداتٌ
 * يكتبها المحاسب (اللجنة لم تحسم تاريخَ السريان — 10 د1).
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('social_protection_rates')) {
            Schema::create('social_protection_rates', function (Blueprint $table) {
                $table->id();
                $table->foreignId('business_id')->constrained()->cascadeOnDelete();
                // رمزُ الفرع التأميني أو اسمُه كما يكتبه المحاسب (كبار السن، إصابات العمل، …)
                $table->string('branch_code', 64);
                // employer | employee
                $table->string('party', 12);
                $table->decimal('rate_percent', 6, 3);
                // للفروع التي يقول النصُّ إن لها سقفًا فقط؛ يُقيِّد الأجرَ المحتسب لا الاشتراك
                $table->decimal('ceiling', 12, 3)->nullable();
                // gross (الأساسي + البدلات) | basic (الأساسي)
                $table->string('wage_basis', 8)->default('gross');
                $table->date('effective_from');
                $table->date('effective_to')->nullable();
                $table->string('notes', 255)->nullable();
                $table->timestamps();
                $table->index(['business_id', 'branch_code', 'party']);
            });
        }

        if (! Schema::hasTable('eosb_settlements')) {
            Schema::create('eosb_settlements', function (Blueprint $table) {
                $table->id();
                $table->foreignId('business_id')->constrained()->cascadeOnDelete();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                // ما دُفع للموظف = ما حُرِّر من 2250 + ما زاد عن المخصّص (5210)
                $table->decimal('amount', 12, 3);
                $table->decimal('released', 12, 3);
                $table->decimal('shortfall', 12, 3);
                $table->date('paid_on');
                $table->string('method', 16);
                $table->string('note', 255)->nullable();
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->index('business_id');
                $table->index('user_id');
                $table->index('created_by');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('eosb_settlements');
        Schema::dropIfExists('social_protection_rates');
    }
};
