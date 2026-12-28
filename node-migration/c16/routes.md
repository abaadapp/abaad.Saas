# مسارات واتساب وإنستقرام — الحالةُ المقيسة (مولَّد: node c16/routes.mjs)

النطاقُ 69 مسارًا كما عدّها L-T11 (بلا `GET /admin/integrations`، وهي منقولةٌ هنا زيادةً). «complete»: مسجَّلٌ من المانيفست، لا 501 يُبلَغ فيه، وكلُّ سيناريو له مطابقٌ لـLaravel ردًّا وجلسةً وكلَّ جدولٍ ونداءً خارجًا.

**عند C6: 1** · **عند C4: 1** · **complete: 54** · **عند C9: 13** · المجموع 69

ولوحةُ المنصّة فوقها (`/super-admin`، من OWNERS.md): **complete: 33**

| الطريقة | المسار | الحالة | ما قورن |
|---|---|---|---|
| POST | `/admin/customer-invoices/{id}/whatsapp-send` | عند C6 | سجّله C6، وحكمُه في PROGRESS-C6.md — لم أقسه ولا أعدّه |
| POST | `/admin/employees/whatsapp-inbox` | عند C4 | سجّله C4، وحكمُه في PROGRESS-C4.md — لم أقسه ولا أعدّه |
| POST | `/admin/integrations/connect/{tool}` | complete | 12 سيناريو |
| GET | `/admin/integrations/instagram/automations/posts` | complete | 6 سيناريو |
| POST | `/admin/integrations/instagram/automations/{automation}/status` | complete | 5 سيناريو |
| DELETE | `/admin/integrations/instagram/automations/{automation}` | complete | 4 سيناريو |
| PUT | `/admin/integrations/instagram/automations/{automation}` | complete | 4 سيناريو |
| GET | `/admin/integrations/instagram/automations` | complete | 47 سيناريو · 76 طلب صفحة |
| POST | `/admin/integrations/instagram/automations` | complete | 10 سيناريو |
| GET | `/admin/integrations/instagram/callback` | complete | 29 سيناريو |
| POST | `/admin/integrations/instagram/connect` | complete | 10 سيناريو |
| POST | `/admin/integrations/instagram/disconnect` | complete | 18 سيناريو |
| GET | `/admin/integrations/instagram` | complete | 31 سيناريو · 76 طلب صفحة |
| GET | `/admin/integrations/whatsapp-business` | complete | 40 سيناريو · 148 طلب صفحة |
| POST | `/admin/integrations/whatsapp/auto-reply` | complete | 26 سيناريو |
| POST | `/admin/integrations/whatsapp/automations/{automation}/status` | complete | 7 سيناريو |
| DELETE | `/admin/integrations/whatsapp/automations/{automation}` | complete | 5 سيناريو |
| PUT | `/admin/integrations/whatsapp/automations/{automation}` | complete | 6 سيناريو |
| GET | `/admin/integrations/whatsapp/automations` | complete | 34 سيناريو · 56 طلب صفحة |
| POST | `/admin/integrations/whatsapp/automations` | complete | 18 سيناريو · منها تزامن |
| POST | `/admin/integrations/whatsapp/billing/request` | complete | 22 سيناريو · منها تزامن |
| POST | `/admin/integrations/whatsapp/billing/retry` | complete | 12 سيناريو |
| DELETE | `/admin/integrations/whatsapp/connect` | complete | 4 سيناريو |
| POST | `/admin/integrations/whatsapp/connect` | complete | 61 سيناريو |
| POST | `/admin/integrations/whatsapp/embedded-signup/callback` | complete | 59 سيناريو · منها تزامن |
| POST | `/admin/integrations/whatsapp/guided-orders` | complete | 4 سيناريو |
| POST | `/admin/integrations/whatsapp/mode` | complete | 11 سيناريو |
| POST | `/admin/integrations/whatsapp/numbers` | complete | 6 سيناريو |
| POST | `/admin/integrations/whatsapp/packs` | complete | 3 سيناريو |
| POST | `/admin/integrations/whatsapp/register` | complete | 5 سيناريو |
| POST | `/admin/integrations/whatsapp/test` | complete | 75 سيناريو |
| GET | `/admin/integrations/whatsapp` | complete | 104 سيناريو · 148 طلب صفحة |
| GET | `/admin/integrations` | complete | 39 سيناريو · 148 طلب صفحة |
| POST | `/admin/marketing/whatsapp/campaigns/optouts` | عند C9 | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| POST | `/admin/marketing/whatsapp/campaigns/preview` | عند C9 | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| POST | `/admin/marketing/whatsapp/campaigns/templates/sync` | عند C9 | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| DELETE | `/admin/marketing/whatsapp/campaigns/templates/{template}` | عند C9 | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| POST | `/admin/marketing/whatsapp/campaigns/templates` | عند C9 | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| POST | `/admin/marketing/whatsapp/campaigns/{campaign}/cancel` | عند C9 | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| POST | `/admin/marketing/whatsapp/campaigns/{campaign}/pause` | عند C9 | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| POST | `/admin/marketing/whatsapp/campaigns/{campaign}/resume` | عند C9 | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| GET | `/admin/marketing/whatsapp/campaigns` | عند C9 | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| POST | `/admin/marketing/whatsapp/campaigns` | عند C9 | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| GET | `/admin/marketing/whatsapp/log` | عند C9 | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| GET | `/admin/marketing/whatsapp` | عند C9 | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| POST | `/admin/marketing/whatsapp` | عند C9 | سجّله C9، وحكمُه في PROGRESS-C9.md — لم أقسه ولا أعدّه |
| GET | `/admin/whatsapp-inbox/attachments/{attachment}` | complete | 20 سيناريو · 34 طلب صفحة |
| GET | `/admin/whatsapp-inbox/from/{message}` | complete | 25 سيناريو · 8 طلب صفحة |
| GET | `/admin/whatsapp-inbox/poll` | complete | 23 سيناريو · 56 طلب صفحة |
| POST | `/admin/whatsapp-inbox/{chat}/follow-up` | complete | 30 سيناريو |
| GET | `/admin/whatsapp-inbox/{chat}/older` | complete | 20 سيناريو · 28 طلب صفحة |
| POST | `/admin/whatsapp-inbox/{chat}/order/close` | complete | 28 سيناريو · منها تزامن |
| POST | `/admin/whatsapp-inbox/{chat}/order/resend-link` | complete | 42 سيناريو · منها تزامن |
| POST | `/admin/whatsapp-inbox/{chat}/order/resend-paid` | complete | 29 سيناريو |
| POST | `/admin/whatsapp-inbox/{chat}/order/take-over` | complete | 27 سيناريو · منها تزامن |
| POST | `/admin/whatsapp-inbox/{chat}/reply` | complete | 72 سيناريو · منها تزامن |
| GET | `/admin/whatsapp-inbox` | complete | 75 سيناريو · 310 طلب صفحة |
| POST | `/connect/whatsapp/register` | complete | 2 سيناريو |
| GET | `/connect/whatsapp/{token}` | complete | 18 سيناريو |
| GET | `/connect/whatsapp` | complete | 20 سيناريو |
| POST | `/connect/whatsapp` | complete | 20 سيناريو · منها تزامن |
| GET | `/instagram/deletion/{code}` | complete | 3 سيناريو |
| POST | `/super-admin/automations/switch` | complete | 25 سيناريو |
| POST | `/super-admin/businesses/{id}/whatsapp/billing/estimate` | complete | 9 سيناريو |
| POST | `/super-admin/businesses/{id}/whatsapp/billing/read` | complete | 23 سيناريو |
| POST | `/super-admin/businesses/{id}/whatsapp/billing/reopen` | complete | 10 سيناريو |
| POST | `/super-admin/businesses/{id}/whatsapp/billing/retry` | complete | 7 سيناريو |
| POST | `/super-admin/businesses/{id}/whatsapp/billing` | complete | 42 سيناريو |
| POST | `/super-admin/businesses/{id}/whatsapp/check` | complete | 17 سيناريو |
| DELETE | `/super-admin/businesses/{id}/whatsapp/client-link` | complete | 10 سيناريو |
| POST | `/super-admin/businesses/{id}/whatsapp/client-link` | complete | 14 سيناريو |
| PUT | `/super-admin/businesses/{id}/whatsapp` | complete | 52 سيناريو |
| POST | `/super-admin/instagram/automations` | complete | 15 سيناريو |
| POST | `/super-admin/instagram/credentials` | complete | 16 سيناريو |
| POST | `/super-admin/instagram/mode` | complete | 15 سيناريو |
| POST | `/super-admin/whatsapp-campaigns/switch` | complete | 14 سيناريو |
| POST | `/super-admin/whatsapp/app-webhook/check` | complete | 16 سيناريو |
| POST | `/super-admin/whatsapp/billing-lock/launch` | complete | 12 سيناريو |
| POST | `/super-admin/whatsapp/billing-lock/relock` | complete | 9 سيناريو |
| POST | `/super-admin/whatsapp/billing-trial/{trial}/pass` | complete | 27 سيناريو |
| DELETE | `/super-admin/whatsapp/billing-trial/{trial}` | complete | 11 سيناريو |
| POST | `/super-admin/whatsapp/billing-trial` | complete | 23 سيناريو |
| POST | `/super-admin/whatsapp/merchant-link/auto-sender` | complete | 10 سيناريو |
| POST | `/super-admin/whatsapp/merchant-link/coexistence` | complete | 15 سيناريو |
| POST | `/super-admin/whatsapp/merchant-link/config` | complete | 8 سيناريو |
| POST | `/super-admin/whatsapp/merchant-link/pilot` | complete | 26 سيناريو |
| POST | `/super-admin/whatsapp/merchant-link` | complete | 9 سيناريو |
| POST | `/super-admin/whatsapp/packs/{id}/approve` | complete | 20 سيناريو · منها تزامن |
| DELETE | `/super-admin/whatsapp/packs/{id}` | complete | 6 سيناريو · منها تزامن |
| DELETE | `/super-admin/whatsapp/sales` | complete | 9 سيناريو |
| POST | `/super-admin/whatsapp/sales` | complete | 15 سيناريو |
| POST | `/super-admin/whatsapp/shared-cost` | complete | 17 سيناريو |
| DELETE | `/super-admin/whatsapp/shared` | complete | 2 سيناريو |
| POST | `/super-admin/whatsapp/shared` | complete | 22 سيناريو |
| POST | `/super-admin/whatsapp/support-inbox` | complete | 7 سيناريو |
| POST | `/webhooks/instagram/deauthorize` | complete | 16 سيناريو |
| POST | `/webhooks/instagram/deletion` | complete | 19 سيناريو |
| GET | `/webhooks/instagram` | complete | 5 سيناريو |
| POST | `/webhooks/instagram` | complete | 60 سيناريو · منها تزامن |
| GET | `/webhooks/whatsapp/m/{key}` | complete | 5 سيناريو |
| POST | `/webhooks/whatsapp/m/{key}` | complete | 14 سيناريو |
| GET | `/webhooks/whatsapp` | complete | 5 سيناريو |
| POST | `/webhooks/whatsapp` | complete | 444 سيناريو · منها تزامن |
