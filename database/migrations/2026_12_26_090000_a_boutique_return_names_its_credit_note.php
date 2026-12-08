<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * مرتجعُ قطعة البوتيك يسمّي إشعارَ الإرجاع الذي ردّ مالَها — كما يسمّي تعديلَ الطلب.
 *
 * طلبٌ صدرت له فاتورةُ عميل لا تُعدَّل بنودُه (`OrderCorrection::assertLinesMayChange`):
 * مالُه على الفاتورة، ويُردّ بإشعار إرجاعٍ بالبنود. فمرتجعُ القطعة بعد ورقتها
 * (`BoutiqueReturns::onCreditNote`) يُربط بذلك الإشعار لا بتعديلٍ لم يقع.
 *
 * عمودٌ فارغٌ إضافيّ: لا يُكتب في صفٍّ قائم شيء، والكودُ القديم لا يقرؤه.
 *
 * ═══ وما رُدّ قبل الورقة: جدولٌ جديدٌ لا عمودٌ يُبدَّل ═══
 *
 * قطعةٌ منفردة لم تحملها ورقةٌ بعد تُرجَع بإشعارٍ والبندُ كما بِيع — فلو بقي البندُ وحده لحملت
 * الورقةُ القادمة الكمّيّةَ كلَّها. فيُكتب ما رُدّ منها صفًّا في `boutique_return_nettings`
 * (`BoutiquePartialReturns::apply`)، تطرحه الحاسبةُ الموحّدة من البند (`BoutiqueMoney::netted`)،
 * وتختمه الورقةُ التي تحمل البندَ مرّةً واحدة.
 *
 * وقرارُ المالك: الهجرةُ تُضيف ولا تُبدّل — كلُّ جدولٍ وصفٍّ وعمودٍ قائمٍ يبقى كما هو حرفًا.
 * فلا يُمسّ `boutique_returns.boutique_settlement_id` ولا غيرُه، والجدولُ الجديد وحده يحمل الخصم.
 * والدقّةُ من مصدر اللقطة: `order_items.total` و`price` بـ(12,3)، والنسبةُ بـ(5,2) كمرتجع البوتيك،
 * والكمّيّةُ عددٌ صحيح كـ`order_items.quantity`. والحالُ نصٌّ عاديّ لا `enum` فلا تفترق القاعدتان.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('boutique_returns', function (Blueprint $table) {
            if (! Schema::hasColumn('boutique_returns', 'customer_credit_note_id')) {
                $table->unsignedBigInteger('customer_credit_note_id')->nullable()->after('order_edit_id');
                $table->index('customer_credit_note_id');
            }
        });

        if (! Schema::hasTable('boutique_return_nettings')) {
            Schema::create('boutique_return_nettings', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id');
                $table->unsignedBigInteger('boutique_id');
                $table->unsignedBigInteger('order_id');
                $table->unsignedBigInteger('order_item_id');
                $table->unsignedBigInteger('customer_credit_note_id');
                // قطعٌ كاملة — كمّيّةُ بند الطلب نفسُها
                $table->unsignedInteger('quantity');
                // حصّةُ القطع من إجماليّ البند كما بِيع — تراكميًّا (`BoutiquePartialReturns::grossOf`)
                $table->decimal('gross', 12, 3);
                // لقطةُ البند ساعةَ الإرجاع (`BoutiqueReturns::snapshot`)
                $table->string('name');
                $table->decimal('rate', 5, 2);
                $table->decimal('unit_price', 12, 3);
                // عادت إلى الرفّ، أو تلفت، أو لم تعد — `sellable` و`damaged` و`pending`
                $table->string('condition', 16);
                // تنتظر ورقتها، أو حملتها ورقةٌ فخُصمت منها — `netting` و`netted`
                $table->string('status', 16);
                // الورقةُ التي خصمته — تُكتب مرّةً واحدة (`Boutiques::write`)
                $table->unsignedBigInteger('boutique_settlement_id')->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();

                $table->index('business_id');
                $table->index(['business_id', 'boutique_id']);
                $table->index('order_item_id');
                $table->index('customer_credit_note_id');
                $table->index('boutique_settlement_id');
                // والإشعارُ الواحد لا يخصم القطعةَ نفسَها بحالها مرّتين — ولو أُعيد
                $table->unique(['customer_credit_note_id', 'order_item_id', 'condition'], 'brn_note_item_condition_unique');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('boutique_return_nettings') && DB::table('boutique_return_nettings')->exists()) {
            throw new RuntimeException('مرتجعات البوتيك قبل الورقة: في القاعدة قطعٌ رُدّت بإشعار وخُصمت أو تنتظر الخصم من ورقتها — لا يُسقط الجدول. أرجِع الكود وحده.');
        }

        if (Schema::hasColumn('boutique_returns', 'customer_credit_note_id')
            && DB::table('boutique_returns')->whereNotNull('customer_credit_note_id')->exists()) {
            throw new RuntimeException('مرتجعات البوتيك بإشعار: في القاعدة مرتجعاتٌ سمّت إشعارَها — لا يُسقط العمود. أرجِع الكود وحده.');
        }

        Schema::dropIfExists('boutique_return_nettings');

        Schema::table('boutique_returns', function (Blueprint $table) {
            if (Schema::hasColumn('boutique_returns', 'customer_credit_note_id')) {
                $table->dropIndex(['customer_credit_note_id']);
                $table->dropColumn('customer_credit_note_id');
            }
        });
    }
};
