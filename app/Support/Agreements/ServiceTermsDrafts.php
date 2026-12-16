<?php

namespace App\Support\Agreements;

use App\Models\PlatformDocumentTemplate;
use RuntimeException;

/**
 * مسوّداتُ شروط الخدمات — عربيّةً وإنجليزيّة، من `database/data/abaad-terms/*.json`.
 *
 * مسوّداتٌ **لم تُعتمد** ولا يعتمدها الكود: كلُّ نصٍّ يحمل بندَ «مسوّدة — بانتظار المراجعة القانونيّة»،
 * وحالتُه `draft`. ولا يكتب فوق صفٍّ موجود: ما عدّله المديرُ أو اعتُمد يبقى كما هو، فتكرارُ التشغيل آمن.
 *
 * ليست بذرةَ بياناتٍ تجريبيّة (ولذا ليست في `database/seeders`): محتوى كتالوجٍ تزرعه الهجرةُ على الإنتاج أيضًا،
 * كما تفعل `Addons\IntegrationAddons::seed`.
 */
final class ServiceTermsDrafts
{
    /** بندُ المسوّدة — يُضاف إلى كلّ نصٍّ لا يحمله */
    private const NOTICE_AR = ['h' => '[مسوّدة — بانتظار المراجعة القانونية]', 'b' => 'هذا النص مسوّدة أولى كُتبت للمراجعة القانونية ولم يُعتمد، ولا يُصدر به اتفاقٌ ملزم قبل اعتماده قانونيًّا. يُحذف هذا البند عند الاعتماد.'];

    private const NOTICE_EN = ['h' => '[DRAFT - AWAITING LEGAL REVIEW]', 'b' => 'This text is a first draft written for legal review and has not been approved. No binding agreement may be issued with it before legal approval. Delete this clause on approval.'];

    /** @return list<string> رموزُ ما زُرع هذه المرّة */
    public static function run(): array
    {
        $dir = database_path('data/abaad-terms');
        $general = self::read($dir.'/general.json');
        $services = self::read($dir.'/services.json');

        $seeded = [];
        foreach ([self::GENERAL_CODE => $general] + $services as $code => $data) {
            if (PlatformDocumentTemplate::serviceTerms()->where('service_code', $code)->exists()) {
                continue;
            }
            $t = new PlatformDocumentTemplate([
                'name' => $data['name'], 'service' => $data['name'],
                'title' => $data['title'], 'title_en' => $data['title_en'] ?? null,
                'terms' => self::withNotice($data['terms'], self::NOTICE_AR),
                'terms_en' => self::withNotice($data['terms_en'] ?? [], self::NOTICE_EN),
                'includes_plan' => false, 'includes_amount' => false, 'active' => true, 'version' => 1,
                'service_code' => $code, 'section_sort' => (int) ($data['section_sort'] ?? 100),
                'legal_status' => PlatformDocumentTemplate::LEGAL_DRAFT,
                'seed_key' => 'terms-'.$code,
            ]);
            $t->save();
            $t->recordVersion(null);
            $seeded[] = $code;
        }

        return $seeded;
    }

    private const GENERAL_CODE = 'general';

    /** @param list<array{h:string,b:string}> $terms */
    private static function withNotice(array $terms, array $notice): array
    {
        $first = (string) ($terms[0]['h'] ?? '');
        foreach (PlatformDocumentTemplate::DRAFT_MARKERS as $marker) {
            if (str_starts_with($first, $marker)) {
                return array_values($terms);
            }
        }

        return array_values([$notice, ...$terms]);
    }

    private static function read(string $path): array
    {
        $data = is_file($path) ? json_decode((string) file_get_contents($path), true) : null;
        if (! is_array($data)) {
            throw new RuntimeException('Missing service terms data: '.$path);
        }

        return $data;
    }
}
