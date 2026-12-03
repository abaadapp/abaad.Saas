<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\QueryException;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * تصحيحُ فاتورة العميل بعد كتابتها — بمستنداتٍ تُضاف لا بورقةٍ تُعاد كتابتُها.
 *
 * ═══ ما يُضاف — وكلُّه إضافة ═══
 *
 * - `customer_invoices.revision`: عدّادُ تعديلات الورقة. يُرسَل مع شاشة التعديل
 *   ويُقارَن تحت قفل الصفّ عند الحفظ: موظّفان فتحا الورقةَ نفسَها لا يمحو
 *   ثانيهما ما حفظه الأوّل في صمت (`CustomerInvoiceEdits::apply`).
 * - `customer_invoices.replaces_invoice_id`: الفاتورةُ التي حلّت هذه محلَّها —
 *   حين يتغيّر العميل فتُلغى غيرُ المدفوعة وتُكتب بديلتُها (`CustomerInvoiceEdits::replace`).
 * - `customer_invoice_revisions`: صفٌّ لكلّ تعديل — حالُ الورقة قبله وبعده،
 *   وما تغيّر، وأساسُ التصحيح، والسبب، ومن، ومتى، والمدفوعُ ساعتَها. ولا يُعدَّل
 *   ولا يُحذف من النظام (`CustomerInvoiceRevision`).
 * - `customer_debit_notes`: الإشعارُ المدين — زيادةٌ على فاتورةٍ صدرت برقمٍ
 *   وتسلسلٍ وتاريخٍ وبنودٍ تخصّه، يشير إلى الفاتورة الأصليّة (م٥٠ و١٥٥ من
 *   اللائحة التنفيذيّة لضريبة القيمة المضافة).
 * - `customer_credit_notes.items` و`basis` و`revision_id`: بنودُ الإشعار الدائن
 *   حين يولد من تصحيح، وأساسُه (خطأٌ أو إرجاع)، والتعديلُ الذي أصدره. والإشعارُ
 *   القائم يبقى كما هو: بلا بنود، وبلا أساس.
 *
 * ═══ والفاتورةُ الصادرة لا تُكتب ثانيةً ═══
 *
 * لا عمودَ هنا يحمل بنودًا «بعد التعديل» على الفاتورة نفسِها: بنودُها ومجاميعُها
 * كما صدرت، والتصحيحُ مستندٌ مستقلّ. وحالُها بعد كلّ تصحيح لقطةٌ في سجلّه.
 *
 * ولا يُمسّ صفٌّ قائم: الفواتيرُ كلُّها تبدأ بعدّادٍ صفر، ولا سجلَّ لما قبل اليوم.
 */
