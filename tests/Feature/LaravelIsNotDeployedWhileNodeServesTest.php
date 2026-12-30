<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * لا يُنشر Laravel ما دام Node يخدم المتاجر — لا بدمجٍ في main ولا بضغطةٍ على «Run workflow».
 *
 * الشرطُ في `deploy-main.yml` يُقرأ من الملفّ ويُحسب لكلّ حال، و`deploy.sh` يُشغَّل بأثرَي التحويل على مجلّدٍ وهميّ.
 */
class LaravelIsNotDeployedWhileNodeServesTest extends TestCase
{
    private const CONFIRM = 'DEPLOY LARAVEL';

    private function allows(string $job, array $now): bool
    {
        $yml = (string) file_get_contents(base_path('.github/workflows/deploy-main.yml'));
        $this->assertSame(1, preg_match("/^  {$job}:\n(?:    .*\n|\n)*?    if: >-\n((?:      .*\n)+)/m", $yml, $m), "شرطُ {$job} لم يُقرأ");
        $now += ['vars.LARAVEL_DEPLOY' => '', 'github.ref' => 'refs/heads/main', 'github.event_name' => '', 'inputs.confirm' => '',
            'github.event.workflow_run.conclusion' => '', 'github.event.workflow_run.head_branch' => ''];
        uksort($now, fn ($a, $b) => strlen($b) <=> strlen($a));
        $php = strtr($m[1], array_map(fn ($v) => var_export($v, true), $now) + ['==' => '===', '!=' => '!==']);
        $this->assertMatchesRegularExpression("/^(?:'[^']*'|===|!==|&&|\\|\\||[()\\s])+$/", $php, 'في الشرط ما لا يعرفه هذا الفحص');

        return (bool) eval('return '.$php.';');
    }

    public function test_neither_a_merge_nor_a_press_deploys_until_the_owner_opens_it(): void
    {
        $merge = ['github.event_name' => 'workflow_run', 'github.event.workflow_run.conclusion' => 'success', 'github.event.workflow_run.head_branch' => 'main'];
        $press = ['github.event_name' => 'workflow_dispatch', 'inputs.confirm' => self::CONFIRM];
        $on = ['vars.LARAVEL_DEPLOY' => 'on'];

        foreach (['', 'off', 'true', '1'] as $value) {
            $this->assertFalse($this->allows('deploy', $merge + ['vars.LARAVEL_DEPLOY' => $value]), "دمجٌ نشر والمتغيّر «{$value}»");
            $this->assertFalse($this->allows('deploy', $press + ['vars.LARAVEL_DEPLOY' => $value]), "ضغطةٌ نشرت والمتغيّر «{$value}»");
            $this->assertTrue($this->allows('refused', $press + ['vars.LARAVEL_DEPLOY' => $value]), 'ضغطةٌ رُدّت بلا كلمة');
        }

        // مفتوحٌ بيد المالك: يعمل البابان، واليدويُّ بعبارته ومن main وحدها
        $this->assertTrue($this->allows('deploy', $merge + $on));
        $this->assertTrue($this->allows('deploy', $press + $on));
        $this->assertFalse($this->allows('refused', $press + $on));
        $this->assertFalse($this->allows('refused', $merge));

        foreach ([['inputs.confirm' => ''], ['inputs.confirm' => 'yes'], ['github.ref' => 'refs/heads/old']] as $wrong) {
            $this->assertFalse($this->allows('deploy', $wrong + $press + $on), json_encode($wrong));
            $this->assertTrue($this->allows('refused', $wrong + $press + $on), json_encode($wrong));
        }

        // وما لم تثبته البوّابة لا يُنشر ولو فُتح
        $this->assertFalse($this->allows('deploy', ['github.event.workflow_run.conclusion' => 'failure'] + $merge + $on));
        $this->assertFalse($this->allows('deploy', ['github.event.workflow_run.head_branch' => 'x'] + $merge + $on));
    }

    public function test_the_server_refuses_while_node_owns_the_queue_or_the_screens_and_touches_nothing(): void
    {
        if (posix_geteuid() === 0) {
            $this->markTestSkipped('deploy.sh يرفض root قبل هذا الفحص — يجري في CI بحسابٍ عاديّ');
        }

        $root = sys_get_temp_dir().'/abaad-node-serves-'.bin2hex(random_bytes(4));
        mkdir($root.'/app/.git', 0755, true);
        mkdir($root.'/state');

        try {
            $run = function (bool $queue, ?string $link, array $env = []) use ($root): string {
                @unlink($root.'/mark');
                @unlink($root.'/link');
                $queue && touch($root.'/mark');
                $link === null || symlink($link, $root.'/link');
                $p = proc_open(['bash', base_path('scripts/deploy.sh')], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, $root, $env + [
                    'PATH' => getenv('PATH'), 'HOME' => $root, 'TMPDIR' => $root, 'LANG' => 'en_US.UTF-8', 'DEPLOY_DETACHED' => '1',
                    'APP_DIR' => $root.'/app', 'STATE_DIR' => $root.'/state', 'NODE_QUEUE_MARK' => $root.'/mark', 'NODE_WEB_LINK' => $root.'/link',
                    'NODE_INSTALL_LOCK' => $root.'/lock',
                ]);
                $out = stream_get_contents($pipes[1]).stream_get_contents($pipes[2]);
                $this->assertNotSame(0, proc_close($p), $out);

                return $out;
            };

            $why = 'Node يخدم المتاجر الآن';
            // كلُّ شيءٍ عند Node، ثمّ الطابورُ وحده (عادت الشاشاتُ بنفسها)، ثمّ الشاشاتُ وحدها، ثمّ بعضُ الزوّار، ثمّ ما لا يُعرف
            foreach ([[true, 'app-node.conf'], [true, 'app-laravel.conf'], [false, 'app-node.conf'], [false, 'app-try.conf'], [false, 'other.conf']] as [$queue, $link]) {
                $this->assertStringContainsString($why, $run($queue, $link));
                $this->assertSame([], glob($root.'/state/*'), 'رُدّ بعد أن لُمس شيء');
            }
            // وبعد الرجوع التامّ، أو خادمٍ لم يعرف Node: يمضي إلى الفحص الذي يليه (‎.git‎ الوهميّ)
            foreach (['app-laravel.conf', null] as $link) {
                $out = $run(false, $link);
                $this->assertStringNotContainsString($why, $out);
                $this->assertStringContainsString('.git', $out);
            }

            // حزمةُ Node تُركَّب: القفلُ ممسوكٌ فيُردّ، والملفُّ الباقي بعدها لا يردّ
            $lock = fopen($root.'/lock', 'c');
            $this->assertTrue(flock($lock, LOCK_EX | LOCK_NB));
            $this->assertStringContainsString($why, $run(false, 'app-laravel.conf'));
            flock($lock, LOCK_UN);
            $this->assertStringNotContainsString($why, $run(false, 'app-laravel.conf'));

            // وما لا يُقرأ يُردّ، لا يُحسب غائبًا
            mkdir($root.'/closed', 0000);
            $this->assertStringContainsString($why, $run(false, null, ['NODE_QUEUE_MARK' => $root.'/closed/mark']));
        } finally {
            exec('rm -rf '.escapeshellarg($root));
        }
    }
}
