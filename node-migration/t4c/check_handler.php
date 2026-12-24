<?php
require dirname(__DIR__).'/t4/boot.php';
echo get_class(app('session')->driver()->getHandler()), ' | env=', var_export(env('SESSION_MERGE'), true), "\n";
