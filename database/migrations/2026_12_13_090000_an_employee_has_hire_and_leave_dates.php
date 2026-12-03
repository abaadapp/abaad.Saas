<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * تاريخا التعيين والمغادرة — عمودان فارغان اختياريّان (قرار المالك: تواريخ التوظيف).
 *
 * إضافةٌ بحتة: لا صفَّ يتغيّر ولا سياسةٌ تُفعَّل. وبلا مفتاح `payroll_proration`
 * لا يقرؤهما أحد: المسيرةُ تبقى كما هي بالراتب كاملًا.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'hired_on')) {
                $table->date('hired_on')->nullable();
            }
            if (! Schema::hasColumn('users', 'left_on')) {
                $table->date('left_on')->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            foreach (['hired_on', 'left_on'] as $c) {
                if (Schema::hasColumn('users', $c)) {
                    $table->dropColumn($c);
                }
            }
        });
    }
};
