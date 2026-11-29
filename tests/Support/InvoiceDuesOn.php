<?php

namespace Tests\Support;

use App\Models\Business;
use App\Support\BoutiqueSwitches;

/**
 * سياسةُ #271 مُشعَلةٌ لكلّ متجرٍ يُنشأ في هذا الاختبار — فاتورةُ العميل تُستحقّ لبوتيكاتها.
 *
 * وهي مطفأةٌ لكلّ متجرٍ في التطبيق ما لم تُشعَل (`BoutiqueSwitches`)، فهذه الاختباراتُ تقيس
 * السياسةَ وهي مُشعَلة. والمطفأُ يحرسه `AShopWithoutBoutiquesKeepsEveryFigureTest`
 * و`AnInvoiceOwesNoBoutiqueWhileItsSwitchIsOffTest`.
 */
trait InvoiceDuesOn
{
    protected function setUpInvoiceDuesOn(): void
    {
        Business::created(fn (Business $b) => BoutiqueSwitches::testing((int) $b->id, BoutiqueSwitches::INVOICE_DUES));
    }
}
