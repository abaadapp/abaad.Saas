<?php

namespace App\Providers;

use App\Events\OrderStatusChanged;
use App\Http\Middleware\StartSessionKeepingLinksOut;
use App\Listeners\SendWhatsAppOnOrderStatus;
use App\Models\Order;
use App\Models\User;
use App\Observers\OrderObserver;
use App\Support\DeployHold;
use App\Support\LiveStamp;
use App\Support\MarketingSettings;
use App\Support\MigrationLockTimeout;
use App\Support\PlatformConfig;
use App\Support\ProductionGuard;
use App\Support\Session\MergingDatabaseSessionHandler;
use App\Support\Session\OwnerCheckedDatabaseSessionHandler;
use App\Support\TillTicket;
use App\Support\Website\Domain\CustomDomainProvider;
use App\Support\Website\Domain\ManualDnsProvider;
use Carbon\Carbon;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\Logout;
use Illuminate\Contracts\Cache\Factory as CacheFactory;
use Illuminate\Queue\Events\JobProcessing;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Session\SessionManager;
use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\ServiceProvider;
use Inertia\Inertia;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        /*
         * مزوّدُ نطاقات التجّار — واحدٌ اليوم وقد يُبدَّل غدًا.
         *
         * والربطُ هنا لا في مكان الاستعمال: يوم يُتعاقَد مع مزوّدٍ يتولّى
         * الشهادات، يُبدَّل هذا السطرُ وحده — ولا تُفتح شاشةٌ ولا نموذج.
         */
        $this->app->bind(
            CustomDomainProvider::class,
            ManualDnsProvider::class,
        );

        // الجلسةُ نفسُها، ولا يُكتب فيها عنوانُ صفحةٍ رمزُها في مسارها — مزوّدُ Laravel يسجّلها قبل مزوّدنا فيُستبدل هنا
        $this->app->singleton(StartSession::class, fn ($app) => new StartSessionKeepingLinksOut(
            $app->make(SessionManager::class), fn () => $app->make(CacheFactory::class),
        ));
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        /*
         * ختمُ التغيّر — كلُّ كتابةٍ تحرّك ختمَ متجر صاحبها، فتعرف الصفحاتُ المفتوحة
         * أنّ عليها إعادةَ الحساب (`LiveStamp`، `useLiveRefresh`). يُكتب مرّةً عند
         * انتهاء الطلب أو الأمر، وبعد كلّ مهمّةٍ في الطابور.
         */
        DB::listen(fn ($query) => LiveStamp::observe($query));
        $this->app->terminating(fn () => LiveStamp::flush());
        Queue::after(fn () => LiveStamp::flush());
        Queue::failing(fn () => LiveStamp::flush());

        // إتاحة استخدام <x-layouts.xxx> للتخطيطات الموجودة في resources/views/layouts
        Blade::anonymousComponentPath(resource_path('views/layouts'), 'layouts');

        // إعدادات المنصة تُطبَّق على النظام — لا تُحفظ وتُنسى (انظر PlatformConfig)
        PlatformConfig::apply();

        /*
         * جلسةٌ أُلغيت لا يُعيدها طلبٌ كان جاريًا لحظةَ إلغائها (`OwnerCheckedDatabaseSessionHandler`).
         * والاسمُ يبقى `database`: منه يعرف `UserSessions` و`AccountRecoveryController` أنّ للجلسات جدولًا يُحذف منه.
         * و`session.merge` (مطفأٌ افتراضيًّا) يضيف إليه الدمجَ بدل الاستبدال (`MergingDatabaseSessionHandler`).
         */
        $this->callAfterResolving('session', fn ($sessions) => $sessions->extend('database', function ($app) {
            $handler = $app['config']->get('session.merge') ? MergingDatabaseSessionHandler::class : OwnerCheckedDatabaseSessionHandler::class;

            return new $handler(
                $app['db']->connection($app['config']->get('session.connection')),
                $app['config']->get('session.table'),
                $app['config']->get('session.lifetime'),
                $app,
            );
        }));

        /*
         * وذاكرةُ الإعدادات تموت مع الطلب — وعاملُ الطابور لا طلبَ له.
         *
         * `MarketingSettings::group` تحفظ ما قرأت لتُجيب مرّةً بدل سبعَ عشرةَ
         * مرّةً في صفحةٍ واحدة، وتُبطَل عند كلّ كتابةٍ في هذه العمليّة
         * (`Setting::booted`). وتحت php-fpm تموت الذاكرةُ بنهاية كلّ طلب،
         * فلا يبقى إلّا العامل: يعيش ساعات، ويُبدّل تاجرٌ إعداداته من
         * المتصفّح، فيبقى العاملُ يقرأ ما كان.
         *
         * وهي القاعدةُ المكتوبة فوق `Demo::$baseCur` نفسُها — ذاكرةٌ لا
         * تُعرف حدودُها تُخدِّم متجرًا بإعدادات غيره.
         */
        Event::listen(
            JobProcessing::class,
            fn () => MarketingSettings::forget(),
        );

        /*
         * من يسمع تغيّر حالة الطلب.
         *
         * المراقب على النموذج لا على المتحكّمات: ثلاثة مواضع تكتب الحالة
         * اليوم، ورابعٌ يُضاف غدًا فينساه من يكتبه — والمراقب يسمع الكتابة
         * نفسها فلا يفوته موضع.
         */
        Order::observe(OrderObserver::class);

        Event::listen(
            OrderStatusChanged::class,
            SendWhatsAppOnOrderStatus::class,
        );

        /*
         * كلُّ دخولٍ يمسح سجلَّ المتصفّح — من أيّ بابٍ جاء.
         *
         * Inertia تحفظ خصائصَ كلّ صفحةٍ في سجلّ المتصفّح (مشفَّرةً، انظر
         * `config/inertia.php`)، و«رجوع» يعرضها بلا سؤال الخادم. فمن دخل
         * بعد غيره على الجهاز نفسِه يرى شاشاتِ من قبله إن بقي مفتاحُ السجلّ.
         *
         * وللدخول خمسةُ أبواب اليوم (النموذج، والديمو، والتسجيل، ودخولُ مدير
         * المنصّة إلى متجرٍ وعودتُه). والحدثُ يسمعها كلَّها — وسادسٌ يُضاف
         * غدًا لا يفوته.
         */
        Event::listen(
            Login::class,
            fn () => Inertia::clearHistory(),
        );

        // هجرةٌ تبدأ قد تغيّر الأعمدة: ما حُفظ عنها في ذاكرة العمليّة يُنسى (`PlatformDocumentTemplate::forgetSchema`)
        Event::listen(
            \Illuminate\Database\Events\MigrationsStarted::class,
            fn () => \App\Models\PlatformDocumentTemplate::forgetSchema(),
        );

        // ‏وفي الإنتاج لا يُبذر ولا يُفرَّغ: `db:seed` و`db:wipe` و`migrate:fresh` وأخواتها ممنوعة — انظر `ProductionGuard`
        ProductionGuard::register();

        /*
         * ‏تذكرةُ الصندوق تُلغى مع صاحبها — من أيّ بابٍ كُتب ذلك (`TillTicket`).
         *
         * الخروجُ وقفلُ الشاشة يُلغيان تذكرةَ تلك الجلسة. والتعطيلُ وكلمةُ المرور
         * والدورُ والصلاحيّاتُ تُلغي تذكراتِه كلَّها: ما باعه قبلها يبقى باسمه،
         * وما يُتمّ بعدها بتذكرته لا يُشهد له. والمراقبُ على النموذج لا على
         * المتحكّمات: بابٌ خامسٌ يُضاف غدًا لا يفوته.
         */
        Event::listen(
            Logout::class,
            fn () => TillTicket::revokeSession('logout'),
        );
        User::updated(fn (User $user) => TillTicket::onUserUpdated($user));

        // كلُّ هجرةٍ تنتظر قفلَها مهلةً قصيرةً لا بلا حدّ — انظر `MigrationLockTimeout`
        MigrationLockTimeout::register();

        // والمهامُّ المجدولة تنتظر ما دام النشرُ يبدّل الكود — انظر `DeployHold`
        DeployHold::register();

        // لغة افتراضية لـ Carbon قبل معالجة الطلب (الأوامر المجدولة مثلًا).
        // داخل الطلب يعيد SetLocale ضبطها على لغة المستخدم، وإلا بقيت التواريخ
        // النسبية («منذ 19 دقيقة») عربية حتى في الواجهة الإنجليزية.
        Carbon::setLocale('ar');
        setlocale(LC_TIME, 'ar_OM.UTF-8', 'ar_SA.UTF-8', 'ar');
    }
}
