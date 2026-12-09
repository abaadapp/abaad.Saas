<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * المدخلُ الثابت (deploy/abaad-deploy-entry.sh) — يملكه root ولا يتغيّر، ويشغّل scripts/deploy.sh
 * من الإيداع الذي فحصته CI بعينه، لا من الشجرة التي يملكها حسابُ النشر.
 *
 * يجري المدخلُ الحقيقيّ (بثوابته مبدَّلةً إلى مستودعٍ مؤقّت). وdeploy.sh وrollback-code.sh في
 * الإيداعات بدائلُ تقول ما جرى — فالحارسُ على المدخل لا على السكربتين (لهما حرّاسهما).
 */
class TheRootOwnedEntryRunsOnlyTheCheckedDeployScriptTest extends TestCase
{
    private string $root = '';

    private string $entry = '';

    /** @var array<string, string> */
    private array $c = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->root = sys_get_temp_dir().'/abaad-entry-'.bin2hex(random_bytes(4));
        foreach (['seed/scripts', 'home'] as $d) {
            mkdir($this->root.'/'.$d, 0700, true);
        }
        $this->root = (string) realpath($this->root);
        $seed = $this->root.'/seed';
        $this->git('init -q --bare origin.git', $this->root);
        // ما في الإيداع: يقول إنّه جرى، ثمّ يتقدّم إلى البصمة
        file_put_contents($seed.'/scripts/deploy.sh', "echo \"BLOB-DEPLOY \$SSH_ORIGINAL_COMMAND detached=\$DEPLOY_DETACHED leak=\${LEAK_ME:-none} gitdir=\${GIT_DIR:-none}\"\ngit merge -q --ff-only \"\$SSH_ORIGINAL_COMMAND\"\n");
        file_put_contents($seed.'/scripts/rollback-code.sh', "echo \"BLOB-ROLLBACK \$1 detached=\$ROLLBACK_DETACHED ssh=\${SSH_ORIGINAL_COMMAND:-none}\"\n");
        file_put_contents($seed.'/app.txt', "base\n");
        $this->git('init -q', $seed);
        $this->git('add -A && git -c user.name=t -c user.email=t@t commit -qm base', $seed);
        $this->c['base'] = $this->git('rev-parse HEAD', $seed);
        foreach (['m1', 'm2'] as $m) {
            file_put_contents($seed.'/app.txt', "$m\n");
            $this->git("commit -qam $m", $seed);
            $this->c[$m] = $this->git('rev-parse HEAD', $seed);
        }
        $this->git('push -q '.escapeshellarg('file://'.$this->root.'/origin.git').' HEAD:main', $seed);
        $this->git('checkout -q -b side '.$this->c['base'], $seed);
        file_put_contents($seed.'/side.txt', "x\n");
        $this->git('add -A && git -c user.name=t -c user.email=t@t commit -qm x && git push -q '.escapeshellarg('file://'.$this->root.'/origin.git').' side', $seed);
        $this->c['x'] = $this->git('rev-parse HEAD', $seed);

        // نسخةُ الخادم: جلبٌ صغير فكائناتُه مفكوكة (loose) — كما يتركها نشرٌ بعد نشر
        mkdir($this->root.'/app');
        $this->git('init -q', $this->root.'/app');
        $this->git('remote add origin '.escapeshellarg($this->root.'/origin.git'), $this->root.'/app');
        $this->git('fetch -q origin main:refs/remotes/origin/main', $this->root.'/app');
        $this->git('checkout -q -b main '.$this->c['base'], $this->root.'/app');
        $this->git('config branch.main.remote origin && git config branch.main.merge refs/heads/main', $this->root.'/app');

