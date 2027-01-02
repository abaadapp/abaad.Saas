import { Link } from '@inertiajs/react';
import { BellRing, RefreshCw } from 'lucide-react';
import { Panel } from '@/Components/ChannelKit';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { useTranslate } from '@/lib/i18n';
import type { FlowTemplate, NoticesView, NoticeTemplate, TemplateSync } from '@/Pages/Admin/Integrations/partials/flows';

type Says = { label: string; variant: 'success' | 'neutral' | 'warning' | 'danger' };
const SAYS: Record<string, Says> = {
    APPROVED: { label: 'معتمد', variant: 'success' }, REJECTED: { label: 'مرفوض', variant: 'danger' }, REFUSED: { label: 'ردّه واتساب عند الإرسال', variant: 'danger' },
    PENDING: { label: 'قيد مراجعة واتساب', variant: 'warning' }, IN_APPEAL: { label: 'قيد مراجعة واتساب', variant: 'warning' }, PAUSED: { label: 'أوقفه واتساب مؤقتًا', variant: 'warning' },
    DELETED: { label: 'محذوف من واتساب', variant: 'danger' }, PENDING_DELETION: { label: 'محذوف من واتساب', variant: 'danger' }, ARCHIVED: { label: 'مؤرشف عند واتساب', variant: 'warning' }, MISSING: { label: 'لم يُرسل للمراجعة', variant: 'neutral' },
    LIMIT_EXCEEDED: { label: 'بلغ حسابك حدّ القوالب', variant: 'danger' },
    // لم تُقرأ من Meta بعد: لا يُقال «لم يُرسل» لما لا نعرفه
    UNKNOWN: { label: 'بانتظار أول مزامنة', variant: 'neutral' },
};
/** حالُ القالب عند Meta بكلام التاجر */
export const templateSays = (tpl: Pick<FlowTemplate, 'status'> | null | undefined): Says => (! tpl ? SAYS.MISSING : (SAYS[tpl.status] ?? { label: 'عطّله واتساب', variant: 'danger' }));
const LANGUAGES: Record<string, string> = { ar: 'العربية', en: 'الإنجليزية', en_US: 'الإنجليزية' };
/** ما لا تقوله الشارة: سببُ Meta كما ورد */
const WITH_REASON = ['REJECTED', 'REFUSED', 'PAUSED', 'DISABLED'];

