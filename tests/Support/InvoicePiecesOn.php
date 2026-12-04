<?php

namespace Tests\Support;

use App\Models\Business;
use App\Support\BoutiqueSwitches;

/**
 * سياسةُ #277 مشغّلةٌ لكلّ متجرٍ يُنشأ في هذا الاختبار — قطعُ البوتيك داخل باقات فاتورة العميل.
 *
 * مفتاحٌ مستقلٌّ عن مستحقّ بنود الفاتورة (`InvoiceDuesOn`): لا يشغّله ولا يشغّل غيرَه. والصنفُ
 * يستعمل معه `TurnsAccountingPoliciesOn` (مباشرةً أو عبر `InvoiceDuesOn`). والمطفأُ يحرسه
 * `ABundlePieceOnAnInvoiceOwesNothingWhileItsKeyIsOffTest`.
 */
trait InvoicePiecesOn
{
    abstract protected function policyOn(int $businessId, string $key, bool $on = true): void;

    protected function setUpInvoicePiecesOn(): void
    {
        Business::created(fn (Business $b) => $this->policyOn((int) $b->id, BoutiqueSwitches::INVOICE_PIECES));
    }
}
