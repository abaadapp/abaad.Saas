<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * أعمدةٌ فارغةٌ اختياريّة — لمكافأة نهاية الخدمة والحماية الاجتماعية والجزاء.
 *
 * إضافةٌ بحتة: لا صفَّ يتغيّر ولا سياسةٌ تُفعَّل ولا قيمةٌ تُملأ بأثرٍ رجعيّ.
 *  - الموظّف: علمان افتراضُهما «لا» (غيرُ مشمول) — لا يُحسب لأحدٍ شيءٌ حتى يُعلَّم بيد.
 *  - سطر المسيرة: ما قيّده الاعتمادُ فعلًا لكلّ بابٍ. `NULL` = لم تكن السياسة مشغّلة ساعة الاعتماد،
 *    و`0` = كانت مشغّلة ولم يُقيَّد شيء. فإطفاءُ سياسةٍ لا يعيد معالجة ما اعتُمد.
 *  - بند الخصم: حقولُ الجزاء الإلزاميّة (إخطارٌ كتابيّ وسماعٌ وأيام) تُملأ للجزاء وحده.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'covered_by_art61')) {
                $table->boolean('covered_by_art61')->default(false);
            }
            if (! Schema::hasColumn('users', 'social_protection_covered')) {
                $table->boolean('social_protection_covered')->default(false);
            }
        });

        Schema::table('payroll_lines', function (Blueprint $table) {
            foreach (['eosb_accrued', 'sp_employer', 'sp_employee', 'penalty_held'] as $column) {
                if (! Schema::hasColumn('payroll_lines', $column)) {
                    $table->decimal($column, 12, 3)->nullable();
                }
            }
        });

        Schema::table('payroll_deductions', function (Blueprint $table) {
            if (! Schema::hasColumn('payroll_deductions', 'penalty_notice_on')) {
                $table->date('penalty_notice_on')->nullable();
            }
            if (! Schema::hasColumn('payroll_deductions', 'penalty_hearing_on')) {
                $table->date('penalty_hearing_on')->nullable();
            }
            if (! Schema::hasColumn('payroll_deductions', 'penalty_days')) {
                $table->decimal('penalty_days', 4, 2)->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::table('payroll_deductions', function (Blueprint $table) {
            foreach (['penalty_notice_on', 'penalty_hearing_on', 'penalty_days'] as $c) {
                if (Schema::hasColumn('payroll_deductions', $c)) {
                    $table->dropColumn($c);
                }
            }
        });
        Schema::table('payroll_lines', function (Blueprint $table) {
            foreach (['eosb_accrued', 'sp_employer', 'sp_employee', 'penalty_held'] as $c) {
                if (Schema::hasColumn('payroll_lines', $c)) {
                    $table->dropColumn($c);
                }
            }
        });
        Schema::table('users', function (Blueprint $table) {
            foreach (['covered_by_art61', 'social_protection_covered'] as $c) {
                if (Schema::hasColumn('users', $c)) {
                    $table->dropColumn($c);
                }
            }
        });
    }
};
