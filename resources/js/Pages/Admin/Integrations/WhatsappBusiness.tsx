import { Link, usePage } from '@inertiajs/react';
import { WhatsappTabs } from '@/Components/ChannelTabs';
import { ArrowLeft } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import StatusPill from '@/Components/StatusPill';
import { SettingsPage, SettingsSection } from '@/Components/Settings';
import WhatsappBilling, { type MerchantBilling } from '@/Components/WhatsappBilling';
import WhatsappLinkCard, { type LinkHealth, type WhatsappLink } from '@/Pages/Admin/Integrations/partials/WhatsappLinkCard';
import WhatsappAutoReply, { type AutoReplySettings, type AutoReplyState } from '@/Pages/Admin/Integrations/partials/WhatsappAutoReply';
import type { EmbeddedConfig } from '@/Pages/Admin/Integrations/partials/EmbeddedSignup';
import LinkProgress from '@/Pages/Admin/Integrations/partials/LinkProgress';
import { LinkedDialog } from '@/Pages/Admin/Integrations/partials/LinkDialog';
import { BothPlaces } from '@/Pages/Admin/Integrations/partials/LinkWays';
import { keepInBrowser } from '@/lib/metaWindow';
import { useTranslate } from '@/lib/i18n';
import type { PageProps } from '@/types';

/** ما تقرؤه الصفحة — `App\Support\WhatsAppBusinessApp::view` (بلا رمزٍ ولا معرّف) */
interface BusinessApp {
    embedded: EmbeddedConfig;
    link: WhatsappLink;
    health: LinkHealth | null;
    billing: MerchantBilling | null;
    sends: boolean;
    available: boolean;
    may_manage: boolean;
    api_url: string;
    /** تبويباتُ الصفحات المشتركة — تظهر لمن فُتحت له (`WhatsAppBusinessApp::view`) */
    campaigns: boolean;
    automations: boolean;
    flows?: boolean;
    /** رسالةُ الترحيب — تُعدَّل من هنا لا من صفحة «واتساب API»؛ `null` قبل ربط الرقم */
    auto_reply?: AutoReplySettings | null;
    auto_reply_state?: AutoReplyState | null;
    auto_reply_defaults?: { ar: string; en: string } | null;
    branches?: { id: number; name: string }[];
}

interface Props {
    business_app: BusinessApp;
}

