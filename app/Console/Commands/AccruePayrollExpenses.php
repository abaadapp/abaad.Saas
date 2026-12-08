<?php

namespace App\Console\Commands;

use App\Models\Business;
use App\Models\PayrollRun;
use App\Support\PayrollAccruals;
use Carbon\Carbon;
use Illuminate\Console\Command;

/**
 * مستحقُّ رواتب الشهر في المصروفات الشهرية — لكلّ متجرٍ ولكلّ موظّفٍ براتب.
 *
 *   php artisan payroll:accrue-expenses            # الشهر الجاري
 *   php artisan payroll:accrue-expenses --dry      # يعرض ولا يكتب
 *
 * لا قيدَ ولا صرفَ ولا بنك: صفوفُ مصروفٍ «غير مدفوع» تُقرأ من راتب الموظّف أو من سطر مسيرته،
 * وإعادةُ تشغيله بلا أثر (مفتاحٌ فريد: متجر × موظّف × شهر). ومعه تُشفى حالةُ صفوف المسيرات
 * المفتوحة (مسودّةً أو معتمدةً لم تُصرف كاملةً) إن فاتتها مزامنةٌ — الشهورُ المصروفةُ كاملةً لا تُمسّ.
 */
class AccruePayrollExpenses extends Command
{
    protected $signature = 'payroll:accrue-expenses {--dry : اعرض ولا تكتب} {--period= : شهرٌ بصيغة YYYY-MM (الافتراضي: الجاري)}';

    protected $description = 'مستحقّ رواتب الموظفين في مصروفات الشهر (غير مدفوع حتى الصرف)';

    public function handle(): int
    {
        $period = $this->option('period')
            ? Carbon::createFromFormat('Y-m-d', $this->option('period').'-01')->startOfMonth()
            : now()->startOfMonth();
        $dry = (bool) $this->option('dry');
        $created = 0;

        if (! \App\Support\PayrollExpenseSwitch::on()) {
            $this->warn('الرواتب في المصاريف الشهرية موقوفةٌ من مدير المنصّة — لم يُكتب شيء.');

            return self::SUCCESS;
        }

        Business::where('status', 'نشط')->chunkById(200, function ($businesses) use ($period, $dry, &$created) {
            foreach ($businesses as $business) {
                if ($dry) {
                    $this->line("  {$business->name} — يُوفَّق ".$period->format('Y-m'));

                    continue;
                }
                try {
                    $created += PayrollAccruals::syncMonth($business->id, $period);
                    // مسيراتٌ مفتوحةٌ في شهورٍ أخرى — تتبع حالتَها لا أكثر
                    PayrollRun::where('business_id', $business->id)->whereIn('status', ['مسودة', 'معتمدة'])
                        ->whereDate('period', '!=', $period->toDateString())->pluck('period')
                        ->each(fn ($p) => PayrollAccruals::syncMonth($business->id, Carbon::parse($p)));
                } catch (\Throwable $e) {
                    // متجرٌ لا يُسقط البقيّة
                    report($e);
                    $this->warn("  {$business->name} — تعذّر: ".$e->getMessage());
                }
            }
        });

        $this->info($dry ? 'انتهى العرض.' : "أُنشئ {$created} مصروف راتب.");

        return self::SUCCESS;
    }
}
