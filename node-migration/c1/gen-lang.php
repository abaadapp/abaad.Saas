<?php
/** C1 — يولّد server/app/core/validation/lang_data.ts من lang/ar/validation.php وlang/en/validation.php في إطار Laravel (لا يُحرَّر باليد) */
require dirname(__DIR__).'/t4/boot.php';
$l = app('translation.loader');
$j = fn ($loc) => json_encode($l->load($loc, 'validation', '*'), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
file_put_contents(dirname(__DIR__).'/server/app/core/validation/lang_data.ts', "/** مولَّد من c1/gen-lang.php — أسطر `validation` كما يقرؤها مترجم Laravel (العربيّة من lang/ar، والإنجليزيّة من الإطار) */\n/* eslint-disable */\nexport const LINES: Record<string, any> = {\n  ar: ".$j('ar').",\n  en: ".$j('en').",\n}\n");
echo 'lang: ar='.count(Illuminate\Support\Arr::dot($l->load('ar', 'validation', '*'))).' en='.count(Illuminate\Support\Arr::dot($l->load('en', 'validation', '*')))."\n";
