<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Customer;
use App\Models\JobTitle;
use App\Models\Order;
use App\Models\Plan;
use App\Models\Product;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\ChannelAutomationsSwitch;
use App\Support\DemoStore;
use App\Support\InstagramPlatform;
use App\Support\SupplierBillMode;
use App\Support\WhatsAppCampaignsSwitch;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * كلّ شاشةٍ تُفتح — على متجرٍ ممتلئ لا على قاعدةٍ فارغة.
 *
 * أرخص فحصٍ يكشف أكثر: صفحةٌ تنكسر بخمسمئة لا يراها اختبارٌ يقيس منطقًا في
 * دالّة. وعلى متجرٍ ممتلئ عمدًا — الشاشات تنكسر على البيانات لا على غيابها:
 * علاقةٌ فارغة، أو قسمةٌ على صفر، أو حقلٌ null في صفٍّ قديم.
 */
class EveryScreenOpensTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private User $owner;

    private User $super;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');

        Plan::updateOrCreate(['name' => 'الباقة الاحترافية'], [
            'monthly_price' => 30, 'yearly_price' => 300,
            'max_branches' => 3, 'max_employees' => 15, 'max_products' => 100000,
        ]);

        $business = DemoStore::create('متجر الفحص', 'صغير');

        /*
         * ومتجرُ الفحص يُؤوي كلَّ ما يُؤويه متجر.
         *
         * شاشةُ «البوتيكات» تردّ ٤٠٤ لمن لم يُفتح له بابُها — وهو صوابٌ لا
         * عطب. لكنّ استثناءها من الكنس يتركها بلا حارسٍ يفتحها أصلًا، فيمرّ
         * فيها ٥٠٠ بلا أن يراه أحد. ففتحُها هنا يكنسها حقًّا.
         */
        $business->update(['boutiques_enabled' => true]);
        /*
         * ‏‏والسياساتُ المحاسبيّةُ كلُّها مشغّلةٌ لمتجر الفحص (`AccountingPolicies`): مطفأةً لكلّ متجرٍ كما
         * تُشحن تردّ شاشاتُها ٤٠٤ — فتمرّ بلا حارس. فتشغيلُها هنا يكنسها حقًّا.
         */
        foreach (array_keys(AccountingPolicies::REGISTRY) as $policy) {
            $this->policyOn((int) $business->id, $policy);
        }

        /*
         * ‏‏وأتمتةُ الردود بالكلمات مفتوحةٌ هنا (`ChannelAutomationsSwitch`): مقفلةً تردّ صفحتُها وأبوابُها ٤٠٤
         * قبل أن يُسأل سؤالُ هذا الكنس — فتمرّ بلا حارس.
         */
        ChannelAutomationsSwitch::set(ChannelAutomationsSwitch::ALL);
        WhatsAppCampaignsSwitch::set(WhatsAppCampaignsSwitch::ALL);
        /*
         * ‏‏وإنستقرام مفتوحٌ هنا (`InstagramPlatform`): مقفلًا تردّ صفحتُه ٤٠٤ قبل أن يُسأل سؤالُ هذا الاختبار.
         */
        config(['whatsapp.app_id' => '1234567890', 'whatsapp.app_secret' => 'test-instagram-secret']);
        InstagramPlatform::setConfigId('555000111');
        InstagramPlatform::setMode(InstagramPlatform::ALL);

        /*
         * ‏‏وواتساب بزنس (رقمُ تطبيق الأعمال) مفتوحٌ هنا (`WhatsAppBusinessApp`): مقفلًا تردّ صفحتُه ٤٠٤ قبل أن يُسأل سؤالُ هذا
         * الاختبار — كإنستقرام. فتُفتح بابُه: طريقُ تطبيق أبعاد بعد الإطلاق، والتعايشُ مفتوح، والتسجيلُ المدمج مهيّأ.
         */
        config(['whatsapp.config_id' => '2177821789438050', 'whatsapp.merchant_link' => 'abaad_app', 'whatsapp.coexistence_enabled' => true]);
        $this->launchWhatsAppForAll();

        // وبوابةُ عملاء RIBBON مفتوحةٌ لهذا المتجر — بمعرّفه ونطاقه (`RibbonPortal\Portal`)
        config(['storefront.ribbon_customer_portal' => ['business' => (int) $business->id, 'enabled' => true], 'storefront.subdomain_businesses' => [(int) $business->id => 'ribbon']]);

        /*
         * ‏‏وطريقةُ سندات الموردين مختارةٌ لمتجر الفحص (`SupplierBillMode`): غيرُ مختارةٍ تردّ شاشةُ التسويات الشهريّة ٤٠٤ كما تُشحن
         * فتمرّ بلا حارس — فاختيارُها هنا يكنسها حقًّا. ويومُ النشر (غيرُ مختارة) في `test_with_every_policy_off_only_the_policy_screens_answer_404`.
         */
        DB::table('settings')->insert([
            'business_id' => $business->id, 'key' => SupplierBillMode::KEY,
            'value' => json_encode(['mode' => SupplierBillMode::MONTHLY]), 'created_at' => now(), 'updated_at' => now(),
        ]);

        $this->owner = $business->users()->where('role', 'admin')->firstOrFail();

        $platform = Business::create(['name' => 'المنصّة', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $platform->id, 'name' => 'الرئيسي']);
        JobTitle::create(['business_id' => $platform->id, 'name' => 'مدير', 'role' => 'admin']);
        $this->super = User::create([
            'business_id' => $platform->id, 'name' => 'مدير المنصة', 'email' => 'root@abaadapp.om',
            'password' => bcrypt('password'), 'role' => 'super_admin', 'status' => 'نشط',
        ]);
    }

    /** @return list<array{string, string}> */
    private function screens(string $prefix): array
    {
        $out = [];

        foreach (Route::getRoutes() as $route) {
            $name = $route->getName();
            if (! $name || ! str_starts_with($name, $prefix) || ! in_array('GET', $route->methods(), true)) {
                continue;
            }
            // ما يحمل معرّفًا يُفحص بمعرّفٍ حقيقيّ في اختباره الخاص، لا هنا
            if (str_contains($route->uri(), '{')) {
                continue;
            }
            $out[] = [$name, $route->uri()];
        }

        return $out;
    }

    private function sweep(User $as, string $prefix): void
    {
        $broken = [];

        foreach ($this->screens($prefix) as [$name, $uri]) {
            $response = $this->actingAs($as)->get('/'.ltrim($uri, '/'));
            $status = $response->getStatusCode();

            // ٢٠٠ أو تحويلٌ مقصود — وما عداهما عطب
            if ($status >= 500 || $status === 404) {
                $broken[] = $name.' → '.$status;
            }
        }

        $this->assertSame([], $broken, 'شاشاتٌ لا تُفتح');
    }

    /**
     * والشاشات التي تحمل معرّفًا — وهي الأخطر.
     *
     * تُفتح بمعرّفٍ حقيقيّ من المتجر نفسه: صفحةٌ تنكسر على علاقةٍ فارغة أو
     * حقلٍ null لا تظهر إلا حين يُفتح صفٌّ فعليّ.
     */
    public function test_every_screen_that_carries_an_id_opens(): void
    {
        $bid = $this->owner->business_id;

        /*
         * طلبٌ من الفرع الذي تربط عليه نقطة البيع، وبترتيبٍ صريح.
         *
         * كان `firstOrFail()` بلا ترتيب: يُعيد ما يُعطيه المخطّط، وهو يتبدّل
         * بتبدّل الفهارس. فحين أُضيف فهرسٌ على الطلبات تبدّل الصفّ المختار إلى
         * طلبٍ في فرعٍ آخر، فردّت شاشة إيصالات الصندوق ٤٠٤ — وهي محقّة: الصندوق
         * لا يقرأ إيصالات فرعٍ لا يقف فيه. فاختبارٌ يتبدّل مُدخلُه من تحته لا
         * يقيس شيئًا.
         */
        $posBranch = Branch::where('business_id', $bid)->orderBy('id')->value('id');
        $order = Order::where('business_id', $bid)->sold()
            ->where('branch_id', $posBranch)->orderBy('id')->firstOrFail();
        $targets = [
            'admin.customers.show' => Customer::where('business_id', $bid)->value('id'),
            'admin.customers.statement' => Customer::where('business_id', $bid)->value('id'),
            'admin.employees.show' => User::where('business_id', $bid)->value('id'),
            'admin.employees.edit' => User::where('business_id', $bid)->value('id'),
            'admin.products.show' => Product::where('business_id', $bid)->value('id'),
            'admin.products.edit' => Product::where('business_id', $bid)->value('id'),
            'admin.orders.show' => $order->number,
            'admin.orders.pdf' => $order->number,
            'admin.orders.taxInvoice' => $order->number,
            'admin.branch.switch' => Branch::where('business_id', $bid)->value('id'),
            'admin.currency.switch' => 'OMR',
            'admin.finance.statement' => BankAccount::where('business_id', $bid)->value('id'),
            'pos.order-details' => $order->number,
            'pos.receipts.show' => $order->number,
            'pos.receipt.pdf' => $order->number,
            'pos.currency.switch' => 'OMR',
        ];

        $broken = [];

        foreach ($targets as $name => $param) {
            if ($param === null) {
                $broken[] = $name.' → لا صفَّ لفحصه';

                continue;
            }

            $status = $this->actingAs($this->owner)->get(route($name, $param))->getStatusCode();

            if ($status >= 500 || $status === 404) {
                $broken[] = $name.' → '.$status;
            }
        }

        // ولوحة المنصّة
        foreach ([
            'super-admin.businesses.show', 'super-admin.businesses.edit', 'super-admin.users.show',
        ] as $name) {
            $id = str_contains($name, 'users') ? $this->owner->id : $this->owner->business_id;
            $status = $this->actingAs($this->super)->get(route($name, $id))->getStatusCode();
            if ($status >= 500 || $status === 404) {
                $broken[] = $name.' → '.$status;
            }
        }

        $this->assertSame([], $broken, 'شاشاتٌ لا تُفتح بمعرّفٍ حقيقيّ');
    }

    /**
     * ‏‏شاشاتُ السياسات المحاسبيّة وحدها — تردّ ٤٠٤ يومَ النشر: السياساتُ مطفأةٌ وغيرُ متاحة.
     *
     * قائمةٌ صريحة: شاشةٌ تُضاف خلف سياسةٍ أو تُرفع من خلفها تُسقط الاختبارَ حتى تُكتب هنا.
     */
    private const POLICY_GATED_SCREENS = ['admin.boutiques.invoiceReview', 'admin.inventory.stockCount', 'admin.purchases.settlements'];

    /**
     * ‏‏ويومُ النشر كما هو: لا سياسةَ مشغّلة ولا متاحة. كلُّ شاشةٍ تُفتح كما في main، إلّا شاشاتِ
     * السياسات تردّ ٤٠٤ — لا أكثرَ منها ولا أقلّ. وكنسُها مشغّلةً في `test_every_merchant_screen_opens`.
     */
    public function test_with_every_policy_off_only_the_policy_screens_answer_404(): void
    {
        foreach (array_keys(AccountingPolicies::REGISTRY) as $policy) {
            $this->policyOn((int) $this->owner->business_id, $policy, false);
        }
        AccountingPolicies::fake(null);
        // وطريقةُ سندات الموردين غيرُ مختارةٍ يومَ النشر — وشاشةُ التسويات الشهريّة خلفها
        DB::table('settings')->where('business_id', $this->owner->business_id)->where('key', SupplierBillMode::KEY)->delete();

        $broken = [];
        $gated = [];
        foreach ($this->screens('admin.') as [$name, $uri]) {
            $status = $this->actingAs($this->owner)->get('/'.ltrim($uri, '/'))->getStatusCode();
            if ($status === 404) {
                $gated[] = $name;
            } elseif ($status >= 500) {
                $broken[] = $name.' → '.$status;
            }
        }
        sort($gated);

        $this->assertSame([], $broken, 'شاشاتٌ لا تُفتح والسياساتُ مطفأة');
        $this->assertSame(self::POLICY_GATED_SCREENS, $gated, 'شاشاتُ السياسات وحدها تردّ ٤٠٤ والسياساتُ مطفأة');
    }

    public function test_every_merchant_screen_opens(): void
    {
        $this->sweep($this->owner, 'admin.');
    }

    public function test_every_platform_screen_opens(): void
    {
        /*
         * وشاشةُ أرشيفات الحذف النهائيّ خلف مفتاحٍ مغلقٍ افتراضيًّا: مسارُها
         * يردّ ٤٠٤ حتّى يُفتح على الخادم. فيُفتح هنا كي تُفحص الشاشةُ نفسُها
         * — أمّا كونُ البابِ مغلقًا بلا مفتاح فله حرّاسه في
         * `APurgeArchiveIsKeptFarFromTheServerTest`.
         */
        config(['purge.enabled' => true]);

        $this->sweep($this->super, 'super-admin.');
    }

    public function test_every_pos_screen_opens(): void
    {
        $this->sweep($this->owner, 'pos.');
    }

    /**
     * ولا شاشتان في لوحة التاجر تحملان الاسمَ نفسَه.
     *
     * ═══ وكيف وُجد هذا ═══
     *
     * كانت «الظهور في البحث» اسمَ شاشتين: واحدةٌ في «التسويق» تربط Google
     * Analytics وتفحص الصفحة، وأخرى في «الموقع الإلكتروني» يُكتب فيها عنوانُ
     * الصفحة ووصفُها. ومن سأل «لماذا لا أظهر في Google» يفتح إحداهما
     * بالصدفة — وقد تكون التي لا تكتب في صفحته حرفًا.
     *
     * وأسوأُ منه: نصائحُ الأولى تقول «اكتبه في الموقع الإلكتروني ‹ الظهور في
     * البحث»، فيقرؤها وهو واقفٌ على صفحةٍ تحمل الاسمَ نفسَه.
     *
     * ولوحةُ المنصّة تُستثنى: شاشاتُها لا يفتحها تاجرٌ قطّ، و«التقارير» عنده
     * غيرُ «التقارير» عندنا — واسمان متطابقان لا يلتقيان لا يُخلطان.
     */
    /**
     * وحالٌ ثانيةٌ لبابٍ واحد ليست شاشةً ثانية.
     *
     * `admin.website.index` تعرض `Hub` لمن له موقع، و`Absent` لمن لا موقعَ
     * لمتجره ولا يملك إنشاءه. عنوانٌ واحد، وحالٌ منهما تُعرض — والاسمُ
     * المشترك هو الصواب لا التصادم: الشاشةُ واحدةٌ اسمُها «الموقع الإلكتروني»،
     * ولا يقف التاجرُ يومًا بين بابين يحملان الاسمَ ذاته.
     *
     * وتُكتب بأسمائها لا تُستنتج: ما يُستثنى يُقرأ ويُراجَع، ووجهٌ ثالثٌ
     * يُضاف بقرارٍ لا بصدفة.
     *
     * @var list<string>
     */
    private const FACES = ['Admin/Website/Absent.tsx'];

    public function test_no_two_merchant_screens_share_a_name(): void
    {
        $titles = [];

        foreach ($this->pages(resource_path('js/Pages/Admin')) as $file) {
            preg_match('/<PageHeader\s[^>]*?title="([^"]+)"/s', (string) file_get_contents($file), $m);

            if (($m[1] ?? '') !== '') {
                /*
                 * والمسارُ لا الاسمُ المجرّد.
                 *
                 * الشاشتان المتصادمتان كلتاهما `Seo.tsx` — واحدةٌ تحت
                 * `Website` وأخرى تحت `Marketing`. و`basename` تجعلهما
                 * ملفًّا واحدًا في عين الحارس، فيمرّ التصادمُ الذي وُجد
                 * الحارسُ لأجله. وقد نجت طفرةٌ أعادت الاسمَ المكرَّر قبل أن
                 * يُصلَح هذا السطر.
                 */
                $titles[$m[1]][] = str_replace(resource_path('js/Pages/'), '', (string) $file);
            }
        }

        $clashes = [];

        foreach ($titles as $title => $files) {
            $files = array_values(array_diff(array_unique($files), self::FACES));

            if (count($files) > 1) {
                $clashes[] = $title.' → '.implode('، ', $files);
            }
        }

        $this->assertSame([], $clashes, 'شاشتان في لوحة التاجر تحملان الاسم نفسه');
    }

    /** @return list<string> */
    private function pages(string $dir): array
    {
        $out = [];

        foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($dir)) as $file) {
            /* والرسّامُ المستعارُ خارجَ القياس — ليس شاشةً في القائمة */
            if ($file->isFile() && $file->getExtension() === 'tsx'
                && ! str_contains($file->getPathname(), 'preview/renderer')) {
                $out[] = $file->getPathname();
            }
        }

        return $out;
    }
}
