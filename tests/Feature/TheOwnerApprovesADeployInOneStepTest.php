<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * موافقةُ المالك بأمرٍ واحد (scripts/approve-deploy.sh): ملخّصٌ ← «نعم» ← توقيعٌ بعبارة المرور ←
 * «Deploy Main» بالحقول الثلاثة. وبلا «نعم» لا يُوقَّع شيءٌ ولا يُرسل.
 *
 * ومعه: sign-approval.sh لا يوقّع بملفّ مفتاحٍ خاصّ عبر ssh-agent — مفتاحٌ حُمّل في الوكيل (أو
 * Keychain) يوقّع به أيُّ برنامجٍ بحساب المالك بلا عبارة، فتُطلب العبارةُ في كلّ توقيع.
 *
 * gh بديلٌ يسجّل ما يُطلب منه، ولا شيءَ يصل GitHub.
 */
class TheOwnerApprovesADeployInOneStepTest extends TestCase
{
    private string $dir;

    private string $sha;

    private string $head;

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['ssh-keygen', 'ssh-agent', 'ssh-add', 'jq', 'openssl'] as $bin) {
            if (trim((string) shell_exec('command -v '.$bin)) === '') {
                $this->markTestSkipped("$bin غير متوفّر");
            }
        }
        $this->dir = sys_get_temp_dir().'/abaad-approve-'.bin2hex(random_bytes(4));
        foreach (['bin', 'api', 'home/.ssh'] as $d) {
            mkdir($this->dir.'/'.$d, 0700, true);
        }
        $this->sha = bin2hex(random_bytes(20));
        $this->head = bin2hex(random_bytes(20));
        $this->sh("ssh-keygen -q -t ed25519 -N '' -C test-owner -f {$this->dir}/owner");
        $this->sh("ssh-keygen -q -t ed25519 -a 16 -N 'correct horse battery' -C test-owner-pp -f {$this->dir}/owner-pp");
        file_put_contents($this->dir.'/approvers', 'owner namespaces="abaad-approval" '.trim((string) file_get_contents($this->dir.'/owner.pub'))."\n");
        file_put_contents($this->dir."/api/commits_{$this->sha}.json", json_encode([
            'parents' => [['sha' => str_repeat('c', 40)], ['sha' => $this->head]],
            'commit' => ['message' => "Merge pull request #394 from abaadapp/work/deploy-gate-b\n\nbody"],
        ]));
        $this->runs($this->head, ['إثبات الشجرة المختبَرة', 'الاختبارات (PostgreSQL 0/3)', 'الاختبارات (PostgreSQL 1/3)', 'الاختبارات (PostgreSQL 2/3)', 'الاختبارات (SQLite)', 'الواجهة (أنواع + اختبارات + بناء)']);
        $this->runs($this->sha, ['شجرة main هي ما اجتاز CI الطلب']);
        // gh: api يخدم api/<مسار>.json، وworkflow run يُسجَّل وحده
        file_put_contents($this->dir.'/bin/gh', <<<'SH'
#!/bin/bash
echo "$*" >> "$GH_LOG"
if [ "$1" = api ]; then
    p="${2#repos/abaadapp/abaad.Saas/}"; p="${p%%\?*}"; f="$API_DIR/${p//\//_}.json"
    [ -f "$f" ] && exec cat "$f"; exit 1
fi
exit 0
SH);
        chmod($this->dir.'/bin/gh', 0700);
    }

    protected function tearDown(): void
    {
        if (isset($this->dir) && is_dir($this->dir)) {
            if (is_file($this->dir.'/agent.pid')) {
                exec('kill '.(int) file_get_contents($this->dir.'/agent.pid').' 2>/dev/null');
            }
            exec('rm -rf '.escapeshellarg($this->dir));
        }
        parent::tearDown();
    }

    private function sh(string $cmd): string
    {
        return (string) shell_exec('{ '.$cmd.'; } 2>&1');
    }

    /** @param  array<int, string|array{0:string,1:string}>  $names */
    private function runs(string $sha, array $names): void
    {
        $runs = array_map(fn ($n) => is_array($n) ? ['name' => $n[0], 'conclusion' => $n[1]] : ['name' => $n, 'conclusion' => 'success'], $names);
        file_put_contents($this->dir."/api/commits_{$sha}_check-runs.json", json_encode(['total_count' => count($runs), 'check_runs' => $runs]));
    }

    /** @return array{0:int,1:string} */
    private function approve(string $answer, array $args = [], array $env = []): array
    {
        $proc = proc_open(array_merge(['bash', base_path('scripts/approve-deploy.sh')], $args ?: [$this->sha]), [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, $this->dir, $env + [
            'PATH' => $this->dir.'/bin:'.getenv('PATH'),
            'HOME' => $this->dir.'/home',
            'GH_LOG' => $this->dir.'/gh.log',
            'API_DIR' => $this->dir.'/api',
            'ABAAD_APPROVAL_KEY' => $this->dir.'/owner',
            'LANG' => 'en_US.UTF-8',
        ]);
        fwrite($pipes[0], $answer."\n");
        fclose($pipes[0]);
        $out = stream_get_contents($pipes[1]).stream_get_contents($pipes[2]);

        return [proc_close($proc), $out];
    }

    private function ghLog(): string
    {
        return (string) @file_get_contents($this->dir.'/gh.log');
    }

    public function test_without_yes_nothing_is_signed_and_nothing_is_sent(): void
    {
        foreach (['لا', '', 'y', 'نعم ولكن'] as $answer) {
            @unlink($this->dir.'/gh.log');
            [$rc, $out] = $this->approve($answer);
            $this->assertSame(1, $rc, $out);
            $this->assertStringContainsString('لم يُوقَّع شيءٌ ولم يُرسل', $out);
            $this->assertStringNotContainsString('ستوقّع الآن', $out, "«{$answer}» وقّع");
            $this->assertStringNotContainsString('workflow run', $this->ghLog(), "«{$answer}» أرسل");
        }
    }

    public function test_yes_shows_the_summary_first_then_signs_exactly_this_commit_and_dispatches_from_main(): void
    {
        [$rc, $out] = $this->approve('نعم');

        $this->assertSame(0, $rc, $out);
        $this->assertStringContainsString('#394', $out);
        $this->assertStringContainsString('✓ الاختبارات (SQLite) (1 تشغيل، كلّها نجحت)', $out);
        $this->assertStringContainsString('✓ شجرة main هي ما اجتاز CI الطلب', $out);
        $this->assertLessThan(strpos($out, 'ستوقّع الآن'), strpos($out, '#394'), 'وُقِّع قبل الملخّص');
        $this->assertStringContainsString('filter=all', $this->ghLog(), 'لا يقرأ كلَّ التشغيلات');

        $this->assertSame(1, preg_match('/^workflow run deploy-main\.yml --repo abaadapp\/abaad\.Saas --ref main -f sha=([0-9a-f]{40}) -f message_b64=(\S+) -f signature_b64=(\S+)$/m', $this->ghLog(), $m), $this->ghLog());
        $this->assertSame($this->sha, $m[1]);
        $msg = (string) base64_decode($m[2]);
        $this->assertStringContainsString("action=deploy\nsha={$this->sha}\n", $msg);
        // والتوقيعُ يمرّ بما تتحقّق به البوّابة
        file_put_contents($this->dir.'/msg', $msg);
        file_put_contents($this->dir.'/sig', base64_decode($m[3]));
        $this->sh("ssh-keygen -Y verify -f {$this->dir}/approvers -I owner -n abaad-approval -s {$this->dir}/sig < {$this->dir}/msg > /dev/null && echo VERIFIED > {$this->dir}/v");
        $this->assertFileExists($this->dir.'/v', 'التوقيعُ لا يمرّ');
    }

    public function test_a_failed_or_rerun_check_is_shown_before_the_question(): void
    {
        $this->runs($this->head, [['الاختبارات (SQLite)', 'failure'], 'الاختبارات (SQLite)']);
        [$rc, $out] = $this->approve('لا');

        $this->assertSame(1, $rc);
        $this->assertStringContainsString('✗ الاختبارات (SQLite) — 1 من 2 لم تنجح', $out);
        $this->assertStringContainsString('✗ الواجهة (أنواع + اختبارات + بناء) — غائب', $out);
        $this->assertStringContainsString('البوّابةُ سترفض هذا النشر', $out);
    }

    public function test_print_mode_and_bad_input_send_nothing(): void
    {
        [$rc, $out] = $this->approve('نعم', ['--print', $this->sha]);
        $this->assertSame(0, $rc, $out);
        $this->assertStringContainsString("sha={$this->sha}", $out);
        $this->assertStringContainsString('signature_b64=', $out);
        $this->assertStringNotContainsString('workflow run', $this->ghLog());

        [$rc] = $this->approve('نعم', ['abc123']);
        $this->assertSame(2, $rc);
        [$rc, $out] = $this->approve('نعم', [str_repeat('d', 40)]);
        $this->assertSame(2, $rc, 'إيداعٌ غيرُ موجود');
        $this->assertStringNotContainsString('workflow run', $this->ghLog());
    }

    /**
     * مفتاحٌ بعبارة مرور حُمّل في ssh-agent: ssh-keygen -Y sign يوقّع به عبر الوكيل بلا عبارة —
     * أيُّ برنامجٍ بحساب المالك. فـsign-approval.sh لا يمرّ بالوكيل لملفٍّ خاصّ: بلا العبارة لا توقيع.
     */
    public function test_a_passphrase_key_loaded_in_an_agent_still_needs_the_passphrase_to_sign(): void
    {
        $agent = $this->sh("ssh-agent -s -a {$this->dir}/agent.sock");
        preg_match('/SSH_AGENT_PID=(\d+)/', $agent, $pid);
        $this->assertNotEmpty($pid, $agent);
        file_put_contents($this->dir.'/agent.pid', $pid[1]);
        file_put_contents($this->dir.'/pass-ok', "#!/bin/sh\necho 'correct horse battery'\n");
        file_put_contents($this->dir.'/pass-none', "#!/bin/sh\nexit 1\n");
        chmod($this->dir.'/pass-ok', 0700);
        chmod($this->dir.'/pass-none', 0700);
        $sock = "SSH_AUTH_SOCK={$this->dir}/agent.sock DISPLAY=none SSH_ASKPASS_REQUIRE=force";
        $this->sh("$sock SSH_ASKPASS={$this->dir}/pass-ok ssh-add {$this->dir}/owner-pp < /dev/null");
        $this->assertStringContainsString('test-owner-pp', $this->sh("SSH_AUTH_SOCK={$this->dir}/agent.sock ssh-add -l"), 'المفتاحُ لم يُحمَّل في الوكيل');

        // الخطر نفسُه: ssh-keygen يوقّع عبر الوكيل بلا عبارة
        file_put_contents($this->dir.'/probe', "x\n");
        $this->sh("$sock SSH_ASKPASS={$this->dir}/pass-none ssh-keygen -Y sign -f {$this->dir}/owner-pp -n abaad-approval {$this->dir}/probe < /dev/null");
        $this->assertFileExists($this->dir.'/probe.sig', 'الوكيلُ لم يوقّع — الاختبارُ لا يرى الخطر');

        // وsign-approval.sh: بلا العبارة لا توقيع، ولو كان المفتاحُ في الوكيل
        $out = $this->sh("$sock SSH_ASKPASS={$this->dir}/pass-none HOME={$this->dir}/home ABAAD_APPROVAL_KEY={$this->dir}/owner-pp bash ".escapeshellarg(base_path('scripts/sign-approval.sh'))." deploy {$this->sha} < /dev/null; echo rc=\$?");
        $this->assertStringNotContainsString('SIGNATURE_B64=', $out, 'وقّع عبر الوكيل بلا عبارة المرور');
        $this->assertStringNotContainsString('rc=0', $out);

        // وبالعبارة يوقّع
        $out = $this->sh("$sock SSH_ASKPASS={$this->dir}/pass-ok HOME={$this->dir}/home ABAAD_APPROVAL_KEY={$this->dir}/owner-pp bash ".escapeshellarg(base_path('scripts/sign-approval.sh'))." deploy {$this->sha} < /dev/null; echo rc=\$?");
        $this->assertStringContainsString('SIGNATURE_B64=', $out);
        $this->assertStringContainsString('rc=0', $out);
    }

    public function test_the_default_key_is_the_one_the_owners_guide_creates(): void
    {
        $this->sh("cp {$this->dir}/owner {$this->dir}/home/.ssh/abaad-deploy-sign");
        $out = $this->sh("HOME={$this->dir}/home bash ".escapeshellarg(base_path('scripts/sign-approval.sh'))." deploy {$this->sha}; echo rc=\$?");
        $this->assertStringContainsString('rc=0', $out);
        $this->assertStringContainsString('SIGNATURE_B64=', $out);
    }
}
