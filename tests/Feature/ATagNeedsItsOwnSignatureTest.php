<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * الوسمُ بموافقةٍ منفصلة موقَّعة (B8): deploy/verify-tag-approval.sh يستدعيه tag-release.yml.
 *
 * يُشغَّل السكربتُ نفسُه على مستودعٍ مؤقّت بمفتاحٍ حقيقيّ (ssh-keygen -Y): المفاتيحُ العامّة من
 * deploy/approvers وغيابُها رفض، و`action=tag` على الإيداع نفسه، وصلاحيةٌ لا تتجاوز ساعة،
 * والرقمُ المكتوب في رسالة وسمٍ سابق لا يُقبل ثانيةً، والإيداعُ على main.
 */
class ATagNeedsItsOwnSignatureTest extends TestCase
{
    private string $dir;

    private string $sha;

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['ssh-keygen', 'git'] as $bin) {
            if (trim((string) shell_exec('command -v '.$bin)) === '') {
                $this->markTestSkipped("$bin غير متاح");
            }
        }
        $this->dir = realpath(sys_get_temp_dir()).'/tag-approval-'.bin2hex(random_bytes(4));
        mkdir($this->dir.'/repo/deploy', 0700, true);
        $this->sh("ssh-keygen -q -t ed25519 -N '' -C t -f {$this->dir}/owner && ssh-keygen -q -t ed25519 -N '' -C t -f {$this->dir}/stranger");
        file_put_contents($this->dir.'/repo/deploy/approvers', 'owner namespaces="abaad-approval" '.trim((string) file_get_contents($this->dir.'/owner.pub'))."\n");
        $g = 'git -c user.name=t -c user.email=t@t -c commit.gpgsign=false -c tag.gpgsign=false';
        $this->sh("cd {$this->dir}/repo && git init -q && $g commit -q --allow-empty -m one && $g commit -q --allow-empty -m two && git update-ref refs/remotes/origin/main HEAD");
        $this->sha = trim($this->sh("cd {$this->dir}/repo && git rev-parse HEAD"));
    }

    protected function tearDown(): void
    {
        if (isset($this->dir) && is_dir($this->dir)) {
            $this->sh('rm -rf '.escapeshellarg($this->dir));
        }
        parent::tearDown();
    }

    private function sh(string $cmd): string
    {
        return (string) shell_exec($cmd);
    }

    /** @return array{0:string,1:string} */
    private function sign(string $action, string $sha, ?int $expires = null, ?string $nonce = null, string $key = 'owner', string $extra = ''): array
    {
        $msg = "abaad-approval v1\naction=$action\nsha=$sha\nexpires=".($expires ?? time() + 600)."\nnonce=".($nonce ?? bin2hex(random_bytes(16)))."\n".$extra;
        $f = $this->dir.'/msg-'.bin2hex(random_bytes(4));
        file_put_contents($f, $msg);
        $this->sh("ssh-keygen -Y sign -f {$this->dir}/$key -n abaad-approval $f 2>/dev/null");

        return [base64_encode($msg), base64_encode((string) file_get_contents("$f.sig"))];
    }

    /** @return array{0:int,1:string} */
    private function verify(string $sha, array $signed): array
    {
        exec('cd '.escapeshellarg($this->dir.'/repo').' && bash '.escapeshellarg(base_path('deploy/verify-tag-approval.sh')).' '.escapeshellarg($sha).' '.escapeshellarg($signed[0]).' '.escapeshellarg($signed[1]).' 2>&1', $o, $rc);

        return [$rc, implode("\n", $o)];
    }

    public function test_a_valid_tag_approval_passes_and_prints_its_nonce(): void
    {
        $nonce = bin2hex(random_bytes(16));
        [$rc, $out] = $this->verify($this->sha, $this->sign('tag', $this->sha, null, $nonce));
        $this->assertSame(0, $rc, $out);
        $this->assertSame("nonce=$nonce", trim($out));
    }

    public function test_no_approvers_file_on_main_means_no_tag(): void
    {
        unlink($this->dir.'/repo/deploy/approvers');
        [$rc, $out] = $this->verify($this->sha, $this->sign('tag', $this->sha));
        $this->assertSame(1, $rc, $out);
        $this->assertStringContainsString('لا وسم', $out);
    }

    public function test_wrong_key_wrong_action_or_wrong_commit_is_refused(): void
    {
        $cases = [
            'مفتاحٌ غريب' => [$this->sha, $this->sign('tag', $this->sha, null, null, 'stranger')],
            'موافقةُ نشرٍ لا وسم' => [$this->sha, $this->sign('deploy', $this->sha)],
            'إيداعٌ آخر' => [$this->sha, $this->sign('tag', str_repeat('a', 40))],
            'سطرٌ زائد' => [$this->sha, $this->sign('tag', $this->sha, null, null, 'owner', "x=1\n")],
        ];
        foreach ($cases as $why => [$sha, $signed]) {
            [$rc] = $this->verify($sha, $signed);
            $this->assertSame(1, $rc, "قُبل: $why");
        }
    }

    public function test_expired_or_too_long_approvals_are_refused(): void
    {
        [$rc, $out] = $this->verify($this->sha, $this->sign('tag', $this->sha, time() - 5));
        $this->assertSame(1, $rc, $out);
        $this->assertStringContainsString('انتهت', $out);

        [$rc, $out] = $this->verify($this->sha, $this->sign('tag', $this->sha, time() + 7200));
        $this->assertSame(1, $rc, $out);
        $this->assertStringContainsString('أطول من ساعة', $out);
    }

    public function test_a_nonce_already_written_in_a_release_tag_is_refused(): void
    {
        $nonce = bin2hex(random_bytes(16));
        $this->sh("cd {$this->dir}/repo && git -c user.name=t -c user.email=t@t -c tag.gpgsign=false tag -a v6.1 HEAD~1 -m 'نُشر' -m 'approval-nonce=$nonce'");
        [$rc, $out] = $this->verify($this->sha, $this->sign('tag', $this->sha, null, $nonce));
        $this->assertSame(1, $rc, $out);
        $this->assertStringContainsString('استُعملت', $out);
    }

    public function test_a_commit_off_main_is_refused(): void
    {
        $this->sh("cd {$this->dir}/repo && git -c user.name=t -c user.email=t@t -c commit.gpgsign=false commit -q --allow-empty -m side");
        $side = trim($this->sh("cd {$this->dir}/repo && git rev-parse HEAD"));
        [$rc, $out] = $this->verify($side, $this->sign('tag', $side));
        $this->assertSame(1, $rc, $out);
        $this->assertStringContainsString('ليس على main', $out);
    }

    public function test_the_tag_workflow_is_manual_from_main_and_records_the_nonce(): void
    {
        $wf = (string) file_get_contents(base_path('.github/workflows/tag-release.yml'));
        $this->assertSame(1, preg_match('/^on:\n(.*?)^\S/ms', $wf, $m));
        $this->assertStringContainsString('workflow_dispatch:', $m[1]);
        foreach (['workflow_run', 'push', 'schedule', 'pull_request'] as $auto) {
            $this->assertStringNotContainsString($auto, $m[1], "مُطلِقٌ آليّ للوسم: $auto");
        }
        $this->assertMatchesRegularExpression("/^    if: github\\.ref == 'refs\\/heads\\/main'\$/m", $wf);
        $this->assertStringContainsString('bash deploy/verify-tag-approval.sh "$SHA" "$MSG" "$SIG"', $wf);
        $this->assertStringContainsString('-m "approval-nonce=$NONCE"', $wf);
        // التحقّقُ قبل الوسم، والوسمُ لا يجري إن سقط
        $this->assertLessThan(strpos($wf, 'git tag -a'), strpos($wf, 'verify-tag-approval.sh'));
    }
}
