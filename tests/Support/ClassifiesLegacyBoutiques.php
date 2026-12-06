<?php

namespace Tests\Support;

use App\Models\Boutique;

/**
 * اختباراتُ ما قبل التصنيف: بوتيكٌ يُنشأ فيها بلا استبيان يُعامَل **وكيلًا** مجاب العقد، وبـ`presentation = principal` أصيلًا معتمَدًا.
 *
 * هذا للاختبارات القديمة وحدها (كلُّ بوتيكٍ فيها كان يُقيَّد وكيلًا بمجرّد تشغيل المفتاح)؛ والافتراضيّ الحقيقيّ لكلّ بوتيك
 * «غير مصنَّف» (`Boutique::deriveClassification`) وتحرسه اختباراتُ التصنيف التي تُعيد `boutiquesStartUnclassified()` صحيحة.
 */
trait ClassifiesLegacyBoutiques
{
    protected function boutiquesStartUnclassified(): bool
    {
        return false;
    }

    protected function setUpClassifiesLegacyBoutiques(): void
    {
        if ($this->boutiquesStartUnclassified()) {
            return;
        }

        Boutique::saving(function (Boutique $b): void {
            if ($b->contract_ref !== null && ! $b->isDirty('presentation')) {
                return;
            }
            $b->classificationEffectiveFrom = '2000-01-01';
            $principal = $b->presentation === Boutique::CLASS_PRINCIPAL;
            foreach (['accrual_q1', 'accrual_q2', 'accrual_q3', 'accrual_q6'] as $q) {
                $b->{$q} = Boutique::YES;
            }
            $b->accrual_q4 = $b->accrual_q5 = $principal ? Boutique::NO : Boutique::YES;
            $b->contract_ref ??= 'ع 1';
            $b->accrual_signoff_ref = $principal ? 'اعتماد 1' : null;
            $b->refreshClassification();
        });
    }
}
