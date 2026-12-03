<?php

namespace App\Console\Commands;

use App\Support\Store\PaidIntents;
use Illuminate\Console\Command;

/**
 * ═══ دفعاتُ الموقع التي قُبض مالُها ولم يُنشأ طلبُها لعطبٍ في القاعدة — يُعاد إنشاؤه ═══
 *
 * Paymob لا تعيد إشعارًا رُدّ عليه بنجاح، والإشعارُ الأوّل قد يسقط إنشاءُ طلبه بجمودٍ أو
 * انقطاع. فيمرّ هذا كلَّ خمس دقائق على ما يُعاد (`PaidIntents::retryable`): نصفُ ساعةٍ من
 * الدفع، ولا ردّ، وسببُه عطبٌ في القاعدة لا قرارٌ تجاريّ. والإنشاءُ تحت قفل النيّة، فلا يُنشأ
 * طلبان وإن التقى بإشعارٍ مكرّر.
 */
class FulfilPaidIntents extends Command
{
    protected $signature = 'store:fulfil-paid-intents';

    protected $description = 'يُعيد إنشاء طلبات دفعات الموقع المقبوضة التي سقط إنشاؤها بعطبٍ في القاعدة';

    public function handle(): int
    {
        $made = 0;
        $left = 0;
        PaidIntents::retryable()->orderBy('id')->each(function ($intent) use (&$made, &$left) {
            PaidIntents::fulfil($intent) ? $made++ : $left++;
        });

        $this->info("أُنشئ {$made}، وبقي {$left}");

        return self::SUCCESS;
    }
}
