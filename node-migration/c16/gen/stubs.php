<?php

/** C16 — ما جوابُه ثابتٌ في هذه البيئة */
return [
    // القاموسُ تكتبه السلاسلُ (t5/lang.ts)، فلا يُقرأ من هنا
    'App\Http\Middleware\HandleInertiaRequests::translations' => 'return null',
    // استثناءٌ يسأل القاعدةَ في بانيه: لا يُبنى هنا (التحصيلُ المكرّر من شاشته عند C6)، فإن بُلغ يومًا قيل
    'App\Exceptions\CollectionLooksRepeated::__construct' => "R.raise(new Error('CollectionLooksRepeated is not ported here'))",
    // وسيطٌ بالمرجع يجمع الأخطاء، ولا سلّةَ في واتساب فيها طلبٌ مخصّص: إن بلغه أحدٌ يومًا سقط بصوته لا بصمت (وكذلك عند C9)
    'App\Support\CustomArrangement::readField' => 'return R.raise(new R.Unsupported("C16: CustomArrangement::readField (وسيطٌ بالمرجع) لا يُترجَم"))',
    // ‎$also‎ دالّةٌ مجهولةُ التزامن فيصير الشرطُ كلُّه غيرَ متزامن؛ ولا أحدَ يمرّرها في هذا القسم — ومن مرّرها غيرَ متزامنةٍ يومًا سقط بصوته
    'App\Support\Search::match' => 'for (const [, $word] of R.each(Search.words($term))) { $query.where(($w: any) => { Search.any($w, $columns, $word); if ($also != null && R.fn($also)($w, $word) instanceof Promise) throw new R.Unsupported("C16: Search::match ($also) غير متزامنة") }) }; return $query',
    // مولّدُ ‎yield‎: ملفّاتُ المجلّد كلُّها بمساراتها
    'App\Support\Archive\Builder::walk' => 'return R.l(...File.allFiles($dir).vals().map((f: any) => f.getPathname()))',
];
