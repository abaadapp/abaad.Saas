import { type FormEvent, useEffect, useState } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Save, Send } from 'lucide-react';
import PlatformLayout from '@/Layouts/PlatformLayout';
import PageHeader from '@/Components/PageHeader';
import Field, { Select, type SelectOption } from '@/Components/Field';
import Tabs from '@/Components/Tabs';
import Toggle from '@/Components/Toggle';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Input } from '@/Components/ui/input';
import { PasswordInput } from '@/Components/ui/password-input';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { PageProps } from '@/types';
import OwnNumbersHealth, { type OwnNumberRow } from './partials/OwnNumbersHealth';
import InvoiceCorrectionsSwitch, { type InvoiceCorrectionsState } from './partials/InvoiceCorrectionsSwitch';
import PosCatalogSwitch, { type PosCatalogState } from './partials/PosCatalogSwitch';
import PayrollExpenseSwitch, { type PayrollExpenseState } from './partials/PayrollExpenseSwitch';
import InstagramPlatformCard, { type InstagramPlatformState } from '@/Pages/Platform/Settings/partials/InstagramPlatformCard';
import ChannelAutomationsSwitch, { type ChannelAutomationsState } from '@/Pages/Platform/Settings/partials/ChannelAutomationsSwitch';
import WhatsappCampaignsSwitch, { type WhatsappCampaignsState } from '@/Pages/Platform/Settings/partials/WhatsappCampaignsSwitch';
import WhatsAppSharedCost, { type SharedCost } from '@/Pages/Platform/Settings/partials/WhatsAppSharedCost';
import BillingLogoAndTemplates, { type BillingState } from './partials/BillingLogoAndTemplates';
import WhatsAppMerchantLinkSwitch, { type WhatsAppLinkState } from './partials/WhatsAppMerchantLinkSwitch';

type Settings = Record<string, string>;

/** حال وصلة الرقم المشترك — بلا رمزٍ ولا سرّ، انظر WhatsAppConnections::publicView */
interface SharedConnection {
    status: string;
    usable: boolean;
    display_phone_number: string | null;
    connected_at: string | null;
    waba_id?: string | null;
    phone_number_id?: string | null;
    supports_inbox?: boolean;
}

/** حال البريد على الخادم كما تقرؤه PlatformConfig::mailStatus */
interface MailStatus {
    mailer: string;
    host: string;
    port: number | null;
    delivers: boolean;
}

/*
 * التبويبات المحذوفة: العملات، الإشعارات، الشروط، الخصوصية — ومعها حقول
 * تنسيق التاريخ والمنطقة الزمنية والرقم الضريبي والتجديد التلقائي.
 *
 * كانت كلّها تُحفظ في جدول الإعدادات ولا يقرؤها سطرٌ واحد في النظام: يبدّلها
 * المشغّل فلا يتغيّر شيء، ويظنّ أنه ضبط. ومقبضٌ لا يُمسك أسوأ من غيابه لأنه
 * يُطمئن. وما بقي هنا كلُّه موصولٌ بشيء — أو معروضٌ للقراءة لا للتحرير.
 */
/**
 * أيُّ تبويبٍ يملك أيَّ حقل — مصدرٌ واحد.
 *
 * ═══ ولماذا وُجدت أصلًا ═══
 *
 * النموذجُ واحدٌ والتبويباتُ ثمانية، فالحفظُ يُرسل الحقولَ كلَّها مهما كان
 * التبويبُ المفتوح. وردُّ الخادم يكتب خطأه على حقلٍ بعينه — وإن كان ذلك
 * الحقلُ في تبويبٍ مطويّ **لم يُرسَم في الصفحة أصلًا**، فلا شيء يُعرض.
 *
 * ووقع هذا فعلًا: `default_plan` كان يُرسل بقيمةٍ افتراضيّة لا تطابق أيّ
 * باقة، فيردّ الخادمُ كلَّ حفظٍ برسالةٍ على حقلٍ في «الاشتراكات». ومن كان
 * في «واتساب» يضغط «حفظ» فترتدّ الصفحة كأنّ شيئًا لم يكن — عشرَ مرّات.
 * بابٌ يُردّ ولا يُقال لماذا.
 *
 * فهنا: يُفتح التبويبُ الذي فيه الخطأ، ويُقال في أعلى الصفحة ما وقع.
 */
const FIELD_TAB: Record<string, string> = {
    app_name: 'general',
    locale: 'general',
    maintenance_mode: 'general',

    company: 'platform',
    official_email: 'platform',
    phone: 'platform',
    website: 'platform',
    legal_name: 'platform',
    legal_trade_name: 'platform',
    legal_cr: 'platform',
    legal_address: 'platform',

    platform_vat_rate: 'billing',
    billing_vat_number: 'billing',
    invoice_payment_methods: 'billing',
    billing_bank_name: 'billing',
    billing_bank_account_name: 'billing',
    billing_bank_account_number: 'billing',
    billing_bank_iban: 'billing',
    signup_quote_valid_days: 'billing',
    signup_quote_language: 'billing',
    signup_quote_footer: 'billing',
    signup_agreement_required: 'billing',

    trial_days: 'subscriptions',
    grace_days: 'subscriptions',
    default_plan: 'subscriptions',
    auto_suspend: 'subscriptions',

    vat_rate: 'taxes',
    tax_mode: 'taxes',

    from_address: 'mail',
    from_name: 'mail',

    whatsapp_enabled: 'whatsapp',
    whatsapp_shared_enabled: 'whatsapp',
    whatsapp_shared_default_monthly_limit: 'whatsapp',
    whatsapp_pack_size: 'whatsapp',
    whatsapp_pack_price: 'whatsapp',

    crm_ai_mode: 'ai',
    crm_whatsapp_shared: 'whatsapp',

    archive_enabled: 'archive',
    archive_manual_enabled: 'archive',
    archive_retention_months: 'archive',
    archive_weekly_enabled: 'archive',
    archive_weekly_retention_weeks: 'archive',
    archive_max_mb: 'archive',
    archive_remote_disk: 'archive',
    backup_remote_enabled: 'archive',
};

const TABS = [
    { key: 'general', label: 'عامة' },
    { key: 'language', label: 'اللغة' },
    { key: 'platform', label: 'بيانات المنصة' },
    { key: 'subscriptions', label: 'الاشتراكات' },
    { key: 'billing', label: 'فوترة المنصّة' },
    { key: 'taxes', label: 'الضريبة الافتراضية' },
    { key: 'mail', label: 'البريد' },
    { key: 'whatsapp', label: 'واتساب' },
    { key: 'instagram', label: 'إنستقرام' },
    { key: 'google', label: 'خرائط Google' },
    { key: 'ai', label: 'المساعد الذكي' },
    { key: 'archive', label: 'أرشفة البيانات' },
    { key: 'pos', label: 'نقطة البيع' },
    { key: 'invoices', label: 'فواتير العملاء' },
    { key: 'payroll', label: 'الرواتب' },
];

