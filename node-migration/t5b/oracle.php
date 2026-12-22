<?php

// T5B — ثوابتُ كتابة المخزون والمنتج (تعديلات، جرد فوريّ، حركة يدويّة، منتج بلا صور/وصفات/مقاسات) من شيفرة Laravel نفسها → t5b/data/constants.json
require dirname(__DIR__).'/t4/boot.php';

use App\Models\StockAdjustment;
use App\Support\StockLedger;
use App\Support\StockLosses;
use App\Support\Waste;

$msg = [];
foreach (['ar', 'en'] as $loc) {
    app()->setLocale($loc);
    $msg[$loc] = [
        // قوالب التحقّق التي لا تغطّيها ثوابت T5-0
        'v_date' => trans('validation.date'),
        'v_not_in' => trans('validation.not_in'),
        'v_exists' => trans('validation.exists'),
        'v_unique' => trans('validation.unique'),
        'v_integer' => trans('validation.integer'),
        'v_array' => trans('validation.array'),
        'v_required' => trans('validation.required'),
        'attributes' => (array) trans('validation.attributes'),
        // التعديلات
        'zero_delta' => __('تعديلٌ بصفرٍ لا يُغيّر شيئًا'),
        'delta_integer' => __('الكمية أعدادٌ صحيحة — لا كسور'),
        'branch_required' => __('يجب تحديد الفرع قبل أي إضافة أو تعديل على المخزون.'),
        'branch_invalid' => __('الفرع المحدد غير صالح.'),
        'only_n' => __('رصيد :branch من هذا الصنف :n فقط — لا يمكن صرف أكثر منه.'),
        'adj_saved' => __('سُجّل التعديل'),
        'adj_desc' => __('تعديل مخزون: '),
        // الجرد الفوريّ
        'count_branch_required' => __('يجب تحديد الفرع قبل تطبيق الجرد.'),
        'loss_note' => __('كمية معدومة — :branch: طُرح :counted من :book'),
        'count_note' => __('جرد فعلي — :branch: الدفتري :book والمعدود :counted'),
        'count_item_desc' => __('فاقد جرد — :branch (:n صنفًا)'),
        'count_gain_desc' => __('زيادة جرد — :branch (:n صنفًا)'),
        'loss_toast' => __('خُصمت الكمية المعدومة من :n صنفًا'),
        'count_toast' => __('تمت تسوية :n صنفًا بعد الجرد'),
        // الحركة اليدويّة
        'no_diff' => __('لا فرق — لم تتغيّر الكمية'),
        'move_saved' => __('تم تسجيل حركة المخزون'),
        // المنتج
        'saved' => __('حُفظ'),
        'p_added' => __('تم إضافة المنتج بنجاح'),
        'p_updated' => __('تم تحديث المنتج بنجاح'),
        'p_deleted' => __('تم حذف المنتج'),
        'unknown_category' => __('قسم غير معروف'),
        'no_adjust_permission' => __('ليس لديك صلاحية تسوية كمية المخزون — احفظ المنتج بكميته كما هي.'),
        'overdraw' => __('لا يكفي رصيد الفرع «:branch» للمنتج «:product»: فيه :have وهذا التعديل ينقص :need. غيّر الفرع الحالي إلى فرعٍ يحوي الكمية أو انقل المخزون بين الفروع أوّلًا.'),
        'manual_desc' => __('تعديل يدوي: '),
        'opening_desc' => __('رصيد افتتاحي: '),
        'plan_limit' => __('بلغت حدّ باقة «:plan»: :cap من :label. رقِّ الباقة لإضافة المزيد.'),
        'plan_label' => __('المنتجات'),
        'toggle_on' => __('فُعّل «:name» — عاد يُباع في القنوات المختارة له.'),
        'toggle_off' => __('عُطّل «:name» — لا يُباع في نقطة البيع ولا في المتجر الإلكتروني، ورصيدُه وتاريخه كما هما.'),
        'stock_warning' => __('«:name» في مخزونك منه :qty — وحذفُه يُنقص قيمةَ المخزون بمقداره. عطّله ليختفي من نقطة البيع ويبقى رصيدُه وتاريخه، أو أكّد الحذف.'),
        'delete_anyway' => __('احذفه على أيّ حال'),
        'no_permission' => __('ليس لديك صلاحية لهذا الإجراء.'),
        'gift_exists' => __('كرت الهدية موجود في منتجاتك — عدّله بدل إضافة كرت آخر.'),
    ];
}

$vec = [];
// Waste::normalizeDelta على الأسباب الخمسة وإشارات مختلفة
foreach (StockAdjustment::REASONS as $r) {
    foreach ([-7, -1, 1, 5] as $d) {
        $vec['normalize'][] = [$r, $d, (int) Waste::normalizeDelta($r, (float) $d)];
    }
}

file_put_contents(__DIR__.'/data/constants.json', json_encode([
    'MESSAGES' => $msg,
    'REASONS' => StockAdjustment::REASONS,
    'LOSS_SOURCE' => StockLosses::SOURCE,
    'LOSS_METHOD' => StockLosses::EXPENSE_METHOD,
    'OPENING' => StockLedger::OPENING,
    'MANUAL' => StockLedger::MANUAL,
    'STOCKTAKE_LOSS' => StockAdjustment::STOCKTAKE_LOSS,
    'STOCKTAKE_GAIN' => StockAdjustment::STOCKTAKE_GAIN,
    'SA_MODEL' => StockAdjustment::class,
    'MOVEMENT_MODEL' => \App\Models\InventoryMovement::class,
    'PRODUCT_MODEL' => \App\Models\Product::class,
    'GIFT_CARD_BUSINESSES' => array_map('intval', (array) config('storefront.ribbon_gift_card_product_businesses', [])),
    'VECTORS' => $vec,
], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
echo "t5b oracle ok\n";
