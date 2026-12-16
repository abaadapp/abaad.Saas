<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * البيعُ للجهات قد يبدأ بعرض سعر، وقد يعيش داخل مشروع.
 *
 * ═══ المشروع ═══
 *
 * وعاءٌ عامّ لا نوعٌ واحد: توريدٌ لمقاول، أو عقدٌ سنويّ لمصنع، أو تركيبٌ في
 * موقع. يجمع ما كُتب للجهة تحته — عروضَ الأسعار والفواتيرَ ومذكّراتِ التسليم —
 * ويقول كم عُرض وكم فُوتر وكم سُلّم وكم حُصّل. والنوعُ نصٌّ حرّ يكتبه التاجر.
 *
 * ═══ عرضُ السعر ═══
 *
 * ورقةٌ لا مال فيها: لا قيدَ ولا ذمّةَ ولا مخزون. يُقبل فيتحوّل فاتورةً
 * مسودّةً بالكاتب الذي تُكتب به كلُّ فاتورة (`CustomerInvoices::create`)،
 * فلا بابَ ثانيًا إلى الدفتر.
 *
 * ═══ ومذكّرةُ التسليم تجد فاتورتها ═══
 *
 * جدولُ `delivery_notes` قائمٌ منذ أغسطس ولا يكتب فيه شيء. والآن تُكتب منه
 * مذكّرةٌ لفاتورة عميل — جزئيّةً أو كاملة — وكلُّ بندٍ فيها يعرف بندَ فاتورته،
 * فلا يُسلَّم أكثرُ ممّا فُوتر.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('projects', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('customer_id')->nullable()->constrained('customers')->nullOnDelete();
            $table->string('number', 30);
            $table->string('name');
            // توريد · تركيب · صيانة · عقد سنوي — نصٌّ حرّ، والمقترَحاتُ في `Projects::KINDS`
            $table->string('kind', 60)->nullable();
            $table->string('status', 20)->default('قيد التنفيذ');
            $table->string('location')->nullable();
            $table->date('starts_at')->nullable();
            $table->date('ends_at')->nullable();
            $table->decimal('budget', 14, 3)->nullable();
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['business_id', 'number']);
            $table->index(['business_id', 'status']);
            $table->index('customer_id');
            $table->index('created_by');
        });

        Schema::create('quotations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('customer_id')->nullable()->constrained('customers')->nullOnDelete();
            $table->foreignId('project_id')->nullable()->constrained('projects')->nullOnDelete();
            $table->string('number', 30);
            $table->string('status', 20)->default('مسودة');
            $table->date('issued_at');
            $table->date('valid_until')->nullable();
            $table->string('currency', 3)->nullable();
            $table->decimal('subtotal', 14, 3)->default(0);
            $table->decimal('discount_total', 14, 3)->default(0);
            $table->decimal('tax_total', 14, 3)->default(0);
            $table->decimal('total', 14, 3)->default(0);
            // لقطةُ الجهة كما في الفاتورة: عرضٌ أُرسل لا يتبدّل اسمُ جهته إن عُدّل العميل
            $table->string('customer_name')->nullable();
            $table->string('attention_to')->nullable();
            $table->string('subject')->nullable();
            $table->text('notes')->nullable();
            $table->text('terms')->nullable();
            $table->foreignId('customer_invoice_id')->nullable()->constrained('customer_invoices')->nullOnDelete();
            $table->timestamp('decided_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['business_id', 'number']);
            $table->index(['business_id', 'status']);
            $table->index('customer_id');
            $table->index('project_id');
            $table->index('customer_invoice_id');
            $table->index('created_by');
        });

        Schema::create('quotation_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('quotation_id')->constrained('quotations')->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained('products')->nullOnDelete();
            $table->string('description');
            $table->decimal('quantity', 12, 3)->default(1);
            $table->string('unit', 30)->nullable();
            $table->decimal('unit_price', 12, 3)->default(0);
            $table->decimal('discount', 12, 3)->default(0);
            $table->decimal('tax_rate', 5, 2)->default(0);
            $table->decimal('tax_amount', 12, 3)->default(0);
            $table->decimal('line_total', 12, 3)->default(0);
            $table->integer('sort_order')->default(0);
            $table->timestamps();

            $table->index('quotation_id');
            $table->index('product_id');
        });

        // والأعمدةُ على جداولَ قائمةٍ فيها صفوف — بـ`pointer`: بلا قيدٍ على SQLite (انظره)
        Schema::table('customer_invoices', function (Blueprint $table) {
            self::pointer($table, 'project_id', 'projects');
        });

        Schema::table('delivery_notes', function (Blueprint $table) {
            self::pointer($table, 'customer_invoice_id', 'customer_invoices');
            self::pointer($table, 'project_id', 'projects');
            self::pointer($table, 'created_by', 'users');
        });

        Schema::table('delivery_note_items', function (Blueprint $table) {
            self::pointer($table, 'customer_invoice_item_id', 'customer_invoice_items');
        });
    }

    /**
     * عمودٌ يشير إلى صفٍّ في جدولٍ آخر — يُضاف إلى جدولٍ قائمٍ فيه صفوف.
     *
     * SQLite لا يضيف القيدَ الأجنبيّ إلّا بإعادة بناء الجدول، وإسقاطُ الأصل داخل
     * معاملة الهجرة **يحذف بالتتابع** ما يتبعه: بنودَ الفواتير وإشعاراتِها، وبنودَ
     * مذكّرات التسليم. فعلى SQLite عمودٌ مفهرسٌ بلا قيد، والقيدُ لـPostgreSQL وحده —
     * كما في `2026_12_13_090000_an_invoice_is_corrected_in_the_open_and_its_history_kept`.
     * والكودُ لا يعتمد على القيد: لا يحذف مشروعًا له أوراق، ولا فاتورةً أصلًا.
     */
    private static function pointer(Blueprint $table, string $column, string $on): void
    {
        if (DB::getDriverName() === 'sqlite') {
            $table->unsignedBigInteger($column)->nullable()->index();

            return;
        }

        $table->foreignId($column)->nullable()->index()->constrained($on)->nullOnDelete();
    }

    /** أعلى العمودِ قيدٌ أجنبيّ؟ */
    private static function constrained(string $table, string $column): bool
    {
        return collect(Schema::getForeignKeys($table))->contains(fn (array $key) => $key['columns'] === [$column]);
    }

    /** يُسقط عمودَ `pointer` كما أُضيف: القيدُ إن كان، ثمّ الفهرس، ثمّ العمود */
    private static function unpoint(string $table, array $columns): void
    {
        Schema::table($table, function (Blueprint $t) use ($table, $columns) {
            foreach ($columns as $column) {
                if (! Schema::hasColumn($table, $column)) {
                    continue;
                }
                if (self::constrained($table, $column)) {
                    $t->dropForeign([$column]);
                }
                $t->dropIndex([$column]);
                $t->dropColumn($column);
            }
        });
    }

    public function down(): void
    {
        // ما كتبه التاجرُ لا يُمحى بتراجع — الرجوعُ بالكود وحده (Revert PR)، والجداولُ تبقى
        foreach (['quotations', 'projects'] as $table) {
            if (Schema::hasTable($table) && DB::table($table)->exists()) {
                throw new \RuntimeException("لا يُتراجع: في {$table} صفوف. ارجع بالكود وحده (Revert PR) واترك الجداول — الكودُ القديم لا يقرؤها.");
            }
        }

        self::unpoint('delivery_note_items', ['customer_invoice_item_id']);
        self::unpoint('delivery_notes', ['customer_invoice_id', 'project_id', 'created_by']);
        self::unpoint('customer_invoices', ['project_id']);

        Schema::dropIfExists('quotation_items');
        Schema::dropIfExists('quotations');
        Schema::dropIfExists('projects');
    }
};
