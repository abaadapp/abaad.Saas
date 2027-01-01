import { WhatsappTabs } from '@/Components/ChannelTabs';
import FirstCampaignSteps, { type FirstCampaign } from '@/Pages/Admin/Integrations/partials/FirstCampaignSteps';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import { Bot, Gauge, Megaphone, Save, ScrollText, Smartphone, SlidersHorizontal } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import PaidIntegrationOffer, { type IntegrationOffer } from '@/Components/PaidIntegrationOffer';
import PageHeader from '@/Components/PageHeader';
import Field from '@/Components/Field';
import StatusPill, { readinessState } from '@/Components/StatusPill';
import { PageActions, SettingsPage, SettingsSection } from '@/Components/Settings';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { PasswordInput } from '@/Components/ui/password-input';
import { useTranslate } from '@/lib/i18n';
import { ConnectGate, ConnectSteps, type Readiness } from '@/Components/Connect';
import WhatsappSender, { type SenderView } from '@/Components/WhatsappSender';
import { LinkedDialog } from '@/Pages/Admin/Integrations/partials/LinkDialog';
import WhatsappLinkCard, { type LinkHealth, type WhatsappLink } from '@/Pages/Admin/Integrations/partials/WhatsappLinkCard';
import WhatsappNumbersCard, { showsNumbers, type NumbersView } from '@/Pages/Admin/Integrations/partials/WhatsappNumbersCard';
import WhatsappAutoReply, { type AutoReplySettings, type AutoReplyState } from '@/Pages/Admin/Integrations/partials/WhatsappAutoReply';
import WhatsappGuidedOrders, { type GuidedOrdersView } from '@/Pages/Admin/Integrations/partials/WhatsappGuidedOrders';
import WhatsappQuotaPack, { type QuotaPack } from '@/Pages/Admin/Integrations/partials/WhatsappQuotaPack';
import WhatsappDelivery, { type Delivery } from '@/Pages/Admin/Integrations/partials/WhatsappDelivery';
import type { EmbeddedConfig } from '@/Pages/Admin/Integrations/partials/EmbeddedSignup';
import type { OwnAppView } from '@/Pages/Admin/Integrations/partials/OwnAppLink';
import type { PageProps } from '@/types';

