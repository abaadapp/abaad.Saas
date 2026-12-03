<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\File;
use Tests\TestCase;

/**
 * كلُّ بحثٍ بالأسماء والرموز يمرّ بالقاعدة الواحدة — `Search::match` في الخادم
 * و`lib/search` في الواجهة — ولا يُكتب بحثٌ جديدٌ باليد.
 *
 * كان كلُّ موضعٍ يكتب بحثَه: `like` على `name` وحده هنا، و`toLowerCase` بلا
 * همزةٍ هناك. فيُوجَد الصنفُ في شاشةٍ ولا يُوجَد في أخرى بالكلمات نفسها، وتصير
 * النتيجةُ تابعةً للغة الواجهة.
 *
 * والمواضعُ القديمة مسمّاةٌ هنا بأسمائها، وتُنقل إلى القاعدة مرحلةً مرحلة
 * (موجز المالك 2026-12-01). والحارسُ يعمل في الاتّجاهين:
 *
 * - موضعٌ **جديد** يكتب بحثَه باليد يُسقطه — فالقائمةُ لا تطول.
 * - وموضعٌ نُقل إلى القاعدة ولم يُحذف من القائمة يُسقطه أيضًا — فالقائمةُ
 *   تقصر مع كلّ نقلٍ ولا تبقى شاهدًا على ما لم يعد.
 */
class EveryNameSearchFollowsTheOneRuleTest extends TestCase
{
    /** `like` باليد على عمود اسمٍ أو رمز */
    private const HAND_LIKE = "/(where|orWhere)\\(\\s*'([a-z_]+\\.)?(name|name_en|sku|barcode|product_name|customer_name)'\\s*,\\s*(\\\$like|\\\$op|Search::like\\(\\)|'like'|'ilike')/";

    /** مطابقةٌ في الذاكرة بلا القاعدة */
    private const HAND_MEMORY = '/mb_stripos|InMemory::search/';

    /** مطابقةٌ في الواجهة بتصغير الأحرف وحده */
    private const HAND_LOWER = '/toLowerCase\(\)\.includes\(/';

    /** ما بقي يكتب `like` بيده — يُنقل في المراحل 2 و3 */
    private const LEGACY_LIKE = [
        'app/Console/Commands/SeedSalesHistory.php',
        'app/Http/Controllers/Admin/BoutiqueController.php',
        'app/Http/Controllers/Admin/CustomerInvoiceController.php',
        'app/Http/Controllers/Admin/Inventory/BranchTransferController.php',
        'app/Http/Controllers/Admin/Inventory/GoodsReceiptNoteController.php',
        'app/Http/Controllers/Admin/Inventory/StockAdjustmentController.php',
        'app/Http/Controllers/Admin/Inventory/SupplyRequestController.php',
        'app/Http/Controllers/Admin/Marketing/ReviewController.php',
        'app/Http/Controllers/Admin/Purchasing/SupplierInvoiceController.php',
        'app/Http/Controllers/SearchController.php',
        'app/Http/Controllers/SuperAdmin/ConversationController.php',
        'app/Http/Controllers/SuperAdmin/CrmController.php',
        'app/Http/Controllers/SuperAdmin/CrmConversationController.php',
        'app/Http/Controllers/SuperAdmin/UserController.php',
        'app/Support/BoutiqueSales.php',
        'app/Support/Demo.php',
        'app/Support/ListFilters.php',
        'app/Support/Lists/BusinessesList.php',
        'app/Support/Lists/PaidLinksList.php',
        'app/Support/Lists/SelfSignupsList.php',
        'app/Support/Seasons.php',
        'app/Support/WhatsAppInbox.php',
        'app/Support/WhatsAppLog.php',
    ];

    /** ما بقي يطابق في الذاكرة بيده */
    private const LEGACY_MEMORY = [
        'app/Http/Controllers/Store/RibbonController.php',
        'app/Support/Lists/InventoryList.php',
        'app/Support/Lists/PlatformInvoicesList.php',
        'app/Support/Lists/SuppliersList.php',
    ];

    /** ما بقي في الواجهة يطابق بتصغير الأحرف وحده */
    private const LEGACY_LOWER = [
        'resources/js/Components/DataTable.tsx',
        'resources/js/Pages/Admin/Products/partials/AddonDialog.tsx',
        'resources/js/Pages/Admin/Reports/Index.tsx',
        'resources/js/Pages/Admin/Settings/Index.tsx',
        'resources/js/Pages/Pos/partials/CustomArrangementDialog.tsx',
        'resources/js/hooks/usePosCart.ts',
    ];

    /** @return list<string> الملفّاتُ التي يطابقها النمط، بمساراتٍ نسبيّة مرتّبة */
    private function offenders(string $dir, string $pattern, string $ext): array
    {
        $out = [];
        foreach (File::allFiles(base_path($dir)) as $file) {
            if (! str_ends_with($file->getFilename(), $ext)) {
                continue;
            }
            if (preg_match($pattern, (string) file_get_contents($file->getPathname())) === 1) {
                $out[] = str_replace(base_path().'/', '', $file->getPathname());
            }
        }
        sort($out);

        return $out;
    }

    private function assertOnlyTheLegacy(array $found, array $legacy, string $what): void
    {
        $new = array_values(array_diff($found, $legacy));
        $this->assertSame([], $new, "بحثٌ جديد يكتب {$what} بيده — استعمل القاعدة الواحدة (Search::match / lib/search):\n".implode("\n", $new));

        $moved = array_values(array_diff($legacy, $found));
        $this->assertSame([], $moved, "موضعٌ نُقل إلى القاعدة الواحدة — احذفه من القائمة:\n".implode("\n", $moved));
    }

    public function test_no_new_hand_written_like_on_a_name_or_a_code(): void
    {
        $this->assertOnlyTheLegacy($this->offenders('app', self::HAND_LIKE, '.php'), self::LEGACY_LIKE, '`like`');
    }

    public function test_no_new_hand_written_matching_in_memory(): void
    {
        $this->assertOnlyTheLegacy($this->offenders('app', self::HAND_MEMORY, '.php'), self::LEGACY_MEMORY, 'مطابقةً في الذاكرة');
    }

    public function test_no_new_screen_matches_by_lowercase_alone(): void
    {
        $this->assertOnlyTheLegacy(
            array_merge($this->offenders('resources/js', self::HAND_LOWER, '.tsx'), $this->offenders('resources/js', self::HAND_LOWER, '.ts')),
            self::LEGACY_LOWER,
            '`toLowerCase().includes`',
        );
    }

    public function test_the_one_rule_lives_in_one_place_on_each_side(): void
    {
        $this->assertFileExists(base_path('tests/fixtures/search-fold.json'));
        $this->assertStringContainsString("export { fold } from './search';", (string) file_get_contents(resource_path('js/lib/pages.ts')), '`fold` عاد يُعرَّف في صفحة الدليل');
        $this->assertSame([], $this->offenders('resources/js', '/export function fold\(/', '.ts') === ['resources/js/lib/search.ts'] ? [] : ['fold مُعرَّفة في غير lib/search.ts']);
    }
}
