<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * «عرض الأرقام المالية في لوحة التحكم» — عمودٌ لكلّ موظّف، بثلاث قيم.
 *
 *   - فارغ: كما كان قبل هذا العمود — يرى المالَ من يملك «لوحة التحكم».
 *     وهي قيمةُ كلّ موظّفٍ موجود: الهجرةُ تضيف العمودَ ولا تكتب صفًّا،
 *     فلا يتغيّر ما يراه أحدٌ يوم النشر.
 *   - `false`: يدخل اللوحة ولا تُحسب له أرقامُها الماليّة ولا تُرسل.
 *     وهي قيمةُ كلّ موظّفٍ يُضاف بعدها (`EmployeeController::store`).
 *   - `true`: منحه صاحبُ النشاط صراحة.
 *
 * وخارج قائمة `permissions` بقصد: تلك تحرسها باقةُ «الصلاحيات المخصّصة»،
 * وهذا لكلّ الباقات. ومفتاحٌ جديد فيها كان سيسحب المالَ يوم النشر من كلّ
 * من صلاحيّاتُه مخصّصة — `User::may` تقرأ القائمةَ حرفيًّا. انظر
 * `Permissions::seesDashboardMoney`، و`docs/DASHBOARD_FINANCIAL_FIGURES_PERMISSION_STUDY.md`.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('users', 'dashboard_money')) {
            Schema::table('users', function (Blueprint $table) {
                $table->boolean('dashboard_money')->nullable();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('users', 'dashboard_money')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropColumn('dashboard_money');
            });
        }
    }
};