        // المدخلُ الحقيقيّ، وثوابتُه وحدها مبدَّلة
        $src = (string) file_get_contents(base_path('deploy/abaad-deploy-entry.sh'));
        $bash = trim((string) shell_exec('command -v bash'));
        $src = str_replace('readonly APP_DIR=/var/www/abaad', 'readonly APP_DIR='.$this->root.'/app', $src, $n1);
        $src = str_replace('readonly ENTRY_ENV=(PATH=/usr/local/bin:/usr/bin:/bin LANG=C.UTF-8)', 'readonly ENTRY_ENV=(PATH='.escapeshellarg((string) getenv('PATH')).' LANG=C.UTF-8)', $src, $n2);
        $src = str_replace('/bin/bash', $bash, $src);
        $this->assertSame([1, 1], [$n1, $n2], 'ثوابتُ المدخل تغيّرت');
        $this->entry = $this->root.'/entry.sh';
        file_put_contents($this->entry, $src);
        chmod($this->entry, 0700);
    }

    protected function tearDown(): void
    {
        if ($this->root !== '' && is_dir($this->root)) {
            exec('chmod -R u+w '.escapeshellarg($this->root).'; rm -rf '.escapeshellarg($this->root));
        }
        parent::tearDown();
    }

    private function git(string $command, string $in): string
    {
        return trim((string) shell_exec('cd '.escapeshellarg($in).' && git -c user.name=t -c user.email=t@t -c init.defaultBranch=main '.$command.' 2>&1'));
    }

    /** @return array{rc:int, out:string} */
    private function entry(?string $ssh, array $args = [], array $extra = []): array
    {
        $env = $extra + ['PATH' => (string) getenv('PATH'), 'HOME' => $this->root.'/home', 'GIT_CONFIG_NOSYSTEM' => '1'];
        if ($ssh !== null) {
            $env['SSH_ORIGINAL_COMMAND'] = $ssh;
        }
        $proc = proc_open(array_merge(['bash', $this->entry], $args), [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, $this->root, $env);
        $out = stream_get_contents($pipes[1]).stream_get_contents($pipes[2]);

        return ['rc' => proc_close($proc), 'out' => $out];
    }

    private function serverHead(): string
    {
        return $this->git('rev-parse HEAD', $this->root.'/app');
    }

    public function test_the_deploy_script_runs_from_the_checked_commit_not_from_the_tree(): void
    {
        // نشرٌ سابقٌ خبيث غيّر deploy.sh في الشجرة
        file_put_contents($this->root.'/app/scripts/deploy.sh', 'touch '.escapeshellarg($this->root.'/PWNED')."\n");

        $run = $this->entry($this->c['m1']);

        $this->assertSame(0, $run['rc'], $run['out']);
        $this->assertStringContainsString('BLOB-DEPLOY '.$this->c['m1'].' detached=1', $run['out']);
        $this->assertFileDoesNotExist($this->root.'/PWNED', 'جرى deploy.sh الذي في الشجرة');
        $this->assertSame($this->c['m1'], $this->serverHead());
    }

    public function test_nothing_from_the_callers_environment_reaches_the_deploy_script(): void
    {
        // ما يصل من sshd أو من صدفةٍ يملكها حسابُ النشر لا يمرّ: البيئةُ تُبنى من الثوابت وحدها
        $run = $this->entry($this->c['m1'], [], ['LEAK_ME' => 'yes', 'GIT_DIR' => $this->root.'/nowhere']);

        $this->assertSame(0, $run['rc'], $run['out']);
        $this->assertStringContainsString('BLOB-DEPLOY '.$this->c['m1'].' detached=1 leak=none gitdir=none', $run['out']);
        $this->assertSame($this->c['m1'], $this->serverHead());
    }

    public function test_the_fetch_uses_its_own_refspec_not_the_one_in_dot_git_config(): void
    {
        // حسابُ النشر يوجّه مواصفةَ الجلب في .git/config فيصير فرعٌ آخر «origin/main»
        $this->git('config remote.origin.fetch +refs/heads/side:refs/remotes/origin/main', $this->root.'/app');

        $run = $this->entry($this->c['x']);

        $this->assertNotSame(0, $run['rc'], $run['out']);
        $this->assertStringContainsString('ليس على main', $run['out']);
        $this->assertStringNotContainsString('BLOB-', $run['out']);
        $this->assertSame($this->c['m2'], $this->git('rev-parse refs/remotes/origin/main', $this->root.'/app'), 'origin/main ليس main على الأصل');
    }

    public function test_anything_but_a_full_sha_over_ssh_is_refused_before_any_fetch(): void
    {
        $before = (string) @file_get_contents($this->root.'/app/.git/FETCH_HEAD');
        foreach (['', $this->c['m1']."\n", ' '.$this->c['m1'], strtoupper($this->c['m1']), substr($this->c['m1'], 0, 12), $this->c['m1'].'; touch '.$this->root.'/PWNED', 'rollback '.$this->c['base']] as $bad) {
            $run = $this->entry($bad);
            $this->assertNotSame(0, $run['rc'], json_encode($bad));
            $this->assertStringContainsString('ليس بصمةَ إيداعٍ كاملة', $run['out'], json_encode($bad));
            $this->assertStringNotContainsString('BLOB-', $run['out']);
        }
        $this->assertSame($before, (string) @file_get_contents($this->root.'/app/.git/FETCH_HEAD'), 'جُلب قبل الفحص');
        $this->assertFileDoesNotExist($this->root.'/PWNED');
        $this->assertSame($this->c['base'], $this->serverHead());
    }

    public function test_a_commit_not_on_main_is_refused(): void
    {
        $run = $this->entry($this->c['x']);

        $this->assertNotSame(0, $run['rc']);
        $this->assertStringContainsString('ليس على main', $run['out']);
        $this->assertStringNotContainsString('BLOB-', $run['out']);
    }

    public function test_a_tampered_object_in_dot_git_is_refused_not_run(): void
    {
        // الكائنُ نفسُه (بصمةُ deploy.sh في m1) يُستبدل محتواه — الشجرةُ تشير إليه كما هي
        $blob = $this->git('rev-parse '.$this->c['m1'].':scripts/deploy.sh', $this->root.'/app');
        $path = $this->root.'/app/.git/objects/'.substr($blob, 0, 2).'/'.substr($blob, 2);
        $this->assertFileExists($path, 'الكائنُ ليس مفكوكًا — التجربةُ لا تقول شيئًا');
        $evil = 'touch '.$this->root."/PWNED\n";
        chmod($path, 0600);
        file_put_contents($path, gzcompress('blob '.strlen($evil)."\0".$evil));
        $this->assertStringContainsString('PWNED', $this->git('cat-file blob '.$blob, $this->root.'/app'), 'git لا يقرأ الكائنَ المعدَّل');

        $run = $this->entry($this->c['m1']);

        $this->assertNotSame(0, $run['rc'], $run['out']);
        $this->assertStringContainsString('لا يطابق بصمته', $run['out']);
        $this->assertFileDoesNotExist($this->root.'/PWNED', 'جرى كائنٌ عُبث به');
        $this->assertSame($this->c['base'], $this->serverHead());
    }

    public function test_a_planted_hook_or_redirecting_config_is_refused_before_the_fetch(): void
    {
        foreach (['hook' => fn () => file_put_contents($this->root.'/app/.git/hooks/post-merge', "#!/bin/sh\ntouch {$this->root}/PWNED\n"),
            'insteadOf' => fn () => $this->git('config url.file:///evil.insteadOf '.escapeshellarg($this->root.'/origin.git'), $this->root.'/app')] as $why => $plant) {
            $plant();
            $run = $this->entry($this->c['m1']);
            $this->assertNotSame(0, $run['rc'], $why);
            $this->assertStringContainsString('نظّف .git بحساب root', $run['out'], $why);
            $this->assertStringNotContainsString('BLOB-', $run['out'], $why);
            @unlink($this->root.'/app/.git/hooks/post-merge');
            $this->git('config --unset url.file:///evil.insteadOf', $this->root.'/app');
        }
        $this->assertSame($this->c['base'], $this->serverHead());
    }

    public function test_rollback_is_local_only_and_runs_rollback_code_from_the_head_of_main(): void
    {
        file_put_contents($this->root.'/app/scripts/rollback-code.sh', 'touch '.escapeshellarg($this->root.'/PWNED')."\n");

        $run = $this->entry(null, ['rollback', $this->c['base']]);
        $this->assertSame(0, $run['rc'], $run['out']);
        $this->assertStringContainsString('BLOB-ROLLBACK '.$this->c['base'].' detached=1 ssh=none', $run['out']);
        $this->assertFileDoesNotExist($this->root.'/PWNED');

        // ولا يُرجَع عبر SSH: مفتاحُ CI لا يُرجع الكود
        $run = $this->entry($this->c['m1'], ['rollback', $this->c['base']]);
        $this->assertNotSame(0, $run['rc']);
        $this->assertStringContainsString('لا عبر SSH', $run['out']);
        $this->assertStringNotContainsString('BLOB-', $run['out']);
    }

    public function test_the_entry_reads_nothing_from_the_environment_and_names_no_signature(): void
    {
        $src = (string) file_get_contents(base_path('deploy/abaad-deploy-entry.sh'));
        $this->assertStringContainsString('exec /usr/bin/env -i ABAAD_ENTRY_CLEAN=1', $src);
        $this->assertMatchesRegularExpression('/^readonly APP_DIR=\/var\/www\/abaad$/m', $src);
        foreach (['ssh-keygen', 'allowed_signers', 'approvers', 'gpg', 'verify-commit', 'sign-approval'] as $never) {
            $this->assertStringNotContainsString($never, $src);
        }
    }

    public function test_the_health_checks_read_no_curlrc(): void
    {
        foreach (['scripts/deploy.sh', 'scripts/rollback-code.sh'] as $script) {
            $code = (string) file_get_contents(base_path($script));
            $this->assertMatchesRegularExpression('/CODE="\$\(curl -q /', $code, $script);
            $this->assertDoesNotMatchRegularExpression('/\bcurl (?!-q)-/', $code, "$script: curl بلا -q أوّلًا");
        }
    }
}
