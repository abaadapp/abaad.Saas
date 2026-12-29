<?php

use App\Support\EcommerceOffer;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * مديرُ المنصّة يبيع بالقطاع، ويسعّر كلَّ دورةٍ وحدَها، ويدير التطبيقات التكامليّة قسمًا.
 *
 * ═══ up — إضافةٌ لا تعديل ═══
 *
 *   - `plans`: سعرُ نصف السنة (فارغٌ = ستّةُ أشهرٍ بسعر الشهر كما كان)، و`for_new_subscriptions` (تُعرض
 *     للاشتراك الجديد — وإطفاؤها لا يمسّ مشتركًا)، و`for_combined` (تُعرض لمن اختار أكثر من قطاع).
 *   - `plan_policy_prices` و`subscription_addons`: سعرُ نصف السنة بالقاعدة نفسها.
 *   - `subscription_addons`: نوعُها (إضافةٌ أو تطبيقٌ تكامليّ)، وحالةُ التطبيق، ورسومُ تأسيسه، وشروطُه.
 *   - `subscription_addon_sectors`: القطاعاتُ التي تُباع فيها — وبلا صفٍّ = كلُّها.
 *   - `business_sectors`: قطاعاتُ الشركة الأخرى غيرُ قطاعها الأوّل (`businesses.sector_id`).
 *   - `plan_price_locks`: سعرُ المشترك القائم حين يتغيّر سعرُ باقته للجديد (`PricingPolicy::lockSubscribers`).
 *   - `signup_requests`: مصدرُ الطلب، والشركةُ القائمة التي يرقّيها (`converts_business_id`).
 *
 * ثمّ — إن كانت الباقةُ الأساسيّة موجودة — قطاعُ التجارة الإلكترونيّة وباقتُه وتطبيقان في الكتالوج
 * **غيرُ معروضين للبيع** (`EcommerceOffer::provision`).
 *
 * لا يُكتب في `businesses` ولا `subscriptions` ولا `invoices` ولا `subscription_agreements` حرف: لا
 * مشتركَ يتغيّر سعرُه ولا استحقاقُه.
 *
 * ═══ down ═══
 *
 * يُسقط الأعمدةَ والجداول — ويمتنع إن كان عليها عمل: شركةٌ في قطاع التجارة الإلكترونيّة، أو سعرٌ مقفلٌ
 * لمشترك، أو طلبٌ رقّى شركةً. عندها يُرجَع الكودُ وحدَه، والأعمدةُ الزائدة لا تضرّ الكودَ السابق.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('plans', function (Blueprint $table) {
            $table->decimal('semiannual_price', 10, 3)->nullable();
            $table->boolean('for_new_subscriptions')->default(true);
            $table->boolean('for_combined')->default(false);
        });

        Schema::table('plan_policy_prices', function (Blueprint $table) {
            $table->decimal('semiannual_price', 10, 3)->nullable();
        });

        Schema::table('subscription_addons', function (Blueprint $table) {
            $table->decimal('semiannual_price', 10, 3)->nullable();
            $table->decimal('setup_fee', 10, 3)->nullable();
            // addon | integration — القسمُ الذي تُدار منه (`Addons\Catalog::KINDS`)
            $table->string('kind', 12)->default('addon')->index();
            // available | paused | coming_soon — `Addons\IntegrationApps`
            $table->string('app_status', 12)->default('available');
            $table->text('activation_terms')->nullable();
            $table->text('renewal_terms')->nullable();
        });

        Schema::create('subscription_addon_sectors', function (Blueprint $table) {
            $table->id();
            $table->foreignId('subscription_addon_id')->constrained('subscription_addons')->cascadeOnDelete();
            $table->foreignId('sector_id')->index()->constrained('sectors')->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['subscription_addon_id', 'sector_id'], 'addon_sector_unique');
        });

        Schema::create('business_sectors', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('sector_id')->index()->constrained('sectors')->restrictOnDelete();
            $table->timestamps();
            $table->unique(['business_id', 'sector_id']);
        });

        Schema::create('plan_price_locks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('plan_id')->index()->constrained('plans')->cascadeOnDelete();
            $table->decimal('monthly_price', 10, 3);
            $table->decimal('semiannual_price', 10, 3)->nullable();
            $table->decimal('yearly_price', 10, 3);
            $table->timestamps();
            $table->unique(['business_id', 'plan_id']);
        });

        Schema::table('signup_requests', function (Blueprint $table) {
            // platform | crm | conversion — كيف بدأ الطلب
            $table->string('source', 12)->default('platform');
            // الشركةُ القائمة التي يرقّيها هذا الطلب — لا شركةَ تُنشأ منه
            $table->foreignId('converts_business_id')->nullable()->index()->constrained('businesses')->nullOnDelete();
        });

        // ما كان في الكتالوج تطبيقًا تكامليًّا يُدار من قسمه — الاسمُ والسعرُ والباقاتُ كما كتبها المدير
        DB::table('subscription_addons')
            ->where(fn ($q) => $q->whereIn('capability', ['whatsapp_business_app', 'whatsapp_api', 'instagram', 'whatsapp_own_number'])
                ->orWhere('code', 'api_integrations'))
            ->update(['kind' => 'integration']);

        EcommerceOffer::provision();
    }

    public function down(): void
    {
        $used = DB::table('plan_price_locks')->exists()
            || DB::table('business_sectors')->exists()
            || DB::table('signup_requests')->whereNotNull('converts_business_id')->exists()
            || DB::table('businesses')->whereIn('sector_id', DB::table('sectors')->where('code', EcommerceOffer::SECTOR)->select('id'))->exists();

        if ($used) {
            throw new RuntimeException('قطاعاتٌ أو أسعارٌ مقفلةٌ أو ترقياتٌ على هذه الجداول — لا تُسقط. أرجِع الكود وحده.');
        }

        EcommerceOffer::withdraw();

        Schema::table('signup_requests', function (Blueprint $table) {
            $table->dropForeign(['converts_business_id']);
            $table->dropIndex(['converts_business_id']);
            $table->dropColumn(['converts_business_id', 'source']);
        });
        Schema::dropIfExists('plan_price_locks');
        Schema::dropIfExists('business_sectors');
        Schema::dropIfExists('subscription_addon_sectors');
        Schema::table('subscription_addons', function (Blueprint $table) {
            $table->dropIndex(['kind']);
            $table->dropColumn(['semiannual_price', 'setup_fee', 'kind', 'app_status', 'activation_terms', 'renewal_terms']);
        });
        Schema::table('plan_policy_prices', fn (Blueprint $table) => $table->dropColumn('semiannual_price'));
        Schema::table('plans', fn (Blueprint $table) => $table->dropColumn(['semiannual_price', 'for_new_subscriptions', 'for_combined']));
    }
};
