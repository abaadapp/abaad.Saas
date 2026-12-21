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
use App\Support\Profitability;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * متجرٌ وأبوابُ الشراء الحقيقيّة (HTTP): أمرُ شراء ← استلامٌ معتمَد ← سندُ مورّد ← بيعٌ على الصندوق.
 *
 * كلُّ خطوةٍ من بابها لا من الدالّة — فما يُقاس هو ما يراه التاجر. وللدفتر قراءاتٌ تُسأل بعد كلّ خطوة.
 */
trait ReceiptDefectsScenario
{
    protected Business $shop;

    protected User $owner;

    protected Supplier $supplier;

    protected Branch $branch;

    protected function openShop(bool $registered, string $name = 'متجر'): void
    {
        Carbon::setTestNow('2027-02-10 10:00:00');
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => $registered ? '1' : '0']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_rate', 'value' => '5']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o'.random_int(1, 9999999).'@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد']);
        $this->actingAs($this->owner);
    }

    protected function setRegistered(bool $registered): void
    {
        Setting::where('business_id', $this->shop->id)->where('key', 'vat_enabled')->update(['value' => $registered ? '1' : '0']);
    }

    protected function makeProduct(bool $tracked, float $cost = 0, int $qty = 0, float $price = 20, string $name = 'وردة'): Product
    {
        return Product::create([
            'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => $cost,
            'quantity' => $qty, 'alert_qty' => 1, 'active' => true, 'tracks_stock' => $tracked,
        ]);
    }

    /**
     * أمرُ شراءٍ بصنفٍ أو أكثر — `$lines` قائمةُ [منتج، كمّيّة، تكلفة].
     *
     * @param  list<array{0: Product, 1: int, 2: float}>  $lines
     */
    protected function placeOrder(array $lines, ?float $taxRate = null, ?Branch $branch = null, float $discount = 0, float $shipping = 0): PurchaseOrder
    {
        $this->post(route('admin.purchases.store'), array_filter([
            'branch_id' => ($branch ?? $this->branch)->id, 'supplier_id' => $this->supplier->id,
            'payment_method' => 'آجل', 'tax_rate' => $taxRate,
            'supplier_discount' => $discount ?: null, 'shipping_cost' => $shipping ?: null,
            'items' => array_map(fn ($l) => ['product_id' => $l[0]->id, 'name' => $l[0]->name, 'cost' => $l[2], 'quantity' => $l[1]], $lines),
        ], fn ($v) => $v !== null))->assertSessionHasNoErrors();

        return PurchaseOrder::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    /** يكتب ورقةَ استلامٍ (بكميّاتٍ بحسب ترتيب بنود الأمر، أو الكلّ) — ولا يعتمدها */
    protected function writeReceipt(PurchaseOrder $po, ?array $qtys = null, ?string $receivedAt = null): GoodsReceiptNote
    {
        $ids = $po->items()->orderBy('id')->pluck('id')->all();
        $body = array_filter([
            'items' => $qtys === null ? null : array_map(fn ($id, $q) => ['id' => $id, 'quantity' => $q], $ids, $qtys),
            'received_at' => $receivedAt,
        ], fn ($v) => $v !== null);
        $this->post(route('admin.purchases.receive', $po->id), $body)->assertSessionHasNoErrors();

        return GoodsReceiptNote::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    protected function approveReceipt(GoodsReceiptNote $note): GoodsReceiptNote
    {
        $this->post(route('admin.inventory.receipts.approve', $note->id))->assertSessionHasNoErrors();

        return $note->fresh();
    }

    protected function receiveOrder(PurchaseOrder $po, ?array $qtys = null, ?string $receivedAt = null): GoodsReceiptNote
    {
        return $this->approveReceipt($this->writeReceipt($po, $qtys, $receivedAt));
    }

    /** سندٌ على الأمر بمجموعه وضريبته كما في الأمر ما لم يُعطَ غيرُهما */
    protected function writeBill(PurchaseOrder $po, array $over = []): SupplierInvoice
    {
        $this->post(route('admin.purchases.invoices.store'), $over + [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'B-'.random_int(1000, 99999999), 'issued_at' => '2027-02-10',
            'purchase_order_id' => $po->id, 'subtotal' => (float) $po->total - (float) $po->tax, 'tax' => (float) $po->tax,
        ])->assertSessionHasNoErrors();

        return SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    protected function approveBill(SupplierInvoice $inv, ?string $override = null): SupplierInvoice
    {
        $this->post(route('admin.purchases.invoices.approve', $inv->id), array_filter(['override_reason' => $override]))->assertSessionHasNoErrors();

        return $inv->fresh();
    }

    protected function cancelBill(SupplierInvoice $inv): SupplierInvoice
    {
        $this->post(route('admin.purchases.invoices.cancel', $inv->id), ['reason' => 'خطأ إدخال'])->assertSessionHasNoErrors();

        return $inv->fresh();
    }

    protected function sellOnTill(Product $p, int $qty, ?Branch $branch = null): void
    {
        $branch ??= $this->branch;
        $this->activatePosDevice($this->shop->id, $branch->id);
        session(['current_branch' => $branch->id]);
        $this->postJson(route('pos.checkout'), [
            'items' => [['id' => $p->id, 'name' => $p->name, 'qty' => $qty]], 'payment_method' => 'نقدي',
        ])->assertSuccessful();
    }

    protected function bal(string $key): float
    {
        $acc = Ledger::account($this->shop->id, $key);

        return $acc ? round((float) DB::table('journal_lines')->where('account_id', $acc->id)->sum(DB::raw('debit - credit')), 3) : 0.0;
    }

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

    /** قيودُ مصدرٍ معيّن (عددًا) */
    protected function entriesOf(string $source): int
    {
        return JournalEntry::where('business_id', $this->shop->id)->where('source', $source)->count();
    }

    /** الربحُ كما يقوله الدفتر: إيراد ناقص مصروفٍ (والتكلفةُ منه) */
    protected function ledgerNet(): float
    {
        $rows = DB::table('journal_lines as l')->join('accounts as a', 'a.id', '=', 'l.account_id')
            ->where('a.business_id', $this->shop->id)->whereIn('a.type', ['إيراد', 'مصروف'])
            ->get(['l.debit', 'l.credit']);

        return round((float) $rows->sum(fn ($r) => $r->credit - $r->debit), 3);
    }

    /** وصافي الربح كما تقوله لوحةُ الأرباح */
    protected function dashboardNet(): float
    {
        return (float) Profitability::summary($this->shop->id, null)['net_profit'];
    }

    protected function snapshot(): array
    {
        return [
            'inventory' => $this->bal('inventory'), 'grni' => $this->bal('goods_received_not_invoiced'),
            'payable' => $this->bal('payable'), 'tax_input' => $this->bal('tax_input'), 'cogs' => $this->bal('cogs'),
            'entries' => $this->entries(),
        ];
    }
}
