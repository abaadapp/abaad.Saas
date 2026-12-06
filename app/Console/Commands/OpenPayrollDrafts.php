<?php

namespace App\Console\Commands;

use App\Models\Business;
use App\Support\PayrollDraft;
use Carbon\Carbon;
use Illuminate\Console\Command;

/**
 * يفتح مسودّةَ مسيرة الشهر الجاري للمتاجر التي طلبت ذلك (`payroll_auto_draft`).
 *
 *   php artisan payroll:open-drafts          # يفتح
 *   php artisan payroll:open-drafts --dry    # يعرض ولا يكتب
 *
 * مسودّةٌ فقط: بلا قيدٍ ولا اعتمادٍ ولا صرف. ومتجرٌ لم يُفعّل المفتاحَ لا يُمسّ.
 */
class OpenPayrollDrafts extends Command
{
    protected $signature = 'payroll:open-drafts {--dry : اعرض ولا تكتب} {--period= : شهرٌ بصيغة YYYY-MM (الافتراضي: الجاري)}';

    protected $description = 'فتحُ مسودّة مسيرة الشهر للمتاجر التي فعّلت الفتحَ التلقائيّ';

    public function handle(): int
    {
        $period = $this->option('period')
            ? Carbon::createFromFormat('Y-m-d', $this->option('period').'-01')->startOfMonth()
            : now()->startOfMonth();
        $dry = (bool) $this->option('dry');
        $opened = 0;

        Business::where('status', 'نشط')->chunkById(200, function ($businesses) use ($period, $dry, &$opened) {
            foreach ($businesses as $business) {
                if (! PayrollDraft::autoEnabled($business->id)) {
                    continue;
                }
                if ($dry) {
                    $this->line("  {$business->name} — تُفتح مسودّة ".$period->format('Y-m'));

                    continue;
                }
                if (PayrollDraft::open($business->id, $period, null)) {
                    $this->line("  {$business->name} — فُتحت مسودّة ".$period->format('Y-m'));
                    $opened++;
                }
            }
        });

        $this->info($dry ? 'انتهى العرض.' : "فُتحت {$opened} مسودّة.");

        return self::SUCCESS;
    }
}
