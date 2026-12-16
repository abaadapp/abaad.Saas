<?php

namespace Tests\Feature;

use App\Models\BusinessAddon;
use App\Models\SubscriptionAddon;
use App\Models\SubscriptionAgreement;
use App\Support\Addons\AddonOrders;
use App\Support\Addons\IntegrationAddons;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Support\SubscriptionAddons;
use Tests\TestCase;

/**
 * هجرةُ `2027_01_07_090000` على قاعدةٍ فارغةٍ وعلى قاعدةٍ فيها كتالوجٌ عدّله مديرُ المنصّة.
 *
 * تعرض الإضافاتِ الثلاث للطلب وتربط الهدايا بالأساسيّة — ولا تمسّ سعرًا معتمدًا، ولا صفًّا كتبه مديرُ
 * المنصّة، ولا شركةً ولا استحقاقًا ولا اتفاقًا. وتُعاد بلا أثر.
 *
 * ═══ التراجع ═══
 *
 * `down` لا تفعل شيئًا عمدًا: الكودُ السابق يقرأ الصفوفَ المعروضة «حسب الطلب» فلا تسري بلا اعتمادٍ وسداد،
 * فالتراجعُ بالكود وحدَه آمن. ومن أراد إعادةَ الكتالوج كما كان يُطفئ «تُباع الآن» للإضافات الثلاث من شاشة
 * الكتالوج ويحذف ربطَ الهدايا بالأساسيّة منها — يدويًّا، لأنّ الهجرة لا تعرف ما بُني عليها بعدها.
 */
class TheIntegrationOfferMigrationKeepsWhatThePlatformAdminWroteTest extends TestCase
{
    use RefreshDatabase;
    use SubscriptionAddons;

    private function migration(): object
    {
        return require database_path('migrations/2027_01_07_090000_a_new_company_asks_for_its_paid_integrations.php');
    }

    private function catalog(): array
    {
        return [
            'addons' => DB::table('subscription_addons')->orderBy('id')
                ->get(['code', 'pricing', 'monthly_price', 'yearly_price', 'for_sale', 'for_new_merchants'])->map(fn ($r) => (array) $r)->all(),
            'plans' => DB::table('subscription_addon_plans')->orderBy('subscription_addon_id')->orderBy('plan_id')
                ->get(['subscription_addon_id', 'plan_id', 'mode'])->map(fn ($r) => (array) $r)->all(),
        ];
    }

    public function test_on_an_empty_database_it_runs_and_offers_the_three_without_a_price(): void
    {
        // RefreshDatabase أجراها على قاعدةٍ بلا باقات: لم تسقط، والثلاثُ معروضةٌ للطلب بلا سعر
        // وجارٌ يفرّغ الجداول (`DatabaseTruncation` على PostgreSQL) يمحو ما زرعته الهجرة: تُجرى هنا على القاعدة الفارغة نفسِها
        if (DB::table('subscription_addons')->whereIn('code', array_keys(IntegrationAddons::ROWS))->count() === 0) {
            // كما تفعلان بالترتيب: هجرةُ الزرع (`2027_01_06_090000`) ثمّ هجرةُ العرض
            IntegrationAddons::seed();
            $this->migration()->up();
        }
        foreach (array_keys(IntegrationAddons::ROWS) as $code) {
            $a = SubscriptionAddon::where('code', $code)->firstOrFail();
            $this->assertSame([true, true, 'quote', null, null], [(bool) $a->for_sale, (bool) $a->for_new_merchants, $a->pricing, $a->monthly_price, $a->yearly_price], $code);
        }
        $this->assertSame(0, DB::table('plans')->count());

        $before = $this->catalog();
        $this->migration()->up();
        $this->assertSame($before, $this->catalog(), 'تُعاد بلا أثر');
    }

