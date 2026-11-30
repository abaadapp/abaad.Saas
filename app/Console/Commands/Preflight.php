<?php

namespace App\Console\Commands;

use App\Models\Business;
use App\Models\BusinessArchive;
use App\Models\User;
use App\Rules\PlatformEmailDomain;
use App\Support\Archive\Policy as ArchivePolicy;
use App\Support\Mailer;
use App\Support\PaymobSettlements;
use App\Support\WhatsAppHealth;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * فحص ما قبل الإطلاق — يقرأ الحالة الفعلية للنظام ولا يفترض شيئًا.
 *
 *   php artisan abaad:preflight
 *
 * كل بند يقول ماذا فحص وبماذا خرج، حتى يكون الفشل قابلًا للتصرّف لا مجرّد ✗.
 * الخروج بـ1 عند وجود أي خطأ حرج، ليصلح للاستخدام في خط نشر آلي.
 */
class Preflight extends Command
{
    protected $signature = 'abaad:preflight';

    protected $description = 'فحص جاهزية النظام للإطلاق: الإعدادات والأمان والأصول والبيانات';

    private array $fail = [];

    private array $warn = [];

    public function handle(): int
    {
        $this->newLine();
        $this->line('  <options=bold>فحص ما قبل الإطلاق — أبعاد</>');
        $this->newLine();

        $this->section('البيئة والإعدادات');
        $this->check(
            'APP_ENV = production',
            app()->environment('production'),
            'القيمة الحالية: '.app()->environment().' — اضبط APP_ENV=production في .env'
        );
        $this->check(
            'APP_DEBUG مُطفأ',
            ! config('app.debug'),
            'التصحيح مفتوح: أي خطأ يعرض مسارات الملفات وقيم .env للزائر. اضبط APP_DEBUG=false'
        );
        /*
         * ‏‏ومستوى السجلّ — تنبيهٌ لا مانع.
         *
         * على الإنتاج `LOG_LEVEL=error`، فلا يُكتب ما دون الأخطاء. وقيمتُه في .env.example هي debug:
         * خادمٌ يُبنى منه يكتب كلَّ تحذيرٍ وإشعار على قرصٍ يقرؤه حسابُ الخادم. فيُقال في سجلّ النشر.
         */
        $channels = config('logging.default') === 'stack'
            ? (array) config('logging.channels.stack.channels')
            : [(string) config('logging.default')];
        $chatty = collect($channels)
            ->first(fn ($c) => in_array(strtolower((string) config("logging.channels.{$c}.level")), ['debug', 'info'], true));
        $this->check(
            'سجلّ النظام لا يكتب التفاصيل (مستواه ليس debug ولا info)',
            $chatty === null,
            'مستوى السجلّ «'.config("logging.channels.{$chatty}.level").'» في قناة '.$chatty
                .': يُكتب ما دون الأخطاء على قرص الخادم. أعِد LOG_LEVEL=error ثمّ config:cache',
            warnOnly: true
        );
        $this->check('APP_KEY مضبوط', ! empty(config('app.key')), 'شغّل: php artisan key:generate');
        $this->check(
            'APP_URL نطاق حقيقي بـhttps',
            str_starts_with((string) config('app.url'), 'https://') && ! str_contains((string) config('app.url'), 'localhost'),
            'القيمة الحالية: '.config('app.url').' — الروابط في الفواتير والبريد تُبنى منها'
        );
        $this->check(
            'كوكي الجلسة محصور بـhttps',
            (bool) config('session.secure'),
            'اضبط SESSION_SECURE_COOKIE=true وإلا انتقلت الجلسة على http مكشوفة',
            warnOnly: ! str_starts_with((string) config('app.url'), 'https://')
        );

        $this->section('الأبواب المفتوحة');
        $this->check(
            'الدخول التجريبي غير مسجَّل',
            ! Route::has('demo.login'),
            'مسار /demo-login يمنح جلسة مدير منصة بلا كلمة مرور — يجب ألّا يوجد في الإنتاج'
        );
        /*
         * صار مانعًا لا تنبيهًا.
         *
         * كان `log` يعني أن التنبيهات والتقارير لا تصل — مزعج ولا يُوقف أحدًا.
         * ثم صارت استعادة كلمة المرور تمرّ من هنا: فمع `log` يقول النظام
         * للتاجر «أرسلنا الرابط» ولا يُرسل شيئًا، ولا باب له غير هذا.
         */
        // نفس الحكم الذي تقرؤه شاشة الدخول ومسار الاستعادة — مصدرٌ واحد،
        // فلا يتخلّف موضعٌ يوم يُضبط SMTP. ويشمل smtp بلا مضيف، وهي حالةٌ
        // كان الفحص القديم يمرّرها ثم تفشل عند المستخدم لا عند من ضبطها
        /*
         * ‏‏ثمّ صار تنبيهًا للبريد المطفأ عمدًا، ومانعًا للمُرسِل الناقص وحده (#303).
         *
         * «يقول النظام أرسلنا ولا يُرسل» كان صادقًا يومَ كُتب. ثمّ صارت الشاشاتُ كلُّها تسأل
         * `Mailer::configured()`: «نسيت كلمة المرور» تختفي من شاشة الدخول، ومسارُها يردّ 404،
         * وفوق مفاتيح الإشعارات تنبيهٌ بأنّ البريد لا يصل. فبقي ✗ في سجلّ كلّ نشرٍ يصف عطلًا لم
         * يعد موجودًا — حتى يتعوّد قارئُه تخطّيه، فيمرّ معه مانعٌ صادقٌ يومًا.
         *
         * فالبريدُ المطفأ (`log`) قرارٌ مقصود يُقال باسمه، تنبيهًا كتسويات Paymob الموقوفة.
         * أمّا smtp بلا مضيف أو Resend بلا مفتاح فمحاولةُ ربطٍ لم تكتمل: تبقى مانعًا.
         */
        $this->check(
            Mailer::off()
                ? 'البريد غير مفعّل بقرارٍ مقصود، لا بعطل: لا يُرسَل بريد، ولا يَعِد النظام بإرساله'
                : 'البريد يصل فعلًا (لا سجلّ ولا مُرسِل صامت)',
            Mailer::configured(),
            Mailer::off()
                ? 'البريد غير مفعّل بقرارٍ مقصود (MAIL_MAILER='.config('mail.default').')، وليس عطلًا يُصلَح:'
                    .' لا تصل تنبيهات البريد ولا ملخّصاته، و«نسيت كلمة المرور» مخفيّة ومسارها يرفض،'
                    .' وفوق مفاتيح الإشعارات تنبيهٌ بأنّ البريد لا يصل. وإشعارات واتساب لا تمرّ بالبريد.'
                    .' للربط يومًا بقرارٍ جديد: docs/EMAIL_DELIVERY_STUDY.md'
                : 'مُرسِل البريد ('.config('mail.default').') مضبوطٌ ناقصًا — لا مضيف أو لا مفتاح، فيفشل الإرسال عند'
                    .' المستخدم: يقول «أرسلنا» ولا يصل شيء. أكمل ضبطه أو أعِد MAIL_MAILER=log',
            warnOnly: Mailer::off()
        );

        /*
         * ‏‏ونصوصُ البريد خارجَ السجلّ، مهما كان مستواه.
         *
         * المُرسِل `log` يكتب الرسالةَ كاملةً بمستوى debug: ملخّصُ اليوم بمبيعاته، والطلبُ الجديد
         * بعميله. ولا يحجبها اليوم إلّا `LOG_LEVEL=error` — سطرٌ في .env، وقيمتُه في .env.example
         * هي debug. فعلى الإنتاج تذهب إلى قناة `null` (config/mail.php)، ويُقال هنا إن رجعت.
         */
        $this->check(
            'لا تُكتب رسائل البريد في سجلّ النظام',
            config('mail.default') !== 'log' || config('mail.mailers.log.channel') === 'null',
            'المُرسِل log يكتب نصوص الرسائل في السجلّ (القناة: '.(config('mail.mailers.log.channel') ?? config('logging.default')).')'
                .' — احذف MAIL_LOG_CHANNEL من .env، فالافتراضيّ على الإنتاج null، ثمّ config:cache',
            warnOnly: true
        );

        $this->section('الحسابات');
        $weak = User::whereIn('role', ['super_admin', 'admin'])->get()
            ->filter(fn ($u) => Hash::check('password', $u->password) || Hash::check('test1234', $u->password))
            ->pluck('email');
        $this->check(
            'لا حساب إداري بكلمة مرور افتراضية',
            $weak->isEmpty(),
            'حسابات بكلمة مرور معروفة: '.$weak->implode('، ')
        );
        $this->check(
            'يوجد مدير منصة واحد على الأقل',
            User::where('role', 'super_admin')->exists(),
            'لا يمكن الدخول إلى لوحة المنصة — أنشئ حسابًا عبر البذرة أو tinker'
        );

        /*
         * القاعدة تُفرض عند الكتابة لا عند الدخول، فحسابٌ أُنشئ قبلها يبقى
         * عاملًا — ولو مُنع الدخول لأُغلقت اللوحة في وجه صاحبها لحظة النشر.
         * فيُبلَّغ عنه هنا: يُرى ولا يُطرد.
         */
        $outside = User::where('role', 'super_admin')->pluck('email')
            ->reject(fn ($e) => PlatformEmailDomain::matches($e));
        $this->check(
            'بريد مدراء المنصة على نطاق '.PlatformEmailDomain::DOMAIN,
            $outside->isEmpty(),
            'حسابات مدير منصة على بريد خارجي: '.$outside->implode('، ')
                .' — مفتاح المنصّة كلّها معلَّقٌ على حسابٍ لا تملكه',
            // تنبيه لا مانع: قرارٌ يخصّ المالك، ولا يُوقف نشرةً بسببه
            warnOnly: true
        );

        $this->section('البيانات');
        /*
         * بالعلامة لا بالبريد.
         *
         * كان يُعرَف ببريد مالكه، وهو نصٌّ يُبدَّل من شاشة الإعدادات — فمتى
         * بُدِّل صار المتجر التجريبيّ خفيًّا عن هذا الفحص وبقي في الإنتاج.
         *
         * وتنبيهٌ لا مانع: المتجر التجريبيّ صار معزولًا بعلامته — خارج
         * الإحصاءات وقوائم التجّار — فوجودُه لا يُفسد شيئًا. لكنّه يبقى
         * حسابًا يُدخَل إليه بكلمة مرورٍ معروفة، وذاك يُقال لا يُسكَت عنه.
         */
        $demos = Business::demo()->pluck('name', 'id');
        $this->check(
            'لا متجر تجريبي في القاعدة',
            $demos->isEmpty(),
            'متاجر تجريبيّة قائمة: '.$demos->map(fn ($n, $id) => "{$n} (#{$id})")->join('، ')
                .' — تُحذف من: لوحة المنصّة ‹ الديمو',
            warnOnly: true
        );

        $this->section('الأصول والذاكرة المؤقتة');
        $manifest = public_path('build/manifest.json');
        $this->check('أصول الواجهة مبنيّة', file_exists($manifest), 'شغّل: npm ci && npm run build');
        $this->check(
            'رابط التخزين العام موجود',
            file_exists(public_path('storage')),
            'شغّل: php artisan storage:link — بدونه لا تظهر الشعارات وصور المنتجات'
        );
        $this->check(
            'الإعدادات مُخزَّنة مؤقتًا',
            file_exists(base_path('bootstrap/cache/config.php')),
            'شغّل: php artisan config:cache route:cache view:cache',
            warnOnly: true
        );

        $this->section('المهام المجدولة');

        /*
         * كان هذا تحذيرًا ثابتًا يُطبع دائمًا: «المجدول لا يعمل من نفسه».
         *
         * وعلى خادم الإنتاج كان المجدول يعمل فعلًا من /etc/cron.d/abaad —
         * فيقرأ الناظر تحذيرًا كاذبًا كل مرّة حتى يتعوّد تخطّيه، ويمرّ معه
         * الصادقُ يومًا. فيُبحث عن السطر حيث يُكتب عادةً بدل افتراض غيابه.
         */
        $hook = $this->schedulerHook();
        if ($hook !== null) {
            $this->check('المجدول موصولٌ بـcron', true, '');
        } else {
            $this->warn2(
                'لم أجد سطر المجدول في cron — تأكّد منه بنفسك:',
                '* * * * * cd '.base_path().' && php artisan schedule:run >> /dev/null 2>&1'
            );
        }

        /*
         * الجدولة لا تُثبت أن شيئًا جرى.
         *
         * `backup:run` مجدولٌ يوميًا منذ شهور، ولم يكن في النظام ما يقول إن
         * cron يعمل أصلًا. فيبقى السطر في routes/console.php شاهدَ نيّةٍ لا
         * شاهدَ نسخة — ولا يُكتشف الفرق إلا يوم تُطلب النسخة.
         */
        /*
         * الطابور بلا عامل هو صمتٌ آخر.
         *
         * إشعار «طلب جديد» صار يُوضع في الطابور كي لا ينتظره الكاشير — وهذا
         * يعني أن لا شيء يُرسَل إن لم يكن هناك عاملٌ يسحب. فيتحوّل بطءٌ ظاهر
         * إلى غيابٍ صامت، وهو أسوأ.
         */
        if (config('queue.default') === 'database') {
            $stuck = DB::table('jobs')
                ->where('created_at', '<', now()->subMinutes(15)->timestamp)->count();
            $this->check(
                'لا مهام عالقة في الطابور',
                $stuck === 0,
                $stuck.' مهمة عالقة منذ أكثر من ربع ساعة — شغّل عاملًا دائمًا: php artisan queue:work (عبر supervisor أو systemd)',
            );

            /*
             * وجود العامل يُفحص وحده، لا يُستنتج من خلوّ الطابور.
             *
             * كان الفحص السابق يمرّ ✓ على خادمٍ لا عامل فيه إطلاقًا — لا
             * systemd ولا supervisor — لأن الطابور فارغ. وطابورٌ فارغ ليس
             * دليلًا على أن أحدًا يسحب منه، بل على أن شيئًا لم يُصفَّ بعد:
             * أوّل مهمةٍ تُصفّ تبقى إلى الأبد، والإشعار الذي وُضع في الطابور
             * كي لا ينتظره الكاشير لا يصل أحدًا.
             *
             * وطمأنينةٌ كاذبة أسوأ من تحذيرٍ كاذب: الثاني يُزعج، والأول يُنيم.
             */
            $worker = $this->queueWorkerRunning();
            if ($worker === false) {
                $this->check(
                    'عاملٌ دائم يسحب من الطابور',
                    false,
                    'لا عامل يعمل على هذا الخادم — أي مهمة تُصفّ ستبقى بلا تنفيذ. '
                    .'شغّله دائمًا عبر systemd أو supervisor: php artisan queue:work --sleep=3 --tries=3',
                );
            } elseif ($worker === null) {
                $this->warn2(
                    'تعذّر التحقّق من عامل الطابور (لا تنفيذ أوامر) — تأكّد بنفسك:',
                    'pgrep -fa "artisan queue:work"',
                );
            } else {
                $this->check('عاملٌ دائم يسحب من الطابور', true, '');
            }

            $failed = DB::table('failed_jobs')->count();
            $this->check(
                'لا مهام فاشلة في الطابور',
                $failed === 0,
                $failed.' مهمة فاشلة — راجعها: php artisan queue:failed',
                warnOnly: true,
            );
        }

        /*
         * رسائلُ واتساب التي لم تصل — عبر المنصّة كلِّها.
         *
         * وهذا عطبٌ يُصيب كلَّ تاجرٍ دفعةً واحدة حين يكون سببُه عندنا: تطبيقٌ
         * محجوب، أو رمزٌ انتهى. وكان يُكتب `failed` في جدولٍ لا يقرؤه أحد،
         * فلا يُعرف حتّى يشكو أوّلُ تاجرٍ أنّ زبونه لم يصله شيء.
         */
        $wa = WhatsAppHealth::platform();
        if ($wa['failed'] > 0) {
            $this->check(
                'رسائل واتساب تصل',
                false,
                $wa['failed'].' رسالة لم تصل في آخر يوم ('.$wa['shops'].' متجرًا'
                .($wa['ours'] > 0 ? '، منها '.$wa['ours'].' سببُها عندنا' : '').') — '
                .Str::limit((string) ($wa['last_error'] ?? ''), 100),
                warnOnly: true,
            );
        }

        $stamp = $this->lastBackup();
        $this->check(
            'نسخة احتياطية خلال آخر ٤٨ ساعة',
            $stamp !== null && $stamp['fresh'] && empty($stamp['failed']),
            $stamp === null
                ? 'لم تُنشأ أي نسخة احتياطية قط — تأكّد من cron، وشغّل الآن: php artisan backup:run'
                : (! $stamp['fresh']
                    ? 'آخر نسخة: '.$stamp['at'].' — المجدول متوقّف على الأرجح'
                    : 'آخر تشغيل فشل في '.count($stamp['failed']).' متجرًا — شغّل: php artisan backup:run'),
        );

        /*
         * ═══ النسخةُ على القرص الذي تحميه منه ═══
         *
         * فحصُ «٤٨ ساعة» فوق يسأل: أعملَ المجدولُ؟ ولا يسأل: **أين النسخة؟**
         * وكلُّها اليوم في `storage/app/private` — على القرص نفسِه الذي تعيش
         * عليه القاعدة. فعطبُ قرصٍ واحد يأخذ الأصلَ ونسختَه معًا.
         *
         * وتنبيهٌ لا مانع: النسخُ المحلّيّ يعمل، والقرصُ البعيد قرارُ مشغّلٍ
         * له كلفة. لكنّه يُقال في كلّ تشغيل — ولا يُترك ليُكتشف يوم العطب.
         */
        $remote = ArchivePolicy::backupRemoteEnabled();
        $this->check(
            'نسخة احتياطية على قرصٍ بعيد',
            $remote,
            'REMOTE DISASTER BACKUP NOT CONFIGURED — كل النسخ على قرص الخادم نفسه.'
                .' عرِّف قرصًا في config/filesystems.php ثم اكتب اسمه في:'
                .' لوحة المنصّة ‹ الإعدادات ‹ أرشفة البيانات',
            warnOnly: true,
        );

        /*
         * وحالُ الأرشيف الشهريّ — يقرؤه مديرُ المنصّة ولا يفتح بيانات متجر.
         *
         * أعدادٌ وحدها: كم جاهزًا، وكم سقط، وكم مساحةً يشغل. ولا اسمَ متجرٍ
         * ولا مسارَ ملفّ — تلك بيانات التاجر، وشاشةُ الإطلاق لا تحتاجها.
         */
        if (Schema::hasTable('business_archives')) {
            $failed = BusinessArchive::where('status', BusinessArchive::FAILED)->count();
            $ready = BusinessArchive::where('status', BusinessArchive::READY)->count();
            $bytes = (int) BusinessArchive::where('status', BusinessArchive::READY)->sum('file_size');

            $this->line('  <fg=gray>الأرشيف الشهري: '.$ready.' جاهز · '
                .$failed.' فاشل · '.round($bytes / 1048576, 1).' ميجابايت</>');

            $this->check(
                'لا أرشيف شهري فاشل',
                $failed === 0,
                $failed.' أرشيفًا فشل إنشاؤه — راجع سببَ كلٍّ في شاشة المتجر',
                warnOnly: true,
            );
        }

        /*
         * وحالُ تسجيل تسويات Paymob — يُقرأ من الإعداد المخزَّن الذي يقرؤه الموقع.
         *
         * `deploy.sh` يشغّل هذا الفحص بعد `config:cache` وإعادة تحميل php-fpm،
         * فالسطرُ في سجلّ كلّ نشر يقول ما يعمل فعلًا: موقوفٌ أم مفتوح. وتنبيهٌ
         * لا مانع — الإيقافُ قرارٌ مقصود، والبيعُ والدفعُ يمضيان معه.
         */
        $this->check(
            'تسجيل تسويات Paymob مفتوح',
            ! PaymobSettlements::paused(),
            'تسجيل تسويات Paymob موقوف (PAYMOB_SETTLEMENTS_PAUSED=true): التجّار يرون التنبيه ولا يُسجَّل تحويل؛ البيعُ والدفعُ وإشعاراتُ Paymob تمضي.'
                .' للفتح: false في .env ثمّ config:cache وإعادة تحميل php-fpm',
            warnOnly: true,
        );

        /* ------------------------------- الخلاصة ------------------------------- */
        $this->newLine();
        if ($this->fail) {
            $this->line('  <fg=red;options=bold>✗ غير جاهز — '.count($this->fail).' مانع:</>');
            foreach ($this->fail as $f) {
                $this->line('    • '.$f);
            }
        } else {
            $this->line('  <fg=green;options=bold>✓ جاهز للإطلاق</>');
        }
        if ($this->warn) {
            $this->newLine();
            $this->line('  <fg=yellow>تنبيهات ('.count($this->warn).') — لا تمنع الإطلاق:</>');
            foreach ($this->warn as $w) {
                $this->line('    • '.$w);
            }
        }
        $this->newLine();

        return $this->fail ? self::FAILURE : self::SUCCESS;
    }

