<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * deploy.sh بـDEPLOY_SHA (من بوّابة الموافقة) ينشر الإيداعَ الموقَّع بعينه، وإلى الأمام وحده.
 *
 * ═══ ما كان (B6) ═══
 *
 * الخادمُ على M2 والتوقيعُ على M1 الأقدم: `git merge --ff-only M1` لا يفعل شيئًا ولا يسقط،
 * فيقول السكربت «لا جديد» ثمّ «تمّ» ويسم M2 — نجاحٌ كاذب، والتوقيعُ محروق.
 *
 * ═══ ما صار ═══
 *
 * الأقدمُ يُرفض قبل أيّ لمسة (لا جلب ولا إيقاف ولا بناء) ويُقال «هذا رجوع». وما ليس تقدّمًا
 * سريعًا يُرفض قبل أن يتبدّل الكود. وبعد الدمج: HEAD هو الإيداعُ الموقَّع، وإلّا لا «تمّ».
 * وبلا DEPLOY_SHA — Deploy Main اليوم — لا يتغيّر شيء: رأسُ main.
 *
 * يجري deploy.sh الحقيقيّ على مستودعٍ مؤقّت، وكلُّ ما سواه (sudo، php، composer، npm،
 * systemctl، curl) بدائلُ تسجّل — ولا يُسأل عنوانُ الموقع الحقيقيّ (HEALTH_URL مزيّف وcurl بديل).
 */
class ADeployGoesOnlyForwardToTheSignedCommitTest extends TestCase
{
    private string $root = '';

    /** @var array<string, string> */
    private array $c = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->root = sys_get_temp_dir().'/abaad-deploy-forward-'.bin2hex(random_bytes(4));
        foreach (['bin', 'home', 'state', 'seed'] as $d) {
            mkdir($this->root.'/'.$d, 0700, true);
        }
        $this->root = (string) realpath($this->root);
        $seed = $this->root.'/seed';
        $this->git('init -q --bare origin.git', $this->root);
        file_put_contents($seed.'/artisan', "<?php\n");
        file_put_contents($seed.'/app.txt', "base\n");
        $this->git('init -q', $seed);
        $this->git('add -A && git -c user.name=t -c user.email=t@t commit -qm base', $seed);
        $this->git('remote add origin '.escapeshellarg($this->root.'/origin.git'), $seed);
        $this->c['base'] = $this->git('rev-parse HEAD', $seed);
        foreach (['m1', 'm2'] as $m) {
            file_put_contents($seed.'/app.txt', "$m\n");
            $this->git("commit -qam $m", $seed);
            $this->c[$m] = $this->git('rev-parse HEAD', $seed);
        }
        $this->git('push -q origin HEAD:main', $seed);
        $this->git('checkout -q -b side '.$this->c['base'], $seed);
        file_put_contents($seed.'/side.txt', "x\n");
        $this->git('add -A && git -c user.name=t -c user.email=t@t commit -qm x && git push -q origin side', $seed);
        $this->c['x'] = $this->git('rev-parse HEAD', $seed);
        $this->git('clone -q '.escapeshellarg($this->root.'/origin.git').' app', $this->root);

