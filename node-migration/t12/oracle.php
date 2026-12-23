<?php
// T12 — ثوابت لوحة المنصّة من شيفرة Laravel نفسها (لا تُكتب باليد) → t12/data/constants.json
if (getenv('ABAAD_POC_DB') !== 'abaad_t12') { fwrite(STDERR, "REFUSED: هذا السكربت يعمل على فتحة t12 فقط (ABAAD_POC_DB=abaad_t12)\n"); exit(2); }
require dirname(__DIR__).'/t4/boot.php';
use App\Models\Sector;
use App\Support\Crm;
use App\Support\PlanFeatures;
use App\Support\CrmWebsiteInquiries;
use App\Support\Support;
$out = ['sectorIcons' => Sector::ICONS, 'sectorSystems' => Sector::SYSTEMS, 'crmStages' => ['new' => Crm::NEW, 'interested' => Crm::INTERESTED, 'qualified' => Crm::QUALIFIED, 'trial' => Crm::TRIAL, 'quotation' => Crm::QUOTATION, 'won' => Crm::WON, 'lost' => Crm::LOST], 'crmActive' => Crm::ACTIVE];
app()->setLocale("ar"); // الأصل العربيّ: المفاتيح نفسها، والإنجليزيّة تأتي من tr() لاحقًا
$out['awaitingPayment'] = \App\Models\Business::AWAITING_PAYMENT;
$out['panel'] = ['inquiryShape' => CrmWebsiteInquiries::inquiryShape(), 'inquiryAuthor' => CrmWebsiteInquiries::AUTHOR, 'unreadAfterKey' => CrmWebsiteInquiries::UNREAD_AFTER_KEY, 'crmIn' => \App\Models\CrmMessage::IN, 'docSigned' => \App\Models\PlatformDocument::SIGNED, 'selfSignup' => \App\Models\Business::SOURCE_SELF_SIGNUP, 'supportLive' => Support::LIVE];
$out['planOptions'] = PlanFeatures::options();
$map = fn (array $keys, callable $f) => array_combine($keys, array_map($f, $keys));
$out['crm'] = [
    'stages' => Crm::STAGES, 'boardStages' => Crm::boardStages(), 'sources' => Crm::SOURCES, 'statuses' => Crm::STATUSES, 'lostReasons' => Crm::LOST_REASONS, 'taskPriorities' => Crm::TASK_PRIORITIES, 'taskStatuses' => ['open', 'done', 'cancelled'],
    // الأصل العربيّ (لغة التطبيق ar): Node يمرّره إلى tr(locale, …) كما تفعل __()
    'stageLabel' => $map(Crm::STAGES, fn ($k) => Crm::stageLabel($k)), 'stageTone' => $map(Crm::STAGES, fn ($k) => Crm::stageTone($k)),
    'sourceLabel' => $map(Crm::SOURCES, fn ($k) => Crm::sourceLabel($k)), 'statusLabel' => $map(Crm::STATUSES, fn ($k) => Crm::statusLabel($k)),
    'lostReasonLabel' => $map(Crm::LOST_REASONS, fn ($k) => Crm::lostReasonLabel($k)), 'taskPriorityLabel' => $map(Crm::TASK_PRIORITIES, fn ($k) => Crm::taskPriorityLabel($k)),
    'taskStatusLabel' => $map(['open', 'done', 'cancelled'], fn ($k) => Crm::taskStatusLabel($k)),
];
file_put_contents(__DIR__.'/data/constants.json', json_encode($out, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT)."\n");
echo 'written: '.count($out)." keys\n";
