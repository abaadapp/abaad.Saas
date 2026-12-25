<?php

// T5B — بذور كتابة المخزون: تبني على بذور T5 (php t5/seed.php: أصناف T5-* على ثلاثة فروع) وتضمن وجود حسابات النظام في المتاجر المستعملة
// (Laravel ينشئها كسولًا؛ Node يردّ 501 إن غابت)، وتنظّف أيّ بقايا كتابةٍ سابقة لـT5B. idempotent. اصطناعيّ، القاعدة المعزولة وحدها.
require dirname(__DIR__).'/t4/boot.php';

use App\Models\Business;
use App\Support\Ledger;
use Illuminate\Support\Facades\DB;

$F = Business::where('name', 'متجر و — باقة محدودة')->value('id');
foreach ([1, 2, $F] as $bid) {
    if ($bid) {
        Ledger::ensureSystemAccounts((int) $bid);
    }
}
// إعدادات الفترة والتعديل
DB::table('settings')->whereIn('key', ['books_closed_through', 'vat_filed_through', 'supplier_bills.mode'])->whereIn('business_id', array_filter([1, 2, $F]))->delete();
DB::table('products')->where('sku', 'like', 'T5B-%')->get(['id'])->each(function ($p) {
    DB::table('stock_adjustments')->where('product_id', $p->id)->delete();
    DB::table('inventory_movements')->where('product_id', $p->id)->delete();
    DB::table('branch_stocks')->where('product_id', $p->id)->delete();
});
DB::table('products')->where('sku', 'like', 'T5B-%')->delete();
// رصيد الفرع الرئيسيّ لصنفَي T3 (ورد/شريط): يُنشئه النظامان كسولًا بكمّيّة الصنف بلا حركة إن غاب، فيُظهر فحصُ رصيد سيناريوهات التحويل/التوريد فرقًا وهميًّا؛ نزرعه هنا (idempotent) كي تُبنى القاعدة من البذرة وحدها
foreach (DB::table('products')->where('business_id', 1)->whereIn('sku', ['T3-ROSE', 'T3-BAISA'])->get(['id', 'quantity']) as $p) {
    if (! DB::table('branch_stocks')->where('branch_id', 1)->where('product_id', $p->id)->exists()) {
        DB::table('branch_stocks')->insert(['business_id' => 1, 'branch_id' => 1, 'product_id' => $p->id, 'quantity' => $p->quantity, 'created_at' => now(), 'updated_at' => now()]);
    }
}
echo json_encode(['F' => $F, 'shop1_branches' => DB::table('branches')->where('business_id', 1)->whereNull('deleted_at')->orderBy('id')->pluck('id')->all()])."\n";
