<?php

// T3D — ثوابتُ المرتجع الجزئيّ وإلغاء الآجل بفاتورة والفترة المقفلة من شيفرة Laravel نفسها → t3d/data/constants.json
require dirname(__DIR__).'/t4/boot.php';

$messages = [];
foreach (['ar', 'en'] as $locale) {
    app()->setLocale($locale);
    $messages[$locale] = [
        // الفترة المقفلة (ClosedPeriod) — القوالب بمتغيّراتها الاسميّة
        'closed_books' => __('الدفاتر مقفلة حتى :through، فلا يُكتب قيدٌ بتاريخ :date. اختر تاريخًا بعده، أو يُعيد صاحبُ النشاط فتحَ الفترة من الإعدادات.'),
        'closed_vat' => __('قُدِّم إقرارُ الضريبة حتى :through، فلا يُكتب قيدٌ بتاريخ :date. اختر تاريخًا بعد :through.'),
        // تصحيح كمّيّة بند (OrderCorrection::setQuantity / OrderEditController::update)
        'not_this_order' => __('هذا البند ليس من هذه الفاتورة.'),
        'no_date' => __('لا يُعرف تاريخ هذه الفاتورة — لا تُصحَّح. وإن لزم إلغاؤها فذلك بابٌ آخر.'),
        'not_same_day' => __('انتهى يومُ هذه الفاتورة فأُقفلت — التصحيح في يوم البيع وحده. وما بعده إلغاءٌ كامل لا تعديلٌ في الأصل.'),
        'tax_changed' => __('تغيّر إعداد الضريبة منذ بيعت هذه الفاتورة، وتصحيحُ بندٍ فيها يُعيد حسابَ ضريبتها كلِّها بإعداد اليوم فتتغيّر ضريبةُ ما لم يُصحَّح. لا تُصحَّح بنودُها — ويبقى إلغاؤها كاملةً وبيعُها من جديد.'),
        'billed' => __('صدرت لهذا الطلب فاتورة عميل — صحّحها بإشعار دائن لا بتعديل البنود.'),
        'negative' => __('الكمية لا تكون سالبة.'),
        'unchanged' => __('لم تتغيّر الكمية.'),
        'last_line' => __('لا يمكن حذف آخر بند — الفاتورة لا تبقى بلا أصناف.'),
        'order_cancelled' => __('الفاتورة ملغاة — لا تُعدَّل.'),
        'line_gone' => __('حُذف هذا البند من الفاتورة قبل أن يصل تصحيحك.'),
        'line_changed' => __('تغيّر هذا البند من جهازٍ آخر — أعد فتح الفاتورة ثمّ صحّحها.'),
        'till_refusal' => __('عُدّلت بنود هذه البيعة قبل أن يحفظ النظام ما اشترته نقاطها، فلا يُعرف كم يعود منها بإرجاع بعض البنود. لا تُعدَّل بنودها — ويبقى إلغاؤها كاملةً، فتعود نقاطها كلّها.'),
        'paid_at_sale' => __('حُصِّل على هذه الفاتورة بعد البيع، وهذا التخفيض يتجاوز ما دُفع فيها — صحّحها بالاستبدال مع ردّ الفرق.'),
        'no_permission' => __('تصحيحُ فاتورةٍ صدرت يحتاج صلاحية — اطلبها من صاحب المتجر، أو اطلب منه التصحيح.'),
        'reason_required' => __('اكتب سبب التعديل — بدونه لا يُعرف لماذا تغيّرت الفاتورة.'),
        'reason_min' => __('السبب قصير جدًّا — اكتب ما يفهمه من يقرأ الفاتورة لاحقًا.'),
        'toast_line_deleted' => __('حُذف البند وصُحّحت الفاتورة'),
        'toast_fixed' => __('صُحّحت الفاتورة'),
        'fix_prefix' => __('تصحيح فاتورة: '),
        'rev_desc' => __('عكس: '),
        'rev_source' => __('عكس '),
        'cancel_reason' => __('حذف البيعة'),
        'cancel_default' => __('إلغاء الطلب'),
        'cancel_note_default' => __('إلغاء الطلب '),
        // إلغاء الطلب الداخل في فاتورة عميل (BilledOrderCancel)
        'cb_unknown' => __('الطلب :order في الفاتورة :invoice، وعليها إشعار دائن (:notes) لا يُعرف أي طلب يخص — وإلغاء الطلب يعكس إيراده وضريبته مرة أخرى. راجع التسوية مع المحاسب قبل الإلغاء، وإن عادت البضاعة فسجّلها بتعديل مخزون.'),
        'cb_mine' => __('الطلب :order في الفاتورة :invoice رُدّ منه بإشعار دائن سُمّي عنه (:notes) — إلغاؤه يعكس إيراده وضريبته مرة أخرى. ما بقي منه يُرَدّ بإشعار إرجاع آخر يسمّيه، وإن عادت البضاعة فسجّلها بتعديل مخزون.'),
        'cb_cuts' => __('الطلب :order في الفاتورة :invoice سُمّي عنه خصمٌ أو تصحيح، وقيدُ بيعته لا يتّسع لعكسه جزئيًّا — لا يُلغى تلقائيًّا. راجع التسوية مع المحاسب قبل الإلغاء.'),
        'cb_left' => __('الطلب :order في الفاتورة :invoice، ولم يبقَ منها ما يغطي مبلغه وضريبته — إلغاؤه ينقص أكثر مما بقي عليها. راجع التسوية مع المحاسب قبل الإلغاء.'),
        'cn_exceeds' => __('لا يتجاوز إشعارُ الدائن قيمةَ الفاتورة.'),
        'filed_cancel' => __('هذه الفاتورة داخلةٌ في إقرارٍ ضريبيّ قُدِّم في :date — لا تُلغى. وتصحيحُها يكون بإشعارِ دائنٍ في فترةٍ مفتوحة.'),
    ];
}
@mkdir(__DIR__.'/data');
file_put_contents(__DIR__.'/data/constants.json', json_encode(['MESSAGES' => $messages, 'CN_SOURCE_ORDER_CANCELLED' => \App\Support\CustomerInvoices::NOTE_ORDER_CANCELLED, 'CN_SOURCE_MANUAL' => \App\Support\CustomerInvoices::NOTE_MANUAL, 'SETTING_BOOKS' => \App\Support\BooksPeriod::SETTING, 'LINE_KIND' => \App\Models\OrderEdit::LINE, 'LINE_EDITS' => [\App\Models\OrderEdit::LINE, \App\Models\OrderEdit::ADDON, \App\Models\OrderEdit::ADD_LINE, \App\Models\OrderEdit::REPLACE_LINE], 'REMOVAL_LINE' => \App\Models\OrderLineRemoval::LINE, 'VAT_RULE' => \App\Support\VatLines::RULE, 'FIX_SOURCE_NOTE' => 'تعديل فاتورة', 'CANCEL_KIND' => \App\Models\OrderEdit::CANCEL], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
echo "t3d constants\n";
