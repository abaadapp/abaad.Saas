import { Link } from '@inertiajs/react';
import { Check, FileText, ListChecks, Phone, Users } from 'lucide-react';
import { SettingsSection } from '@/Components/Settings';
import { Button } from '@/Components/ui/button';
import { useTranslate } from '@/lib/i18n';

/** ما تحتاجه أوّلُ حملة — يحسبه الخادم (`WhatsAppController::view`) */
export interface FirstCampaign {
    connected: boolean;
    /** مربوطٌ ولم تثبت وسيلةُ دفعه — لا يُقال له «اربط رقمك» وقد ربطه */
    awaiting_billing?: boolean;
    template: boolean;
    customers: boolean;
}

/** «قبل حملتك الأولى» — ثلاثةُ أمور، وتختفي القائمةُ حين تكتمل كلُّها */
export default function FirstCampaignSteps({ steps }: { steps: FirstCampaign }) {
    const t = useTranslate();
    const rows = [
        {
            key: 'connected', done: steps.connected, icon: Phone, action: null, routeName: null,
            title: steps.awaiting_billing ? 'رقمك مربوط، بقي إثبات وسيلة الدفع عند Meta' : 'اربط رقم واتساب',
            line: steps.awaiting_billing ? 'أضف وسيلة الدفع من «رسوم واتساب» في هذه الصفحة، ونتحقق منها تلقائيًا.' : 'تخرج الحملات من رقم متجرك المربوط بأبعاد.',
        },
        { key: 'template', done: steps.template, icon: FileText, title: 'احصل على قالب معتمد', line: 'اكتب رسالة العرض وتراجعها Meta — ولا تخرج حملة إلا بقالب معتمد.', action: 'اكتب قالبًا', routeName: 'admin.marketing.whatsapp.campaigns' },
        { key: 'customers', done: steps.customers, icon: Users, title: 'أضف عملاء بأرقام هواتف', line: 'الحملة تصل عملاءك المسجّلين في أبعاد.', action: 'العملاء', routeName: 'admin.customers.index' },
    ];
    const done = rows.filter((row) => row.done).length;

    if (done === rows.length) {
        return null;
    }

    return (
        <SettingsSection
            title="قبل حملتك الأولى"
            icon={ListChecks}
            status={<span className="text-[12px] text-[#6b7280] tabular-nums" dir="ltr">{done}/{rows.length}</span>}
        >
            <ul className="divide-y divide-[var(--ui-border,#e8e8e8)]" data-testid="first-campaign">
                {rows.map(({ key, done: ok, icon: Icon, title, line, action, routeName }) => (
                    <li key={key} className="flex flex-wrap items-center gap-3 py-3" data-testid={`first-campaign-${key}`} data-done={ok}>
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#f4f4f5] text-[#111]">
                            {ok ? <Check className="size-4 text-[#16a34a]" /> : <Icon className="size-4" />}
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="text-[14px] font-semibold text-[#111]">{t(title)}</p>
                            <p className="text-[12px] leading-relaxed text-[#6b7280]">{t(line)}</p>
                        </div>
                        {! ok && action && routeName && (
                            <Button asChild variant="outline" size="sm">
                                <Link href={key === 'template' ? route(routeName, { tab: 'templates' }) : route(routeName)}>{t(action)}</Link>
                            </Button>
                        )}
                    </li>
                ))}
            </ul>
        </SettingsSection>
    );
}