export interface ShownLanguage { lang: string; body: string | null; state: FlowTemplate | null }
/** لكلّ لغةٍ حالُها وسببُها، ونصُّها حين يُفتح. ‎quiet‎: لا حالَ تُقال (لا رقمَ مربوط) */
export function TemplateLanguages({ languages, quiet = false, children }: { languages: ShownLanguage[]; quiet?: boolean; children?: React.ReactNode }) {
    const t = useTranslate();
    const name = (l: string) => (LANGUAGES[l] ? t(LANGUAGES[l]) : l);

    return (
        <div className="space-y-1.5">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-[#6b7280]">
                {languages.map((l) => <span key={l.lang} className="inline-flex items-center gap-1" data-testid={`state-${l.lang}`}>{name(l.lang)}{! quiet && <>: <Badge variant={templateSays(l.state).variant}>{t(templateSays(l.state).label)}</Badge></>}</span>)}
            </p>
            {! quiet && languages.filter((l) => l.state && WITH_REASON.includes(l.state.status) && (l.state.reason || l.state.note)).map((l) => (
                <p key={l.lang} className="text-[12px] leading-relaxed wrap-anywhere text-[#b91c1c]" data-testid={`reason-${l.lang}`}>{name(l.lang)} — {t('السبب')}: {l.state!.reason}{l.state!.note && <bdi className="mt-0.5 block text-[#6b7280]">{l.state!.note}</bdi>}</p>
            ))}
            <details className="group">
                <summary className="inline-flex min-h-8 cursor-pointer items-center text-[12px] font-medium text-[#111] underline underline-offset-4 touch:min-h-11">{t('النص والمتغيرات')}</summary>
                <div className="mt-2 space-y-2">
                    {languages.map((l) => (
                        <div key={l.lang} className="rounded-[10px] bg-[#fafafa] px-3 py-2">
                            <p className="text-[11px] text-[#6b7280]">{name(l.lang)}</p>
                            <p dir="auto" className="text-[13px] leading-relaxed break-words whitespace-pre-line text-[#111]" data-testid={`body-${l.lang}`}>{l.body ?? t('يظهر نصه بعد قراءته من واتساب.')}</p>
                        </div>
                    ))}
                    {children}
                </div>
            </details>
        </div>
    );
}

/** متى قُرئت الحالُ من Meta، ومتى قالت Meta شيئًا — وما لم يُقرأ يُقال ولا يُحسب رفضًا */
export function SyncLine({ syncs, onSync }: { syncs: TemplateSync[]; onSync?: () => void }) {
    const t = useTranslate();
    const at = (s: string) => <bdi dir="ltr" className="tabular-nums">{s.slice(0, 16)}</bdi>;
    if (! syncs.length) return null;

    return (
        <div className="flex flex-wrap items-center justify-between gap-3 text-[12px] leading-relaxed text-[#6b7280]" data-testid="templates-sync">
            <div className="min-w-0">
                {syncs.map((s, i) => (
                    <div key={i}>
                        <p>{syncs.length > 1 && s.number && <><bdi dir="ltr">{s.number}</bdi> — </>}{t('آخر مزامنة للقوالب')}: {s.read_at ? at(s.read_at) : t('لم تتم بعد')}{s.heard_at && <> · {t('آخر إشعار من واتساب')}: {at(s.heard_at)}</>}</p>
                        {s.failed_at && <p className="text-[#b45309]" data-testid="sync-failed">{t('تعذّر الاتصال بواتساب')} {at(s.failed_at)}. {t('الحالات المعروضة من آخر مزامنة ناجحة، ونعيد المحاولة كل ساعة.')}</p>}
                    </div>
                ))}
            </div>
            {onSync && <Button type="button" variant="outline" onClick={onSync} data-testid="flows-sync"><RefreshCw />{t('حدّث حال القوالب')}</Button>}
        </div>
    );
}

function Row({ e, quiet }: { e: NoticeTemplate; quiet: boolean }) {
    const t = useTranslate();

    return (
        <li className="space-y-1.5 py-3" data-testid={`notice-${e.key}`}>
            <p className="flex flex-wrap items-center gap-2 font-bold text-[#111]">{t(e.label)}
                {e.on !== null ? <Badge variant={e.on ? 'success' : 'neutral'}>{t(e.on ? 'تعمل' : 'موقوفة')}</Badge> : <Badge variant="neutral">{t(e.kind === 'manual' ? 'يرسله موظفك' : 'من طلب واتساب')}</Badge>}
            </p>
            <TemplateLanguages quiet={quiet} languages={e.languages.map((l) => ({ lang: l.lang, body: l.body, state: { status: l.status ?? 'UNKNOWN', category: l.category ?? '', reason: l.reason, note: l.note } }))}>
                {e.variables.length > 0 && (
                    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[#6b7280]" data-testid="variables">
                        {e.variables.map((v) => <li key={v.n}><bdi dir="ltr" className="font-medium text-[#111]">{`{{${v.n}}}`}</bdi> {v.label ? t(v.label) : ''}</li>)}
                    </ul>
                )}
                <p className="text-[11px] break-all text-[#6b7280]">{t('اسم القالب عند واتساب')}: <bdi dir="ltr">{[...new Set(e.languages.map((l) => l.name))].join(' · ')}</bdi></p>
            </TemplateLanguages>
        </li>
    );
}

/** قوالبُ الأحداث الموجودة في النظام أصلًا: تُرى هنا ولا تُنشأ ولا تُحذف، وتشغيلُها في إعدادات إشعارات واتساب */
export function SystemTemplates({ notices }: { notices: NoticesView }) {
    const t = useTranslate();
    if (! notices.events.length) return null;

    return (
        <Panel title="قوالب إشعارات النظام" icon={BellRing} testId="system-templates" action={<Link href={route('admin.marketing.whatsapp')} className="text-[13px] font-medium text-[#111] underline underline-offset-4">{t('تشغيلها وإيقافها')}</Link>}>
            <p className="text-[13px] leading-relaxed text-[#6b7280]">
                {t('رسائل جاهزة تخرج وحدها مع طلباتك وفواتيرك.')}{' '}
                {notices.from === 'own' ? (notices.sends ? t('قوالبها في حساب واتساب الخاص بمتجرك.') : t('قوالبها في حساب واتساب الخاص بمتجرك، وتخرج اليوم من رقم أبعاد حتى يكتمل تجهيز رقمك.')) : notices.from === 'shared' ? t('تخرج من رقم أبعاد بقوالب أبعاد.') : t('اربط رقم متجرك لتُرسل قوالبها للمراجعة.')}
            </p>
            <ul className="mt-2 divide-y divide-[#f0f0f0]">{notices.events.map((e) => <Row key={e.key} e={e} quiet={notices.from === 'none'} />)}</ul>
        </Panel>
    );
}
