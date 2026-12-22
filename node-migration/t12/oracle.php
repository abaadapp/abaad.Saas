<?php
// T12 — ثوابت لوحة المنصّة من شيفرة Laravel نفسها (لا تُكتب باليد) → t12/data/constants.json
require dirname(__DIR__).'/t4/boot.php';
use App\Models\Sector;
use App\Support\Crm;
$out = ['sectorIcons' => Sector::ICONS, 'sectorSystems' => Sector::SYSTEMS, 'crmStages' => ['new' => Crm::NEW, 'interested' => Crm::INTERESTED, 'qualified' => Crm::QUALIFIED, 'trial' => Crm::TRIAL, 'quotation' => Crm::QUOTATION, 'won' => Crm::WON, 'lost' => Crm::LOST], 'crmActive' => Crm::ACTIVE];
file_put_contents(__DIR__.'/data/constants.json', json_encode($out, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT)."\n");
echo 'written: '.count($out)." keys\n";
