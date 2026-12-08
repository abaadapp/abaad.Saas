<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * الصرفُ من بنكٍ بعينه — عمودان فارغان اختياريّان. إضافةٌ بحتة: لا صفَّ يتغيّر ولا سياسةٌ تُفعَّل.
 *
 * فارغٌ = البنكُ الأساسيّ كما اليوم. ولا قيدَ مفتاحٍ أجنبيّ عمدًا: بنكٌ حُذف لا يُحوَّل صرفُه
 * إلى الأساسيّ بصمت — إعادةُ الترحيل تُرفض برسالة (`Books::payingLeaf`).
 */
return new class extends Migration
{
    public function up(): void
    {
        foreach (['expenses', 'payroll_payments'] as $table) {
            if (Schema::hasTable($table) && ! Schema::hasColumn($table, 'bank_account_id')) {
                Schema::table($table, function (Blueprint $t) {
                    $t->unsignedBigInteger('bank_account_id')->nullable()->index();
                });
            }
        }
    }

    public function down(): void
    {
        foreach (['expenses', 'payroll_payments'] as $table) {
            if (Schema::hasColumn($table, 'bank_account_id')) {
                Schema::table($table, function (Blueprint $t) {
                    // الفهرسُ قبل العمود: SQLite يرفض إسقاطَ عمودٍ عليه فهرس (والرجوعُ يُختبَر في الحارس)
                    $t->dropIndex(['bank_account_id']);
                    $t->dropColumn('bank_account_id');
                });
            }
        }
    }
};
