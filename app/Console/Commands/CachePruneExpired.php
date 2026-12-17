<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * يكنس من جدول الكاش ما انتهت مدّتُه — ولا يمسّ مفتاحًا حيًّا.
 *
 * مخزنُ الكاش في القاعدة لا يمحو صفًّا منتهيًا إلّا إن طُلب مفتاحُه مرّةً
 * أخرى. ومفاتيحُ حدّ المحاولات تُكتب لكلّ عنوانٍ ومسار ثمّ لا تُطلب بعدها:
 * زائرٌ مرّ مرّةً يترك صفًّا يبقى أبدًا. فالجدولُ ينمو بعدد الزوّار لا بعدد
 * ما يُحفظ فعلًا، وكلُّ قراءةٍ منه تمرّ بفهرسٍ يكبر.
 *
 * والمحوُ هنا لا يُغيّر جوابًا: الصفُّ المنتهي يردّه المخزنُ «غير موجود»
 * قبل المحو وبعده. وإن كان الكاش في غير القاعدة (Redis وأمثاله ينتهي فيه
 * المفتاحُ بنفسه) فلا عمل.
 */
class CachePruneExpired extends Command
{
    /** دفعةُ المحو — صغيرةٌ كي لا يُمسَك قفلٌ طويل على جدولٍ يكتب فيه كلُّ طلب */
    public const CHUNK = 1000;

    protected $signature = 'cache:prune-expired {--dry-run : يعدّ ولا يمحو}';

    protected $description = 'محو صفوف الكاش المنتهية من جدول القاعدة';

    public function handle(): int
    {
        $store = (string) config('cache.default');

        if (config("cache.stores.$store.driver") !== 'database') {
            $this->line('cache store is not the database: nothing to prune');

            return self::SUCCESS;
        }

        $table = (string) config("cache.stores.$store.table", 'cache');
        $db = DB::connection(config("cache.stores.$store.connection"));
        $now = now()->getTimestamp();

        if ($this->option('dry-run')) {
            $this->line('expired rows: '.$db->table($table)->where('expiration', '<=', $now)->count());

            return self::SUCCESS;
        }

        $gone = 0;

        do {
            $keys = $db->table($table)->where('expiration', '<=', $now)->limit(self::CHUNK)->pluck('key');

            /*
             * الشرطُ يُعاد عند المحو: مفتاحٌ جُدّد بين القراءة والمحو صار
             * حيًّا، ومحوُه بمفتاحه وحده يُضيع قيمةً كُتبت لتوّها.
             */
            $gone += $keys->isEmpty() ? 0 : $db->table($table)
                ->whereIn('key', $keys)->where('expiration', '<=', $now)->delete();
        } while ($keys->count() === self::CHUNK);

        $this->line("pruned expired cache rows: $gone");

        return self::SUCCESS;
    }
}
