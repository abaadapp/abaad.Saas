import { usePage } from '@inertiajs/react';
import { WhatsappTabs } from '@/Components/ChannelTabs';
import { Smartphone } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import StatusPill from '@/Components/StatusPill';
import { SettingsPage, SettingsSection } from '@/Components/Settings';
import WhatsappBilling, { type MerchantBilling } from '@/Components/WhatsappBilling';
import WhatsappLinkCard, { type LinkHealth, type WhatsappLink } from '@/Pages/Admin/Integrations/partials/WhatsappLinkCard';
import WhatsappAutoReply, { type AutoReplySettings, type AutoReplyState } from '@/Pages/Admin/Integrations/partials/WhatsappAutoReply';
import type { EmbeddedConfig } from '@/Pages/Admin/Integrations/partials/EmbeddedSignup';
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
    /** رسالةُ الترحيب — تُعدَّل من هنا لا من صفحة «واتساب API»؛ `null` قبل ربط الرقم */
    auto_reply?: AutoReplySettings | null;
    auto_reply_state?: AutoReplyState | null;
    auto_reply_defaults?: { ar: string; en: string } | null;
    branches?: { id: number; name: string }[];
}

interface Props {
    business_app: BusinessApp;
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

    return (
        <AdminLayout title="واتساب بزنس">
            <PageHeader
                title="واتساب بزنس"
                subtitle={t('رقم تطبيق واتساب للأعمال يبقى على هاتفك ويصل أبعاد معه')}
                actions={<StatusPill state={app.sends ? 'ready' : linked ? 'progress' : 'off'} label={app.sends ? t('مربوط') : linked ? t('لم يكتمل') : t('غير مربوط')} connected={app.sends} />}
            />
            <SettingsPage>
                {/* ‏‏الحملاتُ والقوالبُ والردودُ التلقائيّة مشتركةٌ بين الرقمين. وقبل ربط هذا الرقم لا تُرسم: ما تفتحه يخرج من رقم API */}
                {linked && <WhatsappTabs active="settings" campaigns={app.campaigns} automations={app.automations} home="business" />}
                <SettingsSection
                    title="ما هذا؟"
                    description="تبقى تردّ من تطبيق واتساب للأعمال على هاتفك كما اعتدت، ويصل أبعاد ما يصل الرقم فتظهر محادثاتُه في صندوق المحادثات."
                    icon={Smartphone}
                />

                {! linked && ! app.available && (
                    <p className="rounded-[10px] bg-[#fffbeb] px-3 py-2 text-[13px] text-[#b45309]" data-testid="business-app-closed">
                        {t('غير متاح بعد لحسابك.')}
                    </p>
                )}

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
                    />
                )}

                {app.billing && <WhatsappBilling billing={app.billing} mayManage={app.may_manage} kind="business_app" />}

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
