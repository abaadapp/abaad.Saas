<?php

// ما كتبته تشغيلاتٌ سابقة لـT3 وT3B في المتجرين 1 و2 — يُزال بقيوده وحركاته ونقاطه وسنداته، وتعود الإعدادات التي يغيّرها T3B إلى غيابها.
// يُستدعى من t3/seed.php وt3b/seed.php معًا: كلٌّ منهما يبدأ من دفترٍ نظيف فلا يكسر أحدُهما الآخر.
use Illuminate\Support\Facades\DB;

const T3B_SETTINGS = ['loyalty_enabled', 'loyalty_earn_rate', 'loyalty_redeem_enabled', 'loyalty_redeem_min', 'loyalty_redeem_mode', 'loyalty_redeem_points',
    'loyalty_redeem_value', 'loyalty_redeem_percent', 'loyalty_redeem_min_invoice', 'loyalty_redeem_max_pct', 'loyalty_redeem_max_amount', 'pay_credit',
    'customer_alerts_enabled', 'customer_sale_blocking_enabled', 'customer_block_manager_override'];

$old = DB::table('orders')->whereIn('business_id', [1, 2])->pluck('id');
$receipts = DB::table('customer_payments')->whereIn('business_id', [1, 2])->pluck('id');
DB::table('journal_entries')->where('sourceable_type', App\Models\Order::class)->whereIn('sourceable_id', $old)->delete();
DB::table('journal_entries')->where('sourceable_type', App\Models\CustomerPayment::class)->whereIn('sourceable_id', $receipts)->delete();
// T3C: فواتير العملاء وإشعاراتها (تُحذف مع بنودها وتخصيصاتها وربطها بالطلبات بالسلسلة) وقيودها
$cinv = DB::table('customer_invoices')->whereIn('business_id', [1, 2])->pluck('id');
$notes = DB::table('customer_credit_notes')->whereIn('business_id', [1, 2])->pluck('id');
DB::table('journal_entries')->whereIn('business_id', [1, 2])->where(fn ($q) => $q->where(fn ($w) => $w->where('sourceable_type', App\Models\CustomerInvoice::class)->whereIn('sourceable_id', $cinv))
    ->orWhere(fn ($w) => $w->where('sourceable_type', App\Models\CustomerCreditNote::class)->whereIn('sourceable_id', $notes)))->delete();
DB::table('transactions')->whereIn('order_id', $old)->delete();
DB::table('inventory_movements')->whereIn('product_id', DB::table('products')->where('sku', 'like', 'T3-%')->pluck('id'))->delete();
DB::table('activity_logs')->whereIn('business_id', [1, 2])->where(fn ($q) => $q->whereIn('action', ['checkout'])
    ->orWhere(fn ($q) => $q->where('subject_type', 'customer_payment'))
    ->orWhere(fn ($q) => $q->where('subject_type', 'customer')->where('action', 'updated'))
    ->orWhere(fn ($q) => $q->where('subject_type', 'customer_invoice'))
    ->orWhere(fn ($q) => $q->where('subject_type', 'customer_credit_note'))
    ->orWhere(fn ($q) => $q->where('subject_type', 'order')->where('action', 'updated')->where(fn ($w) => $w->where('description', 'like', 'عدّل كمية%')->orWhere('description', 'like', 'حذف بند%')->orWhere('description', 'like', 'تعذّر ترحيل%')))
    ->orWhere(fn ($q) => $q->where('subject_type', 'order')->whereIn('action', ['deleted', 'status'])))->delete();
DB::table('point_transactions')->whereIn('business_id', [1, 2])->delete();
DB::table('coupon_redemptions')->whereIn('business_id', [1, 2])->delete();
DB::table('customer_payments')->whereIn('id', $receipts)->delete();
DB::table('customer_credit_notes')->whereIn('id', $notes)->delete();
DB::table('customer_invoices')->whereIn('id', $cinv)->delete();
DB::table('orders')->whereIn('id', $old)->delete();
DB::table('settings')->whereIn('business_id', [1, 2])->whereIn('key', T3B_SETTINGS)->delete();