export default function PlatformSettings() {
    const { settings, locale, mail, plans, whatsapp, salesWhatsapp, whatsappTemplates, crmLine, aiProvider, supportReach, googleHealth, ownNumbers, posCatalog, payrollExpenses, invoiceCorrections, whatsappLink, whatsappSharedCost, channelAutomations, whatsappFlows, instagramAutomations, whatsappCampaigns, instagram, billing } =
        usePage<PageProps<{
            settings: Settings;
            /* ‏‏مفتاحُ كتالوج الصندوق على الجهاز — انظر TillCatalogSwitch::state */
            posCatalog?: PosCatalogState;
            /* ‏‏مفتاحُ إيقاف الرواتب في المصاريف الشهرية — انظر PayrollExpenseSwitch::state */
            payrollExpenses?: PayrollExpenseState;
            /* ‏‏مفتاحُ إيقاف تعديل فواتير العملاء — انظر InvoiceCorrectionsSwitch::state */
            invoiceCorrections?: InvoiceCorrectionsState;
            /* ‏‏وكيف يربط التجّارُ الجدد واتسابهم — انظر WhatsAppMerchantLink::state */
            whatsappLink?: WhatsAppLinkState;
            whatsappSharedCost?: SharedCost;
            channelAutomations?: ChannelAutomationsState;
            whatsappFlows?: ChannelAutomationsState;
            whatsappCampaigns?: WhatsappCampaignsState;
            instagram?: InstagramPlatformState;
            /* ‏‏وأتمتةُ إنستقرام بمفتاحها — انظر InstagramAutomationsSwitch::state */
            instagramAutomations?: ChannelAutomationsState;
            billing?: BillingState;
            mail?: MailStatus;
            plans: SelectOption[];
            whatsapp?: SharedConnection | null;
            /* ورقمُ المبيعات وصلةٌ ثانيةٌ بالشكل نفسه وغرضٍ آخر */
            salesWhatsapp?: SharedConnection | null;
            /** حالُ قوالب أبعاد عند ميتا — انظر WhatsAppTemplates::platformStatus */
            whatsappTemplates?: {
                synced_at: string | null;
                approved: number;
                total: number;
                rows: { event: string; name: string; status: string | null }[];
            };
            crmLine?: { shared: boolean; onNoticeLine: boolean; connected: boolean };
            /* وأرقامُ المتاجر المستقلّة: أيصلنا ما يكتبه زبائنُها؟ — انظر WhatsAppLinkHealth::fleet */
            ownNumbers?: OwnNumberRow[];
            /* وحالُ مزوّد الذكاء — وجودُه لا قيمتُه */
            aiProvider?: { ready: boolean; name: string } | null;
            supportReach?: { reachable: number; total: number; ambiguous: number };
            /* خرائطُ Google — أعدادٌ لا مفاتيح: كلُّ تاجرٍ يربطها بمفتاحه */
            googleHealth?: {
                shopsWithKey: number;
                linkedBranches: number;
                branches: number;
                gbpConfigured?: boolean;
                gbpConnected?: number;
                gbpErrors?: number;
                gbpBlocked?: number;
            };
        }>>().props;
    const t = useTranslate();
    const [tab, setTab] = useState('general');
    const [pickedLocale, setPickedLocale] = useState(locale === 'en' ? 'en' : 'ar');

    const get = (k: string) => settings[k] ?? '';
    const on = (k: string) => (settings[k] ?? '0') !== '0';

    /**
     * مفتاحٌ افتراضُه «مفتوح» — لا كأخواته.
     *
     * `on()` تفترض المُطفأ عند الغياب، وهو الصحيح لأكثر المفاتيح: ميزةٌ لم
     * تُشعَل بعد. ومفاتيحُ الأرشيف عكسُها — `Archive\Policy` تفتح ما لم
     * يُملأ إعدادُه، كما تفعل `PlanFeatures` و`PlanLimits`: من أُغلق دونه
     * ما اشتراه يتوقّف عملُه اليوم ويظنّ العطبَ في النظام.
     *
     * فلولا هذه لَعرضت الشاشةُ «مُطفأ» عن ميزةٍ تعمل — وتقريرُ حالٍ كاذب
     * أسوأ من غياب التقرير. ومن رآها مُطفأةً فأشعلها لم يُغيّر شيئًا، ومن
     * أرادها مُطفأةً ظنَّها كذلك وهي تعمل.
     */
    const onByDefault = (k: string) => (settings[k] ?? '1') !== '0';

    /**
     * القيم مبدوءة بما هو محفوظ فعلًا في جدول الإعدادات.
     * القالب القديم كان يطبع الافتراضيات في value= ولا يقرأ المحفوظ إلا
     * لمربّعات الاختيار، فكل حقل نصّي يعود لقيمته الأولى بعد الحفظ.
     */
    const form = useForm({
        app_name: get('app_name'),
        locale: get('locale'),
        maintenance_mode: on('maintenance_mode'),

        company: get('company'),
        official_email: get('official_email'),
        phone: get('phone'),
        website: get('website'),
        legal_name: get('legal_name'),
        legal_trade_name: get('legal_trade_name'),
        legal_cr: get('legal_cr'),
        legal_address: get('legal_address'),

        platform_vat_rate: get('platform_vat_rate'),
        billing_vat_number: get('billing_vat_number'),
        invoice_payment_methods: get('invoice_payment_methods'),
        billing_bank_name: get('billing_bank_name'),
        billing_bank_account_name: get('billing_bank_account_name'),
        billing_bank_account_number: get('billing_bank_account_number'),
        billing_bank_iban: get('billing_bank_iban'),
        signup_quote_valid_days: get('signup_quote_valid_days'),
        signup_quote_language: get('signup_quote_language'),
        signup_quote_footer: get('signup_quote_footer'),
        signup_agreement_required: get('signup_agreement_required') || '0',

        trial_days: get('trial_days'),
        grace_days: get('grace_days'),
        default_plan: get('default_plan'),
        auto_suspend: on('auto_suspend'),

        vat_rate: get('vat_rate'),
        tax_mode: get('tax_mode'),

        from_address: get('from_address'),
        from_name: get('from_name'),

        whatsapp_enabled: on('whatsapp_enabled'),
        whatsapp_shared_enabled: on('whatsapp_shared_enabled'),
        whatsapp_shared_default_monthly_limit: get('whatsapp_shared_default_monthly_limit'),
        whatsapp_pack_size: get('whatsapp_pack_size'),
        whatsapp_pack_price: get('whatsapp_pack_price'),
        crm_ai_mode: get('crm_ai_mode'),
        crm_whatsapp_shared: on('crm_whatsapp_shared'),

        /* والأرشيفُ افتراضُه مفتوح — انظر `onByDefault` و`Archive\Policy` */
        archive_enabled: onByDefault('archive_enabled'),
        archive_manual_enabled: onByDefault('archive_manual_enabled'),
        archive_retention_months: get('archive_retention_months'),
        archive_weekly_enabled: onByDefault('archive_weekly_enabled'),
        archive_weekly_retention_weeks: get('archive_weekly_retention_weeks'),
        archive_max_mb: get('archive_max_mb'),
        archive_remote_disk: get('archive_remote_disk'),
        /* والنسخُ البعيد افتراضُه مُطفأ: لا قرصَ مضبوطًا فلا يُدَّعى نسخ */
        backup_remote_enabled: on('backup_remote_enabled'),
    });

    /*
     * نموذج ربط الرقم المشترك — منفصلٌ عن نموذج الإعدادات.
     *
     * الرمز يُرسل مرّةً ولا يُعاد إلى الشاشة أبدًا، فلا يجوز أن يسكن في نموذجٍ
     * يُعاد إرساله كلّما ضُغط «حفظ التغييرات».
     */
    const connectForm = useForm({
        phone_number_id: '',
        waba_id: '',
        display_phone_number: '',
        access_token: '',
    });

    /*
     * ورقمُ المبيعات نموذجٌ ثانٍ مستقلّ.
     *
     * ولا يُعاد استعمالُ الأوّل: نموذجٌ واحدٌ لوصلتين يعني حقلًا يحمل رمزَ
     * إحداهما ويُرسَل إلى الأخرى — ثمّ يُكتب رمزُ رقم المبيعات على رقم
     * الإشعارات، فتتوقّف رسائلُ كلّ المتاجر.
     */
    const salesForm = useForm({
        phone_number_id: '',
        waba_id: '',
        display_phone_number: '',
        access_token: '',
    });

    type Key = keyof typeof form.data;

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post(route('super-admin.settings.update'), { preserveScroll: true });
    };

    /*
     * وخطأٌ في تبويبٍ مطويّ يُفتح تبويبُه — لا يُترك صامتًا.
     *
     * `form.errors` تُملأ بعد ردّ الخادم. وحقلٌ لا يُرسَم لا يعرض خطأه، فلا
     * يبقى من الرفض إلّا ارتدادُ الصفحة. انظر `FIELD_TAB`.
     */
    const errorKeys = Object.keys(form.errors);
    const firstError = errorKeys[0];

    useEffect(() => {
        if (! firstError) {
            return;
        }

        const owner = FIELD_TAB[firstError];

        if (owner && owner !== tab) {
            setTab(owner);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [firstError]);

    const saveBar = (
        <div className="mt-6 flex justify-end">
            <Button type="submit" loading={form.processing}>
                <Save />
                {t('حفظ التغييرات')}
            </Button>
        </div>
    );

    const text = (name: Key, label: string, extra?: { type?: string; ltr?: boolean; hint?: string }) => (
        <Field label={label} hint={extra?.hint} error={form.errors[name]}>
            <Input
                type={extra?.type ?? 'text'}
                dir={extra?.ltr ? 'ltr' : undefined}
                value={String(form.data[name] ?? '')}
                onChange={(e) => form.setData(name, e.target.value as never)}
            />
        </Field>
    );

    const area = (name: Key, label: string, hint?: string) => (
        <Field label={label} hint={hint} error={form.errors[name]}>
            <textarea
                rows={3}
                className="w-full rounded-lg border border-[var(--border-strong,#dcdcdc)] bg-white px-3 py-2 text-sm outline-none focus:border-[#111]"
                value={String(form.data[name] ?? '')}
                onChange={(e) => form.setData(name, e.target.value as never)}
            />
        </Field>
    );

    const choice = (name: Key, label: string, options: { label: string; value: string }[]) => (
        <Field label={label} error={form.errors[name]}>
            <Select
                value={String(form.data[name] ?? '')}
                onChange={(e) => form.setData(name, e.target.value as never)}
                options={options}
            />
        </Field>
    );

    return (
        <PlatformLayout title="الإعدادات">
            <PageHeader
                title="الإعدادات"
                subtitle={t('إدارة إعدادات المنصة العامة والاشتراكات والضرائب والإشعارات')}
            />

            <Tabs tabs={TABS} current={tab} onChange={setTab} className="mb-6" />

            {/*
                وما رُدّ يُقال — نصًّا لا ارتدادًا.

                والرسالةُ من الخادم لا مصنوعةً هنا: هو الذي يعرف لماذا رَدّ.
            */}
            {errorKeys.length > 0 && (
                <div className="mb-4 rounded-[12px] border border-[#fecaca] bg-[#fef2f2] p-4">
                    <p className="text-[13px] font-semibold text-[#991b1b]">
                        {t('لم تُحفظ الإعدادات')}
                    </p>
                    <ul className="mt-1.5 space-y-1">
                        {errorKeys.map((key) => (
                            <li key={key} className="text-[12px] leading-relaxed text-[#b91c1c]">
                                {form.errors[key as Key]}
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {/*
                ‏‏وطريقُ ربط واتساب للتجّار الجدد خارج النموذج وفوقه — هو أوّل قرارٍ في التبويب: بابُه `super-admin.whatsapp.merchant-link.*`،
                يُقيَّد فيه من بدّله وكان ماذا وصار ماذا (`WhatsAppMerchantLink`).
            */}
            {tab === 'whatsapp' && whatsappLink && <WhatsAppMerchantLinkSwitch state={whatsappLink} locale={locale} />}
            {tab === 'whatsapp' && whatsappSharedCost && <WhatsAppSharedCost cost={whatsappSharedCost} />}
            {tab === 'whatsapp' && channelAutomations && <ChannelAutomationsSwitch state={channelAutomations} />}
            {tab === 'whatsapp' && whatsappFlows && <ChannelAutomationsSwitch state={whatsappFlows} channel="flows" />}
            {tab === 'whatsapp' && whatsappCampaigns && <WhatsappCampaignsSwitch state={whatsappCampaigns} />}
            {tab === 'instagram' && instagram && <InstagramPlatformCard state={instagram} />}
            {tab === 'instagram' && instagramAutomations && <ChannelAutomationsSwitch state={instagramAutomations} channel="instagram" />}
            <form onSubmit={submit}>
                {tab === 'general' && (
                    <Card className="p-6">
                        <h3 className="mb-6 text-[18px] font-bold text-[#111]">{t('الإعدادات العامة')}</h3>
                        <div className="space-y-5">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                {text('app_name', 'اسم المنصة')}
                                {choice('locale', 'اللغة الافتراضية', [
                                    { label: 'العربية', value: 'ar' },
                                    { label: 'English', value: 'en' },
                                ])}
                            </div>
                            <Toggle
                                on={form.data.maintenance_mode}
                                onChange={(v) => form.setData('maintenance_mode', v)}
                                label="وضع الصيانة"
                                hint="يوقف التجّار عن الدخول ولا يوقفك أنت — تبقى جلساتهم مفتوحة ويعودون بمجرّد إطفائه"
                            />
                        </div>
                        {saveBar}
                    </Card>
                )}

                {tab === 'platform' && (
                    <Card className="p-6">
                        <h3 className="mb-6 text-[18px] font-bold text-[#111]">{t('بيانات المنصة')}</h3>
                        <div className="space-y-5">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                {text('company', 'اسم الشركة المالكة')}
                                {text('official_email', 'البريد الرسمي', { type: 'email', ltr: true })}
                            </div>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                {text('phone', 'رقم الهاتف', { ltr: true })}
                                {text('website', 'الموقع الإلكتروني', { ltr: true })}
                            </div>
                            <p className="text-[12px] text-[#9ca3af]">
                                {t('هذه البيانات يراها التاجر في صفحة انتهاء الاشتراك ليتواصل معك — لا تُعرض في غيرها.')}
                            </p>
                            <div className="space-y-3 border-t border-[#f0f0f0] pt-5" data-testid="legal-provider">
                                <div>
                                    <div className="text-[14px] font-semibold text-[#111]">{t('مقدّم الخدمة في العقود')}</div>
                                    <p className="text-[12px] text-[#9ca3af]">
                                        {t('الطرف الأول في كل مستند يوقّعه العميل. ما يُكتب هنا يظهر في العقد، وما يبقى فارغًا لا يُطبع. يُنسخ في المستند ساعة إصداره، فتعديله لا يغيّر عقدًا صدر.')}
                                    </p>
                                </div>
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    {text('legal_name', 'الاسم القانوني')}
                                    {text('legal_trade_name', 'الاسم التجاري')}
                                    {text('legal_cr', 'رقم السجل التجاري', { ltr: true })}
                                    {text('legal_address', 'العنوان القانوني')}
                                </div>
                            </div>
                        </div>
                        {saveBar}
                    </Card>
                )}

                {tab === 'billing' && (
                    <Card className="p-6" data-testid="billing-tab">
                        <h3 className="mb-1 text-[18px] font-bold text-[#111]">{t('فوترة المنصّة')}</h3>
                        <p className="mb-6 text-[13px] text-[#6b7280]">
                            {t('الاسم القانوني والسجل التجاري والعنوان والهاتف والبريد المطبوعة على الوثائق تُقرأ من حقول تبويب «بيانات المنصة» — لا تكرار هنا.')}
                        </p>
                        <div className="space-y-5">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                {text('platform_vat_rate', 'نسبة ضريبة وثائق المنصّة (%)', {
                                    type: 'number',
                                    ltr: true,
                                    hint: 'فارغ أو 0 = بلا ضريبة على وثائق الاشتراك. لا تُضبط دون موافقة المالك؛ وفواتير التجديد لا تحمل ضريبةً اليوم.',
                                })}
                                {text('billing_vat_number', 'الرقم الضريبي للمنصّة', { ltr: true })}
                            </div>
                            {area('invoice_payment_methods', 'طرق الدفع المعتمدة', 'تُطبع على الوثيقة المبدئية')}
                            <div className="space-y-3 border-t border-[#f0f0f0] pt-5">
                                <div className="text-[14px] font-semibold text-[#111]">{t('بيانات الحساب البنكي')}</div>
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    {text('billing_bank_name', 'اسم البنك')}
                                    {text('billing_bank_account_name', 'اسم صاحب الحساب')}
                                    {text('billing_bank_account_number', 'رقم الحساب', { ltr: true })}
                                    {text('billing_bank_iban', 'IBAN', { ltr: true })}
                                </div>
                            </div>
                            <div className="space-y-3 border-t border-[#f0f0f0] pt-5">
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    {text('signup_quote_valid_days', 'مدّة صلاحية الوثيقة المبدئية (يومًا)', { type: 'number', ltr: true })}
                                    {choice('signup_quote_language', 'لغة رسالة الإرسال الافتراضية', [
                                        { label: t('العربية'), value: 'ar' },
                                        { label: 'English', value: 'en' },
                                    ])}
                                </div>
                                {area('signup_quote_footer', 'ملاحظة تذييل الوثيقة')}
                                {choice('signup_agreement_required', 'اشتراط توقيع الاتفاقية الموحّدة قبل إنشاء حساب الاشتراك المدفوع', [
                                    { value: '0', label: t('لا — غير مشترط') },
                                    { value: '1', label: t('نعم — لا حساب مدفوعًا بلا اتفاقية موقّعة') },
                                ])}
                            </div>
                            <BillingLogoAndTemplates billing={billing} />
                        </div>
                        {saveBar}
                    </Card>
                )}

                {tab === 'subscriptions' && (
                    <Card className="p-6">
                        <h3 className="mb-6 text-[18px] font-bold text-[#111]">{t('إعدادات الاشتراكات')}</h3>
                        <div className="space-y-5">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                {text('trial_days', 'مدة الفترة التجريبية (أيام)', {
                                    type: 'number',
                                    ltr: true,
                                    hint: 'تُطبَّق على شركةٍ تُضاف بلا تاريخ انتهاء',
                                })}
                                {text('grace_days', 'مهلة السماح بعد الانتهاء (أيام)', {
                                    type: 'number',
                                    ltr: true,
                                    hint: 'يعمل المتجر كاملًا فيها ويرى شريطًا يعدّ ما بقي',
                                })}
                            </div>
                            {/* تُختار من الباقات القائمة لا تُكتب: اسمٌ لا يطابق شيئًا يعني متجرًا بلا باقة */}
                            <Field label={t('الباقة الافتراضية عند التسجيل')} error={form.errors.default_plan}>
                                <Select
                                    value={String(form.data.default_plan ?? '')}
                                    onChange={(e) => form.setData('default_plan', e.target.value as never)}
                                    options={plans}
                                    placeholder="— بلا باقة —"
                                />
                            </Field>
                            <Toggle
                                on={form.data.auto_suspend}
                                onChange={(v) => form.setData('auto_suspend', v)}
                                label="إقفال المتجر تلقائيًا بعد انتهاء المهلة"
                                hint="إطفاؤه يعني أن المتاجر المنتهية تبقى تعمل حتى تُقفلها بنفسك"
                            />
                        </div>
                        {saveBar}
                    </Card>
                )}

                {tab === 'taxes' && (
                    <Card className="p-6">
                        <h3 className="mb-1 text-[18px] font-bold text-[#111]">{t('الضريبة الافتراضية للمتاجر')}</h3>
                        <p className="mb-6 text-[13px] text-[#6b7280]">
                            {t('تُطبَّق على متجرٍ لم يضبط ضريبته في إعداداته. ومن ضبطها فإعداده أولى.')}
                        </p>
                        <div className="space-y-5">
                            {text('vat_rate', 'نسبة ضريبة القيمة المضافة (%)', {
                                type: 'number',
                                ltr: true,
                                hint: 'النسبة المطبقة في سلطنة عُمان',
                            })}
                            {choice('tax_mode', 'طريقة احتساب الضريبة', [
                                { label: 'شاملة السعر', value: 'inclusive' },
                                { label: 'مضافة على السعر', value: 'exclusive' },
                            ])}
                        </div>
                        {saveBar}
                    </Card>
                )}

                {tab === 'archive' && (
                    <Card className="p-6">
                        <h3 className="mb-1 text-[18px] font-bold text-[#111]">{t('إعدادات أرشفة البيانات')}</h3>
                        <p className="mb-6 text-[13px] text-[#6b7280]">
                            {t('الأرشيف الشهري نسخة مقروءة يحتفظ بها التاجر. وهو غير النسخة الاحتياطية التقنية التي تُستعاد بها القاعدة.')}
                        </p>

                        <div className="space-y-5">
                            <Toggle
                                on={form.data.archive_enabled}
                                onChange={(v) => form.setData('archive_enabled', v)}
                                label="تفعيل الأرشيف الشهري"
                                hint="يُطلب أول كل شهر لكل متجر — وإطفاؤه يوقف الجدولة والزرّ معًا"
                            />
                            <Toggle
                                on={form.data.archive_manual_enabled}
                                onChange={(v) => form.setData('archive_manual_enabled', v)}
                                label="السماح بالإنشاء اليدوي"
                                hint="زرّ «إنشاء أرشيف الآن» في شاشة التاجر — والجدولة تبقى تعمل بدونه"
                            />
                            {text('archive_retention_months', 'مدة الاحتفاظ بالأرشيف (شهرًا)', {
                                type: 'number',
                                ltr: true,
                                hint: 'صفر = بلا حدّ. وهي غير مدة الاحتفاظ بالنسخة التقنية (١٤ يومًا) ولا علاقة بينهما',
                            })}
                            {/*
                                والأسبوعيُّ مقبضٌ داخل مقبض: إطفاء «الأرشيف»
                                يوقف الاثنين، وإطفاء هذا يوقف الأسبوعيَّ وحده
                                ويبقى الشهريُّ — انظر `Policy::weeklyEnabled`.
                            */}
                            <Toggle
                                on={form.data.archive_weekly_enabled}
                                onChange={(v) => form.setData('archive_weekly_enabled', v)}
                                label="تفعيل الأرشيف الأسبوعي"
                                hint="يُطلب كل اثنين عن الأسبوع المنقضي — ولا يُغني عن الشهري ولا يُلغيه"
                            />
                            {text('archive_weekly_retention_weeks', 'مدة الاحتفاظ بالأرشيف الأسبوعي (أسبوعًا)', {
                                type: 'number',
                                ltr: true,
                                hint: 'صفر = بلا حدّ. والأسبوعي ٥٢ ملفًّا في السنة مقابل ١٢ للشهري، فمدّته أقصر عمدًا',
                            })}
                            {text('archive_max_mb', 'أقصى حجم للأرشيف الواحد (ميجابايت)', {
                                type: 'number',
                                ltr: true,
                                hint: 'صفر = بلا حدّ. وما تجاوزه يسقط برسالة تُقرأ، ولا يُسلَّم ملفٌّ ناقص',
                            })}
                        </div>

                        {/*
                            ═══ والقرصُ البعيد باسمه لا باعتماده ═══

                            ما يُكتب هنا اسمُ قرصٍ مُعرَّفٍ في
                            `config/filesystems.php`، ومفاتيحُه في `.env` على
                            الخادم. ولا يُطلب مفتاحٌ في هذه الشاشة ولا يُخزَّن
                            في القاعدة — وإلّا خرج مع كلّ نسخةٍ احتياطيّة.

                            وهو نصُّ السبب الذي كُتب في تبويب البريد نفسِه.
                        */}
                        <div className="mt-8 border-t border-[#ececec] pt-6">
                            <h4 className="mb-1 text-[15px] font-bold text-[#111]">
                                {t('النسخة الاحتياطية على قرص بعيد')}
                            </h4>
                            <p className="mb-5 text-[13px] text-[#6b7280]">
                                {t('كل النسخ اليوم على قرص الخادم نفسه الذي تعيش عليه القاعدة — وعطب قرص واحد يأخذ الاثنين. عرّف قرصًا في config/filesystems.php واكتب اسمه هنا؛ ومفاتيحه تبقى في .env ولا تُخزَّن في القاعدة.')}
                            </p>
                            <div className="space-y-5">
                                {text('archive_remote_disk', 'اسم القرص البعيد', {
                                    ltr: true,
                                    hint: 'اسم القرص كما هو في config/filesystems.php — مثل s3. واتركه فارغًا لإيقافه',
                                })}
                                <Toggle
                                    on={form.data.backup_remote_enabled}
                                    onChange={(v) => form.setData('backup_remote_enabled', v)}
                                    label="نسخ الاحتياطي التقني إلى القرص البعيد"
                                    hint="لا يعمل إلا مع قرص معرَّف فعلًا. وفشل النسخ البعيد لا يُسقط النسخة المحلية"
                                />
                            </div>
                        </div>

                        {saveBar}
                    </Card>
                )}

                {tab === 'mail' && (
                    <Card className="p-6">
                        <h3 className="mb-1 text-[18px] font-bold text-[#111]">{t('البريد الإلكتروني')}</h3>
                        <p className="mb-6 text-[13px] text-[#6b7280]">
                            {t('خادم الإرسال واعتماداته تُضبط في ملفّ الخادم (.env) لا هنا — كي لا تُخزَّن كلمة سرّه في قاعدة البيانات وتخرج مع كل نسخة احتياطية.')}
                        </p>

                        {/*
                            حالة الإرسال الفعليّة أوّل ما يُقرأ في الشاشة.
                            كانت الحقول تُملأ وتُحفظ ولا تصل إلى النظام، والزرّ
                            يقول «تم الإرسال» لأن المرسِل log — يكتب في ملفّ ولا
                            يُخرج شيئًا. فصار ما يُعرض هو ما يعمل.
                        */}
                        <div
                            className={
                                'mb-5 flex items-start gap-2 rounded-[10px] p-3 text-[13px] ' +
                                (mail?.delivers
                                    ? 'bg-[#f0fdf4] text-[#166534]'
                                    : 'bg-[#fef2f2] text-[#b91c1c]')
                            }
                        >
                            {mail?.delivers ? (
                                <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                            ) : (
                                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                            )}
                            <span>
                                {mail?.delivers
                                    ? t('البريد يعمل — الرسائل تخرج من الخادم.')
                                    : t('لا رسائل تخرج من الخادم: تنبيهات الاشتراك وروابط استعادة كلمة المرور لن تصل أحدًا.')}
                            </span>
                        </div>

                        <dl className="mb-6 space-y-2 rounded-[12px] bg-[#fafafa] p-4 text-[13px]">
                            {[
                                { label: 'مزوّد الإرسال', value: mail?.mailer },
                                { label: 'الخادم', value: mail?.host || '—' },
                                { label: 'المنفذ', value: mail?.port ? String(mail.port) : '—' },
                            ].map((row) => (
                                <div key={row.label} className="flex justify-between gap-3">
                                    <dt className="text-[#6b7280]">{t(row.label)}</dt>
                                    <dd className="font-medium text-[#111]" dir="ltr">
                                        {row.value}
                                    </dd>
                                </div>
                            ))}
                        </dl>

                        {/* اسم المُرسِل وعنوانه لا سرّ فيهما، وهما ما يراه المستقبِل — فيُحرَّران ويُطبَّقان */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            {text('from_address', 'بريد المُرسِل', { type: 'email', ltr: true })}
                            {text('from_name', 'اسم المُرسِل')}
                        </div>

                        <div className="mt-6 flex justify-end gap-2">
                            {/* اختبار الإرسال فعل مستقل لا حفظ: يُرسل وحده ولا يكتب الإعدادات */}
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() =>
                                    router.post(route('super-admin.settings.testEmail'), {}, { preserveScroll: true })
                                }
                            >
                                <Send />
                                {t('اختبار الإرسال')}
                            </Button>
                            <Button type="submit" loading={form.processing}>
                                <Save />
                                {t('حفظ التغييرات')}
                            </Button>
                        </div>
                    </Card>
                )}

                {tab === 'whatsapp' && (
                    <Card className="p-6">
                        <h3 className="mb-1 text-[18px] font-bold text-[#111]">{t('واتساب')}</h3>
                        <p className="mb-6 text-[13px] text-[#6b7280]">
                            {t('الرقم المشترك رقم أبعاد، ولكل متجرٍ حصّته الشهرية منه. ومن رُبط رقمه الخاص يُرسل على حسابه ولا يُخصم من الحصّة.')}
                        </p>

                        {/* حال الوصلة أوّل ما يُقرأ — مقابض بلا رقمٍ مربوط لا تُرسل شيئًا */}
                        <div
                            className={
                                'mb-5 flex items-start gap-2 rounded-[10px] p-3 text-[13px] ' +
                                (whatsapp?.usable
                                    ? 'bg-[#f0fdf4] text-[#166534]'
                                    : 'bg-[#fef2f2] text-[#b91c1c]')
                            }
                        >
                            {whatsapp?.usable ? (
                                <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                            ) : (
                                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                            )}
                            <span>
                                {whatsapp?.usable
                                    ? `${t('الرقم المشترك مربوط')} — ${whatsapp.display_phone_number ?? whatsapp.phone_number_id ?? ''}`
                                    : t('لا رقم مشترك مربوط — لن تخرج رسالة واحدة مهما فُعّلت المقابض.')}
                            </span>
                        </div>

                        <div className="space-y-5">
                            <Toggle
                                on={form.data.whatsapp_enabled}
                                onChange={(v) => form.setData('whatsapp_enabled', v)}
                                label="تفعيل واتساب في المنصة"
                                hint="إطفاؤه يوقف كل الرسائل في كل المتاجر — بالرقم المشترك وبأرقام المتاجر معًا"
                            />
                            <Toggle
                                on={form.data.whatsapp_shared_enabled}
                                onChange={(v) => form.setData('whatsapp_shared_enabled', v)}
                                label="السماح بالرقم المشترك"
                                hint="إطفاؤه يوقف من يُرسل عبر رقم أبعاد ولا يوقف من ربط رقمه الخاص"
                            />
                            {text('whatsapp_shared_default_monthly_limit', 'الحد الشهري الافتراضي للرسائل', {
                                type: 'number',
                                ltr: true,
                                hint: 'يُطبَّق على كل متجرٍ لم يُحدَّد له حدٌّ خاص. و‎-1 تعني بلا حد.',
                            })}

                            {/*
                                وما بعد الحصّة يُباع — وهذان يقولان بكم.

                                يُقرآن ساعةَ يطلب التاجر حزمةً ويُنسخان في صفّ
                                طلبه، فتعديلُهما يسري على ما يُطلب بعده ولا
                                يُغيّر ثمنَ طلبٍ قائم (انظر `WhatsAppPacks`).
                            */}
                            {text('whatsapp_pack_size', 'رسائل الحزمة الإضافية', {
                                type: 'number',
                                ltr: true,
                                hint: 'كم رسالةً تُضاف إلى رصيد المتجر حين يُسجَّل سداد فاتورته. والرصيد لا يسقط آخر الشهر.',
                            })}
                            {text('whatsapp_pack_price', 'ثمن الحزمة (ر.ع)', {
                                ltr: true,
                                hint: 'يُصدَر بهذا الثمن فاتورةُ منصةٍ برقمها، ولا يُضاف الرصيد قبل تسجيل سدادها.',
                            })}
                        </div>

                        {/*
                            استقبالُ الوارد — مقبضٌ وحده، يُحفظ بضغطته لا مع الإعدادات.
                            وهو قرارٌ لا إعداد: الرقمُ يُرسل نيابةً عن المحلّات فيردّ
                            عليه زبائنُهم، وفتحُ البابِ يعني قراءةَ ما يصل.
                        */}
                        <div className="mt-6 rounded-[12px] border border-[var(--ui-border,#e8e8e8)] p-4">
                            <Toggle
                                on={whatsapp?.supports_inbox ?? false}
                                onChange={(v) =>
                                    router.post(
                                        route('super-admin.whatsapp.support-inbox'),
                                        { supports_inbox: v },
                                        { preserveScroll: true },
                                    )
                                }
                                label="استقبال رسائل الدعم على هذا الرقم"
                                hint="يفتح مركز المحادثات على واتساب: تُخزَّن الرسالة فقط إن جاءت من رقمٍ يطابق مستخدمًا واحدًا له متجر. وردود الزبائن على إشعارات طلباتهم تُسقَط ولا تُكتب."
                            />

                            <p className="mt-3 text-[12px] leading-relaxed text-[#6b7280]">
                                {t('وردُّ الدعم لا يخرج إلى واتساب إلا خلال ٢٤ ساعة من آخر رسالة كتبها التاجر — قاعدةُ ميتا لا قاعدتُنا. وما لا يخرج يُكتب في المحادثة أنه لم يخرج.')}
                            </p>

                            {/* ومن لا رقمَ له لا تصل رسالتُه — يُقال بعددٍ لا بوعد */}
                            {supportReach && (
                                <p className="mt-2 text-[12px] leading-relaxed text-[#6b7280]">
                                    {t(':n من :total مستخدمًا لهم رقمٌ يُطابَق. ومن لا رقمَ مسجّلًا له لا تصل رسالتُه.', {
                                        n: supportReach.reachable,
                                        total: supportReach.total,
                                    })}
                                    {supportReach.ambiguous > 0 && (
                                        <span className="text-[#b45309]">
                                            {' '}
                                            {t('و:n رقمًا مكرّرًا بين مستخدمين — رسائلُها تُسقَط حتى يُصحَّح التكرار.', {
                                                n: supportReach.ambiguous,
                                            })}
                                        </span>
                                    )}
                                </p>
                            )}
                        </div>

                        {saveBar}

                        {/*
                            ربط الرقم — نموذجٌ منفصل عن الإعدادات.
                            الرمز يُرسل مرّةً ولا يُعاد إلى الشاشة أبدًا.
                        */}
                        <div className="mt-8 border-t border-[var(--ui-border,#e8e8e8)] pt-6">
                            <h4 className="mb-4 font-bold text-[#111]">{t('ربط رقم أبعاد المشترك')}</h4>

                            <div className="space-y-4">
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <Field label={t('معرّف الرقم (Phone Number ID)')} error={connectForm.errors.phone_number_id}>
                                        <Input
                                            dir="ltr"
                                            value={connectForm.data.phone_number_id}
                                            onChange={(e) => connectForm.setData('phone_number_id', e.target.value)}
                                        />
                                    </Field>
                                    <Field label={t('معرّف حساب الأعمال (WABA ID)')} error={connectForm.errors.waba_id}>
                                        <Input
                                            dir="ltr"
                                            value={connectForm.data.waba_id}
                                            onChange={(e) => connectForm.setData('waba_id', e.target.value)}
                                        />
                                    </Field>
                                </div>

                                <Field label={t('الرقم كما يظهر للزبون')} error={connectForm.errors.display_phone_number}>
                                    <Input
                                        dir="ltr"
                                        value={connectForm.data.display_phone_number}
                                        onChange={(e) => connectForm.setData('display_phone_number', e.target.value)}
                                    />
                                </Field>

                                <Field
                                    label={t('رمز الوصول الدائم')}
                                    hint={t('يُخزَّن مشفَّرًا ولا يُعرض بعد الحفظ — احتفظ بنسخةٍ منه عندك.')}
                                    error={connectForm.errors.access_token}
                                >
                                    <PasswordInput
                                        dir="ltr"
                                        value={connectForm.data.access_token}
                                        onChange={(e) => connectForm.setData('access_token', e.target.value)}
                                    />
                                </Field>
                            </div>

                            <div className="mt-5 flex justify-end gap-2">
                                {whatsapp && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() =>
                                            router.delete(route('super-admin.whatsapp.shared.disconnect'), {
                                                preserveScroll: true,
                                            })
                                        }
                                    >
                                        {t('فصل الرقم')}
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    loading={connectForm.processing}
                                    onClick={() =>
                                        connectForm.post(route('super-admin.whatsapp.shared.connect'), {
                                            preserveScroll: true,
                                            onSuccess: () => connectForm.reset('access_token'),
                                        })
                                    }
                                >
                                    <Save />
                                    {t('ربط الرقم')}
                                </Button>
                            </div>
                        </div>

                        {/*
                            ═══ حالُ القوالب عند ميتا — آخرُ حلقةٍ قبل الإرسال ═══

                            الرقمُ موصولٌ والرمزُ صالحٌ والحصّةُ باقية، ولا
                            رسالةَ تخرج ما لم تعتمد ميتا القالبَ باسمه. وكان
                            ذلك لا يُقرأ إلّا في لوحة ميتا — فيسأل مالكُ
                            المنصّة كلَّ يوم: هل اعتُمدت؟
                        */}
                        {whatsappTemplates && whatsappTemplates.total > 0 && (
                            <div className="mt-8 border-t border-[var(--ui-border,#e8e8e8)] pt-6">
                                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                                    <h4 className="font-bold text-[#111]">{t('قوالب الرسائل لدى واتساب')}</h4>
                                    <span
                                        className={cn(
                                            'rounded-full px-2.5 py-0.5 text-[12px] font-bold',
                                            whatsappTemplates.approved === whatsappTemplates.total
                                                ? 'bg-[#dcfce7] text-[#166534]'
                                                : 'bg-[#fef3c7] text-[#92400e]',
                                        )}
                                    >
                                        {whatsappTemplates.approved} / {whatsappTemplates.total} {t('معتمَد')}
                                    </span>
                                </div>

                                <p className="mb-4 text-[13px] leading-relaxed text-[#6b7280]">
                                    {t('واتساب يقرأ نصَّ كلِّ قالبٍ قبل أن يسمح بإرساله. ولا تخرج رسالةُ إشعارٍ واحدة قبل اعتماده — يُقرأ الحال تلقائيًّا كلّ ساعة.')}
                                </p>

                                <div className="overflow-hidden rounded-[12px] border border-[var(--ui-border,#e8e8e8)]">
                                    {whatsappTemplates.rows.map((r) => (
                                        <div
                                            key={r.name}
                                            className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ui-border,#e8e8e8)] px-4 py-2.5 last:border-b-0"
                                        >
                                            <div className="min-w-0">
                                                <p className="text-[13px] text-[#111]">{r.event}</p>
                                                <p className="truncate text-[11px] text-[#9ca3af]" dir="ltr">
                                                    {r.name}
                                                </p>
                                            </div>
                                            <span
                                                className={cn(
                                                    'shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-bold',
                                                    r.status === 'APPROVED'
                                                        ? 'bg-[#dcfce7] text-[#166534]'
                                                        : r.status === 'PENDING'
                                                          ? 'bg-[#fef3c7] text-[#92400e]'
                                                          : r.status === null
                                                            ? 'bg-[#f3f4f6] text-[#6b7280]'
                                                            : 'bg-[#fee2e2] text-[#b91c1c]',
                                                )}
                                                dir="ltr"
                                            >
                                                {r.status ?? t('لم يُسأل')}
                                            </span>
                                        </div>
                                    ))}
                                </div>

                                {/* والوقتُ يُقال: قائمةٌ بلا وقتٍ لا يُعرف أهي حالُ الساعة أم حالُ الأسبوع */}
                                <p className="mt-3 text-[12px] text-[#9ca3af]">
                                    {whatsappTemplates.synced_at
                                        ? `${t('آخر قراءةٍ من واتساب')}: ${whatsappTemplates.synced_at}`
                                        : t('لم تُقرأ الحال من واتساب بعد.')}
                                </p>
                            </div>
                        )}

                        {/*
                            ═══ رقمُ مبيعات أبعاد — رقمٌ ثانٍ لا مقبضٌ على الأوّل ═══

                            رقمُ الإشعارات يُرسل نيابةً عن المحلّات فيردّ عليه
                            **زبائنُهم**، ولا يُخزَّن من وارده إلّا ما طابق
                            مستخدمًا له متجر. ورقمُ المبيعات يحتاج عكسَ ذلك:
                            أن يُقرأ الواردُ من رقمٍ **مجهول** — فالعميلُ
                            المحتمَل ليس مستخدمًا عندنا بعد.

                            والشرطان لا يجتمعان على رقم، فلا مقبضَ يجمعهما.
                        */}
                        <div className="mt-8 border-t border-[var(--ui-border,#e8e8e8)] pt-6">
                            <h4 className="mb-1 font-bold text-[#111]">{t('رقم مبيعات أبعاد (CRM)')}</h4>
                            <p className="mb-4 text-[13px] leading-relaxed text-[#6b7280]">
                                {t('رقمٌ مستقلٌّ يستقبل من يريد أن يشتري أبعاد، ووارده يُقرأ في «CRM ‹ المحادثات». ولا يكون رقمَ الإشعارات نفسَه: ذاك يردّ عليه زبائنُ المحلّات، وقراءةُ المجهول عليه تُدخل رسائلهم في دفتر مبيعاتنا.')}
                            </p>

                            {/*
                                ═══ ومقبضُ الرقم الواحد — يُعرض ثمنُه قبل إدارته ═══

                                مقبضٌ يفتح بابًا لا يُغلق أثرُه: رسائلُ من
                                راسلونا تُكتب في الدفتر وتبقى. فالثمنُ مكتوبٌ
                                هنا لا في وثيقةٍ لا تُقرأ.
                            */}
                            <div className="mb-5 rounded-[12px] border border-[var(--ui-border,#e8e8e8)] p-4">
                                <Toggle
                                    on={form.data.crm_whatsapp_shared}
                                    onChange={(v) => form.setData('crm_whatsapp_shared', v)}
                                    label="استعمال رقم الإشعارات نفسه للمبيعات"
                                    hint="يُغني عن رقمٍ ثانٍ. ويُقرأ على رقم الإشعارات كلُّ من راسلنا ولم نُرسل إليه شيئًا قطّ — ويُكتب عميلًا محتمَلًا."
                                />

                                {form.data.crm_whatsapp_shared && (
                                    <div className="mt-4 rounded-[10px] bg-[#fffbeb] px-4 py-3 text-[13px] leading-relaxed text-[#92400e]">
                                        <p className="mb-2 font-bold">{t('ما يجري في هذا الوضع')}</p>
                                        <ul className="list-disc space-y-1 pr-4">
                                            <li>{t('من أرسلنا إليه إشعارَ طلبٍ يومًا لا يُكتب عميلًا — يُعرف من دفتر إرسالنا لا بالحدس.')}</li>
                                            <li>{t('ورقمُ تاجرٍ مسجَّلٍ عندنا يذهب إلى الدعم كما كان.')}</li>
                                            <li>
                                                {t('ويبقى خطرٌ يُقال: زبونُ محلٍّ أعطاه صاحبُه الرقمَ يدًا بيد ولم نُرسل إليه قطّ — يُكتب عميلًا محتمَلًا، ويُقرأ نصُّه هنا.')}
                                            </li>
                                        </ul>
                                    </div>
                                )}

                                {crmLine?.shared && !crmLine?.connected && (
                                    <p className="mt-3 text-[13px] text-[#b91c1c]">
                                        {t('المقبض مُدارٌ ولا خطَّ يعمل — رقمُ الإشعارات غيرُ موصولٍ أو لا يعمل، فلا يصل شيء.')}
                                    </p>
                                )}

                                {crmLine?.onNoticeLine && crmLine?.connected && (
                                    <p className="mt-3 text-[13px] text-[#15803d]">{t('المبيعات تعمل الآن على رقم الإشعارات.')}</p>
                                )}
                            </div>

                            {salesWhatsapp && (
                                <p className="mb-4 text-[13px] text-[#111]">
                                    {t('الموصول الآن')}:{' '}
                                    <span dir="ltr">{salesWhatsapp.display_phone_number ?? salesWhatsapp.phone_number_id}</span>
                                    {' · '}
                                    <span className={salesWhatsapp.usable ? 'text-[#15803d]' : 'text-[#b91c1c]'}>
                                        {salesWhatsapp.usable ? t('يعمل') : t('لا يعمل')}
                                    </span>
                                </p>
                            )}

                            <div className="space-y-4">
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <Field
                                        label={t('معرّف الرقم (Phone Number ID)')}
                                        error={salesForm.errors.phone_number_id}
                                    >
                                        <Input
                                            dir="ltr"
                                            value={salesForm.data.phone_number_id}
                                            onChange={(e) => salesForm.setData('phone_number_id', e.target.value)}
                                        />
                                    </Field>
                                    <Field
                                        label={t('معرّف حساب الأعمال (WABA ID)')}
                                        error={salesForm.errors.waba_id}
                                    >
                                        <Input
                                            dir="ltr"
                                            value={salesForm.data.waba_id}
                                            onChange={(e) => salesForm.setData('waba_id', e.target.value)}
                                        />
                                    </Field>
                                </div>

                                <Field
                                    label={t('الرقم كما يظهر للعميل')}
                                    error={salesForm.errors.display_phone_number}
                                >
                                    <Input
                                        dir="ltr"
                                        value={salesForm.data.display_phone_number}
                                        onChange={(e) => salesForm.setData('display_phone_number', e.target.value)}
                                    />
                                </Field>

                                <Field
                                    label={t('رمز الوصول الدائم')}
                                    hint={t('يُخزَّن مشفَّرًا ولا يُعرض بعد الحفظ — احتفظ بنسخةٍ منه عندك.')}
                                    error={salesForm.errors.access_token}
                                >
                                    <PasswordInput
                                        dir="ltr"
                                        value={salesForm.data.access_token}
                                        onChange={(e) => salesForm.setData('access_token', e.target.value)}
                                    />
                                </Field>
                            </div>

                            <div className="mt-5 flex justify-end gap-2">
                                {salesWhatsapp && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() =>
                                            router.delete(route('super-admin.whatsapp.sales.disconnect'), {
                                                preserveScroll: true,
                                            })
                                        }
                                    >
                                        {t('فصل رقم المبيعات')}
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    loading={salesForm.processing}
                                    onClick={() =>
                                        salesForm.post(route('super-admin.whatsapp.sales.connect'), {
                                            preserveScroll: true,
                                            onSuccess: () => salesForm.reset('access_token'),
                                        })
                                    }
                                >
                                    <Save />
                                    {t('ربط رقم المبيعات')}
                                </Button>
                            </div>
                        </div>
                    </Card>
                )}

                {/* وأرقامُ المتاجر المستقلّة تحت رقمَي أبعاد — كلٌّ يقول أيصله ما يكتبه زبائنُه */}
                {tab === 'whatsapp' && <OwnNumbersHealth rows={ownNumbers ?? []} />}

                {tab === 'ai' && (
                    <Card className="p-6">
                        <h3 className="mb-1 text-[18px] font-bold text-[#111]">{t('مساعد أبعاد الذكي')}</h3>
                        <p className="mb-6 text-[13px] leading-relaxed text-[#6b7280]">
                            {t('يقرأ محادثة العميل المحتمل ويقترح ردًّا يكتبه موظّف المبيعات ويرسله بنفسه. لا يُرسل شيئًا من نفسه.')}
                        </p>

                        {/* حالُ المزوّد أوّلُ ما يُقرأ: مقبضٌ فوق مزوّدٍ غائبٍ لا يُدير شيئًا */}
                        <div
                            className={cn(
                                'mb-6 rounded-[12px] border p-4 text-[13px]',
                                aiProvider?.ready
                                    ? 'border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]'
                                    : 'border-[#fde68a] bg-[#fffbeb] text-[#92400e]',
                            )}
                        >
                            {aiProvider?.ready
                                ? t('المزوّد مضبوط: :name', { name: aiProvider.name })
                                : t('لا مزوّد مضبوط على الخادم — يُضاف ANTHROPIC_API_KEY و AI_PROVIDER=anthropic في ملفّ البيئة، ثم يُعاد تحميل php-fpm. وحتى ذلك لا يُعرض زرّ الاقتراح أصلًا.')}
                        </div>

                        <Field
                            label={t('وضع الذكاء الاصطناعي')}
                            hint={t('الافتراضي «اقتراح الرد فقط» — والرد التلقائي غير مبنيّ في هذه النسخة، فلا يُعرض خيارًا.')}
                        >
                            {/*
                                ولا يُعرض ما لم يُبنَ.
                                خيارٌ اسمُه «ردٌّ تلقائيّ للمبيعات» يُختار ويُحفظ
                                ولا يفعل شيئًا أسوأُ من غيابه: يظنّ المشغّلُ أنّ
                                العملاء يُردّ عليهم، ولا يردّ أحد.
                            */}
                            <Select
                                value={form.data.crm_ai_mode || 'suggestions_only'}
                                onChange={(e) => form.setData('crm_ai_mode', e.target.value)}
                                options={[
                                    { value: 'suggestions_only', label: t('اقتراح الرد فقط') },
                                    { value: 'disabled', label: t('متوقف') },
                                ]}
                                aria-label={t('وضع الذكاء الاصطناعي')}
                            />
                        </Field>

                        <div className="mt-6 rounded-[12px] border border-[var(--ui-border,#e8e8e8)] p-4 text-[12px] leading-relaxed text-[#6b7280]">
                            <p className="mb-2 font-medium text-[#111]">{t('ما لا يفعله المساعد')}</p>
                            <ul className="list-inside list-disc space-y-1">
                                <li>{t('لا يرسل رسالةً إلى أحد — يكتب اقتراحًا في الشاشة فقط.')}</li>
                                <li>{t('لا يذكر سعرًا إلا كما هو في شاشة الباقات الآن.')}</li>
                                <li>{t('لا يَعِد بميزة غير موجودة ولا بميزة قادمة.')}</li>
                                <li>{t('لا تصله ملاحظاتكم الداخلية ولا بيانات عميل آخر.')}</li>
                                <li>{t('يُحوّل إلى إنسان إذا طلب العميل ذلك أو شكا أو طلب استردادًا.')}</li>
                            </ul>
                        </div>

                        {saveBar}
                    </Card>
                )}

                {/*
                    ═══ خرائطُ Google — لا مفتاحَ لأبعاد ═══

                    كان هنا مفتاحٌ واحدٌ يقرأ لكلّ التجّار على فاتورة أبعاد،
                    وحالُ فوترته. فصارت الخرائطُ ميزةً اختياريّةً يربطها كلُّ
                    تاجرٍ بمفتاحه من مشروعه في Google Cloud ويدفع لـGoogle هو.
                    فلا حقلَ هنا ولا تلميحَ مفتاح — أعدادٌ تقول كم وصلت الميزة.
                */}
                {tab === 'google' && (
                    <Card className="p-6">
                        <h3 className="mb-1 text-[18px] font-bold text-[#111]">{t('خرائط Google')}</h3>
                        <p className="mb-6 text-[13px] leading-relaxed text-[#6b7280]">
                            {t('خرائط Google اختيارية ويربطها كل تاجر بنفسه بمفتاحه من مشروعه في Google Cloud. استخدام Google وفوترته على حساب التاجر في Google، لا على أبعاد — ولا تحمل المنصة مفتاحًا لأحد.')}
                        </p>

                        {googleHealth && (
                            <ul className="space-y-1.5 text-[13px] text-[#374151]">
                                <li>
                                    {t(':n متجرًا ربط مفتاحه.', { n: googleHealth.shopsWithKey })}
                                </li>
                                <li>
                                    {t(':n من :total فرعًا مربوطٌ بملفّه على الخرائط.', {
                                        n: googleHealth.linkedBranches,
                                        total: googleHealth.branches,
                                    })}
                                </li>
                            </ul>
                        )}

                        {/*
                            وتقييماتُ Google (ملفُّ الأعمال) بابٌ آخر: عميلُ OAuth واحدٌ للمنصّة،
                            وكلُّ تاجرٍ يأذن له من حسابه هو. فالمنصّةُ ترى أمهيّأٌ العميل،
                            وكم متجرًا ربط، وكم انقطع — ولا رمزَ ولا زرَّ يربط عن أحد.
                        */}
                        {googleHealth && googleHealth.gbpConfigured !== undefined && (
                            <div className="mt-6 border-t border-[var(--ui-border,#e8e8e8)] pt-5" data-testid="gbp-health">
                                <h4 className="mb-2 text-[15px] font-bold text-[#111]">{t('تقييمات Google')}</h4>
                                <ul className="space-y-1.5 text-[13px] text-[#374151]">
                                    <li className={googleHealth.gbpConfigured ? '' : 'font-medium text-[#b91c1c]'}>
                                        {googleHealth.gbpConfigured
                                            ? t('عميل OAuth للمنصة مهيّأ — يربط كل تاجر حسابه بنفسه.')
                                            : t('عميل OAuth للمنصة غير مهيّأ — اضبط GOOGLE_BUSINESS_CLIENT_ID وGOOGLE_BUSINESS_CLIENT_SECRET وGOOGLE_BUSINESS_REDIRECT على الخادم.')}
                                    </li>
                                    <li>{t(':n متجرًا ربط حسابه في Google.', { n: googleHealth.gbpConnected ?? 0 })}</li>
                                    {(googleHealth.gbpBlocked ?? 0) > 0 && (
                                        <li className="font-medium text-[#b91c1c]">
                                            {t('Google لم تعتمد واجهات Business Profile لمشروع أبعاد — :n متجرًا ينتظر.', { n: googleHealth.gbpBlocked ?? 0 })}
                                        </li>
                                    )}
                                    {(googleHealth.gbpErrors ?? 0) > 0 && (
                                        <li className="text-[#b45309]">
                                            {t(':n متجرًا آخر سحبٍ له تعثّر.', { n: googleHealth.gbpErrors ?? 0 })}
                                        </li>
                                    )}
                                </ul>
                            </div>
                        )}
                    </Card>
                )}
            </form>

            {/*
                خارج النموذج عمدًا: لغة الواجهة تفضيلٌ شخصيّ لحساب مدير المنصة،
                لا إعدادًا من إعدادات المنصة — ولها مسارها الذي يكتب في الحساب.
                وتبويب «عامة» فيه «اللغة الافتراضية» وهي شيء آخر: لغة المنصة
                لمن لم يختر بعد، لا لغة من يقرأ هذه الشاشة الآن.
            */}
            {/*
                ‏‏ومفتاحُ كتالوج الصندوق خارج النموذج أيضًا: له بابُه (`super-admin.pos-catalog.update`)،
                يُقيَّد فيه من بدّله وكان ماذا وصار ماذا — لا حقلٌ يُحفظ مع غيره.
            */}
            {tab === 'pos' && posCatalog && <PosCatalogSwitch state={posCatalog} locale={locale} />}
            {tab === 'invoices' && invoiceCorrections && <InvoiceCorrectionsSwitch state={invoiceCorrections} locale={locale} />}
            {tab === 'payroll' && payrollExpenses && <PayrollExpenseSwitch state={payrollExpenses} locale={locale} />}

            {tab === 'language' && (
                <Card className="p-6">
                    <h3 className="mb-1 text-[18px] font-bold text-[#111]">{t('لغة واجهتك')}</h3>
                    <p className="mb-6 text-[13px] text-[#9ca3af]">
                        {t('تخصّك وحدك ولا تغيّر لغة أحدٍ آخر ولا لغة المنصة الافتراضية.')}
                    </p>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {[
                            { code: 'ar', label: 'العربية', hint: 'من اليمين إلى اليسار (RTL)' },
                            { code: 'en', label: 'English', hint: 'من اليسار إلى اليمين (LTR)' },
                        ].map((l) => (
                            <label
                                key={l.code}
                                className={
                                    'flex cursor-pointer items-center justify-between rounded-[12px] border px-4 py-3.5 transition ' +
                                    (pickedLocale === l.code
                                        ? 'border-[#111] bg-[#fafafa]'
                                        : 'border-[var(--ui-border,#e8e8e8)] hover:bg-[#fafafa]')
                                }
                            >
                                <span>
                                    <span className="block text-sm font-medium text-[#111]">{l.label}</span>
                                    <span className="block text-[12px] text-[#9ca3af]">{t(l.hint)}</span>
                                </span>
                                <input
                                    type="radio"
                                    name="ui-locale"
                                    checked={pickedLocale === l.code}
                                    onChange={() => setPickedLocale(l.code)}
                                    className="size-5"
                                />
                            </label>
                        ))}
                    </div>

                    <div className="mt-6 flex justify-end">
                        <Button
                            onClick={() =>
                                /*
                                 * اتجاه المستند (dir) يُحسم في قالب الجذر، فتحديث
                                 * Inertia الجزئي يترك الصفحة بالاتجاه القديم —
                                 * ولذلك إعادة تحميلٍ كاملة بعد الحفظ.
                                 */
                                router.post(
                                    route('super-admin.language.update'),
                                    { locale: pickedLocale },
                                    { onSuccess: () => window.location.reload() },
                                )
                            }
                            disabled={pickedLocale === (locale === 'en' ? 'en' : 'ar')}
                        >
                            <Save />
                            {t('حفظ اللغة')}
                        </Button>
                    </div>
                </Card>
            )}
        </PlatformLayout>
    );
}
