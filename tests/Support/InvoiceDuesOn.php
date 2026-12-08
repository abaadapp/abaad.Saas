<?php

namespace Tests\Support;

use App\Models\Business;
use App\Support\BoutiqueSwitches;

/**
 * سياسةُ #271 مشغّلةٌ لكلّ متجرٍ يُنشأ في هذا الاختبار — فاتورةُ العميل تُستحقّ لبوتيكاتها.
 *
 * وهي مطفأةٌ وغيرُ متاحةٍ لكلّ متجرٍ ما لم تُشغَّل (`AccountingPolicies`)، فهذه الاختباراتُ تقيس
 * السياسةَ مشغّلة. والمطفأُ يحرسه `AShopWithoutBoutiquesKeepsEveryFigureTest`
 * و`AnInvoiceOwesNoBoutiqueWhileItsSwitchIsOffTest`.
 */
trait InvoiceDuesOn
{
    use TurnsAccountingPoliciesOn;

    protected function setUpInvoiceDuesOn(): void
    {
        Business::created(fn (Business $b) => $this->policyOn((int) $b->id, BoutiqueSwitches::INVOICE_DUES));
    }
}
