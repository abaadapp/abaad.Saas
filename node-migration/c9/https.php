<?php
// C9 — nginx في الإنتاج يقول لـPHP إنّ الطلب https (fastcgi_param HTTPS). هنا يقولها رأسُ الطلب، فيُقاس المرجعُ كما يعمل (c9/https.mjs)
if (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https') {
    $_SERVER['HTTPS'] = 'on';
}
