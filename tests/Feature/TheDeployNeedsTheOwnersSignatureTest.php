<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * لا يمرّ نشرٌ ولا رجوعٌ بلا توقيع المالك على هذا الإيداع بعينه.
 *
 * الحاجزُ على الخادم (deploy/abaad-deploy-gate.sh) لا في GitHub: كلُّ ما في GitHub يقوم
 * تحت هويّة الحساب التي تستعملها الجلسات. هنا يُشغَّل السكربتُ فعلًا بمفتاحٍ حقيقيّ
 * (ssh-keygen -Y) وبديلٍ لـcurl يخدم JSON ثابتًا، وبديلٍ للنشر يسجّل ما استُدعي به.
 */
class TheDeployNeedsTheOwnersSignatureTest extends TestCase
{
    private string $dir;

    private string $sha = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';

    private string $head = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';

    private const SIX = [
        'إثبات الشجرة المختبَرة', 'الاختبارات (PostgreSQL 0/3)', 'الاختبارات (PostgreSQL 1/3)',
        'الاختبارات (PostgreSQL 2/3)', 'الاختبارات (SQLite)', 'الواجهة (أنواع + اختبارات + بناء)',
    ];

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['ssh-keygen', 'jq', 'openssl'] as $bin) {
            if (trim((string) shell_exec('command -v '.$bin)) === '') {
                $this->markTestSkipped("$bin غير متوفّر");
            }
        }
        $this->dir = sys_get_temp_dir().'/abaad-gate-'.bin2hex(random_bytes(4));
        mkdir($this->dir.'/bin', 0700, true);
        mkdir($this->dir.'/api', 0700, true);
        mkdir($this->dir.'/app/scripts', 0700, true);
        // المفتاحُ الخاصّ للمالك (اختباريّ) ومفتاحٌ غريب
        $this->sh("ssh-keygen -q -t ed25519 -N '' -f {$this->dir}/owner && ssh-keygen -q -t ed25519 -N '' -f {$this->dir}/stranger");
        file_put_contents($this->dir.'/approvers', 'owner namespaces="abaad-approval" '.trim((string) file_get_contents($this->dir.'/owner.pub'))."\n");
        // بديلُ curl: يقرأ آخرَ جزءٍ من المسار ويخدم api/<ملف>
        file_put_contents($this->dir.'/bin/curl', <<<'SH'
#!/usr/bin/env bash
url="${@: -1}"; key="${url#*/repos/abaadapp/abaad.Saas/}"; key="${key%%\?*}"; key="${key//\//_}"
f="$API_DIR/$key.json"; [[ -f "$f" ]] || exit 22; cat "$f"
SH);
        chmod($this->dir.'/bin/curl', 0700);
        // بديلُ النشر والرجوع: يسجّل DEPLOY_SHA والوسائط
        file_put_contents($this->dir.'/deploy.sh', "#!/usr/bin/env bash\necho \"DEPLOYED \$DEPLOY_SHA\" >> \"\$LOG\"\n");
        file_put_contents($this->dir.'/rollback.sh', "#!/usr/bin/env bash\necho \"ROLLBACK \$1\" >> \"\$LOG\"\n");
        chmod($this->dir.'/deploy.sh', 0700);
        chmod($this->dir.'/rollback.sh', 0700);
        $this->mergeCommit();
        $this->checks($this->head, self::SIX);
        $this->checks($this->sha, ['شجرة main هي ما اجتاز CI الطلب']);
    }

    protected function tearDown(): void
    {
        $this->sh('rm -rf '.escapeshellarg($this->dir));
        parent::tearDown();
    }

    private function sh(string $cmd): string
    {
        return (string) shell_exec($cmd.' 2>&1');
    }

    private function mergeCommit(int $parents = 2): void
    {
        $p = [['sha' => str_repeat('c', 40)], ['sha' => $this->head]];
        file_put_contents($this->dir."/api/commits_{$this->sha}.json", json_encode(['parents' => array_slice($p, 0, $parents)]));
    }

    /** @param  array<int, string|array{0:string,1:string}>  $names */
    private function checks(string $sha, array $names): void
    {
        $runs = [];
        foreach ($names as $n) {
            [$name, $concl] = is_array($n) ? $n : [$n, 'success'];
            $runs[] = ['name' => $name, 'conclusion' => $concl, 'app' => ['slug' => 'github-actions']];
        }
        file_put_contents($this->dir."/api/commits_{$sha}_check-runs.json", json_encode(['check_runs' => $runs]));
    }

    /** @return array{0:string,1:string} [message_b64, signature_b64] */
    private function sign(string $action, string $sha, ?int $expires = null, ?string $nonce = null, string $key = 'owner'): array
    {
        $msg = "abaad-approval v1\naction=$action\nsha=$sha\nexpires=".($expires ?? time() + 1800)."\nnonce=".($nonce ?? bin2hex(random_bytes(16)))."\n";
        $f = $this->dir.'/m'.bin2hex(random_bytes(3));
        file_put_contents($f, $msg);
        $this->sh("ssh-keygen -Y sign -f {$this->dir}/$key -n abaad-approval $f");

        return [base64_encode($msg), base64_encode((string) file_get_contents($f.'.sig'))];
    }

    /** @return array{0:int,1:string} [exit code, output] */
    private function gate(string $command): array
    {
        $proc = proc_open(['bash', base_path('deploy/abaad-deploy-gate.sh')], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, $this->dir, [
            'PATH' => $this->dir.'/bin:'.getenv('PATH'),
            'SSH_ORIGINAL_COMMAND' => $command,
            'APP_DIR' => $this->dir.'/app',
            'APPROVERS' => $this->dir.'/approvers',
            'STATE_DIR' => $this->dir.'/state',
            'API_DIR' => $this->dir.'/api',
            'LOG' => $this->dir.'/log',
            'DEPLOY_CMD' => 'bash '.$this->dir.'/deploy.sh',
            'ROLLBACK_CMD' => 'bash '.$this->dir.'/rollback.sh',
            'HOME' => $this->dir,
        ]);
        $out = stream_get_contents($pipes[1]).stream_get_contents($pipes[2]);

        return [proc_close($proc), $out];
    }

    private function ran(): string
    {
        return is_file($this->dir.'/log') ? (string) file_get_contents($this->dir.'/log') : '';
    }

    public function test_a_valid_signature_on_this_commit_deploys_exactly_that_commit(): void
    {
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");

        $this->assertSame(0, $rc, $out);
        $this->assertSame("DEPLOYED {$this->sha}\n", $this->ran());
    }

    public function test_no_command_or_a_bare_deploy_is_refused(): void
    {
        foreach (['', 'deploy', "deploy {$this->sha}", 'bash -c id', "deploy {$this->sha} a b extra"] as $cmd) {
            [$rc] = $this->gate($cmd);
            $this->assertSame(77, $rc, "قُبل: $cmd");
        }
        $this->assertSame('', $this->ran());
    }

    public function test_a_signature_from_any_other_key_is_refused(): void
    {
        [$m, $s] = $this->sign('deploy', $this->sha, null, null, 'stranger');
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");

        $this->assertSame(77, $rc);
        $this->assertStringContainsString('التوقيع غير صحيح', $out);
        $this->assertSame('', $this->ran());
    }

    public function test_a_signature_for_another_commit_or_action_cannot_be_reused(): void
    {
        $other = str_repeat('d', 40);
        [$m, $s] = $this->sign('deploy', $other);
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc);
        $this->assertStringContainsString('إيداعٍ آخر', $out);

        [$m, $s] = $this->sign('tag', $this->sha);
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc);
        $this->assertStringContainsString('«tag» لا «deploy»', $out);
        $this->assertSame('', $this->ran());
    }

    public function test_a_tampered_message_breaks_the_signature(): void
    {
        [$m, $s] = $this->sign('deploy', $this->sha);
        $msg = str_replace('expires=', 'expires=9', (string) base64_decode($m));
        [$rc, $out] = $this->gate("deploy {$this->sha} ".base64_encode($msg)." $s");

        $this->assertSame(77, $rc);
        $this->assertStringContainsString('التوقيع غير صحيح', $out);
    }

    public function test_an_expired_or_too_long_approval_is_refused(): void
    {
        [$m, $s] = $this->sign('deploy', $this->sha, time() - 5);
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc);
        $this->assertStringContainsString('انتهت', $out);

        [$m, $s] = $this->sign('deploy', $this->sha, time() + 86400);
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc);
        $this->assertStringContainsString('أطول', $out);
        $this->assertSame('', $this->ran());
    }

    public function test_an_approval_works_once_only(): void
    {
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc1] = $this->gate("deploy {$this->sha} $m $s");
        [$rc2, $out] = $this->gate("deploy {$this->sha} $m $s");

        $this->assertSame(0, $rc1);
        $this->assertSame(77, $rc2);
        $this->assertStringContainsString('استُعملت', $out);
        $this->assertSame("DEPLOYED {$this->sha}\n", $this->ran());
    }

    public function test_a_missing_or_failed_check_on_the_pull_requests_head_refuses_the_deploy(): void
    {
        foreach (self::SIX as $i => $missing) {
            $names = array_values(array_diff(self::SIX, [$missing]));
            $this->checks($this->head, $names);
            [$m, $s] = $this->sign('deploy', $this->sha);
            [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");
            $this->assertSame(77, $rc, "نُشر بلا: $missing");
            $this->assertStringContainsString($missing, $out);
        }
        $this->assertSame('', $this->ran());
    }

    public function test_a_check_that_failed_first_and_passed_on_rerun_is_still_refused(): void
    {
        // «إعادةُ الفحص ليست نجاحًا»: تشغيلان لاسمٍ واحد، أحدُهما فاشل
        $this->checks($this->head, array_merge(self::SIX, [['الاختبارات (SQLite)', 'failure']]));
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");

        $this->assertSame(77, $rc);
        $this->assertStringContainsString('الاختبارات (SQLite)', $out);
        $this->assertSame('', $this->ran());
    }

    public function test_the_main_tree_proof_must_have_passed_on_the_commit_itself(): void
    {
        $this->checks($this->sha, [['شجرة main هي ما اجتاز CI الطلب', 'failure']]);
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc] = $this->gate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc);

        $this->checks($this->sha, []);
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc] = $this->gate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc);
        $this->assertSame('', $this->ran());
    }

    public function test_only_a_pull_request_merge_can_be_deployed(): void
    {
        $this->mergeCommit(1);
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc, $out] = $this->gate("deploy {$this->sha} $m $s");

        $this->assertSame(77, $rc);
        $this->assertStringContainsString('دمجُ طلب', $out);
    }

    public function test_a_github_outage_refuses_instead_of_deploying(): void
    {
        unlink($this->dir."/api/commits_{$this->head}_check-runs.json");
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc] = $this->gate("deploy {$this->sha} $m $s");

        $this->assertSame(77, $rc);
        $this->assertSame('', $this->ran());
    }

    public function test_a_signed_rollback_runs_the_rollback_on_that_commit_without_needing_ci(): void
    {
        $prev = str_repeat('e', 40);
        [$m, $s] = $this->sign('rollback', $prev);
        [$rc, $out] = $this->gate("rollback $prev $m $s");

        $this->assertSame(0, $rc, $out);
        $this->assertSame("ROLLBACK $prev\n", $this->ran());
    }

    public function test_the_workflows_cannot_start_from_a_merge_and_carry_a_signature(): void
    {
        $deploy = (string) file_get_contents(base_path('.github/workflows/deploy-main.yml'));
        $on = substr($deploy, strpos($deploy, "\non:"), strpos($deploy, "\nconcurrency:") - strpos($deploy, "\non:"));

        $this->assertStringContainsString('workflow_dispatch:', $on);
        foreach (['workflow_run', 'push:', 'pull_request', 'schedule:'] as $trigger) {
            $this->assertStringNotContainsString($trigger, $on, "النشر يبدأ من $trigger");
        }
        $this->assertStringContainsString('inputs.signature_b64', $deploy);
        $this->assertStringNotContainsString('git tag', $deploy, 'النشر يضع وسمًا بنفسه');
        $this->assertStringNotContainsString('git push', $deploy);

        $tag = (string) file_get_contents(base_path('.github/workflows/tag-release.yml'));
        $this->assertStringContainsString('workflow_dispatch:', $tag);
        $this->assertStringNotContainsString('workflow_run', $tag);
        $this->assertStringContainsString('action=tag', $tag);
    }

    public function test_the_deploy_script_pins_the_signed_commit_and_keeps_the_old_path(): void
    {
        $sh = (string) file_get_contents(base_path('scripts/deploy.sh'));

        $this->assertStringContainsString('git merge --ff-only --quiet "$DEPLOY_SHA"', $sh);
        $this->assertStringContainsString('git merge-base --is-ancestor "$DEPLOY_SHA" "origin/$BRANCH"', $sh);
        $this->assertStringContainsString('git pull --ff-only --quiet origin "$BRANCH"', $sh, 'التشغيلُ اليدويّ على الخادم بلا DEPLOY_SHA يبقى');
    }
}