    public function test_on_a_database_with_a_catalog_the_admin_edited_it_keeps_every_price_and_every_row_he_wrote(): void
    {
        $this->seedPlans();
        IntegrationAddons::seed();
        $this->launch();

        // مديرُ المنصّة سعّر إنستقرام وأوقف بيعَه، وأخفى واتساب API عن الجديد، وشمل الهدايا في الأساسيّة بيده
        DB::table('subscription_addons')->where('code', 'instagram')
            ->update(['pricing' => 'paid', 'monthly_price' => 3.5, 'yearly_price' => 35, 'for_sale' => false, 'for_new_merchants' => false]);
        DB::table('subscription_addons')->where('code', 'whatsapp_api')->update(['for_sale' => false, 'for_new_merchants' => true]);
        DB::table('subscription_addons')->where('code', 'whatsapp_business_app')->update(['for_sale' => false, 'for_new_merchants' => false]);
        $gift = $this->addon('gift_orders');
        DB::table('subscription_addon_plans')->insert([
            'subscription_addon_id' => $gift->id, 'plan_id' => $this->plans['basic']->id, 'mode' => 'included',
            'created_at' => now(), 'updated_at' => now(),
        ]);

        // وشركةٌ قائمةٌ لها استحقاقٌ ممنوح
        [$shop] = $this->shop('professional', 'old@shop.om');
        AddonOrders::grant($shop, $gift, 1, now()->addMonth()->toDateString(), 'منحةٌ قائمةٌ قبل الهجرة', $this->platform);
        $shopBefore = $shop->fresh()->getAttributes();
        $grants = BusinessAddon::count();
        $prices = DB::table('subscription_addons')->orderBy('id')->pluck('monthly_price', 'code')->all();
        $before = $this->catalog();

        $this->migration()->up();
        $after = $this->catalog();

        // لا سعرَ تغيّر في الكتالوج كلِّه
        $this->assertSame($prices, DB::table('subscription_addons')->orderBy('id')->pluck('monthly_price', 'code')->all());
        // ما سعّره أو عرضه أو أخفاه بيده باقٍ كما كتبه
        $byCode = collect($after['addons'])->keyBy('code');
        $this->assertSame(['paid', 0, 0], [$byCode['instagram']['pricing'], (int) $byCode['instagram']['for_sale'], (int) $byCode['instagram']['for_new_merchants']]);
        $this->assertSame([0, 1], [(int) $byCode['whatsapp_api']['for_sale'], (int) $byCode['whatsapp_api']['for_new_merchants']]);
        // وما بقي كما زُرع وحدَه يُعرض للطلب — بلا سعر
        $this->assertSame([1, 1, 'quote', null], [(int) $byCode['whatsapp_business_app']['for_sale'], (int) $byCode['whatsapp_business_app']['for_new_merchants'], $byCode['whatsapp_business_app']['pricing'], $byCode['whatsapp_business_app']['monthly_price']]);
        // وربطُ الهدايا بالأساسيّة الذي كتبه «مشمولة» لم يُبدَّل ولم يُكرَّر
        $this->assertSame($before['plans'], $after['plans']);

        // ولا شركةَ ولا استحقاقَ ولا اتفاقَ مُسّ
        $this->assertSame($shopBefore, $shop->fresh()->getAttributes());
        $this->assertSame($grants, BusinessAddon::count());
        $this->assertSame(0, SubscriptionAgreement::count());

        // وتُعاد بلا أثر، و`down` لا تحذف شيئًا
        $this->migration()->up();
        $this->assertSame($after, $this->catalog());
        $this->migration()->down();
        $this->assertSame($after, $this->catalog());
    }

    public function test_the_gift_addon_becomes_buyable_on_basic_at_its_standing_price_when_no_row_was_written(): void
    {
        $this->seedPlans();
        $gift = $this->addon('gift_orders');
        $price = [$gift->monthly_price, $gift->yearly_price];
        $this->assertFalse(DB::table('subscription_addon_plans')->where('subscription_addon_id', $gift->id)->where('plan_id', $this->plans['basic']->id)->exists());

        $this->migration()->up();

        $this->assertSame('eligible', DB::table('subscription_addon_plans')->where('subscription_addon_id', $gift->id)->where('plan_id', $this->plans['basic']->id)->value('mode'));
        $this->assertSame($price, [$gift->fresh()->monthly_price, $gift->fresh()->yearly_price]);
    }
}