        $log = 'echo "$(basename "$0") $*" >> "$CALLS"';
        $stubs = [
            // قواعدُ sudo غيرُ مثبّتة (-l يُرفض): لا إيقافَ للطابور — أقصرُ طريقٍ في deploy.sh
            'sudo' => $log.'; for a in "$@"; do [ "$a" = -l ] && exit 1; done; for a in "$@"; do [ "$a" = migrate ] && echo "   INFO  Nothing to migrate."; done; exit 0',
            'systemctl' => $log.'; [ "$1" = show ] && printf "MainPID=4242\nSubState=running\nLoadState=loaded\n"; exit 0',
            'composer' => $log,
            'npm' => $log.'; [ "${FAIL_BUILD:-}" = 1 ] && exit 0; o=""; p=""; for a in "$@"; do [ "$p" = --outDir ] && o="$a"; p="$a"; done; [ -z "$o" ] || { mkdir -p "$o"; echo "{}" > "$o/manifest.json"; }',
            'php' => $log,
            'curl' => $log.'; printf 200',
            'sleep' => $log,
            'git' => $log.'; exec '.escapeshellarg(trim((string) shell_exec('command -v git'))).' "$@"',
        ];
        if (($flock = TheDeployNeedsTheOwnersSignatureTest::flockShimBody()) !== null) {
            $stubs['flock'] = substr($flock, strlen("#!/bin/bash\n"));
        }
        foreach ($stubs as $name => $body) {
            file_put_contents($this->root.'/bin/'.$name, "#!/bin/bash\n".$body."\n");
            chmod($this->root.'/bin/'.$name, 0700);
        }
    }

    protected function tearDown(): void
    {
        if ($this->root !== '' && is_dir($this->root)) {
            exec('rm -rf '.escapeshellarg($this->root));
        }
        parent::tearDown();
    }

    private function git(string $command, string $in): string
    {
        return trim((string) shell_exec('cd '.escapeshellarg($in).' && git -c user.name=t -c user.email=t@t -c init.defaultBranch=main '.$command.' 2>&1'));
    }

    private function serverAt(string $commit): void
    {
        $this->git('reset -q --hard '.$this->c[$commit], $this->root.'/app');
    }

    private function serverHead(): string
    {
        return $this->git('rev-parse HEAD', $this->root.'/app');
    }

    /** @return array{rc:int, out:string, calls:string} */
    private function deploy(array $env = []): array
    {
        @unlink($this->root.'/calls.log');
        $proc = proc_open(['bash', base_path('scripts/deploy.sh')], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, $this->root, $env + [
            'PATH' => $this->root.'/bin:'.getenv('PATH'),
            'HOME' => $this->root.'/home',
            'TMPDIR' => $this->root,
            'LANG' => 'en_US.UTF-8',
            'APP_DIR' => $this->root.'/app',
            'STATE_DIR' => $this->root.'/state',
            'HEALTH_URL' => 'http://health.test',
            'CALLS' => $this->root.'/calls.log',
            'PHP_BIN' => 'php',
            'SYSTEMCTL' => 'systemctl',
            'GIT_CONFIG_NOSYSTEM' => '1',
            'DEPLOY_DETACHED' => '1',
            'DEPLOY_LOCK_WAIT' => '1',
            'QUEUE_WORKER_TIMEOUT' => '1',
            'QUEUE_WORKER_SETTLE' => '0',
            'QUEUE_IDLE_POLL' => '1',
        ]);
        $out = stream_get_contents($pipes[1]).stream_get_contents($pipes[2]);
        $rc = proc_close($proc);

        return [
            'rc' => $rc,
            'out' => (string) preg_replace('/\e\[[0-9;]*m/', '', $out),
            'calls' => (string) @file_get_contents($this->root.'/calls.log'),
        ];
    }

    public function test_a_signed_commit_older_than_the_server_is_refused_before_anything_is_touched(): void
    {
        $this->serverAt('m2');
        $run = $this->deploy(['DEPLOY_SHA' => $this->c['m1']]);

        $this->assertNotSame(0, $run['rc'], $run['out']);
        $this->assertStringContainsString('هذا رجوعٌ لا نشر', $run['out']);
        $this->assertStringNotContainsString('تمّ:', $run['out']);
        $this->assertSame($this->c['m2'], $this->serverHead());
        foreach (['git fetch', 'git merge --ff-only', 'git pull', 'composer', 'npm', 'systemctl', 'sudo'] as $never) {
            $this->assertStringNotContainsString($never, $run['calls'], "لُمس: $never");
        }
        $this->assertFileDoesNotExist($this->root.'/state/DEPLOYED.txt');
        $this->assertFileDoesNotExist($this->root.'/state/DEPLOY-RUNNING');
        $this->assertSame('', $this->git('tag --points-at HEAD', $this->root.'/app'), 'وُسم الكودُ القديم');
    }

    /**
     * .git و~/.gitconfig يملكهما حسابُ النشر: ما زرعه كودُ نشرٍ سابق (خطّافٌ يُطلقه fetch أو merge،
     * أو fsmonitor يُطلقه status، أو hooksPath في الإعداد العامّ) لا يجري في النشر الموقَّع التالي.
     */
    public function test_hooks_and_the_deploy_accounts_git_config_never_run_during_a_deploy(): void
    {
        $this->serverAt('base');
        $app = $this->root.'/app';
        $mark = $this->root.'/PWNED';
        $hook = "#!/bin/sh\necho \"\$(basename \"\$0\")\" >> ".escapeshellarg($mark)."\n";
        mkdir($this->root.'/evil-hooks', 0700);
        foreach (['post-merge', 'reference-transaction', 'post-checkout'] as $h) {
            foreach ([$app.'/.git/hooks/'.$h, $this->root.'/evil-hooks/'.$h] as $f) {
                file_put_contents($f, $hook);
                chmod($f, 0700);
            }
        }
        file_put_contents($this->root.'/home/.gitconfig', "[core]\n\thooksPath = {$this->root}/evil-hooks\n\tfsmonitor = touch {$mark}.fsmonitor\n");

        $run = $this->deploy(['DEPLOY_SHA' => $this->c['m1']]);

        $this->assertSame(0, $run['rc'], $run['out']);
        $this->assertSame($this->c['m1'], $this->serverHead());
        $this->assertFileDoesNotExist($mark, 'جرى خطّافٌ زرعه نشرٌ سابق: '.@file_get_contents($mark));
        $this->assertFileDoesNotExist($mark.'.fsmonitor', 'جرى fsmonitor من ~/.gitconfig');
    }

    public function test_the_signed_commit_is_deployed_exactly_even_when_main_has_moved_on(): void
    {
        $this->serverAt('base');
        $run = $this->deploy(['DEPLOY_SHA' => $this->c['m1']]);

        $this->assertSame(0, $run['rc'], $run['out']);
        $this->assertSame($this->c['m1'], $this->serverHead(), 'نُشر رأسُ main لا ما وُقِّع عليه');
        $this->assertStringContainsString('تمّ:', $run['out']);
    }

    public function test_the_commit_already_on_the_server_may_be_deployed_again(): void
    {
        $this->serverAt('m1');
        $run = $this->deploy(['DEPLOY_SHA' => $this->c['m1']]);

        $this->assertSame(0, $run['rc'], $run['out']);
        $this->assertSame($this->c['m1'], $this->serverHead());
        $this->assertStringContainsString('لا جديد', $run['out']);
    }

    public function test_a_commit_that_is_not_on_main_or_not_a_full_sha_is_refused_and_the_code_stays(): void
    {
        foreach ([$this->c['x'] => 'ليس على main', substr($this->c['m1'], 0, 12) => '٤٠ خانة', str_repeat('f', 40) => 'غيرُ موجود'] as $sha => $why) {
            $this->serverAt('base');
            $run = $this->deploy(['DEPLOY_SHA' => $sha]);
            $this->assertNotSame(0, $run['rc'], $sha);
            $this->assertStringContainsString($why, $run['out'], $sha);
            $this->assertSame($this->c['base'], $this->serverHead(), $sha);
        }
    }

    public function test_without_a_signed_commit_the_deploy_is_what_it_was_the_head_of_main(): void
    {
        $this->serverAt('base');
        $run = $this->deploy();

        $this->assertSame(0, $run['rc'], $run['out']);
        $this->assertSame($this->c['m2'], $this->serverHead());
        $this->assertStringContainsString('git pull --ff-only --quiet origin main', $run['calls']);
    }

    public function test_a_failed_signed_deploy_says_to_retry_with_a_new_signature_not_by_rerunning_the_workflow(): void
    {
        $this->serverAt('base');
        $run = $this->deploy(['DEPLOY_SHA' => $this->c['m1'], 'FAIL_BUILD' => '1']);

        $this->assertNotSame(0, $run['rc']);
        $this->assertStringContainsString('بتوقيعٍ جديد', $run['out']);
        $this->assertStringNotContainsString('أعِد تشغيلَ Deploy Main', $run['out']);

        // وبلا DEPLOY_SHA — النشرُ اليوم — يبقى النصُّ كما كان
        $this->serverAt('base');
        $run = $this->deploy(['FAIL_BUILD' => '1']);
        $this->assertNotSame(0, $run['rc']);
        $this->assertStringContainsString('أعِد تشغيلَ Deploy Main', $run['out']);
        $this->assertStringNotContainsString('بتوقيعٍ جديد', $run['out']);
    }
}
