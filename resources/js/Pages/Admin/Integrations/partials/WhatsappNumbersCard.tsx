import { router } from '@inertiajs/react';
import { Smartphone, Unplug } from 'lucide-react';
import { SettingsSection } from '@/Components/Settings';
import { Button } from '@/Components/ui/button';
import { useConfirm } from '@/Components/ConfirmDialog';
import { useTranslate } from '@/lib/i18n';

export type NumberKind = 'api' | 'business_app';

/** رقمٌ من أرقام المحلّ — `WhatsAppConnections::publicView` ومعه «هل يُرسل الآن» */
export interface NumberLine {
    kind: NumberKind;
    kind_label: string;
    status: string;
    usable: boolean;
    sends: boolean;
    display_phone_number: string | null;
}

/** أرقامُ المحلّ واختيارُه لرقم الإشعارات والحملات — `Admin\WhatsAppController::view` */
export interface NumbersView {
    lines: NumberLine[];
    notifications: NumberKind | null;
    campaigns: NumberKind | null;
}

/** تطبيقُ الأعمال أوّلًا ثمّ API — الترتيبُ نفسُه في كلّ شاشة */
const KINDS: NumberKind[] = ['business_app', 'api'];

const linked = (l: NumberLine | undefined): l is NumberLine => l !== undefined && l.status !== 'inactive';

/** هل تُعرض البطاقة؟ لا لمحلٍّ برقمٍ واحدٍ من نوع API — شاشتُه كما كانت */
export const showsNumbers = (numbers?: NumbersView | null): numbers is NumbersView =>
    !!numbers && (numbers.lines.length >= 2 || numbers.lines.some((l) => l.kind === 'business_app'));

interface Props {
    numbers: NumbersView;
    mayManage: boolean;
    /** أمفتوحٌ ربطُ تطبيق الأعمال لهذا الحساب؟ وإلّا قيل «غير متاح بعد» */
    coexistenceOpen: boolean;
}

/**
 * رقما المحلّ — تطبيقُ واتساب للأعمال وAPI، كلٌّ منفصلٌ بحاله، ليعرف صاحبُ النشاط أيَّهما أيّ.
 *
 * يُفصل كلٌّ منهما وحده (فصلُ أحدهما لا يمسّ الآخر)، وحين يكون الرقمان مربوطين يختار من أيّ رقمٍ تخرج
 * الإشعاراتُ والحملات. وأزرارُ الربط تبقى في بطاقة «ربط واتساب» أعلاه.
 */
export default function WhatsappNumbersCard({ numbers, mayManage, coexistenceOpen }: Props) {
    const t = useTranslate();
    const [ask, dialog] = useConfirm();
    const by = (kind: NumberKind) => numbers.lines.find((l) => l.kind === kind);
    const both = linked(by('business_app')) && linked(by('api'));
    const title = (kind: NumberKind) => (kind === 'business_app' ? t('رقم تطبيق واتساب للأعمال') : t('رقم API'));

    const choose = (purpose: 'notifications' | 'campaigns', value: string) =>
        router.post(route('admin.integrations.whatsapp.numbers'), { [purpose]: value === '' ? null : value }, { preserveScroll: true });

    return (
        <SettingsSection
            title="أرقام واتساب"
            description="لكلّ رقمٍ بطاقته وحاله — فصلُ أحدهما لا يمسّ الآخر."
            icon={Smartphone}
        >
            <ul className="divide-y divide-[#f1f1f1]" data-testid="numbers-list">
                {KINDS.map((kind) => {
                    const line = by(kind);
                    const on = linked(line);

                    return (
                        <li key={kind} data-testid={`number-${kind}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
                            <div className="min-w-0">
                                <p className="text-[14px] font-bold text-[#111]">{title(kind)}</p>
                                <p className="text-[12px] text-[#6b7280]" data-testid={`number-${kind}-state`}>
                                    {on
                                        ? <><span dir="ltr">{line.display_phone_number}</span> · {line.sends ? t('يُرسل') : t('مربوط — لا يُرسل الآن')}</>
                                        : kind === 'business_app' && !coexistenceOpen
                                          ? t('غير متاح بعد لحسابك')
                                          : t('غير مربوط')}
                                </p>
                            </div>
                            {mayManage && on && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    data-testid={`disconnect-${kind}`}
                                    onClick={async () => {
                                        const yes = await ask({
                                            title: 'فصل هذا الرقم',
                                            message: 'فصل هذا الرقم من أبعاد فقط — يبقى رقمك في حسابك على ميتا، ولا يتأثّر رقمك الآخر. متابعة؟',
                                            danger: true,
                                            action: 'فصل الرقم',
                                        });

                                        if (yes) router.delete(route('admin.integrations.whatsapp.disconnect'), { data: { kind }, preserveScroll: true });
                                    }}
                                >
                                    <Unplug />
                                    {t('فصل')}
                                </Button>
                            )}
                        </li>
                    );
                })}
            </ul>

            {both && mayManage && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2" data-testid="number-choice">
                    {(['notifications', 'campaigns'] as const).map((purpose) => (
                        <label key={purpose} className="grid gap-1 text-[13px] text-[#374151]">
                            <span className="font-bold">{purpose === 'notifications' ? t('رقم الإشعارات') : t('رقم الحملات')}</span>
                            <select
                                className="h-10 rounded-[10px] border border-[#e5e7eb] bg-white px-3 text-[13px]"
                                data-testid={`choose-${purpose}`}
                                value={numbers[purpose] ?? ''}
                                onChange={(e) => choose(purpose, e.target.value)}
                            >
                                <option value="">{t('تلقائي')}</option>
                                {KINDS.map((k) => (
                                    <option key={k} value={k}>{title(k)}</option>
                                ))}
                            </select>
                        </label>
                    ))}
                </div>
            )}
            {dialog}
        </SettingsSection>
    );
}
