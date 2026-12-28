<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Support\ChannelAutomationsSwitch;
use App\Support\InstagramAutomationsSwitch;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * ‏‏مديرُ المنصّة يفتح أتمتةَ الردود بالكلمات — لمتاجر تجربةٍ بأرقامها، أو للجميع، أو يقفلها.
 */
class ChannelAutomationsController extends Controller
{
    public function switch(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'mode' => ['required', 'string', Rule::in(ChannelAutomationsSwitch::MODES)],
            'pilot' => ['nullable', 'string', 'max:600'],
        ], [], ['mode' => __('حال الأتمتة'), 'pilot' => __('متاجر التجربة')]);

        // ‏‏وإنستقرامُ يبقى على ما كان عليه — له مفتاحُه (`InstagramAutomationsSwitch`)
        $r = InstagramAutomationsSwitch::setForWhatsApp($data['mode'], (string) ($data['pilot'] ?? ''));

        if (! $r['ok']) {
            return back()->withErrors(['pilot' => $r['message']]);
        }

        return back()->with('toast', [
            'msg' => $r['changed']
                ? __('أتمتة الردود بالكلمات: :state.', ['state' => __(ChannelAutomationsSwitch::label($data['mode']))])
                : __('أتمتة الردود بالكلمات كما هي — لم يتغيّر شيء.'),
            'type' => $r['changed'] ? 'success' : 'info',
        ]);
    }

    /** ‏‏وأتمتةُ إنستقرام بمفتاحها — لا يمسّ واتساب */
    public function instagram(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'mode' => ['required', 'string', Rule::in(InstagramAutomationsSwitch::MODES)],
            'pilot' => ['nullable', 'string', 'max:600'],
        ], [], ['mode' => __('حال الأتمتة'), 'pilot' => __('متاجر التجربة')]);

        $r = InstagramAutomationsSwitch::set($data['mode'], (string) ($data['pilot'] ?? ''));

        if (! $r['ok']) {
            // ‏‏باسمٍ غيرِ `pilot`: بطاقةُ ربط إنستقرام في التبويب نفسه تعرض ذاك
            return back()->withErrors(['instagram_automations' => $r['message']]);
        }

        return back()->with('toast', [
            'msg' => $r['changed']
                ? __('أتمتة إنستقرام: :state.', ['state' => __(InstagramAutomationsSwitch::label($data['mode']))])
                : __('أتمتة إنستقرام كما هي — لم يتغيّر شيء.'),
            'type' => $r['changed'] ? 'success' : 'info',
        ]);
    }
}
