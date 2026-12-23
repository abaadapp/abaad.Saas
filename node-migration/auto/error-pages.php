<?php
// يولّد صفحات أخطاء Laravel (errors::minimal) كما هي لكلّ (حالة × لغة × رسالة) — أوراكل مقارنة صفحة الخطأ في Node
require __DIR__.'/../t4/boot.php';
use Illuminate\Support\Facades\View;
(new Illuminate\Foundation\Exceptions\RegisterErrorViewPaths())();
$out = [];
foreach (['en', 'ar'] as $loc) {
    app()->setLocale($loc);
    foreach ([[401, null], [402, null], [403, null], [403, 'ليس لديك صلاحية لهذا الإجراء'], [404, null], [419, null], [429, null], [500, null], [503, null]] as [$st, $msg]) {
        $e = new Symfony\Component\HttpKernel\Exception\HttpException($st, $msg ?? '');
        try { $html = View::make('errors::'.$st, ['exception' => $e])->render(); } catch (Throwable $t) { $html = null; }
        $out[] = ['locale' => $loc, 'status' => $st, 'message' => $msg, 'html' => $html];
    }
}
echo json_encode($out, JSON_UNESCAPED_UNICODE);
