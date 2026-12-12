<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/*
 * ═══ جردٌ معتمدٌ يسبق تشغيلَ خصم المخزون عند إصدار فاتورة العميل ═══
 *
 * الجردُ القائم (`applyStocktake`) يكتب فرقَه فورًا ولا يترك رأسًا يُقال فيه «جردُ فرعٍ كذا
 * اعتُمد في لحظة كذا» — فلا شيءَ تُربط به لحظةُ التشغيل. وسطورُ المسوّدة (قبل الاعتماد) لا
 * يجوز أن تكون صفوفَ `stock_adjustments`: فهذه تحرّك الرفَّ والدفترَ حين تُكتب. فجدولان:
 *
 *   stock_counts       رأسُ جردٍ لفرعٍ: بدايتُه، واعتمادُه، ومن اعتمده، ومتى صار أساسَ التشغيل.
 *   stock_count_lines  سطرُ صنفٍ: المعدودُ، ولقطةُ الدفتر لحظةَ إدخاله، وسببُ فرقه.
 *
 * وجدولُ إعفاءٍ لكلّ بندِ فاتورةٍ قديمةٍ يقول «خرجت قطعُه قبل الجرد وغطّاها سطرُ جرد»،
 * وأعمدةُ القرار على الفاتورة.
 *
 * ═══ إضافةٌ لا تعديل ═══
 * جداولُ جديدةٌ وثلاثةُ أعمدةٍ تقبل الفراغ؛ لا صفَّ قائمًا يُمسّ. والرجوعُ يرفض ما دام فيها صفّ.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('stock_counts')) {
            Schema::create('stock_counts', function (Blueprint $table) {
                $table->id();
                $table->foreignId('business_id')->constrained()->cascadeOnDelete();
                // فارغٌ لمتجرٍ بلا فروع (الرفُّ هو الإجماليّ)
                $table->unsignedBigInteger('branch_id')->nullable();
                $table->string('status', 16)->default('counting'); // counting | approved | void
                $table->timestamp('started_at');
                $table->timestamp('approved_at')->nullable();
                $table->unsignedBigInteger('approved_by')->nullable();
                $table->text('approval_note')->nullable();
                $table->timestamp('activated_at')->nullable();
                $table->unsignedBigInteger('activated_by')->nullable();
                $table->timestamp('retired_at')->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();
                $table->index(['business_id', 'branch_id', 'status']);
            });
        }

        if (! Schema::hasTable('stock_count_lines')) {
            Schema::create('stock_count_lines', function (Blueprint $table) {
                $table->id();
                $table->foreignId('stock_count_id')->constrained()->cascadeOnDelete();
                $table->unsignedBigInteger('product_id');
                $table->integer('counted_qty');
                $table->integer('book_qty');
                $table->integer('delta');
                $table->timestamp('entered_at');
                $table->string('kind', 12)->default('own'); // own | consigned
                $table->string('reason', 24)->nullable();
                // سجلُّ التحقيق/المصدر: للرصيد الافتتاحيّ مصدرُه (فاتورة شراء | إقرار مالك مؤرَّخ | مساهمة عينيّة)، وللزيادة غير المفسَّرة سببُها المكتوب
                $table->string('source_kind', 24)->nullable();
                $table->text('source_note')->nullable();
                $table->boolean('recounted')->nullable();
                $table->string('approver_name', 120)->nullable();
                $table->integer('covered_qty')->default(0);
                $table->integer('exempted_qty')->default(0);
                $table->unsignedBigInteger('stock_adjustment_id')->nullable();
                $table->timestamps();
                $table->unique(['stock_count_id', 'product_id']);
            });
        }

        // الفواتيرُ التي حسبها سقفُ «تكلفة مبيعات غير مسجّلة» لكلّ صنفٍ وكمّيّة — فلا تُحسب في جردٍ ثانٍ، ولا يُعفى إلّا ما دخل هنا
        if (! Schema::hasTable('stock_count_covered_invoices')) {
            Schema::create('stock_count_covered_invoices', function (Blueprint $table) {
                $table->id();
                $table->foreignId('business_id')->constrained()->cascadeOnDelete();
                $table->index('business_id');
                $table->unsignedBigInteger('stock_count_id');
                $table->unsignedBigInteger('customer_invoice_id');
                $table->unsignedBigInteger('product_id');
                $table->integer('quantity');
                $table->timestamps();
                $table->unique(['stock_count_id', 'customer_invoice_id', 'product_id'], 'stock_count_covered_once');
                $table->index('customer_invoice_id');
            });
        }

        if (! Schema::hasTable('customer_invoice_stock_exemptions')) {
            Schema::create('customer_invoice_stock_exemptions', function (Blueprint $table) {
                $table->id();
                $table->foreignId('business_id')->constrained()->cascadeOnDelete();
                $table->index('business_id');
                $table->unsignedBigInteger('customer_invoice_id');
                $table->unsignedBigInteger('item_id');
                // ما أُعفي من بند الفاتورة (وحداتُ الصنف المباع) — وصفٌّ لكلّ مكوّنٍ تغطّيه سطورُ الجرد
                $table->integer('item_quantity');
                $table->unsignedBigInteger('product_id');
                // وحداتُ `product_id` المأخوذة من تغطية سطر الجرد (للمكوّنات: بقدر الوصفة)
                $table->integer('quantity');
                $table->unsignedBigInteger('stock_count_line_id');
                $table->timestamps();
                $table->unique(['customer_invoice_id', 'item_id', 'product_id']);
                $table->index('stock_count_line_id');
            });
        }

        Schema::table('customer_invoices', function (Blueprint $table) {
            if (! Schema::hasColumn('customer_invoices', 'stock_decision_note')) {
                $table->text('stock_decision_note')->nullable();
            }
            if (! Schema::hasColumn('customer_invoices', 'stock_decided_by')) {
                $table->unsignedBigInteger('stock_decided_by')->nullable();
            }
            if (! Schema::hasColumn('customer_invoices', 'stock_decided_at')) {
                $table->timestamp('stock_decided_at')->nullable();
            }
        });
    }

    public function down(): void
    {
        foreach (['stock_counts', 'stock_count_lines', 'stock_count_covered_invoices', 'customer_invoice_stock_exemptions'] as $table) {
            if (Schema::hasTable($table) && DB::table($table)->exists()) {
                throw new RuntimeException('الجرد المعتمد: في «'.$table.'» صفوفٌ — لا تُسقط الجداول. أرجِع الكود وحده.');
            }
        }
        if (Schema::hasColumn('customer_invoices', 'stock_decided_at')
            && DB::table('customer_invoices')->whereNotNull('stock_decided_at')->exists()) {
            throw new RuntimeException('فواتير العملاء: فيها قراراتُ مخزونٍ مكتوبة — لا تُسقط الأعمدة. أرجِع الكود وحده.');
        }

        Schema::dropIfExists('customer_invoice_stock_exemptions');
        Schema::dropIfExists('stock_count_covered_invoices');
        Schema::dropIfExists('stock_count_lines');
        Schema::dropIfExists('stock_counts');
        Schema::table('customer_invoices', function (Blueprint $table) {
            foreach (['stock_decision_note', 'stock_decided_by', 'stock_decided_at'] as $c) {
                if (Schema::hasColumn('customer_invoices', $c)) {
                    $table->dropColumn($c);
                }
            }
        });
    }
};
