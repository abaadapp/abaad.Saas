<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * اتفاقُ اشتراكٍ خاصٌّ بشركةٍ واحدة — فوق باقةٍ عامّةٍ مرجعيّة، بلا مساس بها.
 *
 * إضافيّةٌ بحتة: جدولٌ جديد، ولا عمودَ يُعدَّل في جدولٍ قائم. وغيابُ الصفّ = السلوكُ
 * الحاليّ حرفًا بحرف، فلا شركةٌ قائمةٌ تتغيّر.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('subscription_agreements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->unique()->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('reference_plan_id')->nullable()->index()->constrained('plans')->nullOnDelete();

            // {مفتاح: true|false} — قائمةٌ مغلقة (`Agreement::CUSTOMIZABLE`)، والغائبُ يتبع الباقة
            $table->json('features')->nullable();
            // {branches|employees|products: {mode: plan|custom|unlimited, value: int}}
            $table->json('limits')->nullable();

            // فصلُ واتساب بزنس وAPI وإنستقرام عن إشعارات واتساب — للاتفاقات الجديدة وحدها
            $table->boolean('strict_integrations')->default(false);

            // الأسعارُ المتَّفق عليها — مستقلّةٌ عن الكتالوج بعد اليوم
            $table->string('cycle', 12)->nullable();
            $table->decimal('plan_price', 12, 3)->nullable();
            $table->string('discount_type', 8)->nullable();
            $table->decimal('discount_value', 12, 3)->nullable();
            $table->decimal('setup_fee', 12, 3)->nullable();
            $table->decimal('agreed_total', 12, 3)->nullable();
            $table->decimal('renewal_price', 12, 3)->nullable();

            $table->string('reason', 255)->nullable();
            $table->text('internal_notes')->nullable();
            $table->unsignedBigInteger('signup_request_id')->nullable()->index();
            $table->foreignId('created_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('subscription_agreements');
    }
};
