<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\Demo;
use App\Support\LiveStamp;
use Illuminate\Http\JsonResponse;

/** ختمُ التغيّر لمتجر المستخدم — قراءتان من الكاش، بلا استعلام بيانات (`LiveStamp`) */
class LiveStampController extends Controller
{
    public function show(): JsonResponse
    {
        return response()->json(LiveStamp::payload((int) Demo::bid()))
            ->header('Cache-Control', 'no-store');
    }
}
