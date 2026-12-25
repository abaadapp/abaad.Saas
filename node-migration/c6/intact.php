<?php

// C6 — أيصدّق Laravel بصمةَ ما وُقّع؟ (‎PlatformDocuments::intact‎)   php c6/intact.php <معرّف المستند>
require dirname(__DIR__).'/t4/boot.php';
$doc = App\Models\PlatformDocument::findOrFail((int) $argv[1]);
echo $doc->status, ' ', App\Support\PlatformDocuments::intact($doc) ? 'intact' : 'broken', "\n";
