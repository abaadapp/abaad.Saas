import { router } from '@inertiajs/react';
import { Bot, LayoutTemplate, Megaphone, MessageCircle, MessageSquareText, Pencil, Plus, Trash2, Workflow, Zap, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { NumberedSteps, Panel } from '@/Components/ChannelKit';
import { whatsappSettingsRoute } from '@/Components/ChannelTabs';
import StatusPill from '@/Components/StatusPill';
import { useConfirm } from '@/Components/ConfirmDialog';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/Components/ui/dialog';
import { useTranslate } from '@/lib/i18n';
import AutomationWizard, {
    AUTOMATION_ROUTES,
    ExampleChat,
    blankDraft,
    draftFrom,
    draftFromTemplate,
    renderReply,
    sampleWord,
    uiLang,
    type AutomationChannel,
    type AutomationDraft,
    type AutomationLimits,
    type AutomationProduct,
    type AutomationRow,
    type AutomationTemplate,
    type WizardContext,
} from '@/Pages/Admin/Integrations/partials/AutomationWizard';
import type { AutoReplyState } from '@/Pages/Admin/Integrations/partials/WhatsappAutoReply';

/** ما يعرضه الخادم — `ChannelAutomations::view` */
export interface AutomationsView {
    available: boolean;
    may_manage: boolean;
    automations: AutomationRow[];
    /** أتمتاتٌ محفوظةٌ لحسابٍ سابق — لا تُعرض ولا تردّ حتى يُربط من جديد */
    parked?: number;
    welcome: { enabled: boolean; state: AutoReplyState } | null;
    templates: AutomationTemplate[];
    products: AutomationProduct[];
    context: WizardContext;
    variables: Record<string, string>;
    limits: AutomationLimits;
}

const STATUS: Record<AutomationRow['status'], { label: string; variant: 'success' | 'neutral' | 'warning' }> = {
    published: { label: 'تعمل', variant: 'success' },
    paused: { label: 'موقوفة', variant: 'warning' },
    draft: { label: 'مسوّدة', variant: 'neutral' },
};

/** ما يختلف بين القناتين من كلام — والشاشةُ واحدة */
const COPY: Record<AutomationChannel, { how: [string, string][]; customer: string; reply: string; publicReply: string; buttons: { type: 'link'; title: string }[]; list: string }> = {
    whatsapp: {
        how: [
            ['اختر قالبًا أو ابدأ من الصفر', 'لكل سؤال يتكرر عندك قالب جاهز: السعر، الرابط، حالة الطلب.'],
            ['اكتب الكلمات التي يكتبها زبونك', '«السعر» و«بكم» — ونفهم «السّعر؟» و«سعره» أيضًا.'],
            ['اكتب الرد مرة واحدة وانشره', 'يصل وحده من رقم متجرك، ويظهر في المحادثة باسم الأتمتة.'],
        ],
        customer: 'بكم باقة الورد؟',
        publicReply: '',
        reply: 'باقة الجوري بسعر 12.500 ر.ع — تفاصيلها وطلبها من هنا 👇',
        buttons: [{ type: 'link', title: 'اطلب الآن' }],
        list: 'أتمتة واحدة ترد على كل رسالة — الكلمة التامة أولًا ثم الأطول.',
    },
    instagram: {
        how: [
            ['اختر قالبًا أو ابدأ من الصفر', 'تعليق يصل صاحبه رد خاص، أو رسالة يصلها ردها.'],
            ['حدّد الكلمات والمنشورات', '«بكم» و«السعر» — على كل منشوراتك أو على ما تختاره منها.'],
            ['اكتب الرد مرة واحدة وانشره', 'يصل من حسابك على الخاص، ويُكتب تحت التعليق أنه أُرسل.'],
        ],
        customer: 'بكم باقة الورد؟',
        publicReply: 'أرسلنا لك التفاصيل على الخاص',
        reply: 'باقة الجوري بسعر 12.500 ر.ع — تفاصيلها وطلبها من هنا 👇',
        buttons: [],
        list: 'أتمتة واحدة ترد على كل تعليق أو رسالة — أتمتة المنشور أولًا، ثم الكلمة التامة، ثم الأطول.',
    },
};

const TRIGGER_LABEL: Record<string, string> = { comment: 'تعليق على منشور', message: 'رسالة خاصة' };

/** ‏‏قالبٌ يُرى قبل أن يُفتح — ما يكتبه الزبون ثمّ ما يصله */
function TemplateCard({ tpl, context, disabled, onPick, testId }: { tpl: AutomationTemplate; context: WizardContext; disabled: boolean; onPick: () => void; testId: string }) {
    const t = useTranslate();
    const lang = uiLang();
    const word = tpl.match === 'any' ? t('أي تعليق') : sampleWord(tpl.keywords, lang);
    const link = context.store_link ?? 'https://…';
    const shown = renderReply(lang === 'en' ? tpl.reply_en || tpl.reply_ar : tpl.reply_ar, {
        name: t('سارة'), store: context.store, store_link: link, product: t('باقة الورد'), price: '12.500', product_link: link, last_order: t('طلبك رقم 1024: قيد التجهيز'),
    });

    return (
        <button type="button" disabled={disabled} onClick={onPick} data-testid={testId}
            className="flex flex-col rounded-[14px] border border-[var(--ui-border,#e8e8e8)] bg-white p-2 text-start transition-colors hover:border-[#111] disabled:opacity-50">
            <span className="block h-32 w-full overflow-hidden rounded-[10px] bg-[#f7f7f7] p-3" aria-hidden>
                {word && <span className="block w-fit max-w-full truncate rounded-[10px] rounded-es-[3px] bg-[#111] px-2.5 py-1 text-[12px] text-white">{word}</span>}
                <span className="ms-auto mt-2 line-clamp-3 w-fit max-w-[85%] whitespace-pre-line rounded-[10px] rounded-ee-[3px] bg-white px-2.5 py-1.5 text-[12px] leading-relaxed text-[#4b4b4b]"><span dir="auto">{shown}</span></span>
            </span>
            <span className="block w-full px-2 pb-2 pt-3">
                <span className="flex items-start justify-between gap-2">
                    <span className="text-[14px] font-semibold text-[#111]">{tpl.name}</span>
                    <span className="shrink-0 rounded-[6px] border border-[var(--ui-border,#e8e8e8)] px-1.5 py-0.5 text-[11px] text-[#6b7280]">{t(TRIGGER_LABEL[tpl.trigger ?? ''] ?? 'كلمة')}</span>
                </span>
                <span className="mt-1 block text-[12px] leading-relaxed text-[#6b7280]">{tpl.description}</span>
            </span>
        </button>
    );
}

/** ‏‏«أتمتة جديدة» — من الصفر بنوعها، أو من قالب */
function NewAutomation({ view, channel, campaigns, onClose, onDraft, onWelcome }: {
    view: AutomationsView;
    channel: AutomationChannel;
    campaigns?: string;
    onClose: () => void;
    onDraft: (draft: AutomationDraft) => void;
    onWelcome: () => void;
}) {
    const t = useTranslate();
    const [from, setFrom] = useState<'scratch' | 'template'>('scratch');
    const kinds: { key: string; icon: LucideIcon; title: string; line: string; go: () => void }[] = channel === 'instagram'
        ? [
            { key: 'comment', icon: MessageCircle, title: 'رد على تعليق', line: 'يعلّق أحد على منشورك، فيصله ردك على الخاص.', go: () => onDraft(blankDraft('instagram')) },
            { key: 'message', icon: MessageSquareText, title: 'رد على رسالة', line: 'يراسلك أحد أو يرد على قصتك بكلمة، فيصله ردها.', go: () => onDraft({ ...blankDraft('instagram'), trigger: 'message' }) },
        ]
        : [
            { key: 'keyword', icon: Zap, title: 'رد على كلمة', line: 'يكتب زبونك كلمة تحددها، فيصله ردها وحده.', go: () => onDraft(blankDraft('whatsapp')) },
            ...(view.welcome ? [{ key: 'welcome', icon: MessageSquareText, title: 'رسالة الترحيب', line: 'أول رسالة في محادثة جديدة — وما لم يطابق كلمة.', go: onWelcome }] : []),
            ...(campaigns ? [{ key: 'campaign', icon: Megaphone, title: 'حملة', line: 'رسالة واحدة تصل عملاءك بقالب يعتمده واتساب.', go: () => router.visit(campaigns) }] : []),
        ];

    return (
        <Dialog open onOpenChange={(open) => ! open && onClose()}>
            <DialogContent className="max-w-2xl p-5 sm:p-6" data-testid="automation-new-dialog">
                <DialogTitle>{t('أتمتة جديدة')}</DialogTitle>
                <DialogDescription className="mt-1">{t('ابدأ من الصفر أو من قالب.')}</DialogDescription>
                <div className="mt-4 grid grid-cols-2 gap-2" role="tablist">
                    {([['scratch', 'ابدأ من الصفر'], ['template', 'ابدأ من قالب']] as const).map(([key, label]) => (
                        <button key={key} type="button" role="tab" aria-selected={from === key} onClick={() => setFrom(key)} data-testid={`new-from-${key}`}
                            className={`rounded-[10px] border px-3 py-2 text-[13px] font-medium touch:py-3 ${from === key ? 'border-[#111] bg-[#111] text-white' : 'border-[var(--ui-border,#e8e8e8)] text-[#111] hover:bg-[#fafafa]'}`}>
                            {t(label)}
                        </button>
                    ))}
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {from === 'scratch'
                        ? kinds.map(({ key, icon: Icon, title, line, go }) => (
                            <button key={key} type="button" onClick={go} data-testid={`new-${key}`} className="flex items-start gap-3 rounded-[14px] border border-[var(--ui-border,#e8e8e8)] p-4 text-start hover:border-[#111]">
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[#f4f4f5] text-[#111]"><Icon className="size-5" /></span>
                                <span className="min-w-0">
                                    <span className="block text-[14px] font-semibold text-[#111]">{t(title)}</span>
                                    <span className="mt-0.5 block text-[12px] leading-relaxed text-[#6b7280]">{t(line)}</span>
                                </span>
                            </button>
                        ))
                        : view.templates.map((tpl) => <TemplateCard key={tpl.key} tpl={tpl} context={view.context} disabled={false} onPick={() => onDraft(draftFromTemplate(tpl, channel))} testId={`new-template-${tpl.key}`} />)}
                </div>
            </DialogContent>
        </Dialog>
    );
}

/**
 * ‏‏أتمتةُ قناة — ردودٌ تخرج وحدها حين يكتب الزبون كلمةً يحدّدها التاجر.
 *
 * من له أتمتةٌ يجدها أوّلًا، ومن يبدأ يجد طريقةَ العمل ومثالَ محادثة ثمّ القوالب. والمُنشئُ يفتح مكان الصفحة
 * لا فوقها، فيعمل على الجوّال.
 */
export function AutomationsScreen({ view, channel = 'whatsapp', home, header, tabs, campaigns }: {
    view: AutomationsView;
    channel?: AutomationChannel;
    home?: 'api' | 'business';
    /** ‏‏ما فوق القائمة — يغيب حين يُفتح المُنشئ */
    header?: ReactNode;
    /** ‏‏شريطُ التبويبات وعليه زرُّ «أتمتة جديدة» */
    tabs?: (action: ReactNode) => ReactNode;
    /** ‏‏عنوانُ الحملات لمن فُتحت له */
    campaigns?: string;
}) {
    const t = useTranslate();
    const [ask, dialog] = useConfirm();
    const [editing, setEditing] = useState<{ draft: AutomationDraft; id: number | null } | null>(null);
    const [choosing, setChoosing] = useState(false);

    const copy = COPY[channel];
    const instagram = channel === 'instagram';
    const goWelcome = () => router.visit(route(whatsappSettingsRoute(home)));

    if (editing) {
        return (
            <AutomationWizard
                key={editing.id ?? 'new'}
                channel={channel}
                initial={editing.draft}
                editingId={editing.id}
                products={view.products}
                context={view.context}
                limits={view.limits}
                mayManage={view.may_manage}
                onClose={() => setEditing(null)}
                onWelcome={goWelcome}
            />
        );
    }

    const flip = (a: AutomationRow) =>
        router.post(route(AUTOMATION_ROUTES[channel].status, a.id), { status: a.status === 'published' ? 'paused' : 'published' }, { preserveScroll: true });

    const remove = async (a: AutomationRow) => {
        if (await ask({ message: 'حذف الأتمتة «:name»؟ لا يخرج منها رد بعد الحذف.', values: { name: a.name }, danger: true, action: 'حذف' })) {
            router.delete(route(AUTOMATION_ROUTES[channel].destroy, a.id), { preserveScroll: true });
        }
    };

    const full = view.automations.length >= view.limits.automations;

    const fresh = view.automations.length === 0;
    const start = (draft: AutomationDraft) => { setChoosing(false); setEditing({ draft, id: null }); };

    const action = view.may_manage ? (
        <Button type="button" onClick={() => setChoosing(true)} disabled={full} data-testid="automation-new">
            <Plus />
            {t('أتمتة جديدة')}
        </Button>
    ) : null;

    const list = (
        <Panel key="list" title="أتمتاتك" icon={Bot} action={! fresh && <span className="text-[12px] text-[#6b7280] tabular-nums">{view.automations.length}</span>}>
            <p className="mb-2 text-[13px] text-[#6b7280]">{t(copy.list)}</p>
            {!! view.parked && (
                <p className="mb-2 text-[12px] leading-relaxed text-[#6b7280]" data-testid="automations-parked">
                    {t('محفوظ لحساب سابق: :n أتمتة — لا ترد الآن، وترجع حين تربط ذلك الحساب من جديد.', { n: view.parked })}
                </p>
            )}
            <ul className="divide-y divide-[#f0f0f0]" data-testid="automation-list">
                {view.welcome && (
                    <li className="flex flex-wrap items-center justify-between gap-3 py-3" data-testid="automation-welcome">
                        <div className="min-w-0">
                            <p className="font-bold text-[#111]">{t('رسالة الترحيب')}</p>
                            <p className="mt-0.5 text-[12px] text-[#6b7280]">{t('أول رسالة في محادثة جديدة — وما لم يطابق كلمة.')}</p>
                        </div>
                        <div className="flex items-center gap-2">
                            {view.welcome.state.state === 'working'
                                ? <StatusPill state="ready" label="يعمل" />
                                : view.welcome.state.state === 'waiting'
                                  ? <StatusPill state="progress" label="بانتظار اكتمال الربط/الفوترة" />
                                  : <StatusPill state="off" label="متوقف" />}
                            <Button type="button" variant="outline" onClick={goWelcome}>
                                <Pencil />
                                {t('تعديل')}
                            </Button>
                        </div>
                    </li>
                )}

                {view.automations.map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3" data-testid={`automation-${a.id}`}>
                        <div className="min-w-0 space-y-1">
                            <p className="flex flex-wrap items-center gap-2 font-bold text-[#111]">
                                {a.name}
                                <Badge variant={STATUS[a.status].variant} data-testid="automation-status">{t(STATUS[a.status].label)}</Badge>
                            </p>
                            <p className="flex flex-wrap gap-1">
                                {instagram && a.trigger && (
                                    <span className="rounded-full bg-[#f3f4f6] px-2 py-0.5 text-[11px] text-[#111]" data-testid="automation-trigger">
                                        {t(TRIGGER_LABEL[a.trigger] ?? '')}
                                        {a.trigger === 'comment' && <> · {(a.posts ?? []).length === 0 ? t('كل المنشورات') : t(':n منشور', { n: (a.posts ?? []).length })}</>}
                                    </span>
                                )}
                                {a.match === 'any' && <span className="rounded-full bg-[#f3f4f6] px-2 py-0.5 text-[11px] text-[#4b4b4b]">{t('أي تعليق')}</span>}
                                {a.keywords.slice(0, 5).map((k) => (
                                    <span key={k} className="rounded-full bg-[#f3f4f6] px-2 py-0.5 text-[11px] text-[#4b4b4b]">{k}</span>
                                ))}
                                {a.keywords.length > 5 && <span className="text-[11px] text-[#9ca3af]">+{a.keywords.length - 5}</span>}
                            </p>
                            <p className="text-[12px] text-[#6b7280] tabular-nums" data-testid="automation-counts">
                                {t('تشغّلت :n', { n: a.counts.matched })} · {t('وصلت :n', { n: a.counts.sent })}
                                {a.counts.failed > 0 && <> · <span className="text-[#b91c1c]">{t('فشلت :n', { n: a.counts.failed })}</span></>}
                                {a.last_run_at && <> · {t('آخرها :when', { when: new Date(a.last_run_at).toLocaleString() })}</>}
                            </p>
                        </div>
                        {view.may_manage && (
                            <div className="flex items-center gap-2">
                                {a.status !== 'draft' && (
                                    <Button type="button" variant="outline" onClick={() => flip(a)} data-testid="automation-flip">
                                        {a.status === 'published' ? t('أوقف') : t('شغّل')}
                                    </Button>
                                )}
                                <Button type="button" variant="outline" aria-label={t('تعديل')} onClick={() => setEditing({ draft: draftFrom(a, channel), id: a.id })} data-testid="automation-edit">
                                    <Pencil />
                                </Button>
                                <Button type="button" variant="outline" aria-label={t('حذف')} onClick={() => remove(a)} data-testid="automation-delete">
                                    <Trash2 />
                                </Button>
                            </div>
                        )}
                    </li>
                ))}
            </ul>

            {view.automations.length === 0 && (
                <p className="mt-2 rounded-[10px] bg-[#f9fafb] px-3 py-3 text-[13px] text-[#6b7280]" data-testid="automation-empty">
                    {t('لا أتمتة بعد — ابدأ من قالب، أو أنشئ واحدة.')}
                </p>
            )}
            {full && <p className="mt-2 text-[12px] text-[#b45309]">{t('وصلت إلى :max أتمتة — احذف واحدة قبل أن تضيف غيرها.', { max: view.limits.automations })}</p>}
            {! view.may_manage && <p className="mt-2 text-[12px] text-[#9ca3af]">{t('إنشاء الأتمتة وتعديلها لصاحب الحساب.')}</p>}
        </Panel>
    );

    const how = (
        <div key="how" className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <Panel title="طريقة العمل" icon={Workflow}>
                <NumberedSteps steps={copy.how} testId="how-it-works" />
            </Panel>
            <Panel title="مثال على المحادثة الناتجة" icon={MessageCircle}>
                <p className="mb-3 text-[13px] text-[#6b7280]">{t('هذا ما يراه زبونك، وتضع كلماتك أنت.')}</p>
                <ExampleChat customer={t(copy.customer)} reply={t(copy.reply)} buttons={copy.buttons.map((b) => ({ ...b, title: t(b.title) }))} comment={instagram} publicReply={t(copy.publicReply)} />
            </Panel>
        </div>
    );

    const templates = (
        <Panel key="templates" title="قوالب تبدأ منها" icon={LayoutTemplate} action={<span className="text-[12px] text-[#6b7280] tabular-nums">{view.templates.length}</span>}>
            <p className="mb-4 text-[13px] text-[#6b7280]">{t('اختر قالبًا وعدّل ما تريد قبل تشغيله.')}</p>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" data-testid="templates">
                {view.templates.map((tpl) => <TemplateCard key={tpl.key} tpl={tpl} context={view.context} disabled={! view.may_manage || full} onPick={() => start(draftFromTemplate(tpl, channel))} testId={`template-${tpl.key}`} />)}
            </div>
        </Panel>
    );

    return (
        <>
            {dialog}
            {choosing && <NewAutomation view={view} channel={channel} campaigns={campaigns} onClose={() => setChoosing(false)} onDraft={start} onWelcome={goWelcome} />}
            {tabs ? tabs(action) : action && <div className="flex justify-end">{action}</div>}
            {header}
            {fresh ? [how, templates, list] : [list, templates, how]}
        </>
    );
}
