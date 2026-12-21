<?php

namespace Tests\Support;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Expense;
use App\Models\InventoryMovement;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Product;
use App\Models\Setting;
use App\Models\StockAdjustment;
use App\Models\User;
use App\Support\BooksPeriod;
use App\Support\Ledger;

/**
 * عُدّةُ اختبارات «المحوُ النهائيّ لا يترك في الدفتر قيمةَ صنفٍ غير موجود»: متجران، فرعان لكلٍّ، ولقطةٌ بالثوابت المحاسبيّة.
 *
 * تعمل على SQLite وPostgreSQL كلتيهما (الصنفُ المستعمِل يختار `RefreshDatabase` أو `DatabaseTruncation`).
 */
trait PurgeBooks
{
    protected Business $shop;

    protected User $owner;

    protected Branch $muscat;

    protected Branch $salalah;

    protected Business $other;

    protected User $otherOwner;

    /** @return array{0: Business, 1: User, 2: list<Branch>} */
    protected function makeShop(string $name, string $mail): array
    {
        $shop = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        $b1 = Branch::create(['business_id' => $shop->id, 'name' => 'مسقط']);
        $b2 = Branch::create(['business_id' => $shop->id, 'name' => 'صلالة']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'مالك '.$name, 'email' => $mail, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);

        return [$shop, $owner, [$b1, $b2]];
    }

    protected function twoShops(): void
    {
        app()->setLocale('ar');
        [$this->shop, $this->owner, [$this->muscat, $this->salalah]] = $this->makeShop('متجر أ', 'a@purge.test');
        [$this->other, $this->otherOwner] = $this->makeShop('متجر ب', 'b@purge.test');
    }

    /** صنفٌ من باب نموذج المنتج نفسه (فيُكتب قيدُ الرصيد الافتتاحيّ) */
    protected function addProduct(string $name, int $qty, string $cost = '5', ?User $as = null): Product
    {
        $as ??= $this->owner;
        $this->actingAs($as)->post(route('admin.products.store'), [
            'name' => $name, 'sku' => 'SKU-'.md5($name.$as->id), 'price' => '9', 'cost' => $cost,
            'quantity' => $qty, 'tracks_stock' => 1,
        ])->assertSessionHasNoErrors();

        return Product::where('business_id', $as->business_id)->where('name', $name)->firstOrFail();
    }

    protected function closeBooks(string $through = '2027-02-28'): void
    {
        Setting::updateOrCreate(['business_id' => $this->shop->id, 'key' => BooksPeriod::SETTING], ['value' => $through]);
    }

    protected function mils(string|float|int|null $v): int
    {
        return (int) round(((float) $v) * 1000);
    }

    /** @return array<string, mixed> */
    protected function snap(?Business $shop = null): array
    {
        $shop ??= $this->shop;
        $bid = $shop->id;
        $products = Product::withTrashed()->where('business_id', $bid)->orderBy('id')->get();
        $per = [];
        foreach ($products as $p) {
            $per[$p->id] = [
                'qty' => (int) $p->quantity, 'cost' => (string) $p->cost, 'trashed' => $p->trashed(),
                'branches' => BranchStock::where('product_id', $p->id)->orderBy('branch_id')->pluck('quantity', 'branch_id')->map(fn ($q) => (int) $q)->all(),
            ];
        }
        // والمحذوفُ حذفًا ناعمًا ما زال في الدفتر ورصيدُه محفوظ — فيُعدّ مع الأصناف: لا قيمةَ في الدفتر بلا صنفٍ موجودٍ يحملها
        $tracked = $products->filter(fn ($p) => $p->tracksStock());
        $entryIds = JournalEntry::where('business_id', $bid)->pluck('id');
        $lines = JournalLine::whereIn('journal_entry_id', $entryIds)->get();
        $inv = Ledger::account($bid, 'inventory');
        $invLines = $lines->where('account_id', $inv->id);

        return [
            'products' => $per,
            'movements' => InventoryMovement::where('business_id', $bid)->count(),
            'adjustments' => StockAdjustment::where('business_id', $bid)->count(),
            'expenses' => Expense::withTrashed()->where('business_id', $bid)->count(),
            'entries' => $entryIds->count(),
            'inventory_ledger_mils' => $this->mils($invLines->sum('debit')) - $this->mils($invLines->sum('credit')),
            'inventory_assets_mils' => (int) $tracked->sum(fn ($p) => $this->mils((float) $p->quantity * (float) $p->cost)),
            'tb_balanced' => $this->mils($lines->sum('debit')) === $this->mils($lines->sum('credit')),
        ];
    }

    /**
     * الثوابتُ: حسابُ المخزون = Σ الكمّيّة×التكلفة لكلّ صنفٍ موجود (ولو في المحذوفات)، وميزانُ المراجعة متوازن،
     * والإجماليُّ = مجموعُ الفروع، ولا قيدَ بلا سطور ولا سطرَ بلا قيد.
     */
    protected function assertBooksHonest(string $when, ?Business $shop = null): void
    {
        $shop ??= $this->shop;
        $s = $this->snap($shop);
        $this->assertSame($s['inventory_assets_mils'], $s['inventory_ledger_mils'], "حسابُ المخزون لا يساوي قيمةَ الرفوف ($when)");
        $this->assertTrue($s['tb_balanced'], "ميزانُ المراجعة مختلّ ($when)");
        foreach ($s['products'] as $id => $p) {
            if ($p['branches'] !== []) {
                $this->assertSame($p['qty'], array_sum($p['branches']), "منتج $id: الإجماليّ لا يساوي مجموعَ الفروع ($when)");
            }
        }
        $ids = JournalEntry::where('business_id', $shop->id)->pluck('id');
        $this->assertSame(0, JournalEntry::where('business_id', $shop->id)->whereDoesntHave('lines')->count(), "قيدٌ بلا سطور ($when)");
        $this->assertSame(0, JournalLine::whereNotIn('journal_entry_id', JournalEntry::query()->select('id'))->count(), "سطرٌ بلا قيد ($when)");
        $this->assertGreaterThanOrEqual(0, $ids->count());
    }
}
