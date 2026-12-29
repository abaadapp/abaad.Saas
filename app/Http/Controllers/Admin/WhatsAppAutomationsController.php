<?php

namespace App\Http\Controllers\Admin;

use App\Models\Business;
use App\Support\ChannelAutomations;
use App\Support\WhatsAppBusinessApp;
use App\Support\WhatsAppCampaigns;

/**
 * ‏‏أتمتةُ واتساب عند التاجر — تُفتح للمتجر بمفتاح المنصّة وحده (`ChannelAutomationsSwitch`)، وغيرُه لا يرى
 * الصفحة (404).
 */
class WhatsAppAutomationsController extends AutomationsController
{
    protected function channel(): string
    {
        return ChannelAutomations::WHATSAPP;
    }

    protected function page(): string
    {
        return 'Admin/Integrations/WhatsappAutomations';
    }

    protected function extra(Business $business): array
    {
        return ['campaigns' => WhatsAppCampaigns::available($business), 'home' => WhatsAppBusinessApp::home($business, request()->query('app')), 'lines' => WhatsAppBusinessApp::lines($business)];
    }

    protected function open(Business $business): bool
    {
        return ChannelAutomations::available($business);
    }
}
