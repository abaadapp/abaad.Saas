<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * إشعارُ الاستلام يذكر ما سبق فقيّد بضاعتَه، وما دخل تكلفتَه من ضريبةٍ غيرِ مستردّة.
 *
 * ثلاثةُ أعمدةٍ إضافيّةٍ على `goods_receipt_notes` — كلُّها فارغةٌ أو صفرٌ لما مضى:
 *
 *  • `covered_by_journal_entry_id` — قيدُ سند المورّد الذي قيّد قيمةَ هذه الشحنة مخزونًا قبل وصولها؛ فلا قيدَ ثانيَ
 *    للاستلام (لا مكرّر ولا شكليّ)، والورقةُ تشير إلى الأصل.
 *  • `covered_value` — كم من قيمة الاستلام كان مقيَّدًا سلفًا (مقروءًا من الدفتر لحظةَ الاعتماد).
 *  • `capitalised_tax` — حصّةُ الضريبة غير المستردّة التي دخلت تكلفةَ هذا الاستلام (متجرٌ غيرُ مسجَّل).
 *
 * ولا ترحيلَ تاريخيّ: لا `update` ولا `insert` — ما اعتُمد قبل اليوم يبقى كما كتبه الكودُ القديم، وقيمُه الافتراضيّة صفر.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('goods_receipt_notes', function (Blueprint $table) {
            $table->foreignId('covered_by_journal_entry_id')->nullable()->index()->constrained('journal_entries')->nullOnDelete();
            $table->decimal('covered_value', 15, 3)->default(0);
            $table->decimal('capitalised_tax', 15, 3)->default(0);
        });
    }

    public function down(): void
    {
        // ما كُتب في الأعمدة يقول لماذا لا قيدَ لاستلامٍ — لا يُمحى بتراجع؛ الرجوعُ بالكود وحده (Revert PR)
        if (Schema::hasTable('goods_receipt_notes') && DB::table('goods_receipt_notes')
            ->where(fn ($q) => $q->whereNotNull('covered_by_journal_entry_id')->orWhere('covered_value', '>', 0)->orWhere('capitalised_tax', '>', 0))->exists()) {
            throw new RuntimeException('لا يُتراجع: في goods_receipt_notes صفوفٌ تحمل قيمةً مقيَّدة سلفًا أو ضريبةً داخلة في التكلفة. ارجع بالكود وحده (Revert PR) واترك الأعمدة.');
        }

        Schema::table('goods_receipt_notes', function (Blueprint $table) {
            // الفهرسُ قبل العمود: SQLite ترفض إسقاطَ عمودٍ يقوم عليه فهرس
            $table->dropIndex(['covered_by_journal_entry_id']);
            $table->dropConstrainedForeignId('covered_by_journal_entry_id');
            $table->dropColumn(['covered_value', 'capitalised_tax']);
        });
    }
};
