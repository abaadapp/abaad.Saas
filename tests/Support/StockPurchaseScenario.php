<?php

namespace Tests\Support;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\GoodsReceiptNote;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\User;
use App\Support\Ledger;
use App\Support\SupplierBillMode;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * متجرٌ ومنتجٌ ومورّدٌ وأبوابُ الشراء الحقيقيّة: أمرُ شراء ← استلامٌ معتمَد ← سندُ مورّد ← بيع.
 *
 * كلُّ خطوةٍ تمرّ من بابها (HTTP) لا من الدالّة — فما يُقاس هو ما يراه التاجر.
 */
trait StockPurchaseScenario
{
    protected Business $shop;

    protected User $owner;

    protected Supplier $supplier;

    protected Branch $branch;

    protected function openShop(bool $vat, ?string $mode = null, string $name = 'متجر'): void
    {
        Carbon::setTestNow('2027-02-10 10:00:00');
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => $vat ? '1' : '0']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_rate', 'value' => '5']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o'.random_int(1, 999999).'@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد']);
        $this->actingAs($this->owner);

        if ($mode) {
            $this->post(route('admin.purchases.settings.billMode'), ['mode' => $mode, 'confirm' => 1])->assertSessionHasNoErrors();
        }
    }

    protected function makeProduct(bool $tracked, float $cost = 0, int $qty = 0, float $price = 20, string $name = 'وردة'): Product
    {
        return Product::create([
            'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => $cost,
            'quantity' => $qty, 'alert_qty' => 1, 'active' => true, 'tracks_stock' => $tracked,
        ]);
    }

    /** أمرُ شراءٍ بالباب القديم (متجرٌ لم يختر طريقةً) — يردّ الأمر */
    protected function placeOrder(Product $p, int $qty, float $cost, ?float $taxRate = null, ?Branch $branch = null): PurchaseOrder
    {
        $this->post(route('admin.purchases.store'), array_filter([
            'branch_id' => ($branch ?? $this->branch)->id, 'supplier_id' => $this->supplier->id,
            'payment_method' => 'آجل', 'tax_rate' => $taxRate,
            'items' => [['product_id' => $p->id, 'name' => $p->name, 'cost' => $cost, 'quantity' => $qty]],
        ], fn ($v) => $v !== null))->assertSessionHasNoErrors();

        return PurchaseOrder::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    /** استلامٌ كاملٌ أو جزئيّ: يُكتب ثمّ يُعتمد بالبابين */
    protected function receiveOrder(PurchaseOrder $po, ?int $qty = null, ?string $receivedAt = null): GoodsReceiptNote
    {
        $body = array_filter([
            'items' => $qty === null ? null : [['id' => $po->items()->value('id'), 'quantity' => $qty]],
            'received_at' => $receivedAt,
        ], fn ($v) => $v !== null);
        $this->post(route('admin.purchases.receive', $po->id), $body)->assertSessionHasNoErrors();
        $note = GoodsReceiptNote::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $this->post(route('admin.inventory.receipts.approve', $note->id))->assertSessionHasNoErrors();

        return $note->fresh();
    }

    protected function billOrder(PurchaseOrder $po, array $over = []): ?SupplierInvoice
    {
        $this->post(route('admin.purchases.invoices.store'), $over + [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'B-'.random_int(1000, 999999), 'issued_at' => '2027-02-10',
            'purchase_order_id' => $po->id, 'subtotal' => (float) $po->total - (float) $po->tax, 'tax' => (float) $po->tax,
        ]);

        return SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->first();
    }

    protected function sellOnTill(Product $p, int $qty): void
    {
        $this->activatePosDevice($this->shop->id, $this->branch->id);
        session(['current_branch' => $this->branch->id]);
        $this->postJson(route('pos.checkout'), [
            'items' => [['id' => $p->id, 'name' => $p->name, 'qty' => $qty]], 'payment_method' => 'نقدي',
        ])->assertSuccessful();
    }

    /** رصيدُ حسابٍ بمدينه ناقصَ دائنه */
    protected function bal(string $key): float
    {
        $acc = Ledger::account($this->shop->id, $key);

        return $acc ? round((float) DB::table('journal_lines')->where('account_id', $acc->id)->sum(DB::raw('debit - credit')), 3) : 0.0;
    }

    /** ميزانُ المراجعة: مجموعُ المدين = مجموعُ الدائن لكلّ القيود */
    protected function trialBalanced(): bool
    {
        $r = DB::table('journal_lines as l')->join('journal_entries as j', 'j.id', '=', 'l.journal_entry_id')
            ->where('j.business_id', $this->shop->id)->selectRaw('coalesce(sum(l.debit),0) d, coalesce(sum(l.credit),0) c')->first();

        return abs((float) $r->d - (float) $r->c) < 0.0005;
    }

    protected function entries(): int
    {
        return JournalEntry::where('business_id', $this->shop->id)->count();
    }
}