/** ما يُعرض من حال الأتمتة — بلا رمزٍ ولا سرّ (انظر Admin\WhatsAppController::view) */
export interface Automation {
    readiness: Readiness;
    /** تسليمُ الرسائل في آخر يوم — مستقلٌّ عن المراحل (`WhatsAppHealth::view`) */
    delivery?: Delivery;
    global_enabled: boolean;
    enabled: boolean;
    mode: string;
    effective_mode: string;
    sending_via: string;
    own_allowed: boolean;
    own_connection: {
        status: string;
        usable: boolean;
        display_phone_number: string | null;
        phone_number_id?: string | null;
    } | null;
    shared_active: boolean;
    /** أيُرسل متجرك من رقم أبعاد أصلًا؟ — ومن أُغلق عنه لا يُعرض له زرُّه */
    shared_allowed: boolean;
    /** ما تحتاجه الشاشةُ لتفتح نافذة ميتا — ولا سرَّ فيه */
    embedded: EmbeddedConfig;
    /** الربطُ بتطبيق التاجر — عنوانُ إشعارات وصلته وفوترتُها (`WhatsAppOwnApp::view`) */
    own_app?: OwnAppView | null;
    /** رقمُ الإرسال: يُعتمد وحده أم ينتظر ولماذا، أم تعطّل (`WhatsAppSender::view`) */
    sender?: SenderView | null;
    /** حالُ الربط بحالاتها الستّ — من الخادم لا تُستنتج هنا */
    link: WhatsappLink;
    /** رقما المحلّ — كلٌّ بنوعه وحاله، واختيارُ رقم الإشعارات والحملات (`Admin\WhatsAppController::view`) */
    numbers?: NumbersView;
    /** أيستقبل فعلًا؟ — متّصلٌ ومشتركٌ ومُثبَت ثلاثةُ أشياء (`WhatsAppLinkHealth`) */
    health: LinkHealth | null;
    auto_reply: AutoReplySettings | null;
    /** حالُ الردّ كما يقع — بحرّاس الإرسال نفسِها (`WhatsAppAutoReply::state`) */
    auto_reply_state?: AutoReplyState | null;
    /** النصُّ العامّ باسم هذا المتجر — يُردّ به ما لم يُكتب نصّ */
    auto_reply_defaults?: { ar: string; en: string } | null;
    branches: { id: number; name: string }[];
    /** الطلباتُ الآليّة — `null` لمتجرٍ لم تأذن له المنصّة (`WhatsAppOrders::view`) */
    guided_orders?: GuidedOrdersView | null;
    /** أتمتةُ أحداث المتجر — لمن فتحتها له المنصّة */
    flows?: boolean;
    /** أيُتاح له «واتساب بزنس»؟ — فتُعرض عليه الطريقتان قبل أن يربط */
    business_app_open?: boolean;
    /** أتمتةُ الردود بالكلمات — `null` لمتجرٍ لم تفتحها له المنصّة (`ChannelAutomationsSwitch`) */
    keyword_automations?: { published: number; total: number } | null;
    /** حملاتُ واتساب — لمتجرٍ فتحتها له المنصّة (`WhatsAppCampaignsSwitch`) */
    campaigns?: boolean;
    /** «قبل حملتك الأولى» — لمتجرٍ فُتحت له الحملات */
    first_campaign?: FirstCampaign | null;
    may_manage: boolean;
    usage: {
        used: number;
        limit: number;
        unlimited: boolean;
        remaining: number | null;
        percentage: number | null;
        /** رصيدٌ مشترًى لا يسقط آخر الشهر — انظر `WhatsAppQuota` */
        credits: number;
        /** نفدت عطيّةُ الشهر — وقد يبقى رصيدٌ يُرسل منه */
        monthly_exhausted: boolean;
        /** لا تخرج رسالةٌ الآن: لا عطيّةَ ولا رصيد */
        is_exhausted: boolean;
    } | null;
    /** عرضُ الحزمة وحالُ طلبها — للمشترك وحده */
    pack: QuotaPack | null;
    events: { key: string; setting: string; label: string }[];
}

interface Props {
    automation: Automation;
    /** واتساب API إضافةٌ مدفوعةٌ مستقلّة لم يملكها المتجر — `null` لمن يملكها أو لم تُفصل له */
    offer?: IntegrationOffer | null;
}

/**
 * ربطُ واتساب — الوصلةُ ووضعُ الإرسال والحصّة، ولا مقبضَ حدثٍ واحد.
 *
 * ومقابضُ الأحداث في «إشعارات واتساب» تحت أدوات التسويق: تلك تُفتح كلّما
 * بُدّلت خطّةُ المتجر في مخاطبة زبائنه، وهذه تُفتح مرّةً عند الربط ثمّ لا
 * تُفتح. وجمعُهما كان يعني أنّ من يريد إطفاء رسالةٍ واحدة يمرّ على رمز
 * تفعيلٍ من ميتا لا شأن له به.
 *
 * ═══ ترتيبُ الشاشة ═══
 *
 * عمودٌ واحد من أعلى إلى أسفل: مراحلُ الربط، ثمّ الحصّة، ثمّ الرقمُ الذي
 * يُرسل منه، ثمّ البابُ التالي. وكانت الحصّةُ والرقمُ في بطاقةٍ واحدة
 * يفصلهما خطّ — وهما شيئان لا علاقة لأحدهما بالآخر: الحصّةُ تُقرأ، والرقمُ
 * يُضبط.
 */