    /** بصمة آخر نسخة احتياطية — يكتبها backup:run */
    private function lastBackup(): ?array
    {
        $disk = Storage::disk('local');

        if (! $disk->exists(BackupRun::STAMP)) {
            return null;
        }

        $data = json_decode((string) $disk->get(BackupRun::STAMP), true);
        $at = $data['finished_at'] ?? null;

        if (! is_array($data) || ! $at) {
            return null;
        }

        return [
            'at' => Carbon::parse($at)->diffForHumans(),
            // ٤٨ لا ٢٤: تشغيلٌ واحد يتأخّر أو يفوت لا يستحق منعَ إطلاق
            'fresh' => Carbon::parse($at)->gt(now()->subHours(48)),
            'failed' => $data['failed'] ?? [],
        ];
    }

    /**
     * أين كُتب سطر المجدول — أو null إن لم يُوجد.
     *
     * ثلاثة مواضع لا موضعٌ واحد: `crontab -l` يقرأ جدول المستخدم الحالي
     * وحده، والمجدول يُكتب عادةً في /etc/cron.d باسم المشروع ليعمل بمستخدم
     * الخادم (www-data). فحصٌ يقرأ الأول وحده يُبلّغ عن غيابٍ لا وجود له.
     */
    private function schedulerHook(): ?string
    {
        // الملفات تُقرأ بلا تنفيذ أي أمر — تعمل حتى لو مُنع shell_exec
        foreach (array_merge(['/etc/crontab'], glob('/etc/cron.d/*') ?: []) as $file) {
            if (is_readable($file) && str_contains((string) @file_get_contents($file), 'schedule:run')) {
                return $file;
            }
        }

        foreach (['crontab -l 2>/dev/null', 'systemctl list-timers --all --no-pager 2>/dev/null'] as $cmd) {
            $out = $this->shell($cmd);
            if ($out !== null && str_contains($out, 'schedule')) {
                return $cmd;
            }
        }

        return null;
    }

