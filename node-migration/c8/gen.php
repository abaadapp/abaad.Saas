<?php

/** C8 — ما يزيد على إعداد المولّد عند C6 */

/**
 * ما لا يفهمه المولّدُ من نصّ Laravel يُكتب له بما يساويه. المعاملُ بالمرجع (‎&$from‎، ‎&$gather‎) علبةٌ يحملها المنادي (‎Box‎ في render/runtime.ts):
 * [الملف => [النصُّ => بديلُه]]؛ وما لم يعد في ملفّه بعدده يُسقط التوليد.
 */
function c8_rewrites(): array
{
    $gather = '?array &$gather = null'; $box = '?\C8\Box $gather = null';
    return [
        // اسمُ متغيّرٍ من متغيّر، ولا قيمةَ له إلّا الاثنتان
        'Support/Ledger.php' => ['${$side} = round($own - $left[$key], 3);' => ['if ($side === \'debit\') { $debit = round($own - $left[$key], 3); } else { $credit = round($own - $left[$key], 3); }', 1]],
        // رسالةٌ أعلى رتبةً على مجموعة
        'Support/Demo.php' => ['$o->items->flatMap->addons->pluck' => ['$o->items->flatMap(fn ($i) => $i->addons)->pluck', 1]],
        'Support/OrderCorrection.php' => [
            $gather => [$box, 4],
            ']], channel: $channel);' => [']], $channel);', 1],
            '$gather[\'recipe\']' => ['$gather->v[\'recipe\']', 3],
            '$gather[\'addon\']' => ['$gather->v[\'addon\']', 5],
            'private static function returnGathered(Order $order, array $gather)' => ['private static function returnGathered(Order $order, \C8\Box $gather)', 1],
            '$gather = [\'recipe\' => [], \'addon\' => []];' => ['$gather = new \C8\Box([\'recipe\' => [], \'addon\' => []]);', 1],
        ],
        'Support/CustomArrangement.php' => [
            'string $key, array &$errors): array' => ['string $key, \C8\Box $errors): array', 1],
            '$values = self::readField($f, $raw, $key, $errors);' => ['$held = new \C8\Box($errors); $values = self::readField($f, $raw, $key, $held); $errors = $held->v;', 1],
            // أربعتُها داخل ‎readField‎؛ والخامسةُ (مسافاتُها أكثر) في المنادي وتبقى
            "\$errors[\$key] = __('«:name» يقبل خيارًا واحدًا.'" => ["\$errors->v[\$key] = __('«:name» يقبل خيارًا واحدًا.'", 1],
            "\$errors[\$key] = __('خيار غير متاح في «:name».'" => ["\$errors->v[\$key] = __('خيار غير متاح في «:name».'", 1],
            "\$errors[\$key] = __('«:name» رقم.'" => ["\$errors->v[\$key] = __('«:name» رقم.'", 1],
            "\$errors[\$key] = __('«:name» أطول من :max حرفًا.'" => ["\$errors->v[\$key] = __('«:name» أطول من :max حرفًا.'", 1],
        ],
        'Support/OrderLineRemovals.php' => [
            'array &$children, array &$links): void' => ['\C8\Box $children, \C8\Box $links): void', 1],
            'self::follow($table, [$id], $children, $links);' => ['$c = new \C8\Box($children); $l = new \C8\Box($links); self::follow($table, [$id], $c, $l); $children = $c->v; $links = $l->v;', 1],
            '$links[] = [$pointer' => ['$links->v[] = [$pointer', 1],
            '$children[$child] = array_merge($children[$child] ?? [], $rows);' => ['$children->v[$child] = array_merge($children->v[$child] ?? [], $rows);', 1],
        ],
        // القسمةُ إلى أعلى: المقسومُ لا يكون سالبًا (نقاطٌ وخصمٌ بالبيسة) والقاسمُ موجب
        'Support/TillRedemption.php' => [
            '->dividedBy($l, RoundingMode::Ceiling)' => ['->plus($l - 1)->quotient($l)', 1],
            '->dividedBy($g0, RoundingMode::Ceiling)' => ['->plus($g0 - 1)->quotient($g0)', 1],
        ],
        'Support/OrderTransition.php' => [
            '?string &$from = null' => ['?\C8\Box $out = null', 1],
            '        $from = null;' => ['', 1],
            '&$from, ' => ['$out, ', 1],
            '$from = $fresh->status;' => ['$from = $fresh->status; if ($out !== null) { $out->v = $from; }', 1],
        ],
        'Support/CustomerInvoicePreparations.php' => [
            '?string &$from = null' => ['?\C8\Box $out = null', 1],
            '$scope, $to, &$from)' => ['$scope, $to, $out)', 1],
            '$from = (string) $prep->status;' => ['$from = (string) $prep->status; if ($out !== null) { $out->v = $from; }', 1],
        ],
        // ‎status‎ عند محرّك C1 حقلٌ لا دالّة
        'Http/Controllers/Admin/CollectOnDeliveryController.php' => [
            'throw ValidationException::withMessages([\'duplicate\' => $e->getMessage()])->status(409);' => ['throw \C8\Refusal::status(ValidationException::withMessages([\'duplicate\' => $e->getMessage()]), 409);', 1],
        ],
        'Http/Controllers/Admin/OrderDetailController.php' => [
            'if ($error = OrderTransition::apply($order, $data[\'status\'], $from, $pieces, $lines)) {' => ['$out = new \C8\Box(null); $error = OrderTransition::apply($order, $data[\'status\'], $out, $pieces, $lines); $from = $out->v; if ($error) {', 1],
        ],
        'Http/Controllers/Admin/PreparationController.php' => [
            'if ($error = OrderTransition::apply($order, $data[\'status\'], $from, $pieces, $lines)) {' => ['$out = new \C8\Box(null); $error = OrderTransition::apply($order, $data[\'status\'], $out, $pieces, $lines); $from = $out->v; if ($error) {', 1],
            'if ($error = CustomerInvoicePreparations::move($this->bid(), $id, $this->scope(), $data[\'status\'], $from)) {' => ['$out = new \C8\Box(null); $error = CustomerInvoicePreparations::move($this->bid(), $id, $this->scope(), $data[\'status\'], $out); $from = $out->v; if ($error) {', 1],
        ],
    ];
}
/** نصُّ كلّ ملفٍّ يُعرف بنفسه: يُستبدل ما يطابق نصَّ ملفٍّ مذكورٍ أعلاه */
function c8_source(string $code): string
{
    static $known = null;
    if ($known === null) {
        foreach (c8_rewrites() as $file => $pairs) {
            $was = $now = file_get_contents(app_path($file));
            foreach ($pairs as $from => [$to, $times]) {
                $n = substr_count($now, $from);
                if ($n !== $times) { fwrite(STDERR, "c8/gen.php: $file تغيّر: «{$from}» $n لا $times\n"); exit(1); }
                $now = str_replace($from, $to, $now);
            }
            $known[md5($was)] = $now;
        }
    }

    return $known[md5($code)] ?? $code;
}
function c8_config(array $config): array
{
    $config['externals'] += ['C8\Box' => 'Box', 'C8\Refusal' => 'WithStatus'];
    // الحدثُ ومراقبُه (‎OrderObserver‎) ومستمعُه: render/events.ts
    $config['natives']['App\Events\OrderStatusChanged'] = 'render/events.js';

    return $config;
}
/** ما عولج أعلاه من المعاملات بالمرجع */
const C8_BY_REFERENCE = ['App\Support\OrderTransition::apply', 'App\Support\CustomerInvoicePreparations::move', 'App\Support\OrderCorrection::moveStock', 'App\Support\OrderCorrection::moveComponents', 'App\Support\OrderCorrection::moveStandaloneAddon', 'App\Support\OrderCorrection::releaseAddons', 'App\Support\CustomArrangement::readField', 'App\Support\OrderLineRemovals::follow'];
