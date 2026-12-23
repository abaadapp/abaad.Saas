<?php
// C3 — أغلفةُ PHP لدوالَّ لا تُنادى مباشرةً (خاصّة، أو تأخذ نموذجًا)
class C3Fn {
    public static function amount($v, $c) { return App\Support\Money::amount((float) $v, $c); }
    public static function portion($h, $l, $m) { $u = new App\Models\User; $u->forceFill(['hired_on' => $h, 'left_on' => $l]); return App\Support\PayrollDraft::share($u, Carbon\Carbon::parse($m)); }
    public static function floor6($v) { return (new ReflectionMethod(App\Support\InvoiceLoyalty::class, 'floor'))->invoke(null, (float) $v); }
    public static function round6($v) { return round((float) $v, 6); }
    public static function policy($v) { return (new ReflectionMethod(App\Support\AccountingPolicies::class, 'parse'))->invoke(null, $v); }
    public static function phone($v) { return App\Support\WhatsAppPhone::normalize($v); }
    public static function json($v) { return json_encode(json_decode($v, true)); }
}