    /**
     * هل يعمل عاملُ طابورٍ الآن؟ null = تعذّر الفحص، فلا يُدَّعى نفيٌ ولا إثبات.
     *
     * والعدّ بـwc لا قراءة مخرج pgrep مباشرةً: shell_exec يعيد null عند
     * غياب المخرج كما يعيدها عند الفشل، فـ«لا عامل» — وهي الحالة التي كُتب
     * هذا الفحص لأجلها — كانت ستُقرأ «تعذّر الفحص» وتمرّ. وwc يطبع رقمًا
     * دائمًا، فيفترق الصمتان.
     *
     * و[a]rtisan لا artisan: النمط يبحث في أسطر أوامر العمليات، وسطرُ الأمر
     * الذي يبحث يحمل النمط نفسه — فيلتقط pgrep نفسه ويعدّ واحدًا ويُقرأ
     * «يوجد عامل» على خادمٍ لا عامل فيه. القوس يكسر المطابقة الذاتية دون أن
     * يغيّر ما يُطابَق: «[a]rtisan» في سطر البحث ليس «artisan».
     *
     * وقعتُ فيها فعلًا في أول نسخةٍ من هذا الفحص، وهي نفس الطمأنينة الكاذبة
     * التي كُتب لإزالتها.
     */
    private function queueWorkerRunning(): ?bool
    {
        $out = $this->shell('pgrep -f "[a]rtisan queue:(work|listen)" 2>/dev/null | wc -l');

        return $out === null || trim($out) === '' ? null : ((int) trim($out)) > 0;
    }

    /** تنفيذ أمر قراءةٍ — null إن كان shell_exec ممنوعًا في هذه البيئة */
    private function shell(string $cmd): ?string
    {
        $disabled = array_map('trim', explode(',', (string) ini_get('disable_functions')));

        if (! function_exists('shell_exec') || in_array('shell_exec', $disabled, true)) {
            return null;
        }

        return @shell_exec($cmd);
    }

    private function section(string $title): void
    {
        $this->line("  <options=bold>{$title}</>");
    }

    private function check(string $label, bool $ok, string $fix, bool $warnOnly = false): void
    {
        if ($ok) {
            $this->line("    <fg=green>✓</> {$label}");

            return;
        }

        if ($warnOnly) {
            $this->line("    <fg=yellow>!</> {$label}");
            $this->warn[] = $fix;

            return;
        }

        $this->line("    <fg=red>✗</> {$label}");
        $this->fail[] = $fix;
    }

    private function warn2(string $label, string $detail): void
    {
        $this->line("    <fg=yellow>!</> {$label}");
        $this->line("      <fg=gray>{$detail}</>");
    }
}
