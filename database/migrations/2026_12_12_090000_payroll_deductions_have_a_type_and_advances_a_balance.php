<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * بنودُ الخصم في سطر المسيرة، وسلفُ الموظفين — جدولان جديدان فارغان (قرارا 3 و4).
 *
 * إضافةٌ بحتة: لا عمودَ يتغيّر ولا صفَّ يُكتب ولا سياسةٌ تُفعَّل. السطور القديمة
 * بلا بنود وتبقى بمجموع `deductions` كما هو، ولا تُعاد حسابًا.
 * فالفريدُ `(payroll_line_id, employee_advance_id)` على جدولٍ جديدٍ فارغ: يمنع
 * قسطَ السلفة نفسِها مرّتين في السطر الواحد، ولا تاريخَ مكرَّرًا يُفحص.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('employee_advances')) {
            Schema::create('employee_advances', function (Blueprint $table) {
                $table->id();
                $table->foreignId('business_id')->constrained()->cascadeOnDelete();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->decimal('amount', 12, 3);
                $table->date('granted_on');
                $table->string('note', 255)->nullable();
                $table->timestamps();
                $table->index(['business_id', 'user_id']);
                $table->index('user_id');
            });
        }

        if (! Schema::hasTable('payroll_deductions')) {
            Schema::create('payroll_deductions', function (Blueprint $table) {
                $table->id();
                $table->foreignId('business_id')->constrained()->cascadeOnDelete();
                $table->foreignId('payroll_line_id')->constrained()->cascadeOnDelete();
                // absence | lateness | advance_installment | penalty | other
                $table->string('type', 24);
                $table->decimal('amount', 12, 3);
                $table->string('reason', 255)->nullable();
                $table->foreignId('employee_advance_id')->nullable()->constrained('employee_advances')->restrictOnDelete();
                $table->timestamps();
                $table->index('payroll_line_id');
                $table->index('business_id');
                $table->index('employee_advance_id');
                $table->unique(['payroll_line_id', 'employee_advance_id']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('payroll_deductions');
        Schema::dropIfExists('employee_advances');
    }
};
