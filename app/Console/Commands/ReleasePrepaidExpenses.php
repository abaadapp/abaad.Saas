<?php

namespace App\Console\Commands;

use App\Models\Expense;
use App\Models\ExpensePrepaidRelease;
use App\Support\Books;
use Illuminate\Console\Command;
use Throwable;

/**
 * يحرّر حصصَ المصروفات المدفوعة مقدّمًا التي حلّ شهرُها: مصروفٌ مدين، «مدفوعة مقدّمًا» دائن.
 *
 *   php artisan expenses:release-prepaid          # يحرّر
 *   php artisan expenses:release-prepaid --dry    # يعرض ولا يكتب
 *
 * ما لا جدولةَ له (مصروفٌ عاديّ، أو متجرٌ بلا المفتاح) لا يُمسّ. وإخفاقُ مصروفٍ لا يُوقف بقيّتَها.
 */
class ReleasePrepaidExpenses extends Command
{
    protected $signature = 'expenses:release-prepaid {--dry : اعرض ولا تكتب}';

    protected $description = 'تحريرُ حصص المصروفات المدفوعة مقدّمًا إلى مصروفها في شهرها';

    public function handle(): int
    {
        $due = now()->startOfMonth()->toDateString();
        $released = 0;
        $failed = 0;

        $ids = ExpensePrepaidRelease::whereNull('journal_entry_id')->where('month', '<=', $due)->distinct()->pluck('expense_id');
        foreach ($ids as $id) {
            $expense = Expense::withTrashed()->find($id);
            if (! $expense) {
                continue;
            }
            if ($this->option('dry')) {
                $this->line("  مصروف #{$id} — تُحرَّر حصصُه الحالّة");

                continue;
            }
            try {
                $released += Books::releasePrepaid($expense);
            } catch (Throwable $e) {
                $failed++;
                $this->error("  مصروف #{$id}: ".$e->getMessage());
            }
        }

        $this->info($this->option('dry') ? 'انتهى العرض.' : "حُرّرت {$released} حصّة، وتعذّر {$failed}.");

        return $failed > 0 ? self::FAILURE : self::SUCCESS;
    }
}
