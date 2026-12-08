<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * مصروفُ راتبٍ متوقَّع/مستحقّ — مرآةٌ لراتب موظّفٍ في شهر، لا قيدَ له في الدفتر.
 *
 * `payroll_key` = «{المتجر}:{الموظف}:{Y-m}» فريدٌ: لا مصروفَ ثانيَ لموظّفٍ في شهر
 * ولو أُعيد الأمر المجدول أو سبقته يدٌ. والأعمدةُ كلُّها NULL لكلّ مصروفٍ عاديّ فلا يتغيّر شيء.
 * والقيدُ المحاسبيّ يبقى للمسيرة (اعتمادًا وصرفًا) — انظر `PayrollAccruals`.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('expenses', function (Blueprint $table) {
            $table->string('payroll_key', 80)->nullable()->unique();
            $table->unsignedBigInteger('payroll_user_id')->nullable()->index();
            $table->date('payroll_period')->nullable();
            $table->unsignedBigInteger('payroll_run_id')->nullable()->index();
            $table->unsignedBigInteger('payroll_line_id')->nullable()->index();
            // تفصيلُ الراتب — لا يُقرأ إلّا بصلاحية الرواتب
            $table->decimal('payroll_basic', 14, 3)->nullable();
            $table->decimal('payroll_allowances', 14, 3)->nullable();
            $table->decimal('payroll_deductions', 14, 3)->nullable();
            $table->decimal('payroll_paid', 14, 3)->nullable();
        });
    }

    public function down(): void
    {
        // صفوفُ المرآة بلا أعمدتها تصير مصروفاتٍ عاديّةً غيرَ مدفوعة فتُعدّ مرّتين: الرجوعُ بالكود وحده
        if (DB::table('expenses')->whereNotNull('payroll_key')->exists()) {
            throw new RuntimeException('Refusing to drop expenses.payroll_*: payroll mirror rows exist. Roll back the code only.');
        }
        Schema::table('expenses', function (Blueprint $table) {
            $table->dropUnique(['payroll_key']);
            // SQLite لا يُسقط عمودًا عليه فهرس
            $table->dropIndex(['payroll_user_id']);
            $table->dropIndex(['payroll_run_id']);
            $table->dropIndex(['payroll_line_id']);
            $table->dropColumn(['payroll_key', 'payroll_user_id', 'payroll_period', 'payroll_run_id', 'payroll_line_id',
                'payroll_basic', 'payroll_allowances', 'payroll_deductions', 'payroll_paid']);
        });
    }
};
