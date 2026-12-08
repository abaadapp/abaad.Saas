<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * متى خرجت قطعُ الطلب من المحلّ أوّلَ مرّة — ولا يُمحى.
 *
 * «تعذّر التوصيل» ثمّ «جاهز» يعيد الطلبَ إلى حالٍ قبل الخروج، وقطعُه خرجت مع السائق
 * وعادت بحالٍ لا تُعرف. فالحالُ وحدها لا تكفي ليُسأل عنها عند الإلغاء (قرار المالك):
 * يُكتب هذا الوقتُ حين يدخل الطلبُ حالًا من `OrderStatus::LEFT_SHOP` ولا يُفرَّغ
 * (`Order::hasLeftShop`).
 *
 * عمودٌ فارغٌ وحده بلا تعبئة: الطلبُ القائمُ اليومَ في حالِ خروجٍ تكفيه حالُه، وما عاد
 * إلى «جاهز» قبل هذا الكود لا يُخمَّن له وقت. والكودُ القديمُ لا يقرؤه ولا يكتبه.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->timestamp('left_shop_at')->nullable();
        });
    }

    /**
     * لا يُتراجع عنه وفيه ما لا يُعرف إلّا منه: طلبٌ خرج ثمّ عاد إلى حالٍ قبل الخروج («تعذّر التوصيل» ثمّ «جاهز»).
     * وما حالُه اليومَ حالُ خروجٍ (`OrderStatus::LEFT_SHOP`) لا يفقد شيئًا بسقوط العمود — حالُه تقوله.
     */
    public function down(): void
    {
        $left = ['خرج للتوصيل', 'تعذّر التوصيل', 'تم التسليم', 'تم الاستلام', 'مكتمل'];

        if (Schema::hasColumn('orders', 'left_shop_at')
            && DB::table('orders')->whereNotNull('left_shop_at')->whereNotIn('status', $left)->exists()) {
            throw new RuntimeException(
                'لا يُتراجع عن وقت خروج الطلب من المحلّ وفيه قيم — ارجع بالكود وحده (scripts/rollback-code.sh مع ALLOW_MIGRATIONS) فيبقى العمود وقيمه.'
            );
        }

        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn('left_shop_at');
        });
    }
};
