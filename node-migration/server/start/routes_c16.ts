/** C16 — واتساب وإنستقرام. الطريقةُ والمسارُ وقيودُه من المانيفست. يلزمه في start/routes.ts سطرُ الاستيراد وحذفُ أسطر T11 (PROGRESS-C16 §8، وc16/hooks.py يطبّقهما في نسخة الاختبار). */
import config from '@adonisjs/core/services/config'
import { registeredFromManifest, registerFromManifest } from '../app/manifest/register.js'

const C = () => import('../app/t11/gen/controller.js')
const panel = (...names: string[]) => Object.fromEntries(names.map((n) => ['admin.' + n, [C, 'panel'] as [typeof C, string]]))
const open = (...names: string[]) => Object.fromEntries(names.map((n) => [n, [C, 'open'] as [typeof C, string]]))
const platform = (...names: string[]) => Object.fromEntries(names.map((n) => ['super-admin.' + n, [C, 'platform'] as [typeof C, string]]))
const ROUTES = {
  ...panel('integrations.index', 'integrations.connect', 'integrations.whatsapp', 'integrations.whatsapp.business'),
  ...panel(...['autoReply', 'automations', 'automations.store', 'automations.update', 'automations.status', 'automations.destroy', 'billing.request', 'billing.retry', 'billing.check', 'connect', 'disconnect',
    'embedded.callback', 'embedded.start', 'embedded.return', 'guidedOrders', 'mode', 'numbers', 'packs.request', 'register', 'test'].map((n) => 'integrations.whatsapp.' + n)),
  ...panel(...['instagram', 'instagram.connect', 'instagram.callback', 'instagram.disconnect', 'instagram.automations', 'instagram.automations.posts', 'instagram.automations.store',
    'instagram.automations.update', 'instagram.automations.status', 'instagram.automations.destroy'].map((n) => 'integrations.' + n)),
  // الثابتةُ قبل ‎{chat}‎
  ...panel(...['index', 'poll', 'open', 'attachment', 'older', 'reply', 'followUp', 'order.close', 'order.resendLink', 'order.resendPaid', 'order.takeOver'].map((n) => 'whatsappInbox.' + n)),
  ...open('webhooks.whatsapp.verify', 'webhooks.whatsapp', 'webhooks.whatsapp.own.verify', 'webhooks.whatsapp.own', 'webhooks.instagram.verify', 'webhooks.instagram', 'webhooks.instagram.deauthorize',
    'webhooks.instagram.deletion', 'instagram.deletion.status', 'clientLink.show', 'clientLink.connect', 'clientLink.register', 'clientLink.open'),
  // لوحةُ المنصّة (32)
  ...platform('automations.switch', 'whatsappFlows.switch', 'whatsappCampaigns.switch', 'instagram.credentials', 'instagram.mode', 'instagram.automations', ...['app-webhook.check', 'billing-lock.launch', 'billing-lock.self', 'billing-lock.free', 'billing-lock.relock', 'billing-trial.open', 'billing-trial.close', 'billing-trial.pass', 'merchant-link.mode',
    'merchant-link.auto-sender', 'merchant-link.coexistence', 'merchant-link.phone', 'merchant-link.config', 'merchant-link.pilot', 'packs.cancel', 'packs.approve', 'sales.connect', 'sales.disconnect', 'shared.connect', 'shared.disconnect', 'shared-cost', 'support-inbox'].map((n) => 'whatsapp.' + n),
    ...['update', 'billing', 'billing.estimate', 'billing.read', 'billing.reopen', 'billing.retry', 'check', 'clientLink.store', 'clientLink.destroy'].map((n) => 'businesses.whatsapp.' + n)),
}
registerFromManifest(ROUTES)
// جسمُ multipart يقرؤه محرّكُ التحقّق كما تقرؤه PHP
const manual = config.get<string[]>('bodyparser.multipart.processManually')
for (const { pattern, method, name } of registeredFromManifest()) if (method !== 'GET' && name in ROUTES && !pattern.startsWith('/webhooks')) manual.push(pattern)