return new class extends Migration
{
    public function up(): void
    {
        $this->briefly(fn () => $this->change());
    }

    private function change(): void
    {
        Schema::table('customer_invoices', function (Blueprint $table) {
            if (! Schema::hasColumn('customer_invoices', 'revision')) {
                $table->unsignedInteger('revision')->default(0);
            }
            if (! Schema::hasColumn('customer_invoices', 'replaces_invoice_id')) {
                self::pointer($table, 'replaces_invoice_id', 'customer_invoices');
            }
        });

        if (! Schema::hasTable('customer_invoice_revisions')) {
            Schema::create('customer_invoice_revisions', function (Blueprint $table) {
                $table->id();
                $table->foreignId('business_id')->index()->constrained()->cascadeOnDelete();
                $table->foreignId('customer_invoice_id')->constrained()->cascadeOnDelete();
                // رقمُ التعديل داخل الورقة: ١ ثمّ ٢ — يقابل `customer_invoices.revision` بعده
                $table->unsignedInteger('revision');
                // حالُ الورقة ساعةَ عُدّلت: مسودة / صادرة / مدفوعة — ومنه الصلاحيةُ التي سُئلت
                $table->string('kind', 12);
                // أساسُ التصحيح بعد الإصدار: خطأٌ في الفاتورة أو إرجاع — وللمسودّة فراغ
                $table->string('basis', 20)->nullable();
                $table->string('reason', 255)->nullable();
                $table->json('before');
                $table->json('after');
                $table->json('changes');
                $table->decimal('total_before', 12, 3)->default(0);
                $table->decimal('total_after', 12, 3)->default(0);
                $table->decimal('tax_before', 12, 3)->default(0);
                $table->decimal('tax_after', 12, 3)->default(0);
                $table->decimal('paid_at_edit', 12, 3)->default(0);
                $table->decimal('credited_at_edit', 12, 3)->default(0);
                $table->string('edit_token', 64)->nullable();
                $table->foreignId('created_by')->nullable()->index()->constrained('users')->nullOnDelete();
                $table->timestamps();

                $table->unique(['customer_invoice_id', 'revision'], 'cir_invoice_revision_unique');
                $table->unique(['business_id', 'edit_token'], 'cir_edit_token_unique');
            });
        }

        Schema::table('customer_credit_notes', function (Blueprint $table) {
            if (! Schema::hasColumn('customer_credit_notes', 'items')) {
                $table->json('items')->nullable();
            }
            if (! Schema::hasColumn('customer_credit_notes', 'basis')) {
                $table->string('basis', 20)->nullable();
            }
            if (! Schema::hasColumn('customer_credit_notes', 'revision_id')) {
                self::pointer($table, 'revision_id', 'customer_invoice_revisions');
            }
        });

        if (! Schema::hasTable('customer_debit_notes')) {
            Schema::create('customer_debit_notes', function (Blueprint $table) {
                $table->id();
                $table->foreignId('business_id')->constrained()->cascadeOnDelete();
                $table->foreignId('customer_invoice_id')->constrained()->cascadeOnDelete();
                $table->string('number', 40);
                // شاملٌ للضريبة — و`tax_amount` نصيبُها منه، كالإشعار الدائن
                $table->decimal('amount', 12, 3);
                $table->decimal('tax_amount', 12, 3)->default(0);
                $table->date('issued_at');
                $table->string('basis', 20)->nullable();
                $table->string('reason')->nullable();
                $table->json('items')->nullable();
                $table->foreignId('revision_id')->nullable()->index()->constrained('customer_invoice_revisions')->nullOnDelete();
                $table->foreignId('created_by')->nullable()->index()->constrained('users')->nullOnDelete();
                $table->timestamps();

                $table->unique(['business_id', 'number']);
                $table->index('customer_invoice_id');
            });
        }
    }

    /**
     * عمودٌ يشير إلى صفٍّ في جدولٍ آخر — يُضاف إلى جدولٍ قائمٍ فيه صفوف.
     *
     * ═══ ولماذا بلا قيدٍ على SQLite ═══
     *
     * PostgreSQL يضيف القيدَ الأجنبيّ بجملةٍ واحدة لا تمسّ صفًّا. وSQLite لا يضيفه إلّا
     * بإعادة بناء الجدول: نسخةٌ جديدة، ثمّ إسقاطُ الأصل. وداخل معاملة الهجرة لا يُطفأ
     * فحصُ المفاتيح، فإسقاطُ `customer_invoices` القديم **يحذف بالتتابع** بنودَها
     * وإشعاراتِها وتوزيعاتِ تحصيلها. قِيس على قاعدةٍ مصطنعةٍ بشكل الإنتاج: الإشعاراتُ
     * ٣ ← ٠، والبنودُ ١٥ ← ٠، والتوزيعاتُ ١٢ ← ٠ — والفواتيرُ باقية.
     *
     * فعلى SQLite عمودٌ فارغٌ مفهرسٌ بلا قيد — يُضاف بجملةٍ لا تعيد البناء، ولا يُمسّ
     * صفّ. والكودُ لا يعتمد على القيد: لا يحذف فاتورةً ولا مراجعةً أصلًا، و`nullOnDelete`
     * حارسُ PostgreSQL وحده. والإنتاجُ PostgreSQL.
     */
    private static function pointer(Blueprint $table, string $column, string $on): void
    {
        if (DB::getDriverName() === 'sqlite') {
            $table->unsignedBigInteger($column)->nullable()->index();

            return;
        }

        $table->foreignId($column)->nullable()->index()->constrained($on)->nullOnDelete();
    }

    /** أعلى العمودِ قيدٌ أجنبيّ؟ — قاعدةٌ هاجرت قبل `pointer` على SQLite تحمله */
    private static function constrained(string $table, string $column): bool
    {
        return collect(Schema::getForeignKeys($table))->contains(fn (array $key) => $key['columns'] === [$column]);
    }

    public function down(): void
    {
        // مستندٌ ماليٌّ صدر لا يُسقط جدولُه وفيه صفوف — الرجوعُ بالكود وحده (Revert PR)
        foreach (['customer_debit_notes', 'customer_invoice_revisions'] as $table) {
            if (Schema::hasTable($table) && DB::table($table)->exists()) {
                throw new RuntimeException("لا يُتراجع: في {$table} صفوف. ارجع بالكود وحده (Revert PR) واترك الجداول — الكودُ القديم لا يقرؤها.");
            }
        }
        if (Schema::hasColumn('customer_credit_notes', 'revision_id') && DB::table('customer_credit_notes')->whereNotNull('revision_id')->exists()) {
            throw new RuntimeException('لا يُتراجع: إشعاراتٌ دائنة وُلدت من تصحيح. ارجع بالكود وحده (Revert PR).');
        }
        /*
         * وعمودا الفاتورة يُفحصان وحدَهما — لا يُكتفى بسجلّ التعديلات: إلغاءٌ واستبدالٌ
         * (`CustomerInvoiceEdits::replace`) يكتب `replaces_invoice_id` على البديلة، وعدّادُ
         * `revision` يتحرّك بالحفظ؛ وإسقاطُ العمود يمحو أيَّهما بصمت: أيُّ فاتورةٍ حلّت محلَّ
         * أيّ، وكم مرّةً عُدّلت.
         */
        if (Schema::hasColumn('customer_invoices', 'replaces_invoice_id') && DB::table('customer_invoices')->whereNotNull('replaces_invoice_id')->exists()) {
            throw new RuntimeException('لا يُتراجع: فواتيرُ حلّت محلَّ فواتيرَ أُلغيت، وإسقاطُ العمود يمحو صلتَها بأصلها. ارجع بالكود وحده (Revert PR).');
        }
        if (Schema::hasColumn('customer_invoices', 'revision') && DB::table('customer_invoices')->where('revision', '<>', 0)->exists()) {
            throw new RuntimeException('لا يُتراجع: فواتيرُ عُدّلت، وإسقاطُ العمود يمحو عدّادَ تعديلاتها. ارجع بالكود وحده (Revert PR).');
        }
        /*
         * وSQLite لا يُسقط مفتاحًا أجنبيًّا إلّا بإعادة بناء الجدول — وإعادةُ البناء داخل
         * المعاملة تحذف بالتتابع (انظر `pointer`). و`up()` اليوم لا يضع قيدًا على SQLite،
         * فلا يُعاد بناءٌ هنا. وقاعدةُ SQLite محلّيّةٌ هاجرت قبل ذلك تحمل القيد: فيها
         * فواتير يُردّ. والإنتاجُ PostgreSQL لا يعيد البناء.
         */
        if (DB::getDriverName() === 'sqlite' && DB::table('customer_invoices')->exists()
            && ((Schema::hasColumn('customer_invoices', 'replaces_invoice_id') && self::constrained('customer_invoices', 'replaces_invoice_id'))
                || (Schema::hasColumn('customer_credit_notes', 'revision_id') && self::constrained('customer_credit_notes', 'revision_id')))) {
            throw new RuntimeException('لا يُتراجع على SQLite وفي القاعدة فواتير: إعادةُ بناء الجدول تحذف مستنداتها بالتتابع. ارجع بالكود وحده (Revert PR).');
        }

        $this->briefly(fn () => $this->undo());
    }

    private function undo(): void
    {
        Schema::dropIfExists('customer_debit_notes');

        Schema::table('customer_credit_notes', function (Blueprint $table) {
            // والفهرسُ المسمّى يُسقط قبل عموده: SQLite لا يُسقط عمودًا يحمله فهرس (PostgreSQL يُسقطه معه)
            if (Schema::hasColumn('customer_credit_notes', 'revision_id')) {
                if (self::constrained('customer_credit_notes', 'revision_id')) {
                    $table->dropForeign(['revision_id']);
                }
                $table->dropIndex(['revision_id']);
                $table->dropColumn('revision_id');
            }
            /*
             * و`basis` لا يُسقط هنا: هو عمودُ #202 المنشور
             * (`2026_11_05_090000_a_manual_credit_note_says_why_it_was_issued`)
             * تقرؤه إشعاراتُ الإنتاج.
             */
        });

        /*
         * و`items` تضيفه هذه الهجرةُ وهجرةُ السلسلة
         * (`2026_12_21_090000_a_customer_invoice_line_owes_its_boutique`) كلتاهما
         * بشرط `hasColumn` — فأيّهما سبقت في النشر أنشأته، والأخرى وجدته. ويُسقط
         * هنا كما تُسقطه تلك، بالمرآة: إن لم تكن السلسلةُ قائمةً (لا جدولَ
         * `boutique_invoice_lines`) ولم يحمل إشعارٌ بنودًا. وإلّا بقي — هو للسلسلة
         * حينئذ، أو فيه بنودٌ لا تُمحى. فتراجعٌ فارغٌ ثمّ `up()` يعيد الشكلَ نفسَه.
         */
        if (Schema::hasColumn('customer_credit_notes', 'items')
            && ! Schema::hasTable('boutique_invoice_lines')
            && ! DB::table('customer_credit_notes')->whereNotNull('items')->exists()) {
            Schema::table('customer_credit_notes', function (Blueprint $table) {
                $table->dropColumn('items');
            });
        }

        Schema::dropIfExists('customer_invoice_revisions');

        Schema::table('customer_invoices', function (Blueprint $table) {
            if (Schema::hasColumn('customer_invoices', 'replaces_invoice_id')) {
                if (self::constrained('customer_invoices', 'replaces_invoice_id')) {
                    $table->dropForeign(['replaces_invoice_id']);
                }
                $table->dropIndex(['replaces_invoice_id']);
                $table->dropColumn('replaces_invoice_id');
            }
            if (Schema::hasColumn('customer_invoices', 'revision')) {
                $table->dropColumn('revision');
            }
        });
    }

    /*
     * ═══ والقفلُ لحظةٌ لا انتظار ═══
     *
     * إضافةُ عمودٍ فارغٍ أو بقيمةٍ ثابتة لا تعيد كتابةَ صفٍّ في PostgreSQL، لكنّها
     * تطلب قفلَ الفواتير وإشعاراتها كلِّها لتلك اللحظة — ولو كان تقريرٌ طويلٌ يقرؤها
     * انتظرَته، وكلُّ بيعةٍ تصل بعدها تنتظر خلفها. فتنتظر القفلَ ثلاثَ ثوانٍ لا أكثر
     * ثمّ تتراجع وتعيد المحاولة بعد ثانية، خمسَ مرّات؛ وإن لم يُتَح سقطت الهجرة
     * فيتوقّف النشرُ قبل إعادة تحميل PHP ويبقى الموقعُ على كوده القديم. والمعاملةُ
     * تجمع التغييرَ كلَّه: يقع كلُّه أو لا شيء.
     * (كما في `2026_11_11_090000_a_customer_invoice_remembers_the_points_it_spent`.)
     */
    public $withinTransaction = false;

    public int $attempts = 5;

    public string $lockTimeout = '3s';

    public float $pause = 1.0;

    private function briefly(callable $change): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            DB::transaction(fn () => $change());

            return;
        }

        if (! preg_match('/^\d+(ms|s)$/', $this->lockTimeout)) {
            throw new InvalidArgumentException('lock_timeout: '.$this->lockTimeout);
        }

        for ($attempt = 1; ; $attempt++) {
            try {
                DB::transaction(function () use ($change) {
                    DB::statement("SET LOCAL lock_timeout = '".$this->lockTimeout."'");
                    $change();
                });

                return;
            } catch (QueryException $e) {
                // 55P03: لم يُتَح القفلُ في مهلته — وما سواه خطأٌ حقيقيٌّ لا يُعاد
                if ((string) ($e->errorInfo[0] ?? $e->getCode()) !== '55P03' || $attempt >= $this->attempts) {
                    throw $e;
                }
                usleep((int) ($this->pause * 1_000_000));
            }
        }
    }
};
