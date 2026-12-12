import { Link, usePage } from '@inertiajs/react';
import { Smartphone } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import StatusPill from '@/Components/StatusPill';
import { SettingsPage, SettingsSection } from '@/Components/Settings';
import { Button } from '@/Components/ui/button';
import WhatsappBilling, { type MerchantBilling } from '@/Components/WhatsappBilling';
import WhatsappLinkCard, { type LinkHealth, type WhatsappLink } from '@/Pages/Admin/Integrations/partials/WhatsappLinkCard';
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
                <SettingsSection
                    title="ما هذا؟"
                    description="تبقى تردّ من تطبيق واتساب للأعمال على هاتفك كما اعتدت، ويصل أبعاد ما يصل الرقم فتظهر محادثاتُه في صندوق المحادثات."
                    icon={Smartphone}
                >
                    <p className="text-[13px] leading-relaxed text-[#6b7280]" data-testid="business-app-vs-api">
                        {t('هذا غير «واتساب API»: ذاك رقمٌ مخصّصٌ للنظام له صفحتُه. ولكلٍّ منهما ربطُه وفصلُه — فصلُ أحدهما لا يمسّ الآخر.')}
                    </p>
                    <Button asChild variant="outline" className="mt-3">
                        <Link href={app.api_url} data-testid="business-app-api-link">{t('واتساب API')}</Link>
                    </Button>
                </SettingsSection>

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
            </SettingsPage>
        </AdminLayout>
    );
}
