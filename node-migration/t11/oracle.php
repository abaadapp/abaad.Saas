<?php
// T11 — ثوابت واتساب يولّدها Laravel نفسه (لا نسخٌ يدويّ): تسميات الحال والأحداث ومعايير الصندوق وقائمة الطلبات الآليّة.
require dirname(__DIR__).'/t4/boot.php';
use App\Support\{WhatsAppEvent, WhatsAppStatus, WhatsAppInbox, WhatsAppMedia, WhatsAppConversations, WhatsAppTemplates, WhatsAppMode};
$o = [
    'EVENT_LABELS' => WhatsAppEvent::LABELS,
    'STATUS_LABELS' => WhatsAppStatus::LABELS,
    'SKIP_REASONS' => WhatsAppStatus::SKIP_REASONS,
    'STATUS_TERMINAL' => WhatsAppStatus::TERMINAL,
    'SHOWN' => WhatsAppConversations::SHOWN,
    'INBOX' => ['PER_PAGE' => WhatsAppInbox::PER_PAGE, 'THREAD_PAGE' => WhatsAppInbox::THREAD_PAGE, 'NOTICES_PER_PAGE' => WhatsAppInbox::NOTICES_PER_PAGE, 'WINDOW_HOURS' => WhatsAppInbox::WINDOW_HOURS, 'FOLLOW_UP_EVENT' => WhatsAppInbox::FOLLOW_UP_EVENT, 'MAX_BODY' => WhatsAppInbox::MAX_BODY],
    'MEDIA' => ['MAX_FILES' => WhatsAppMedia::MAX_FILES, 'MAX_KB' => WhatsAppMedia::MAX_KB, 'EXTENSIONS' => WhatsAppMedia::EXTENSIONS, 'INBOUND_KINDS' => WhatsAppMedia::INBOUND_KINDS],
    'GUIDED_ORDERS_BUSINESSES' => array_values(array_map('intval', (array) config('whatsapp.guided_orders_businesses', []))),
    'APPROVED' => WhatsAppTemplates::APPROVED,
    'DEFAULT_MODE' => WhatsAppMode::DEFAULT,
];
@mkdir(__DIR__.'/data', 0700, true);
file_put_contents(__DIR__.'/data/constants.json', json_encode($o, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT));
echo 'written: '.count($o)." keys\n";
