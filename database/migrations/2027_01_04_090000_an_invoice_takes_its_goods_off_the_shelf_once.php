<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\QueryException;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/*
 * ═══ حركةُ المخزون تعرف مستندَها — لتُكتب مرّةً وتُردّ مرّة ═══
 *
 * فاتورةُ العميل بلا طلب تُخرج أصنافَها من الرفّ يومَ إصدارها — خلف سياسة
 * `invoice_stock` (`InvoiceStock`)، مطفأةً لكلّ متجرٍ وغيرَ متاحةٍ في الكود.
 * والحركةُ تحمل مصدرَها: نوعَه ورقمَه وحدثَه (إصدار، إلغاء) ولقطةَ تكلفة الصنف
 * ساعتَها. والفهرسُ الفريد يمنع حركتين للفاتورة نفسِها بالحدث نفسِه للصنف نفسِه،
 * ولو أُعيد النداءُ أو تزامن.
 *
 * ═══ إضافةٌ لا تعديل ═══
 *
 *   - أربعةُ أعمدةٍ تقبل الفراغ، وكلُّ صفٍّ قائمٍ يبقى فارغًا فيها: لا يُعاد
 *     حسابُ حركةٍ قديمة، ولا يُكتب في الهجرة صفٌّ واحد.
 *   - والفهرسُ جزئيٌّ على ما له مصدر — فلا يمسّ الصفوفَ القديمة، ويُبنى على
 *     PostgreSQL بلا حبسٍ للبيع (`CONCURRENTLY`).
 *   - والأعمدةُ تُضاف في لحظةٍ بمهلة قفل (`lock_timeout`) — كما في هجرة نقاط
 *     الفاتورة: تقريرٌ طويلٌ يمسك الجدولَ فتتراجع الهجرةُ وتعيد، ولا تقف خلفها
 *     البيعات.
 *
 * ═══ والرجوع ═══
 *
 * يرفض ما دام في القاعدة صفٌّ له مصدر — حركةٌ أخرجتها فاتورة أو ردّها إلغاؤها:
 * إسقاطُ الأعمدة يمحو ما تُعرف به البضاعةُ التي يجب أن تعود. وبلاها يُسقطها.
 */
return new class extends Migration
{
    private const INDEX = 'inventory_movements_source_once';

    public function up(): void
    {
        $this->briefly(function () {
            Schema::table('inventory_movements', function (Blueprint $table) {
                if (! Schema::hasColumn('inventory_movements', 'source_type')) {
                    $table->string('source_type', 40)->nullable();
                }
                if (! Schema::hasColumn('inventory_movements', 'source_id')) {
                    $table->unsignedBigInteger('source_id')->nullable();
                }
                if (! Schema::hasColumn('inventory_movements', 'source_event')) {
                    $table->string('source_event', 40)->nullable();
                }
                if (! Schema::hasColumn('inventory_movements', 'unit_cost')) {
                    $table->decimal('unit_cost', 14, 3)->nullable();
                }
            });
        });

        $columns = 'business_id, source_type, source_id, source_event, product_id, type';

        // بلا حبسٍ للبيع حين تجري الهجرةُ وحدها — والمتزامنُ لا يُبنى داخل معاملةٍ قائمة (اختبارُ الرجوع يناديها في معاملته)
        if (DB::getDriverName() === 'pgsql' && DB::transactionLevel() === 0) {
            DB::statement('CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS '.self::INDEX.' ON inventory_movements ('.$columns.') WHERE source_type IS NOT NULL');

            return;
        }

        DB::statement('CREATE UNIQUE INDEX IF NOT EXISTS '.self::INDEX.' ON inventory_movements ('.$columns.') WHERE source_type IS NOT NULL');
    }

    public function down(): void
    {
        /*
         * شاهدٌ لكلّ عمود: ما دام صفٌّ يحمل مصدرًا أو لقطةَ تكلفة، فالعمودُ يحمل ما
         * تُردّ به البضاعة — والرجوعُ بالكود وحده.
         */
        foreach (['source_type', 'source_id', 'source_event', 'unit_cost'] as $column) {
            if (Schema::hasColumn('inventory_movements', $column)
                && DB::table('inventory_movements')->whereNotNull($column)->exists()) {
                throw new RuntimeException('حركات المخزون: في القاعدة حركاتٌ أخرجتها فواتيرُ العملاء أو ردّها إلغاؤها (العمود '.$column.') — لا تُسقط الأعمدة. أرجِع الكود وحده.');
            }
        }

        DB::statement('DROP INDEX IF EXISTS '.self::INDEX);

        $this->briefly(function () {
            Schema::table('inventory_movements', function (Blueprint $table) {
                $table->dropColumn(['source_type', 'source_id', 'source_event', 'unit_cost']);
            });
        });
    }

    /*
     * خارج معاملةٍ واحدة: الفهرسُ المتزامن لا يُبنى داخل معاملة، وكلُّ لحظة
     * قفلٍ معاملتُها في `briefly`.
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
