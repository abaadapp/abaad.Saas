<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * المصروف المقدَّم — عمودٌ فارغ وجدولُ جدولةٍ جديدٌ فارغ. إضافةٌ بحتة: لا صفَّ يتغيّر ولا سياسةٌ تُفعَّل.
 *
 * `expenses.prepaid_months` فارغٌ لكلّ مصروفٍ قائم: يبقى مصروفًا يومَ دفعه. والجدولُ لا يُكتب
 * إلّا لمصروفٍ سجّله تاجرٌ فعّل `expense_prepaid` وحدّد أشهرَ تغطيته.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('expenses', 'prepaid_months')) {
            Schema::table('expenses', function (Blueprint $table) {
                $table->unsignedSmallInteger('prepaid_months')->nullable();
            });
        }

        if (! Schema::hasTable('expense_prepaid_releases')) {
            Schema::create('expense_prepaid_releases', function (Blueprint $table) {
                $table->id();
                $table->foreignId('business_id')->constrained()->cascadeOnDelete();
                $table->foreignId('expense_id')->constrained()->cascadeOnDelete();
                // أوّلُ يومٍ من الشهر الذي يُحمَّل عليه جزءُ المصروف
                $table->date('month');
                $table->decimal('amount', 12, 3);
                $table->foreignId('journal_entry_id')->nullable()->constrained('journal_entries')->nullOnDelete();
                $table->timestamps();
                $table->unique(['expense_id', 'month']);
                $table->index('business_id');
                $table->index('journal_entry_id');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('expense_prepaid_releases');
        if (Schema::hasColumn('expenses', 'prepaid_months')) {
            Schema::table('expenses', fn (Blueprint $table) => $table->dropColumn('prepaid_months'));
        }
    }
};
