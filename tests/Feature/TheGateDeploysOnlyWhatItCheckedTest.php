<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * لا يُنشر رأسٌ لم تفحصه البوّابة.
 *
 * ═══ العطب ═══
 *
 * «Deploy Main» تنطلق حين تكتمل CI، وتسحب رأسَ main كما هو ساعتَها. فدفعتان
 * متتاليتان: تكتمل CI للأولى، تنطلق النشرةُ، فتسحب **الثانية** — التي لم
 * تُفحص بعد — وتضعها على الإنتاج. وقع فعلًا (36f7b6f2 نُشرت قبل CI).
 *
 * ═══ وما يُحرس هنا ═══
 *
 * الملفُّ YAML على GitHub ولا يُشغَّل محلّيًّا، فيُقرأ نصًّا: خطوةُ
 * المقارنة موجودةٌ وتقارن رأسَ main بما فحصته CI وترفع `SKIP` عند
 * الاختلاف، وكلُّ خطوةٍ بعدها — وأوّلُها مفتاحُ النشر — مشروطةٌ بألّا يكون
 * `SKIP` مرفوعًا. خطوةٌ واحدة بلا الشرط تنشر ما لم يُفحص.
 */
class TheGateDeploysOnlyWhatItCheckedTest extends TestCase
{
    private function workflow(): string
    {
        return (string) file_get_contents(base_path('.github/workflows/deploy-main.yml'));
    }

    /**
     * (الحارسان القديمان — مقارنةُ رأس main بما فحصته CI وSKIP — كانا لـ`workflow_run`. زال ذلك
     * المحفّز: النشرُ صار يدويًّا بتوقيع المالك، والتحقّقُ من الفحوص الستة على إيداعٍ بعينه
     * صار في بوّابة الخادم ويحرسه TheDeployNeedsTheOwnersSignatureTest بطفرات.)
     */
    public function test_the_workflow_no_longer_deploys_whatever_head_is_current(): void
    {
        // بلا التعليقات: الشرحُ في رأس الملفّ يذكر المحفّزَ القديم
        $yml = (string) preg_replace('/^\s*#.*$/m', '', $this->workflow());

        $this->assertStringNotContainsString('git rev-parse origin/main', $yml);
        $this->assertStringNotContainsString('workflow_run', $yml);
        $this->assertStringContainsString('inputs.sha', $yml, 'لا يُنشر إلا الإيداعُ المُمرَّر');
        $this->assertMatchesRegularExpression('/\[\[ "\$SHA" =~ \^\[0-9a-f\]\{40\}\$ \]\]/', $yml);
    }

    public function test_a_failed_deploy_still_reports_the_servers_state_in_the_run_summary(): void
    {
        $yml = $this->workflow();

        $this->assertMatchesRegularExpression('/- name: حال الخادم بعد السقوط\n        if: failure\(\)\n/', $yml);
        $deploy = (string) file_get_contents(base_path('scripts/deploy.sh'));
        foreach (['=== حال الخادم بعد سقوط النشر ===', '=== نهاية حال الخادم ==='] as $marker) {
            $this->assertStringContainsString($marker, $yml, "ملخّصُ السقوط لا يقرأ العلامة: $marker");
            $this->assertStringContainsString("printf '".$marker."\\n'", $deploy, "deploy.sh لا يطبع العلامة: $marker");
        }
        $this->assertStringContainsString('GITHUB_STEP_SUMMARY', $yml);
    }
}