export default function IntegrationsWhatsapp() {
    const { automation, offer = null } = usePage<PageProps<Props>>().props;
    const t = useTranslate();

    /*
     * ربط رقم المتجر — نموذجٌ قائمٌ بذاته.
     *
     * الرمز يُرسل مرّةً ولا يُعاد إلى الشاشة، فلا يسكن في نموذجٍ يُعاد إرساله
     * مع كلّ «حفظ».
     */
    const connectForm = useForm({
        phone_number_id: '',
        waba_id: '',
        display_phone_number: '',
        access_token: '',
    });

    const setMode = (mode: 'business_own' | 'abaad_shared') =>
        router.post(route('admin.integrations.whatsapp.mode'), { mode }, { preserveScroll: true });

    /*
        بابٌ قبل الشاشة — لمن لم يبدأ.

        وكانت تُفتح على كلّ شيءٍ دفعةً واحدة: مراحلُ ربطٍ لم تبدأ، وحقولُ
        معرّفاتٍ من حساب ميتا. فيقرأ التاجر عشرين سطرًا ليعرف أنّ لا شيء
        منها يعمل بعد.
    */
    if (! automation.readiness.connected) {
        return (
            <AdminLayout title="واتساب API">
                <PageHeader
                    title="واتساب API"
                    subtitle={t('اربط واتساب ليصل العميل خبرُ طلبه لحظةَ تغيّره')}
                />
                <ConnectGate
                    name={t('واتساب API')}
                    line={t('يصل العميل خبرُ طلبه على واتساب لحظةَ تغيّره — بلا أن يتّصل أحد.')}
                    tool="whatsapp"
                    note={automation.global_enabled ? null : t('واتساب غير مفعَّل في المنصّة بعد — يفتحه أبعاد.')}
                />
            </AdminLayout>
        );
    }

    /*
        والوضعُ الفعّال لا المحفوظ: من أُغلق عنه رقمُ أبعاد على رقمه وإن بقي
        صفُّه `abaad_shared` — فلا يُقال له «تخرج الرسائل من رقم أبعاد».
    */
    const onOwn = automation.effective_mode === 'business_own';

    // ‏‏من لم يربط بعد: زرُّ الربط أوّلُ ما يراه، وما عداه تحته
    const toLink = automation.own_allowed && automation.link.state === 'disconnected';
    const linkCard = automation.own_allowed && (
        <WhatsappLinkCard
            link={automation.link}
            health={automation.health}
            config={automation.embedded}
            mayManage={automation.may_manage}
            // «تخرج رسائلك من رقم أبعاد» تُقال لمن يُرسل منه فعلًا — لا لمن يبدأ على رقمه
            sharedAllowed={automation.shared_allowed && automation.effective_mode === 'abaad_shared'}
            ownApp={automation.own_app ?? null}
            fixedKind="cloud_api"
            withApp={automation.business_app_open === true && automation.embedded.coexistence_open === true}
            disconnectKind="api"
            stillShared={automation.sender?.sends_from === 'shared'}
        />
    );

    return (
        <AdminLayout title="واتساب API">
            <PageHeader
                title="واتساب API"
                subtitle={t('الوصلة ووضعُ الإرسال — وأيُّ رسالةٍ تخرج قرارٌ في «إشعارات واتساب»')}
                actions={
                    <>
                        <StatusPill state={readinessState(automation.readiness)} connected />
                        {/* والحصّةُ تقول «كم خرج»؛ والدفترُ يقول «ماذا جرى لها» — وهما سؤالان */}
                        <Button asChild variant="outline">
                            <Link href={route('admin.marketing.whatsapp.log')}>
                                <ScrollText />
                                {t('سجلّ الرسائل')}
                            </Link>
                        </Button>
                    </>
                }
            />

            <SettingsPage>
                <LinkedDialog kind="cloud_api" state={automation.link.state} number={automation.link.display_phone_number} flows={automation.flows === true} automations={Boolean(automation.keyword_automations)} campaigns={automation.campaigns === true} paid={automation.link.state === 'connected'} />
                <WhatsappTabs active="settings" campaigns={automation.campaigns === true} automations={Boolean(automation.keyword_automations)} flows={automation.flows === true} from />
                {toLink && linkCard}
                {automation.first_campaign && <FirstCampaignSteps steps={automation.first_campaign} />}

                <ConnectSteps
                    readiness={automation.readiness}
                    title={t('مراحل الربط')}
                    done={`${t('جاهز — تخرج الرسائل عبر')} ${t(automation.sending_via)}`}
                    waiting={t('لا تخرج رسالةٌ واحدة قبل أن تكتمل هذه المراحل.')}
                />

                {automation.delivery && <WhatsappDelivery delivery={automation.delivery} />}

                {/*
                    ═══ «ربط واتساب» أوّلًا — وهي أوّلُ ما يُفعل ═══

                    كانت شاشةُ الربط تبدأ بالحصّة ثمّ تصل إلى حقولٍ يُلصق فيها
                    رمزٌ من لوحة مطوّري ميتا. والتاجر لا يملك حساب مطوّرين ولا
                    ينبغي أن يملكه — فالبطاقةُ تُقدَّم، واللصقُ يبقى تحتها لمن
                    ربط بالأمس أو لمن لا تُتيح له ميتا الضغطة.
                */}
                {offer && ! automation.own_allowed && <PaidIntegrationOffer offer={offer} className="mb-5" />}

                {! toLink && linkCard}

                {/* ‏‏ورقما المحلّ — لمحلٍّ برقمين فصلُ كلٍّ وحدَه واختيارُ رقم الإشعارات والحملات */}
                {automation.own_allowed && showsNumbers(automation.numbers) && (
                    <WhatsappNumbersCard numbers={automation.numbers} mayManage={automation.may_manage} coexistenceOpen={automation.embedded.coexistence_open === true} />
                )}

                {/* ‏‏ورقمُ الإرسال — يصير رقمَ المتجر وحده حين يجهز، ويُقال ما بقي ومن يفعله */}
                {automation.sender && <WhatsappSender sender={automation.sender} audience="merchant" mayManage={automation.may_manage} />}

                {/* الاستهلاك للمشترك وحده: من ربط رقمه يُرسل على حسابه فلا حدَّ عليه منّا */}
                {automation.usage && (
                    <SettingsSection
                        title="حصّة هذا الشهر"
                        description="رسائل أبعاد المشتركة — تعود الحصّة مع الشهر الجديد، وتُشترى حزمةٌ إن نفدت قبله."
                        icon={Gauge}
                        status={
                            automation.usage.is_exhausted
                                ? <StatusPill state="action" label="نفدت الحصّة" />
                                : <StatusPill state="ready" />
                        }
                    >
                        <dl className="space-y-2 rounded-[12px] bg-[#fafafa] p-4 text-[13px]">
                            <div className="flex justify-between gap-3">
                                <dt className="text-[#6b7280]">{t('رسائل هذا الشهر')}</dt>
                                <dd className="font-medium tabular-nums text-[#111]" dir="ltr">
                                    {automation.usage.unlimited
                                        ? String(automation.usage.used)
                                        : `${automation.usage.used} / ${automation.usage.limit}`}
                                </dd>
                            </div>
                            <div className="flex justify-between gap-3">
                                <dt className="text-[#6b7280]">{t('المتبقّي')}</dt>
                                <dd className="font-medium tabular-nums text-[#111]" dir="ltr">
                                    {automation.usage.unlimited ? t('بلا حد') : String(automation.usage.remaining)}
                                </dd>
                            </div>
                            {/*
                                والرصيدُ المشترى سطرٌ مستقلّ لا يُجمع مع المتبقّي.

                                هما شيئان: هذا يسقط أوّلَ الشهر وذاك لا. وجمعُهما
                                في رقمٍ واحد يجعل من اشترى خمسمئةً يظنّها تسقط
                                معها — فلا يشتري.
                            */}
                            {automation.usage.credits > 0 && (
                                <div className="flex justify-between gap-3">
                                    <dt className="text-[#6b7280]">{t('رصيد مشترًى')}</dt>
                                    <dd className="font-medium tabular-nums text-[#111]" dir="ltr">
                                        {String(automation.usage.credits)}
                                    </dd>
                                </div>
                            )}
                        </dl>

                        {automation.pack && (
                            <WhatsappQuotaPack
                                pack={automation.pack}
                                exhausted={automation.usage.is_exhausted}
                                mayManage={automation.may_manage}
                            />
                        )}
                    </SettingsSection>
                )}

                {/*
                    ومن سُحبت منه الميزة وهو على رقمه لا يبقى واقفًا.

                    الوضع يبقى `business_own` ولا يُدفع إلى الرقم المشترك
                    بصمت — وهو الصواب. لكنّ بطاقة الربط تختفي معها أزرارُ
                    التبديل، فيقرأ «بدّل الإرسال إلى رقم أبعاد» ولا يجد زرًّا.
                */}
                {! automation.own_allowed && onOwn && (
                    <SettingsSection
                        title="الرقم الذي يُرسل منه"
                        description="متجرك مضبوطٌ على رقمه الخاص وميزتُه غير مفعّلة الآن — فلا تخرج رسالة."
                        icon={Smartphone}
                        status={<StatusPill state="error" label="لا تخرج رسالة" />}
                    >
                        {automation.shared_allowed && (
                            <PageActions>
                                <Button type="button" onClick={() => setMode('abaad_shared')}>
                                    {t('أرسل عبر أبعاد')}
                                </Button>
                            </PageActions>
                        )}
                    </SettingsSection>
                )}

                {/* ربط رقم المتجر — لمن مُنح الميزة وحده؛ والربطُ بتطبيق التاجر نموذجُه في البطاقة أعلاه */}
                {automation.own_allowed && ! automation.own_app?.enabled && (
                    <SettingsSection
                        title="طريقة يدوية (للحالات الخاصة)"
                        description="لمن ربط رقمه قبل اليوم أو لمن لا تُتيح له ميتا الربط بضغطة — والرمز يُخزَّن مشفَّرًا ولا يُعرض بعد الحفظ."
                        icon={Smartphone}
                        status={
                            automation.own_connection?.usable
                                ? <StatusPill state="ready" connected />
                                : <StatusPill state="idle" label="غير مربوط" />
                        }
                    >
                        {automation.own_connection?.usable ? (
                            <>
                                <dl className="space-y-2 rounded-[12px] bg-[#fafafa] p-4 text-[13px]">
                                    <div className="flex flex-wrap justify-between gap-3">
                                        <dt className="text-[#6b7280]">{t('الرقم المربوط')}</dt>
                                        <dd dir="ltr" className="font-medium text-[#111]">
                                            {automation.own_connection.display_phone_number ??
                                                automation.own_connection.phone_number_id}
                                        </dd>
                                    </div>
                                    <div className="flex flex-wrap justify-between gap-3">
                                        <dt className="text-[#6b7280]">{t('تخرج الرسائل الآن من')}</dt>
                                        <dd className="font-medium text-[#111]">
                                            {t(onOwn ? 'رقم متجرك' : 'رقم أبعاد المشترك')}
                                        </dd>
                                    </div>
                                </dl>

                                {/*
                                    الفعلُ المعروض هو المتاح لا الاثنان: زرٌّ
                                    يعيد ضبط الوضع على وضعه الحاليّ لا يفعل
                                    شيئًا — ومن ضغطه مرّتين يظنّ العطب في يده.
                                */}
                                <PageActions className="mt-5">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        onClick={() =>
                                            router.delete(route('admin.integrations.whatsapp.disconnect'), {
                                                data: { kind: 'api' },
                                                preserveScroll: true,
                                            })
                                        }
                                    >
                                        {t('فصل الرقم')}
                                    </Button>
                                    {/* ومن أُغلق عنه رقمُ أبعاد لا زرَّ له إليه */}
                                    {(automation.shared_allowed || ! onOwn) && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => setMode(onOwn ? 'abaad_shared' : 'business_own')}
                                        >
                                            {t(onOwn ? 'أرسل عبر أبعاد بدلًا منه' : 'أرسل من رقم متجري')}
                                        </Button>
                                    )}
                                </PageActions>
                            </>
                        ) : (
                            <div className="space-y-4">
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <Field
                                        label="معرّف الرقم (Phone Number ID)"
                                        error={connectForm.errors.phone_number_id}
                                    >
                                        <Input
                                            dir="ltr"
                                            value={connectForm.data.phone_number_id}
                                            onChange={(e) => connectForm.setData('phone_number_id', e.target.value)}
                                        />
                                    </Field>
                                    <Field
                                        label="معرّف حساب الأعمال (WABA ID)"
                                        error={connectForm.errors.waba_id}
                                    >
                                        <Input
                                            dir="ltr"
                                            value={connectForm.data.waba_id}
                                            onChange={(e) => connectForm.setData('waba_id', e.target.value)}
                                        />
                                    </Field>
                                </div>

                                <Field
                                    label="رمز الوصول الدائم"
                                    hint="يُخزَّن مشفَّرًا ولا يُعرض بعد الحفظ"
                                    error={connectForm.errors.access_token}
                                >
                                    <PasswordInput
                                        dir="ltr"
                                        value={connectForm.data.access_token}
                                        onChange={(e) => connectForm.setData('access_token', e.target.value)}
                                    />
                                </Field>

                                <PageActions>
                                    <Button
                                        type="button"
                                        loading={connectForm.processing}
                                        onClick={() =>
                                            connectForm.post(route('admin.integrations.whatsapp.connect'), {
                                                preserveScroll: true,
                                                onSuccess: () => connectForm.reset('access_token'),
                                            })
                                        }
                                    >
                                        <Save />
                                        {t('ربط الرقم')}
                                    </Button>
                                </PageActions>
                            </div>
                        )}
                    </SettingsSection>
                )}

                {/* والردُّ التلقائيّ بعد الربط — مقبضٌ لا يُدير شيئًا قبله */}
                {automation.own_allowed && automation.auto_reply && (
                    <WhatsappAutoReply
                        settings={automation.auto_reply}
                        branches={automation.branches}
                        linked={automation.link.state === 'connected'}
                        state={automation.auto_reply_state ?? null}
                        defaults={automation.auto_reply_defaults ?? null}
                        mayManage={automation.may_manage}
                    />
                )}

                {/* والطلباتُ الآليّة لمن أذنت له المنصّة — بشروطها كلٍّ بحاله */}
                {automation.guided_orders && (
                    <WhatsappGuidedOrders view={automation.guided_orders} mayManage={automation.may_manage} />
                )}

                {/* ‏‏وأتمتةُ الردود بالكلمات — صفحتُها، وكم منها يعمل */}
                {automation.keyword_automations && (
                    <SettingsSection
                        title="أتمتة الردود بالكلمات"
                        description="يكتب الزبون «السعر» أو «التوصيل» فيصله ردك وحده — بقوالب جاهزة."
                        icon={Bot}
                        status={
                            <span className="text-[12px] text-[#6b7280] tabular-nums" data-testid="keyword-automations-count">
                                {t(':n تعمل من :total', { n: automation.keyword_automations.published, total: automation.keyword_automations.total })}
                            </span>
                        }
                        action={
                            <Button asChild variant="outline">
                                <Link href={route('admin.integrations.whatsapp.automations', { app: 'api' })}>
                                    <Bot />
                                    {t('أتمتة واتساب')}
                                </Link>
                            </Button>
                        }
                    />
                )}

                {/* ‏‏وحملاتُ العروض — صفحتُها في التسويق */}
                {automation.campaigns && (
                    <SettingsSection
                        title="حملات واتساب"
                        description="عرض يصل عملاءك من رقم متجرك — بقالب يعتمده واتساب."
                        icon={Megaphone}
                        action={
                            <Button asChild variant="outline">
                                <Link href={route('admin.marketing.whatsapp.campaigns', { app: 'api' })}>
                                    <Megaphone />
                                    {t('حملات واتساب')}
                                </Link>
                            </Button>
                        }
                    />
                )}

                {/*
                    وبابُ ما بعد الربط يُقال هنا لا يُترك ليُبحث عنه.

                    من أتمّ الوصلة يسأل بعدها سؤالًا واحدًا: «أيُّ رسالةٍ تخرج؟» —
                    وجوابُه في قسمٍ آخر. فيُقاد إليه بدل أن يعود إلى القائمة يبحث.
                */}
                <SettingsSection
                    title="أيُّ رسالةٍ تخرج ومتى"
                    description="اختيارُ الأحداث في «إشعارات واتساب» — تحت أدوات التسويق."
                    icon={SlidersHorizontal}
                    action={
                        <Button asChild variant="outline">
                            <Link href={route('admin.marketing.whatsapp')}>
                                <SlidersHorizontal />
                                {t('إشعارات واتساب')}
                            </Link>
                        </Button>
                    }
                />
            </SettingsPage>
        </AdminLayout>
    );
}
