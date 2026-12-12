<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Support\Demo;
use App\Support\Permissions;
use App\Support\WhatsAppBusinessApp;
use Inertia\Inertia;
use Inertia\Response;

/**
 * ‏‏«واتساب بزنس» — رقمُ تطبيق واتساب للأعمال، تطبيقٌ مستقلّ عن «واتساب API» (`WhatsAppBusinessApp`).
 *
 * الربطُ والفصلُ يمرّان بالمسارات نفسِها (`embedded.callback` بنوع التعايش، و`disconnect` بـ`kind`) — وهنا شاشتُه وحدها.
 * ومعرّف المتجر يُقرأ من الجلسة لا من الطلب.
 */
class WhatsAppBusinessController extends Controller
{
    public function show(): Response
    {
        $business = Business::findOrFail(auth()->user()->business_id ?? Demo::bid());

        // ‏‏بابٌ مغلقٌ يردّ 404 — لا شاشةَ فارغة تقول إنّ شيئًا ممكن
        abort_unless(WhatsAppBusinessApp::visible($business), 404);

        return Inertia::render('Admin/Integrations/WhatsappBusiness', [
            'business_app' => WhatsAppBusinessApp::view($business, Permissions::isOwner(auth()->user())),
        ]);
    }
}
