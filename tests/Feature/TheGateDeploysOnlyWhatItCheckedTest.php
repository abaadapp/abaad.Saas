<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * لا يُنشر إلّا ما وقّع عليه المالك — والسيرُ ناقلٌ لا يقرّر.
 *
 * ═══ ما كان هنا ═══
 *
 * كان «Deploy Main» ينطلق بـ`workflow_run` حين يخضرّ «Main Gate»، فحُرس أنّه يقارن رأسَ
 * main بما فحصته البوابة ويرفع `SKIP`. استُبدل الحارسان في طلب تبديل الآليّة (PR-B، بموافقة
 * المالك): المقارنةُ انتقلت إلى البوّابة على الخادم (deploy/abaad-deploy-gate.sh) وتحرسها
 * TheDeployNeedsTheOwnersSignatureTest — فلم يعد في هذا الملفّ ما يُقارَن.
 *
 * ═══ وما يُحرس الآن ═══
 *
 * الملفُّ YAML على GitHub ولا يُشغَّل محلّيًّا، فيُقرأ نصًّا: لا مُطلِقَ آليًّا (دمج/دفع/جدول/
 * انتهاء سير)، والمدخلاتُ الثلاثة ممرَّرةٌ إلى ssh بالأمر الذي تفهمه البوّابة، وبمفتاح البوّابة
 * لا المفتاح القديم، ولا كتابةَ في المستودع (لا وسمَ ولا دفع).
 */
class TheGateDeploysOnlyWhatItCheckedTest extends TestCase
{
    private function workflow(): string
    {
        return (string) file_get_contents(base_path('.github/workflows/deploy-main.yml'));
    }

    private function onBlock(string $wf): string
    {
        $this->assertSame(1, preg_match('/^on:\n(.*?)^\S/ms', $wf, $m), 'لا مفتاحَ on');

        return $m[1];
    }

    public function test_nothing_starts_a_deploy_but_a_manual_dispatch(): void
    {
        $on = $this->onBlock($this->workflow());
        $this->assertStringContainsString('workflow_dispatch:', $on);
        foreach (['workflow_run', 'push', 'pull_request', 'schedule', 'repository_dispatch', 'workflow_call'] as $auto) {
            $this->assertStringNotContainsString($auto, $on, "مُطلِقٌ آليّ للنشر: $auto");
        }
        foreach (['sha', 'message_b64', 'signature_b64'] as $in) {
            $this->assertMatchesRegularExpression("/^      {$in}:\n(?:        .*\n)*?        required: true\$/m", $on, "مدخلٌ غيرُ مطلوب: $in");
        }
    }

    public function test_the_signature_travels_to_the_gate_with_the_gate_key(): void
    {
        $wf = $this->workflow();
        foreach (['sha', 'message_b64', 'signature_b64'] as $in) {
            $this->assertStringContainsString('${{ inputs.'.$in.' }}', $wf);
        }
        $this->assertStringContainsString('abaad-deploy@165.227.145.219 "deploy $SHA $MSG $SIG"', $wf);
        $this->assertStringContainsString('secrets.DEPLOY_GATE_SSH_KEY', $wf);
        $this->assertStringNotContainsString('secrets.DEPLOY_SSH_KEY', $wf, 'المفتاحُ القديم ينشر رأسَ main بلا توقيع');
        // المدخلاتُ لا تُلصق في نصّ السكربت (حقن أوامر): تُقرأ من env وحدها
        foreach (explode("\n      - ", $wf) as $step) {
            $at = strpos($step, 'run: |');
            if ($at !== false) {
                $this->assertStringNotContainsString('${{ inputs.', substr($step, $at), 'مدخلٌ ملصوقٌ في نصّ السكربت');
            }
        }
        $this->assertMatchesRegularExpression("/^    if: github\\.ref == 'refs\\/heads\\/main'\$/m", $wf);
    }

    public function test_the_deploy_workflow_never_writes_to_the_repository(): void
    {
        $wf = $this->workflow();
        $this->assertMatchesRegularExpression('/^permissions:\n  contents: read$/m', $wf);
        foreach (['git tag', 'git push', 'contents: write', 'actions/checkout'] as $w) {
            $this->assertStringNotContainsString($w, $wf, "السيرُ يكتب أو يسحب ما لا يلزمه: $w");
        }
    }

    public function test_the_failure_summary_still_runs_after_a_failed_step(): void
    {
        $wf = $this->workflow();
        $at = strpos($wf, '- name: حال الخادم بعد السقوط');
        $this->assertNotFalse($at);
        $this->assertMatchesRegularExpression('/^        if: failure\(\)$/m', substr($wf, $at));
        // ويقرأ حالَ الخادم من العلامتين اللتين يطبعهما deploy.sh (كان في الحارس القديم — أُعيد)
        $deploy = (string) file_get_contents(base_path('scripts/deploy.sh'));
        foreach (['=== حال الخادم بعد سقوط النشر ===', '=== نهاية حال الخادم ==='] as $marker) {
            $this->assertStringContainsString($marker, $wf, "ملخّصُ السقوط لا يقرأ العلامة: $marker");
            $this->assertStringContainsString("printf '".$marker."\\n'", $deploy, "deploy.sh لا يطبع العلامة: $marker");
        }
        $this->assertStringContainsString('GITHUB_STEP_SUMMARY', substr($wf, $at));
    }
}
