<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * ‏بندُ البيعة الذي يُصحَّح إلى صفر يذهب — وسجلُّه يبقى.
 *
 * ═══ ما كان ═══
 *
 * تصحيحُ كمّيّة بندٍ إلى صفر (`OrderCorrection::setQuantity`)، وإضافةٍ إلى صفر
 * (`setAddonQuantity`)، واستبدالُ صنفٍ بآخر (`replaceLine`) تحذف صفَّها حذفًا
 * نهائيًّا. المالُ لا يضيع (الرفُّ يُردّ، ومستحقُّ البوتيك يُعكس بصفّ)، لكنّ
 * **السجلّ** يضيع:
 *
 *   - إضافاتُ البند (`order_item_addons`) وموادُّ باقته (`order_item_components`)
 *     تُمحى بالتتابع (`CASCADE`)؛
 *   - ومستحقُّ البوتيك وسطرُ فاتورة العميل والتقييمُ يبقى كلٌّ منها بلا ربطٍ
 *     ببنده (`SET NULL`) — فلا يُعرف بعد ذلك عن أيّ بندٍ كُتب.
 *
 * ═══ ما يضيفه هذا الملفّ — إضافاتٌ وحدها ═══
 *
 *   - `order_line_removals`: صفٌّ لكلّ إزالة، يحمل لقطةَ الصفّ المحذوف كاملًا
 *     وما مُحي معه بالتتابع، وأثرَ التصحيح الذي أزاله (`order_edit_id`).
 *   - `order_line_removal_links`: صفٌّ لكلّ صفٍّ كان يشير إلى المحذوف — فيُعرف
 *     من مستحقٍّ أو سطرِ فاتورةٍ فُرِّغ ربطُه أيُّ بندٍ أُزيل.
 *
 * وسجلٌّ واحدٌ لكلّ صفٍّ أُزيل (`business_id` و`removed_table` و`removed_id`
 * فريدةٌ معًا): إعادةُ المحاولة تُرفض ولا تكرّر السجلّ.
 *
 * لا يُكتب صفٌّ قديم، ولا يُغيَّر عمودٌ قائم، ولا يُملأ ماضٍ: السجلُّ يبدأ من
 * النشر. والحذفُ نفسُه باقٍ كما هو، فكلُّ قارئٍ لـ`order_items` يقرأ ما كان يقرؤه.
 *
 * ═══ والرجوع ═══
 *
 * `down()` يرفض ما دام في أيٍّ من الجدولين صفّ: هو الشاهدُ الوحيد على ما أُزيل.
 * وفي `deploy/rollback-barriers.txt` سطرُه: الكودُ الأقدم يحذف بلا سجلّ.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('order_line_removals')) {
            Schema::create('order_line_removals', function (Blueprint $table) {
                $table->id();
                $table->foreignId('business_id')->constrained()->cascadeOnDelete();
                $table->foreignId('order_id')->constrained()->cascadeOnDelete();
                // ‏أثرُ التصحيح الذي أزاله — يُكتب بعده في المعاملة نفسها
                $table->unsignedBigInteger('order_edit_id')->nullable();
                // ‏line (بندٌ إلى صفر) · addon (إضافةٌ إلى صفر) · replace (صنفٌ استُبدل)
                $table->string('kind', 16);
                // ‏ما حُذف: الجدولُ ورقمُ الصفّ — والصفُّ نفسُه لم يعد موجودًا، فلا قيد
                $table->string('removed_table', 40);
                $table->unsignedBigInteger('removed_id');
                // ‏الصفُّ كما كان لحظةَ حذفه، وما مُحي معه بالتتابع — JSON
                $table->longText('snapshot');
                $table->string('reason', 255)->nullable();
                $table->unsignedBigInteger('user_id')->nullable();
                $table->string('employee_name')->nullable();
                $table->timestamps();

                $table->index('business_id');
                $table->index('order_id');
                $table->index('order_edit_id');
                // ‏إزالةٌ واحدةٌ لكلّ صفّ: إعادةُ المحاولة لا تكتب سجلًّا ثانيًا (`OrderLineRemovals::record`)
                $table->unique(['business_id', 'removed_table', 'removed_id']);
            });
        }

        if (! Schema::hasTable('order_line_removal_links')) {
            Schema::create('order_line_removal_links', function (Blueprint $table) {
                $table->id();
                $table->foreignId('order_line_removal_id')->constrained()->cascadeOnDelete();
                // ‏صفٌّ كان يشير إلى المحذوف: جدولُه وعمودُه ورقمُه
                $table->string('table_name', 64);
                $table->string('column_name', 64);
                $table->unsignedBigInteger('row_id');

                $table->index('order_line_removal_id');
                $table->index(['table_name', 'row_id']);
            });
        }
    }

    public function down(): void
    {
        foreach (['order_line_removals', 'order_line_removal_links'] as $table) {
            if (Schema::hasTable($table) && DB::table($table)->exists()) {
                throw new RuntimeException("{$table} holds the only record of removed sale lines — refusing to drop it.");
            }
        }

        Schema::dropIfExists('order_line_removal_links');
        Schema::dropIfExists('order_line_removals');
    }
};
