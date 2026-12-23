<?php
// C3 — بديلُ dns_get_record داخل فضاء الأسماء الذي تُنادى منه (ManualDnsProvider): لا سؤالَ شبكةٍ. C3_DNS: {"host":["target",…]} · غائبٌ = [] · null = تعذّر السؤال · "throw" = عطب
namespace App\Support\Website\Domain;
function dns_get_record(string $host, int $type) {
    $m = json_decode(getenv('C3_DNS'), true);
    if (($m[$host] ?? null) === 'throw') throw new \RuntimeException('boom');
    if (array_key_exists($host, $m) && $m[$host] === null) return false;
    return array_map(fn ($t) => preg_match('/^[\d.]+$/', $t) ? ['type' => 'A', 'ip' => $t] : ['type' => 'CNAME', 'target' => $t], $m[$host] ?? []);
}
