<?php

namespace App\Support;

use Illuminate\Console\Command;
use Illuminate\Database\Console\Seeds\SeedCommand;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * ═══ بياناتُ العرض لا تُكتب على الإنتاج — ولا تُمحى فيه ═══
 *
 * أوامرُ تنشئ متاجرَ وطلباتٍ وعملاءَ وهميّين، أو تمحو ما زرعته، أو تُفرّغ القاعدة
 * كلَّها (`demo:seed-sales`، و`db:seed` ببذرتيه، و`db:wipe` و`migrate:fresh`
 * وأخواتها). كلُّها صالحةٌ على جهاز مطوّر وفي الاختبارات — وسطرٌ واحدٌ منها يُكتب
 * خطأً في طرفيّة الخادم يخلط بيانات العرض ببيانات تجّارٍ حقيقيّين أو يمحوها.
 *
 * فهذا الحارسُ الواحد يقول: أهذه بيئةُ الإنتاج؟ ويُسأل قبل أيّ كتابةٍ أو حذف:
 *   - `APP_ENV=production`؛
 *   - أو قاعدةُ الاتّصال الافتراضيّ قاعدةُ الإنتاج باسمها (`PRODUCTION_DATABASES`) —
 *     ولو كُتب `APP_ENV` غيرَ ذلك خطأً على الخادم.
 *
 * ولا يقرأ إلّا اسمَ القاعدة ونوعَها — لا كلمةَ مرورٍ ولا مفتاحًا، ولا يطبعهما.
 * و`APP_URL` ليس علامة: نسخةُ `.env` من الخادم على جهاز مطوّر تحمله، فيُمنع
 * `migrate:fresh` في اختباراته بلا سبب — والخادمُ تكفيه العلامتان.
 * ولا يتجاوزه `--force` ولا متغيّرُ بيئة: العلاماتُ ثوابتُ هنا لا تُقرأ من `.env`.
 *
 * ═══ وما لا يُوقفه ═══
 *
 * أوامرُ صيانة الإنتاج تعمل كما هي: `trash:purge` (يمحو كلَّ ليلةٍ ما انقضت مهلة
 * استرداده)، و`purge:check` (يكتب ملفَّ فحصٍ ويمحوه)، و`purge:restore` (يقرأ أرشيفًا،
 * ولا يكتب إلّا في قاعدةٍ اختباريّة مسمّاة ويردّ الإنتاجَ بنفسه). وتعمل `migrate`
 * التي يشغّلها النشر — ليست من الممنوعة.
 */
final class ProductionGuard
{
    /** أسماءُ قاعدة الإنتاج (PostgreSQL على خادمه) — تُقرأ من الاتّصال لا من متغيّرٍ يُضاف */
    public const PRODUCTION_DATABASES = ['abaad'];

    /**
     * ‏لماذا تُعدّ هذه البيئةُ إنتاجًا — أو `null` إن لم تكن.
     *
     * علامتان أيُّهما كفى: البيئة، واسمُ قاعدة الاتّصال الافتراضيّ.
     */
    public static function reason(): ?string
    {
        if (app()->environment('production')) {
            return 'APP_ENV=production';
        }

        $name = (string) config('database.default');
        $connection = (array) config("database.connections.{$name}", []);
        $database = (string) ($connection['database'] ?? '');
        if (in_array($connection['driver'] ?? null, ['pgsql', 'mysql', 'mariadb'], true)
            && in_array($database, self::PRODUCTION_DATABASES, true)) {
            return "قاعدة البيانات «{$database}» هي قاعدة الإنتاج";
        }

        return null;
    }

    /**
     * ‏أمرٌ يكتب بياناتِ عرضٍ أو يمحوها يسأل أوّلَ سطرٍ فيه — قبل أيّ قراءةٍ تقود إلى كتابة.
     *
     * يقول السببَ ويُرجع `true` فيعود الأمرُ بالفشل (`Command::FAILURE`). لا استثناءٌ
     * يُرمى: الرفضُ لا يكتب حتى سطرًا في سجلّ الأخطاء.
     */
    public static function refuses(Command $command, string $what): bool
    {
        $reason = self::reason();
        if ($reason === null) {
            return false;
        }

        $command->error(self::message($what, $reason));

        return true;
    }

    /**
     * ‏وبذرةٌ تُنادى من غير `db:seed` (من كودٍ أو اختبار): تُرمى رسالتُها قبل أيّ كتابة.
     *
     * و`db:seed` نفسُه ممنوعٌ في الإنتاج قبل أن يبلغها (`register`).
     */
    public static function assertNotProduction(string $what): void
    {
        $reason = self::reason();
        if ($reason !== null) {
            throw new RuntimeException(self::message($what, $reason));
        }
    }

    /**
     * ‏ويُمنع في الإنتاج ما يبذر القاعدةَ أو يمحوها من أوامر Laravel نفسِه:
     * `db:seed`، و`db:wipe`، و`migrate:fresh` و`refresh` و`reset` و`rollback`.
     *
     * لا يشغّل النشرُ ولا الرجوعُ بالكود ولا الاستعادةُ أيًّا منها (`scripts/`،
     * `deploy/`، `.github/workflows/`) — فمنعُها لا يمسّ إلّا الخطأ. ويُسأل مرّةً
     * عند الإقلاع (`AppServiceProvider::boot`).
     */
    public static function register(): void
    {
        $production = self::reason() !== null;
        DB::prohibitDestructiveCommands($production);
        SeedCommand::prohibit($production);
    }

    private static function message(string $what, string $reason): string
    {
        return "رُفض «{$what}»: هذه بيئةُ الإنتاج ({$reason}). بياناتُ العرض لا تُنشأ فيها ولا تُمحى ولا يُعاد ضبطُها — شغّله على جهاز تطويرٍ أو قاعدة اختبار.";
    }
}
