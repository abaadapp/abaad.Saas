<?php
// C4 — SecurityHeaders نفسُه في Laravel: http/https × سياسةُ محتوى. يقرؤه c4/headers.mjs
require dirname(__DIR__).'/t4/boot.php';
$out = [];
foreach (['http', 'https'] as $scheme) foreach (['', "default-src 'none'", "frame-ancestors https://a.test", "default-src 'self'; frame-ancestors 'none'"] as $policy) {
    $response = new Illuminate\Http\Response('x');
    if ($policy !== '') $response->headers->set('Content-Security-Policy', $policy);
    $before = array_keys($response->headers->all());
    (new App\Http\Middleware\SecurityHeaders)->handle(Illuminate\Http\Request::create("$scheme://abaad.test/x"), fn () => $response);
    $added = array_diff_key($response->headers->all(), array_flip($before)); ksort($added);
    $out[] = ['secure' => $scheme === 'https', 'policy' => $policy, 'headers' => array_map(fn ($v) => $v[0], $added)];
}
echo json_encode($out, JSON_UNESCAPED_SLASHES);