/** ‏‏ما بعد الربط — ثلاثةُ أبوابٍ ليبدأ الرقمُ بالعمل، ولا يظهر منها إلّا ما فُتح للمتجر */
export function NextSteps({ app, card = true }: { app: Pick<BusinessApp, 'campaigns' | 'automations' | 'flows'>; card?: boolean }) {
    const t = useTranslate();
    const row = 'flex items-center gap-3 px-4 py-3.5 hover:bg-[#fafafa]';
    const inside = (n: number, title: string, line: string) => (
        <>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] border border-[var(--ui-border,#e8e8e8)] text-[12px] font-semibold tabular-nums">{n}</span>
            <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold text-[#111]">{t(title)}</span>
                <span className="mt-0.5 block text-[12px] leading-relaxed text-[#6b7280]">{t(line)}</span>
            </span>
            <ArrowLeft className="size-4 shrink-0 text-[#6b7280] ltr:rotate-180" />
        </>
    );
    const steps = [
        ...(app.flows ? [{ key: 'flows', href: route('admin.integrations.whatsapp.flows', { app: 'business' }), title: 'شغّل رسائل متجرك', line: 'استلمنا طلبك، طلبك جاهز، الفاتورة، التذكير: كلٌّ بضغطة.' }] : []),
        ...(app.automations ? [{ key: 'automations', href: route('admin.integrations.whatsapp.automations'), title: 'جهّز ردودك التلقائية', line: 'ابدأ من قالب: السعر، ساعات العمل، حالة الطلب.' }] : []),
        ...(app.campaigns ? [{ key: 'templates', href: route('admin.marketing.whatsapp.campaigns', { tab: 'templates', app: 'business' }), title: 'أرسل قوالب عروضك للمراجعة', line: 'تستعملها في حملاتك بعد موافقة واتساب عليها.' }] : []),
    ];

    return (
        <SettingsSection title="الخطوات التالية" description="ليبدأ هذا الرقم بالعمل.">
            <div className="divide-y divide-[#f0f0f0] overflow-hidden rounded-[14px] border border-[var(--ui-border,#e8e8e8)]" data-testid="business-next">
                {steps.map((s, i) => <Link key={s.key} href={s.href} className={row}>{inside(i + 1, s.title, s.line)}</Link>)}
                {card && <a href="https://business.facebook.com/billing_hub" onClick={(e) => keepInBrowser(e, t('جارٍ فتح Meta…'))} target="_blank" rel="noopener noreferrer" className={row}>
                    {inside(steps.length + 1, 'أضف وسيلة دفع في Meta', 'بدونها تتوقف الردود من أبعاد بعد أن تنتهي المجانية لهذا الشهر، ولا تخرج الحملات.')}
                </a>}
            </div>
        </SettingsSection>
    );
}

/**
 * «واتساب بزنس» — رقمُ تطبيق واتساب للأعمال: يبقى على هاتفك ويصل أبعاد معه.
 *
 * تطبيقٌ مستقلّ عن «واتساب API» (قرارُ المالك 2026-12-12): لكلٍّ صفحتُه وحالُه وربطُه وفصلُه، ليعرف صاحبُ النشاط
 * أيَّ رقمٍ هو أيّ. والرقمان لا يختلطان: فصلُ أحدهما لا يمسّ الآخر.
 */
export default function IntegrationsWhatsappBusiness() {
    const { business_app: app } = usePage<PageProps<Props>>().props;
    const t = useTranslate();
    const linked = app.link.state !== 'disconnected';
    // ‏‏رُبط ولا يرسل لأنّ دفعَه لم يثبت: بطاقتُه أوّلُ ما يراه بعد نافذة الربط، لا في أسفل الصفحة
    const paying = linked && ! app.sends && app.billing !== null && app.billing !== undefined && app.billing.state !== 'proven';
    // ‏‏بلا بطاقة وردودُه المجانيّة باقية: تخرج ردودُه، فلا يُقال إنّه لا يرسل
    const replies = Boolean(app.billing?.free && app.billing.free.used < app.billing.free.stop_at);
    const billing = app.billing && <WhatsappBilling billing={app.billing} mayManage={app.may_manage} kind="business_app" />;

    return (
        <AdminLayout title="واتساب بزنس">
            <PageHeader
                title="واتساب بزنس"
                subtitle={t('رقم تطبيق واتساب للأعمال يبقى على هاتفك ويصل أبعاد معه')}
                actions={<StatusPill state={app.sends ? 'ready' : linked ? 'progress' : 'off'} label={app.sends ? t('مربوط') : linked ? t('لم يكتمل') : t('غير مربوط')} connected={app.sends} />}
            />
            <SettingsPage>
                <LinkedDialog kind="coexistence" state={app.link.state} number={app.link.display_phone_number} flows={app.flows} automations={app.automations} campaigns={app.campaigns} paid={app.sends} />
                {/* ‏‏الحملاتُ والقوالبُ والردودُ التلقائيّة مشتركةٌ بين الرقمين. وقبل ربط هذا الرقم لا تُرسم: ما تفتحه يخرج من رقم API */}
                {linked && <WhatsappTabs active="settings" campaigns={app.campaigns} automations={app.automations} flows={app.flows} home="business" />}
                {! linked && ! app.available && (
                    <p className="rounded-[10px] bg-[#fffbeb] px-3 py-2 text-[13px] text-[#b45309]" data-testid="business-app-closed">
                        {t('غير متاح بعد لحسابك.')}
                    </p>
                )}

                {paying && <>{(app.billing!.free || ['unverified', 'pending'].includes(app.billing!.state)) && <LinkProgress state={app.billing!.state} self={app.billing!.self} free={Boolean(app.billing!.free)} />}{billing}</>}
                {/* ‏‏ومن بقيت بطاقتُه يُعرض طلبُها فوق، فلا يُعاد هنا */}
                {(app.link.state === 'connected' || (app.link.state === 'billing_unproven' && (app.flows || app.automations || app.campaigns))) && <NextSteps app={app} card={app.link.state === 'connected'} />}
                {['connected', 'billing_unproven'].includes(app.link.state) && <BothPlaces number={app.link.display_phone_number} sends={app.sends} free={replies} />}
                {(linked || app.available) && (
                    <WhatsappLinkCard
                        link={app.link}
                        health={app.health}
                        config={app.embedded}
                        mayManage={app.may_manage}
                        sharedAllowed={false}
                        ownApp={null}
                        fixedKind="coexistence"
                        disconnectKind="business_app"
                        freeReplies={replies}
                    />
                )}


                {! paying && billing}

                {app.auto_reply && (
                    <WhatsappAutoReply
                        settings={app.auto_reply}
                        branches={app.branches ?? []}
                        linked={app.link.state === 'connected'}
                        state={app.auto_reply_state ?? null}
                        defaults={app.auto_reply_defaults ?? null}
                        mayManage={app.may_manage}
                    />
                )}
            </SettingsPage>
        </AdminLayout>
    );
}
