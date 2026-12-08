<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * حالُ قطعة بوتيكٍ منفردةٍ أُلغي طلبُها بعد أن خرجت إلى الزبون — ولم تحملها ورقةُ تسويةٍ بعد.
 *
 * كمّيّةٌ وحدها بلا مال: التالفةُ والتي لم تعد والتي لم يُتحقَّق منها بعد خارجَ الرفّ، ولكلٍّ صفٌّ هنا.
 * و«لم يُتحقَّق منها» تُستلم بعدُ مرّةً واحدة: سليمةً إلى الرفّ، أو تالفةً، أو لم تعد
 * (`BoutiqueReturns::receiveChecked`). ولا يقرؤه حسابٌ ولا ورقةٌ ولا تقرير مال.
 *
 * جدولٌ جديدٌ وحده — لا عمودَ ولا تعبئة. ورجوعُ الكود وحده لا يمسّ مالًا: الكودُ القديم لا يقرؤه،
 * فتبقى قطعُه خارجَ الرفّ بلا بابِ استلام حتى يعود هذا الكود.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('boutique_piece_checks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('boutique_id');
            $table->unsignedBigInteger('order_id');
            // والبندُ قد يُزال بعدُ — فلا مفتاحَ أجنبيّ، ولقطتُه هنا
            $table->unsignedBigInteger('order_item_id')->nullable();
            $table->unsignedBigInteger('order_edit_id')->nullable();
            $table->unsignedBigInteger('branch_id')->nullable();
            $table->unsignedBigInteger('product_id')->nullable();
            $table->string('name');
            $table->unsignedInteger('quantity');
            // `unverified` لم يُتحقَّق منها، `sellable` سليمة، `damaged` تالفة، `lost` لم تعد
            $table->string('condition', 16);
            $table->timestamp('condition_at')->nullable();
            $table->unsignedBigInteger('split_from_id')->nullable();
            $table->string('reason', 255)->nullable();
            $table->unsignedBigInteger('user_id')->nullable();
            $table->timestamps();

            $table->index(['business_id', 'order_id']);
            $table->index(['business_id', 'boutique_id', 'condition']);
        });
    }

    public function down(): void
    {
        if (Schema::hasTable('boutique_piece_checks') && DB::table('boutique_piece_checks')->exists()) {
            throw new RuntimeException(
                'لا يُتراجع عن جدول حال قطع البوتيك الملغاة وفيه صفوف — ارجع بالكود وحده (scripts/rollback-code.sh مع ALLOW_MIGRATIONS) فيبقى الجدول وبياناته.'
            );
        }

        Schema::dropIfExists('boutique_piece_checks');
    }
};
