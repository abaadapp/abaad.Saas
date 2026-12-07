<?php

namespace App\Console\Commands;

use App\Models\Business;
use App\Models\CustomerPayment;
use App\Models\Transaction;
use App\Support\CollectionRows;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * يستدرك تحصيلاتِ فواتير العملاء التي لا صفَّ لها في «الحركة المالية».
 *
 * التحصيلاتُ قبل `CollectionRows` كتبت القيدَ ولم تكتب الصفّ، فدخلُها غائبٌ عن
 * الشاشة والتقارير. والأمرُ يكتب الصفَّ الناقصَ وحدَه بالقاعدة نفسِها التي يكتب بها
 * الترحيلُ الحيّ (`CollectionRows::record`):
 *
 *   - التجريبُ هو الأصل: بلا `--apply` لا يُكتب شيء، ويُطبع ما سيُكتب.
 *   - `--business=` يحصر التنفيذَ بمتجرٍ — ولا يُلمس غيرُه.
 *   - لا تكرار: تحصيلٌ له صفٌّ يُتخطّى، والعمودُ فريدٌ في القاعدة.
 *   - كلُّ تحصيلٍ في معاملته: سقوطُ واحدٍ لا يُبقي نصفَ صفّ ولا يُسقط البقيّة.
 *   - لا قيودَ جديدة: الصفُّ يشير إلى قيد التحصيل القائم.
 *   - يُتخطّى: الملغى، والشيكُ غيرُ المصروف، وما لا حصّةَ له على فاتورةٍ بلا طلب
 *     (دخلُ ما غطّى طلبًا في صفّ بيعته).
 *
 * لا يُشغَّل على الإنتاج بلا موافقة المالك.
 */
class BackfillCustomerCollections extends Command
{
    protected $signature = 'finance:backfill-collections {--business= : متجرٌ بعينه} {--apply : اكتب فعلًا (بدونه: تجريبٌ بلا كتابة)} {--dry-run : تجريبٌ — هو الافتراضيّ}';

    protected $description = 'استدراك صفوف الحركة المالية لتحصيلات فواتير العملاء الغائبة';

    public function handle(): int
    {
        $apply = (bool) $this->option('apply') && ! $this->option('dry-run');

        $this->info($apply ? 'وضع الكتابة (--apply)' : 'تجريبٌ بلا كتابة — أضف --apply للكتابة');

        $businesses = Business::query()
            ->when($this->option('business'), fn ($q, $id) => $q->whereKey($id))
            ->orderBy('id')->get();

        $total = ['rows' => 0, 'amount' => 0.0, 'skipped_cancelled' => 0, 'skipped_cheque' => 0, 'skipped_no_income' => 0, 'already' => 0, 'failed' => 0];

        foreach ($businesses as $business) {
            $row = ['rows' => 0, 'amount' => 0.0];

            CustomerPayment::where('business_id', $business->id)->orderBy('id')->chunkById(200, function ($payments) use ($apply, &$row, &$total) {
                foreach ($payments as $payment) {
                    if (Transaction::withTrashed()->where('customer_payment_id', $payment->id)->exists()) {
                        $total['already']++;

                        continue;
                    }

                    if ($payment->cancelled_at !== null) {
                        $total['skipped_cancelled']++;

                        continue;
                    }

                    if (! CollectionRows::eligible($payment)) {
                        $total['skipped_cheque']++;

                        continue;
                    }

                    $income = CollectionRows::incomeOf($payment);

                    if ($income <= 0) {
                        $total['skipped_no_income']++;

                        continue;
                    }

                    if ($apply) {
                        try {
                            $written = DB::transaction(fn () => CollectionRows::record($payment));
                        } catch (\Throwable $e) {
                            $total['failed']++;
                            $this->error($payment->number.': '.$e->getMessage());

                            continue;
                        }

                        if (! $written) {
                            continue;
                        }
                    }

                    $row['rows']++;
                    $row['amount'] += $income;
                    $this->line(sprintf('  %s  %s  %s', $payment->number, $payment->occurred_at?->toDateString(), number_format($income, 3, '.', '')));
                }
            });

            $total['rows'] += $row['rows'];
            $total['amount'] += $row['amount'];
            $this->line(sprintf('متجر %d (%s): %d صفًّا، %s', $business->id, $business->name, $row['rows'], number_format($row['amount'], 3, '.', '')));
        }

        $this->newLine();
        $this->info(sprintf(
            '%s %d صفًّا بمجموع %s — موجود سلفًا: %d، ملغى: %d، شيك غير مصروف: %d، بلا حصّة دخل: %d، أخفق: %d',
            $apply ? 'كُتب' : 'سيُكتب',
            $total['rows'],
            number_format(round($total['amount'], 3), 3, '.', ''),
            $total['already'], $total['skipped_cancelled'], $total['skipped_cheque'], $total['skipped_no_income'], $total['failed'],
        ));

        return $total['failed'] > 0 ? self::FAILURE : self::SUCCESS;
    }
}
