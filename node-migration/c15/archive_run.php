<?php
// C13 — يبني أرشيفًا واحدًا بمهمّة Laravel نفسِها (c15/archive.mjs): php c15/archive_run.php <رقم> [failed]
if (! getenv('C15_ARCHIVE')) { fwrite(STDERR, "يُنادى من c15/archive.mjs وحده\n"); exit(2); }
require dirname(__DIR__).'/t4/boot.php';
$job = new App\Jobs\BuildBusinessArchive((int) $argv[1]);
($argv[2] ?? '') === 'failed' ? $job->failed(new RuntimeException('x')) : $job->handle();
