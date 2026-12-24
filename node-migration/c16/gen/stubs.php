<?php

/** C16 — ما جوابُه ثابتٌ في هذه البيئة */
return [
    // استثناءٌ يسأل القاعدةَ في بانيه: لا يُبنى هنا (التحصيلُ المكرّر من شاشته عند C6)، فإن بُلغ يومًا قيل
    'App\Exceptions\CollectionLooksRepeated::__construct' => "R.raise(new Error('CollectionLooksRepeated is not ported here'))",
];
