<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * الصرف الجزئي للراتب — عمودٌ بصفرٍ افتراضيّ وجدولُ دفعاتٍ جديدٌ فارغ. إضافةٌ بحتة.
 *
 * `paid_amount` صفرٌ لكلّ سطرٍ قائم، و`paid` تبقى هي الحَكَم لما دُفع كاملًا قبل الميزة (يُقرأ
 * متبقّيه صفرًا). ولا يُكتب الجدولُ إلّا لمتجرٍ فعّل `payroll_part_payment` وصرف جزءًا.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('payroll_lines', 'paid_amount')) {
            Schema::table('payroll_lines', function (Blueprint $table) {
                $table->decimal('paid_amount', 14, 3)->default(0);
            });
        }

        if (! Schema::hasTable('payroll_payments')) {
            Schema::create('payroll_payments', function (Blueprint $table) {
                $table->id();
                $table->foreignId('business_id')->constrained()->cascadeOnDelete();
                $table->foreignId('payroll_run_id')->constrained('payroll_runs')->cascadeOnDelete();
                $table->foreignId('payroll_line_id')->constrained('payroll_lines')->cascadeOnDelete();
                $table->decimal('amount', 14, 3);
                $table->date('paid_on');
                $table->string('method', 30);
                $table->foreignId('journal_entry_id')->nullable()->constrained('journal_entries')->nullOnDelete();
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->index('business_id');
                $table->index('payroll_run_id');
                $table->index('payroll_line_id');
                $table->index('journal_entry_id');
                $table->index('created_by');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('payroll_payments');
        if (Schema::hasColumn('payroll_lines', 'paid_amount')) {
            Schema::table('payroll_lines', fn (Blueprint $table) => $table->dropColumn('paid_amount'));
        }
    }
};
