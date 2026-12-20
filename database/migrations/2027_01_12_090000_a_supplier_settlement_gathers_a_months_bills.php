<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * التسويةُ الشهريّة لسندات الموردين — جداولُ جديدة وعمودٌ واحدٌ فارغٌ على السند، لا تعبئةَ ولا لمسَ لصفٍّ قائم.
 *
 * التسويةُ كيانٌ مخزَّن لأنّ اعتمادَها وأداءَها أحداثٌ تحتاج صفًّا يُقفل عليه ويحمل فريدًا. أمّا مجاميعُها
 * فتُحسب حيّةً من السندات (لا نسخةَ ثانيةً تنجرف) ما عدا لقطةِ التجميد عند الاعتماد.
 * ورجوعُ الكود وحده آمن: القديم يتجاهل الجداولَ والعمود. ولا هجرةٌ هنا تكتب إعدادًا ولا سياسة.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('supplier_settlements')) {
            Schema::create('supplier_settlements', function (Blueprint $table) {
                $table->id();
                $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
                // YYYY-MM من تاريخ إصدار السند (تاريخٌ بلا ساعة — فلا تحويلَ فيه)
                $table->char('month', 7);
                // 1 = التسوية الأصل، 2+ = تكميليّةٌ لسندٍ متأخّر لشهرٍ سُوّي
                $table->unsignedSmallInteger('sequence')->default(1);
                // دورةُ الحياة فقط (مفتوحة|معتمدة)؛ والمدفوعُ والمستحقّ يُشتقّان من السندات
                $table->string('status', 20)->default('مفتوحة');
                $table->timestamp('approved_at')->nullable();
                $table->foreignId('approved_by')->nullable()->index()->constrained('users')->nullOnDelete();
                $table->decimal('approved_total', 14, 3)->nullable();
                $table->unsignedInteger('approved_count')->nullable();
                $table->text('notes')->nullable();
                $table->timestamps();

                $table->unique(['business_id', 'month', 'sequence']);
            });
        }

        if (! Schema::hasTable('supplier_settlement_payments')) {
            Schema::create('supplier_settlement_payments', function (Blueprint $table) {
                $table->id();
                $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
                $table->foreignId('settlement_id')->constrained('supplier_settlements')->cascadeOnDelete();
                $table->string('request_key', 64);
                $table->char('request_fingerprint', 64);
                $table->string('paid_from', 5);
                $table->foreignId('bank_account_id')->nullable()->index()->constrained('bank_accounts')->nullOnDelete();
                $table->decimal('amount', 14, 3);
                $table->date('paid_at');
                $table->foreignId('paid_by')->nullable()->index()->constrained('users')->nullOnDelete();
                $table->timestamp('reversed_at')->nullable();
                $table->foreignId('reversed_by')->nullable()->index()->constrained('users')->nullOnDelete();
                $table->timestamps();

                $table->unique(['business_id', 'request_key']);
                $table->index('settlement_id');
            });
        }

        if (! Schema::hasTable('supplier_settlement_payment_lines')) {
            Schema::create('supplier_settlement_payment_lines', function (Blueprint $table) {
                $table->id();
                $table->foreignId('payment_id')->constrained('supplier_settlement_payments')->cascadeOnDelete();
                $table->foreignId('supplier_invoice_id')->constrained('supplier_invoices')->cascadeOnDelete();
                $table->foreignId('journal_entry_id')->constrained('journal_entries')->cascadeOnDelete();
                $table->decimal('amount', 14, 3);
                $table->timestamps();

                $table->unique('journal_entry_id');
                $table->index('payment_id');
                $table->index('supplier_invoice_id');
            });
        }

        if (! Schema::hasColumn('supplier_invoices', 'settlement_id')) {
            Schema::table('supplier_invoices', function (Blueprint $table) {
                $table->foreignId('settlement_id')->nullable()->index()->constrained('supplier_settlements')->nullOnDelete();
            });
        }
    }

    /** ولا يُتراجع عنه وفيه بيانات — نزولُه يمحو ربطَ الدفعات بقيودها */
    public function down(): void
    {
        $held = (Schema::hasTable('supplier_settlements') && DB::table('supplier_settlements')->exists())
            || (Schema::hasTable('supplier_settlement_payments') && DB::table('supplier_settlement_payments')->exists())
            || (Schema::hasTable('supplier_settlement_payment_lines') && DB::table('supplier_settlement_payment_lines')->exists())
            || (Schema::hasColumn('supplier_invoices', 'settlement_id') && DB::table('supplier_invoices')->whereNotNull('settlement_id')->exists());

        if ($held) {
            throw new RuntimeException('Refusing to drop the supplier settlement tables: settlements already exist.');
        }

        if (Schema::hasColumn('supplier_invoices', 'settlement_id')) {
            Schema::table('supplier_invoices', function (Blueprint $table) {
                // الفهرسُ قبل العمود: SQLite يرفض إسقاطَ عمودٍ عليه فهرس
                $table->dropForeign(['settlement_id']);
                $table->dropIndex(['settlement_id']);
            });
            Schema::table('supplier_invoices', function (Blueprint $table) {
                $table->dropColumn('settlement_id');
            });
        }

        Schema::dropIfExists('supplier_settlement_payment_lines');
        Schema::dropIfExists('supplier_settlement_payments');
        Schema::dropIfExists('supplier_settlements');
    }
};
