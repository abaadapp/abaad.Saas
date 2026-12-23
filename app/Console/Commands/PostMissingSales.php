<?php

namespace App\Console\Commands;

use App\Models\Business;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Support\Books;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * يستدرك قيود المبيعات التي لم تصل إلى دفتر الأستاذ.
 *
 * البيع صار يُرحَّل مع وقوعه — انظر `Books::recordSale`. لكنّ ما بيع قبل
 * ذلك لا قيدَ له، وشجرةُ حسابات المتجر تعرض «إيراد المبيعات» صفرًا وقد باع
 * صاحبُها. وإصلاحُ المستقبل وحده يترك الماضي كاذبًا.
 *
 * ويستدرك كذلك ما أخفق ترحيله لحظةَ البيع: الترحيل لا يُسقط بيعةً وقعت،
 * فإخفاقُه يُقيَّد في السجلّ ويُعالَج هنا.
 *
 * ولا يُضاعف: `Books::recordSale` تفحص وجود القيد تحت قفل المتجر قبل أن تكتب،
 * والطلبُ يُقرأ ثانيةً تحت القفل نفسِه قبل ترحيله.
 */
class PostMissingSales extends Command
{
    protected $signature = 'finance:post-missing-sales {--business= : متجرٌ بعينه} {--dry-run : عدٌّ بلا كتابة} {--force : رحّل ولو كانت مبيعاتُه ملخَّصةً شهريًّا}';

    protected $description = 'ترحيل قيود المبيعات الغائبة عن دفتر الأستاذ';

    public function handle(): int
    {
        $dry = (bool) $this->option('dry-run');

        $businesses = Business::query()
            ->when($this->option('business'), fn ($q, $id) => $q->whereKey($id))
            ->orderBy('id')->get();

        $totalPosted = 0;

        foreach ($businesses as $business) {
            $orders = self::missing((int) $business->id)->orderBy('id')->get();

            if ($orders->isEmpty()) {
                continue;
            }

            /*
             * ومتجرٌ رُحّلت مبيعاتُه ملخَّصًا شهريًّا لا يُرحَّل ثانيةً بالفاتورة.
             *
             * المتجر التجريبيّ يُبنى بقيدٍ واحد لكل شهر — ثلاثة آلاف قيدٍ
             * تُبنى في دقائق وتُقرأ في ثوانٍ. وتلك القيود لا تشير إلى فواتيرها،
             * فيراها هذا الأمر «غائبة» ويكتبها من جديد: إيرادُ سنةٍ كاملة
             * مرّتين في الشجرة. وهو عين ازدواج التسجيل الذي كُتب هذا الأمر
             * ليمنعه.
             */
            $summarised = JournalEntry::where('business_id', $business->id)
                ->where('source', Books::SALE)->whereNull('sourceable_id')->exists();

            if ($summarised && ! $this->option('force')) {
                $this->warn("  تُخُطّي {$business->name}: مبيعاتُه مرحَّلةٌ ملخَّصًا شهريًّا — استعمل --force إن كنت متأكّدًا");
                continue;
            }

            $this->line("{$business->name}: {$orders->count()} فاتورة بلا قيد");

            if ($dry) {
                continue;
            }

            $bar = $this->output->createProgressBar($orders->count());
            $refused = [];

            foreach ($orders as $order) {
                try {
                    /*
                     * ═══ والطلبُ يُقرأ ثانيةً تحت قفل المتجر — لا من القائمة ═══
                     *
                     * القائمةُ قُرئت قبل دقائق. وبينها وبين دور الطلب قد يُلغى (فلا قيدَ يُعكس —
                     * لم يكن له قيد) أو يُرحَّل بتصحيحٍ أو بتشغيلٍ آخر لهذا الأمر. فيُسأل بشرط
                     * القائمة نفسِه تحت القفل الذي يأخذه كلُّ قيد، ويُرحَّل الطلبُ كما هو الآن.
                     */
                    $posted = DB::transaction(function () use ($business, $order) {
                        Business::whereKey($business->id)->lockForUpdate()->first();
                        $fresh = self::missing((int) $business->id)->whereKey($order->id)->first();
                        if (! $fresh) {
                            return false;
                        }
                        Books::recordSale($fresh);

                        return true;
                    });
                    if ($posted) {
                        $totalPosted++;
                    }
                } catch (\Throwable $e) {
                    $this->newLine();
                    $this->warn("  {$order->number}: {$e->getMessage()}");
                    $refused[] = ['number' => (string) $order->number, 'at' => (string) $order->ordered_at, 'why' => Str::limit($e->getMessage(), 200)];
                }
                $bar->advance();
            }

            $bar->finish();
            $this->newLine();

            /*
             * ═══ وما بقي بلا قيدٍ يُقال كلَّ ليلة — لا في الطرفيّة وحدها ═══
             *
             * كان سببُ الإخفاق يُطبع في طرفيّةٍ لا يقرؤها أحد: الأمرُ يجري من الجدول في الواحدة
             * والنصف. فبيعةٌ ترفضها الدفاترُ (فترةٌ أُقفلت بعدها، حسابٌ أُغلق) تبقى خارج الدفتر
             * ولا يعلم بها أحد. فيُكتب لكلّ متجرٍ سطرٌ واحدٌ في سجلّ الخادم بمستوى «خطأ» — وهو
             * المستوى الذي يُبقيه الإنتاج — بعددها وأقدمها وأسبابها. ولا يمسّ دفترًا ولا شاشة.
             */
            if ($refused !== []) {
                $why = array_count_values(array_column($refused, 'why'));
                arsort($why);

                Log::error('finance:post-missing-sales: بيعاتٌ ما زالت بلا قيد', [
                    'business' => (int) $business->id,
                    'failed' => count($refused),
                    'oldest' => min(array_column($refused, 'at')),
                    'orders' => array_slice(array_column($refused, 'number'), 0, 10),
                    'why' => array_slice($why, 0, 5, true),
                ]);
            }
        }

        $this->info($dry ? 'عدٌّ بلا كتابة — لم يُكتب شيء' : "رُحّلت {$totalPosted} فاتورة");

        // والميزان يُقرأ بعدها: قيدٌ صحيح لا يُخلّ به، وقراءتُه هنا شاهد
        foreach ($businesses as $business) {
            $tb = \App\Support\Ledger::trialBalance($business->id);
            $this->line(sprintf(
                '%s — مدين %s / دائن %s%s',
                $business->name,
                number_format($tb['total_debit'], 3),
                number_format($tb['total_credit'], 3),
                $tb['balanced'] ? ' ✓' : ' ✗ غير متوازن',
            ));
        }

        return self::SUCCESS;
    }

    /** ما لا قيدَ له قطّ من بيعات المتجر — شرطٌ واحد للقائمة ولإعادة السؤال تحت القفل */
    private static function missing(int $businessId)
    {
        return Order::where('business_id', $businessId)
            ->where('is_held', false)
            ->where('status', '!=', \App\Support\OrderStatus::CANCELLED)
            ->whereNotExists(function ($q) {
                $q->selectRaw('1')->from('journal_entries')
                    ->whereColumn('journal_entries.sourceable_id', 'orders.id')
                    ->where('journal_entries.sourceable_type', Order::class);
            });
    }
}
