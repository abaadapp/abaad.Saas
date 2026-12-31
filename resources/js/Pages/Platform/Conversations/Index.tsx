import { router, useForm, usePage } from '@inertiajs/react';
import { type CSSProperties, useMemo, useRef, useState } from 'react';
import {
    AlertTriangle,
    ArrowLeftRight,
    Building2,
    CheckCircle2,
    ExternalLink,
    Hash,
    LifeBuoy,
    Lock,
    Mail,
    Phone,
    Tag,
    User,
} from 'lucide-react';
import PlatformLayout from '@/Layouts/PlatformLayout';
import { useConfirm } from '@/Components/ConfirmDialog';
import { MessageComposer } from '@/Components/conversations/Composer';
import {
    ConversationDetailsPanel,
    DetailFiles,
    DetailIdentity,
    DetailLine,
    DetailSection,
    DetailSelect,
} from '@/Components/conversations/Details';
import {
    Avatar,
    ConversationEmptyState,
    ConversationList,
    ConversationListItem,
    ConversationPage,
    ConversationPageHeader,
    ConversationSearch,
    ConversationShell,
    FilterChips,
    type Pane,
    PageLinks,
    Pill,
} from '@/Components/conversations/Shell';
import {
    ConversationHeader,
    ConversationThread,
    MessageBubble,
    SystemRow,
} from '@/Components/conversations/Thread';
import { PushToggle } from '@/Components/conversations/PushToggle';
import { DOODLE_DARK } from '@/Components/conversations/wallpaper';
import { Button } from '@/Components/ui/button';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { PageProps } from '@/types';

/* ═══════════════════ الأنواع ═══════════════════ */

interface Row {
    id: number;
    reference: string;
    business: string;
    businessLogo: string | null;
    opener: string | null;
    subject: string;
    preview: string;
    channel: string;
    channelLabel: string;
    status: string;
    statusLabel: string;
    priority: string;
    priorityLabel: string;
    assignee: string | null;
    lastMessageAt: string | null;
    unread: number;
}

interface Message {
    id: number;
    scope: 'business' | 'platform' | 'system';
    internal: boolean;
    body: string | null;
    event: string | null;
    eventText: string | null;
    sender: string;
    at: string | null;
    /* حالُ الخروج إلى واتساب — وفارغةٌ في المحادثات التي لا تخرج أصلًا */
    delivery: 'sent' | 'partial' | 'failed' | 'blocked' | null;
    deliveryLabel: string | null;
    deliveryError: string | null;
    files: { id: number; name: string; size: number; isImage: boolean; url: string }[];
}

interface Active {
    id: number;
    reference: string;
    subject: string;
    category: string;
    status: string;
    statusLabel: string;
    priority: string;
    channel: string;
    channelLabel: string;
    whatsappWindowOpen: boolean;
    whatsappWindowEndsAt: string | null;
    whatsappLine: boolean | null;
    assigneeId: number | null;
    assignee: string | null;
    lastMessageAt: string | null;
    business: {
        id: number | null;
        name: string;
        logo: string | null;
        status: string | null;
        owner: string | null;
        email: string | null;
        phone: string | null;
        url: string | null;
    };
}

interface Option {
    value: string;
    label: string;
}

interface Props {
    conversations: { data: Row[]; links: { url: string | null; label: string; active: boolean }[]; total: number };
    filters: { q: string; status: string; assignment: string };
    counts: Record<string, number>;
    active: Active | null;
    messages: Message[];
    staff: { id: number; name: string }[];
    statuses: Option[];
    priorities: Option[];
    channels: Option[];
    maxFiles: number;
    maxKb: number;
    extensions: string[];
}

/* ═══════════════════ أدوات ═══════════════════ */

/**
 * وقتٌ يُقرأ بلمحة — «منذ ٣ دقائق» لا طابعُ ISO.
 *
 * ومن يقرأ قائمةَ دعمٍ يريد أن يعرف «متى» لا «أيّ لحظةٍ بالضبط»: التاريخُ
 * الكامل يُقرأ حرفًا حرفًا، والفارقُ يُقرأ نظرة.
 */
const ago = (iso: string | null, t: (k: string, r?: Record<string, string | number>) => string) => {
    if (!iso) return '';
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return t('الآن');
    if (mins < 60) return t('منذ :n دقيقة', { n: mins });
    const hours = Math.floor(mins / 60);
    if (hours < 24) return t('منذ :n ساعة', { n: hours });
    const days = Math.floor(hours / 24);
    if (days === 1) return t('أمس');
    if (days < 30) return t('منذ :n يوم', { n: days });
    return new Date(iso).toLocaleDateString();
};

/**
 * ساعةُ الرسالة في الخيط — واليومُ يُقال في فاصلٍ فوقها لا في كلّ سطر.
 *
 * وبلغة الواجهة لا بلغة المتصفّح: لوحةٌ عربيّةٌ تقول «الاثنين ٢١ سبتمبر» لا
 * «Monday, September 21». والأرقامُ لاتينيّةٌ في الحالين (`nu-latn`) كما في
 * بقيّة اللوحة.
 */
const tag = (locale: string) => (locale === 'en' ? 'en-u-nu-latn' : 'ar-u-nu-latn');

const clock = (iso: string | null, locale: string) =>
    iso ? new Date(iso).toLocaleTimeString(tag(locale), { hour: '2-digit', minute: '2-digit' }) : null;

const day = (iso: string | null) => (iso ? new Date(iso).toDateString() : '');

const dayLabel = (iso: string | null, locale: string) =>
    iso ? new Date(iso).toLocaleDateString(tag(locale), { weekday: 'long', day: 'numeric', month: 'long' }) : '';

/* ═══════════════════ اللوحُ الداكن ═══════════════════ */

/**
 * ألوانُ هذه الشاشة وحدَها.
 *
 * ═══ ولمَ متغيّراتٌ لا مكوّناتٌ ثانية ═══
 *
 * مكوّناتُ `Components/conversations` تُستعمل هنا وفي مبيعات CRM. ونسخُها
 * لتُصبغ داكنةً يترك نسختين تفترقان أوّلَ إصلاحٍ يقع في إحداهما.
 *
 * فألوانُها صارت `var(--cv-*, <لونُها اليوم>)`: صفحةٌ لا تُعرّف شيئًا تبقى
 * كما هي حرفًا بحرف — وCRM لا تُعرّف — وهذه الصفحةُ تُعرّفها فتُصبغ وحدَها.
 *
 * والنصُّ فوق كلّ لون: الحالةُ مكتوبةٌ في حبّتها، والتسليمُ بكلمته وأيقونته،
 * فلا يُحمَّل اللونُ معنًى وحدَه — في الفاتح كان كذلك وفي الداكن يبقى.
 */
const DARK: CSSProperties = {
    /* ═══ ألوانُ واتساب ويب الداكن ═══ */
    '--cv-panel': '#111b21',
    '--cv-bar': '#202c33',
    '--cv-thread': '#0b141a',
    '--cv-doodle': DOODLE_DARK,
    '--cv-details': '#0b141a',
    '--cv-empty': '#222e35',
    '--cv-border': '#2a3942',
    '--cv-divide': '#222d34',
    '--cv-ink': '#e9edef',
    '--cv-muted': '#8696a0',
    '--cv-faint': '#8696a0',
    '--cv-icon': '#aebac1',
    '--cv-icon-hover': 'rgba(233,237,239,0.08)',
    '--cv-hover': '#202c33',
    '--cv-sel': '#2a3942',
    '--cv-search': '#202c33',
    '--cv-accent': '#00a884',
    '--cv-accent-hover': '#06cf9c',
    '--cv-accent-ink': '#111b21',
    '--cv-accent-soft': '#005c4b',
    '--cv-accent-soft-ink': '#e9edef',
    '--cv-avatar': '#6a7175',
    '--cv-avatar-ink': '#e9edef',
    '--cv-unread': '#00a884',
    '--cv-unread-ink': '#111b21',
    '--cv-chip': '#202c33',
    '--cv-chip-ink': '#8696a0',
    '--cv-chip-hover': '#2a3942',
    '--cv-chip-on': '#0a332c',
    '--cv-chip-on-ink': '#00a884',
    '--cv-in': '#202c33',
    '--cv-in-ink': '#e9edef',
    '--cv-out': '#005c4b',
    '--cv-out-ink': '#e9edef',
    '--cv-meta': 'rgba(233,237,239,0.6)',
    '--cv-out-meta': 'rgba(233,237,239,0.6)',
    '--cv-sender': '#53bdeb',
    '--cv-tick': 'rgba(233,237,239,0.6)',
    '--cv-tick-read': '#53bdeb',
    '--cv-fail': '#f15c6d',
    '--cv-warn': '#fbbf24',
    '--cv-system': '#182229',
    '--cv-system-ink': '#8696a0',
    '--cv-field': '#2a3942',
    '--cv-field-focus': '#2a3942',
    '--cv-field-border': '#2a3942',
    '--cv-soft': '#111b21',
    '--cv-soft-border': '#222d34',
    '--cv-note': '#2a2112',
    '--cv-note-border': '#a16207',
    '--cv-note-ink': '#fde68a',
    '--cv-note-head': '#fbbf24',
    '--cv-attach': 'rgba(11,20,26,0.35)',
    '--cv-attach-ink': '#e9edef',
    '--cv-attach-muted': '#8696a0',
    '--cv-attach-hover': 'rgba(11,20,26,0.5)',
    colorScheme: 'dark',
} as CSSProperties;

/** زرٌّ محدَّدُ الإطار داخل اللوح الداكن — إطارُه من اللوح لا من الأبيض */
const DARK_BTN =
    'border-[#2a3942] bg-[#202c33] text-[#e9edef] hover:bg-[#2a3942] hover:text-[#fff]';

/** لونُ حبّةِ الحالة — والمعنى قبل اللون: النصّ مكتوبٌ فيها دائمًا */
const statusTone = (status: string) =>
    ({
        new: 'bg-[#1e1b3a] text-[#a5b4fc]',
        open: 'bg-[#0d2b22] text-[#6ee7b7]',
        waiting_customer: 'bg-[#2a2112] text-[#fcd34d]',
        waiting_abaad: 'bg-[#2e1616] text-[#fca5a5]',
        resolved: 'bg-[#0f2a1a] text-[#86efac]',
        closed: 'bg-[#202c33] text-[#8696a0]',
    })[status] ?? 'bg-[#202c33] text-[#8696a0]';

const priorityTone = (priority: string) =>
    ({
        low: 'bg-[#202c33] text-[#8696a0]',
        normal: 'bg-[#202c33] text-[#8696a0]',
        high: 'bg-[#2c1d10] text-[#fdba74]',
        urgent: 'bg-[#2e1616] text-[#fca5a5]',
    })[priority] ?? 'bg-[#202c33] text-[#8696a0]';

/* ═══════════════════ الشاشة ═══════════════════ */

export default function Conversations({
    conversations,
    filters,
    counts,
    active,
    messages,
    staff,
    statuses,
    priorities,
    channels,
    maxFiles,
    maxKb,
    extensions,
}: Props) {
    const t = useTranslate();
    const [term, setTerm] = useState(filters.q);

    /*
     * وثلاثةُ أعمدةٍ على الحاسوب، وواحدٌ على الهاتف.
     *
     * `pane` يقول أيَّها يُعرض على الشاشة الصغيرة. وثلاثةُ أعمدةٍ مضغوطةٍ
     * في عرض هاتفٍ ليست ثلاثةَ أعمدة — هي ثلاثةُ أشرطةٍ لا يُقرأ منها شيء.
     */
    const [pane, setPane] = useState<Pane>(active ? 'thread' : 'list');

    /*
     * والمحادثةُ المفتوحة تبقى مفتوحةً وأنت ترشّح أو تبحث.
     *
     * كانت المرشِّحاتُ تُرسَل بلا `conversation`، فمن يقرأ خيطًا ويضيّق
     * القائمةَ بجانبه يجد الخيطَ قد أُغلق — والبحثُ عن محادثةٍ أخرى ليس
     * طلبًا لإغلاق هذه.
     */
    const go = (params: Record<string, string | number | null>) => {
        router.get(route('super-admin.conversations.index'), { ...filters, conversation: active?.id ?? null, ...params } as never, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    /*
     * والبحثُ يُرسَل مرّةً عن الكلمة الواحدة.
     *
     * الحقل يبحث بـEnter وبمغادرته. وصارت Enter على الأجهزة اللمسية تُنهي
     * التركيز لتُغلق لوحةَ المفاتيح (انظر `lib/enter-key`)، فتمرّ الضغطةُ
     * بالبابين. وحارسُ المغادرة `term !== filters.q` لا يمنع: `filters` تأتي
     * من الخادم ولم تكن قد وصلت بعد — فيُرسَل طلبان عن بحثٍ واحد.
     */
    const asked = useRef<string | null>(null);

    const search = (q: string) => {
        if (asked.current === q) {
            return;
        }

        asked.current = q;
        go({ q });
    };

    const openThread = (id: number) => {
        setPane('thread');
        go({ conversation: id });
    };

    const tabs = useMemo(
        () => [
            { key: 'all', label: t('الكل'), n: counts.all },
            { key: 'unread', label: t('غير مقروء'), n: counts.unread },
            { key: 'open', label: t('مفتوحة'), n: counts.open },
            { key: 'waiting_customer', label: t('بانتظار العميل'), n: counts.waiting_customer },
            { key: 'waiting_abaad', label: t('بانتظار فريق أبعاد'), n: counts.waiting_abaad },
            { key: 'resolved', label: t('تم الحل'), n: counts.resolved },
            { key: 'closed', label: t('مغلقة'), n: counts.closed },
        ],
        [counts, t],
    );

    const assignments = useMemo(
        () => [
            { key: 'all', label: t('الكل') },
            { key: 'mine', label: t('محادثاتي') },
            { key: 'unassigned', label: t('غير معيّنة') },
        ],
        [t],
    );

    return (
        <PlatformLayout title="مركز المحادثات">
            <ConversationPage>
            <ConversationPageHeader
                title={t('المحادثات')}
                context={t('الدعم')}
                subtitle={t('محادثات الدعم بين أبعاد وأصحاب المتاجر')}
                tone="green"
            >
                <PushToggle />
            </ConversationPageHeader>

            {/*
                واللوحُ الداكن يبدأ هنا وينتهي عند إغلاقه.
                رأسُ الصفحة فوقه على أرضيّة اللوحة الفاتحة كبقيّة الشاشات،
                والأعمدةُ الثلاثةُ داخله — فتُقرأ الرسائلُ في لوحٍ واحدٍ لا
                في ثلاث بطاقاتٍ تسبح على أبيض.
            */}
            <div
                style={DARK}
                className="flex min-h-0 flex-1 flex-col rounded-[18px] bg-[#121214] p-2 shadow-[0_18px_50px_-24px_rgba(0,0,0,0.55)]"
            >
            <ConversationShell
                pane={pane}
                list={
                    <ConversationList
                        header={
                            <div className="space-y-2">
                                <ConversationSearch
                                    value={term}
                                    onChange={setTerm}
                                    onSubmit={() => search(term)}
                                    onBlur={() => term !== filters.q && search(term)}
                                    placeholder={t('بحث في المحادثات...')}
                                    label={t('بحث في المحادثات')}
                                />
                                <FilterChips items={tabs} value={filters.status} onChange={(status) => go({ status, page: null })} label={t('الحالة')} />
                                <FilterChips
                                    items={assignments}
                                    value={filters.assignment}
                                    onChange={(assignment) => go({ assignment, page: null })}
                                    label={t('المسؤول')}
                                    size="sm"
                                />

                                {/*
                                    والقنواتُ المرسومةُ هي العاملةُ وحدَها.
                                    مُرشِّحٌ لقناةٍ لا تصلها رسالةٌ يقول إنّها موصولة.
                                */}
                                {channels.length > 1 && (
                                    <div className="flex gap-1.5">
                                        {channels.map((c) => (
                                            <span key={c.value} className="text-[11px] text-[var(--cv-faint)]">
                                                {c.label}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        }
                        footer={
                            <PageLinks
                                links={conversations.links}
                                onGo={(url) => router.get(url, {}, { preserveState: true, preserveScroll: true })}
                            />
                        }
                    >
                        {conversations.data.length === 0 && (
                            <li>
                                <ConversationEmptyState text={t('لا توجد محادثات حاليًا')} />
                            </li>
                        )}

                        {conversations.data.map((c) => (
                            <ConversationListItem
                                key={c.id}
                                active={active?.id === c.id}
                                onClick={() => openThread(c.id)}
                                avatar={<Avatar name={c.business} src={c.businessLogo} />}
                                title={c.business}
                                subtitle={c.subject}
                                preview={c.preview}
                                time={ago(c.lastMessageAt, t)}
                                unread={c.unread}
                                badges={
                                    <>
                                        <Pill className={statusTone(c.status)}>{c.statusLabel}</Pill>
                                        {c.priority !== 'normal' && (
                                            <Pill className={priorityTone(c.priority)}>{c.priorityLabel}</Pill>
                                        )}
                                        {c.assignee && (
                                            <span className="truncate text-[10.5px] text-[var(--cv-faint)]">{c.assignee}</span>
                                        )}
                                    </>
                                }
                            />
                        ))}
                    </ConversationList>
                }
                thread={
                    !active ? (
                        <ConversationEmptyState text={t('اختر محادثة لعرض الرسائل')} icon={<LifeBuoy className="size-6" />} />
                    ) : (
                        <>
                            <ConversationHeader
                                avatar={<Avatar name={active.business.name} src={active.business.logo} size="sm" />}
                                title={active.business.name}
                                subtitle={
                                    <>
                                        {active.subject}
                                        <span className="mx-1.5 text-[var(--cv-faint)]">·</span>
                                        <span dir="ltr">{active.reference}</span>
                                    </>
                                }
                                badges={
                                    <>
                                        <Pill className="bg-[#202c33] text-[#aebac1]">{active.channelLabel}</Pill>
                                        <Pill className={statusTone(active.status)}>{active.statusLabel}</Pill>
                                    </>
                                }
                                onBack={() => setPane('list')}
                                onDetails={() => setPane('details')}
                            />
                            <Thread active={active} messages={messages} />
                            <Composer active={active} maxFiles={maxFiles} maxKb={maxKb} extensions={extensions} />
                        </>
                    )
                }
                details={
                    active ? (
                        <Details
                            active={active}
                            files={messages.flatMap((m) => m.files.map((f) => ({ ...f, image: f.isImage })))}
                            staff={staff}
                            statuses={statuses}
                            priorities={priorities}
                            onBack={() => setPane('thread')}
                        />
                    ) : (
                        <ConversationEmptyState text={t('اختر محادثة لعرض الرسائل')} icon={<Building2 className="size-6" />} />
                    )
                }
            />
            </div>
            </ConversationPage>
        </PlatformLayout>
    );
}

/* ═══════════════════ الخيط ═══════════════════ */

function Thread({ active, messages }: { active: Active; messages: Message[] }) {
    const t = useTranslate();
    const { locale } = usePage<PageProps>().props;

    if (messages.length === 0) {
        return <ConversationEmptyState text={t('لا توجد رسائل بعد')} />;
    }

    return (
        <ConversationThread threadKey={active.id} count={messages.length}>
            {messages.map((m, i) => {
                const prev = messages[i - 1];
                const newDay = i === 0 || day(m.at) !== day(prev?.at ?? null);
                /* أوّلُ فقاعةٍ في سلسلة جهتها لها الذيل — كما في واتساب */
                const first = newDay || !!prev?.event || !!m.event || prev?.scope !== m.scope || prev?.internal !== m.internal;
                const failed = m.delivery === 'failed' || m.delivery === 'blocked' || m.delivery === 'partial';

                return (
                <div key={m.id} className="space-y-1">
                    {/* فاصلُ اليوم مرّةً فوق أوّل رسائله */}
                    {newDay && m.at && (
                        <SystemRow>{dayLabel(m.at, locale)}</SystemRow>
                    )}

                    {m.event ? (
                        /* حدثُ النظام سطرٌ محايدٌ في التسلسل لا فقاعة */
                        <SystemRow>{m.eventText}</SystemRow>
                    ) : (
                        <MessageBubble
                            /*
                                والمعنى يبقى معنى الدعم: `platform` منّا، و`business`
                                من صاحب المتجر، و`internal` لا يبلغه أبدًا — والفقاعةُ
                                لا تعرف إلا جهةً ونبرة.
                            */
                            side={m.scope === 'platform' ? 'out' : 'in'}
                            first={first}
                            tone={m.internal ? 'internal' : 'default'}
                            internalLabel={t('ملاحظة داخلية')}
                            body={m.body}
                            sender={m.sender}
                            time={clock(m.at, locale)}
                            files={m.files.map((f) => ({ ...f, image: f.isImage }))}
                            /* وحالُ الخروج علامةٌ في الفقاعة، وكلمتُها لقارئ الشاشة */
                            status={m.delivery}
                            statusLabel={m.deliveryLabel}
                            footer={
                                /*
                                    وما لم يخرج يُقال بكلمته تحت الرسالة نفسِها.
                                    ردٌّ حُفظ ولم يخرج إلى هاتف التاجر هو ردٌّ لم يصل — وصمتُ
                                    الشاشة عنه يجعل الدعمَ ينتظر جوابًا على كلامٍ لم يقرأه أحد.
                                */
                                failed && m.deliveryLabel ? (
                                    <p
                                        className={cn(
                                            'mt-1 flex items-start gap-1 px-1 text-[11px]',
                                            /* وبعضُها خرج: لا أحمرَ يقول «لم يصل شيء» */
                                            m.delivery === 'partial' ? 'text-[#fbbf24]' : 'text-[#f15c6d]',
                                        )}
                                    >
                                        <AlertTriangle className="mt-px size-3 shrink-0" />
                                        <span>
                                            {m.deliveryLabel}
                                            {m.deliveryError && ` — ${m.deliveryError}`}
                                        </span>
                                    </p>
                                ) : null
                            }
                        />
                    )}
                </div>
                );
            })}
        </ConversationThread>
    );
}

/* ═══════════════════ المُنشئ ═══════════════════ */

function Composer({
    active,
    maxFiles,
    maxKb,
    extensions,
}: {
    active: Active;
    maxFiles: number;
    maxKb: number;
    extensions: string[];
}) {
    const t = useTranslate();
    const [internal, setInternal] = useState(false);
    const conversationId = active.id;

    /*
        ونافذةُ واتساب تُقال قبل الكتابة لا بعد المنع.

        ميتا لا تُمرّر نصًّا حرًّا بعد أربعٍ وعشرين ساعةً من آخر رسالةٍ وصلت
        من التاجر. ومن يكتب ردًّا في محادثةٍ أُغلقت نافذتُها يستحقّ أن يعرف
        وهو يكتب: سيُحفظ الردُّ ولن يخرج إلى هاتفه.
    */
    const wa = active.channel === 'whatsapp' && !internal;
    const waBlocked = wa && (!active.whatsappLine || !active.whatsappWindowOpen);

    const form = useForm<{ body: string; internal: boolean; files: File[] }>({
        body: '',
        internal: false,
        files: [],
    });

    const send = () => {
        if (form.processing || form.data.body.trim() === '') return;

        form.transform((d) => ({ ...d, internal }));
        form.post(route('super-admin.conversations.reply', conversationId), {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => form.reset('body', 'files'),
        });
    };

    return (
        <MessageComposer
            value={form.data.body}
            onChange={(body) => form.setData('body', body)}
            onSend={send}
            files={form.data.files}
            onAddFiles={(picked) => form.setData('files', [...form.data.files, ...picked].slice(0, maxFiles))}
            onRemoveFile={(i) =>
                form.setData(
                    'files',
                    form.data.files.filter((_, j) => j !== i),
                )
            }
            accept={extensions.map((e) => `.${e}`).join(',')}
            maxFiles={maxFiles}
            maxKb={maxKb}
            processing={form.processing}
            placeholder={internal ? t('لفريقك وحده…') : t('اكتب رسالتك هنا…')}
            tone={internal ? 'internal' : 'default'}
            errors={{ body: form.errors.body, files: form.errors.files }}
            above={
                <div className="mb-2 flex flex-wrap items-center gap-2">
                    {/*
                        وضعان صريحان لا مفتاحٌ صغير.
                        من يكتب ملاحظةً لفريقه ويضغط «إرسال» ظانًّا أنّها ملاحظة —
                        يرسلها إلى التاجر. فالوضعُ يُقرأ قبل الكتابة لا بعدها.
                    */}
                    <div
                        role="tablist"
                        aria-label={t('وضع الإرسال')}
                        className="inline-flex overflow-hidden rounded-[9px] border border-[var(--cv-field-border)]"
                    >
                        {[
                            { key: false, label: t('رد للعميل') },
                            { key: true, label: t('ملاحظة داخلية') },
                        ].map((mode) => (
                            <button
                                key={String(mode.key)}
                                type="button"
                                role="tab"
                                aria-selected={internal === mode.key}
                                onClick={() => setInternal(mode.key)}
                                className={cn(
                                    'px-2.5 py-1 text-[12px] font-medium transition-colors',
                                    internal === mode.key
                                        ? mode.key
                                            ? 'bg-[var(--cv-note)] text-[var(--cv-note-head)]'
                                            : 'bg-[var(--cv-accent)] text-[var(--cv-accent-ink)]'
                                        : 'bg-[var(--cv-field)] text-[var(--cv-muted)] hover:bg-[var(--cv-chip-hover)]',
                                )}
                            >
                                {mode.key && <Lock className="me-1 inline size-3" />}
                                {mode.label}
                            </button>
                        ))}
                    </div>

                    {internal && (
                        <p className="text-[11px] text-[var(--cv-note-head)]">
                            {t('لا تظهر لصاحب المتجر ولا تُرسل إليه إشعارًا، ولا تخرج إلى واتساب.')}
                        </p>
                    )}

                    {wa && (
                        <p
                            className={cn(
                                'flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px]',
                                waBlocked ? 'bg-[#2e1616] text-[#fca5a5]' : 'bg-[#0d2b22] text-[#6ee7b7]',
                            )}
                        >
                            {waBlocked ? (
                                <AlertTriangle className="size-3.5 shrink-0" />
                            ) : (
                                <CheckCircle2 className="size-3.5 shrink-0" />
                            )}
                            <span>
                                {!active.whatsappLine
                                    ? t('خطُّ دعم واتساب غير موصول — سيُحفظ ردّك هنا ولن يخرج.')
                                    : active.whatsappWindowOpen
                                      ? t('يخرج ردّك إلى واتساب. تُغلق النافذة :at', {
                                            at: active.whatsappWindowEndsAt
                                                ? new Date(active.whatsappWindowEndsAt).toLocaleString()
                                                : '—',
                                        })
                                      : t('نافذة واتساب مغلقة — سيُحفظ ردّك هنا ولن يخرج حتى يكتب التاجر من جديد.')}
                            </span>
                        </p>
                    )}
                </div>
            }
        />
    );
}

/* ═══════════════════ التفاصيل ═══════════════════ */

function Details({
    active,
    files,
    staff,
    statuses,
    priorities,
    onBack,
}: {
    active: Active;
    /* ما مرّ في الخيط من مرفقات — مشتقٌّ من الرسائل نفسِها، لا جدولَ آخر */
    files: { id: number; name: string; size: number; image: boolean; url: string }[];
    staff: { id: number; name: string }[];
    statuses: Option[];
    priorities: Option[];
    onBack: () => void;
}) {
    const t = useTranslate();
    const [confirm, confirmDialog] = useConfirm();

    const post = (name: string, data: Record<string, string | number | null>) =>
        router.post(route(name, active.id), data as never, { preserveScroll: true, preserveState: true });

    /*
        ═══ ونقلُ خيطٍ طرق البابَ الخطأ ═══

        الواردُ يُوزَّع بـ«من كتب» لا بـ«ما كتب» — وهو الفاصلُ الذي يمنع أن
        تصير زبونةُ محلِّ ورودٍ صفًّا في دفتر مبيعاتنا. وهو لا يقرأ النيّة:
        تاجرٌ مسجَّلٌ عندنا يسأل عن سعر الباقة الأكبر يصل إلى هنا.

        فالموزِّعُ يبقى كما هو، والحالةُ النادرة تُصحَّح بضغطةٍ — بيد إنسانٍ
        وبعد تأكيد، وبالمسار القائم نفسِه (`ConversationHandover`).

        ولا يُعرض الزرُّ على خيطٍ فُتح من داخل اللوحة: لا رقمَ له ولا نافذةَ
        ردّ، ونقلُه يفتح عميلًا لا نملك أن نكتب إليه حرفًا.
    */
    const handover = async () => {
        const ok = await confirm({
            title: t('نقل إلى CRM'),
            message: t('سيتم نقل المحادثة إلى مسار المبيعات وإغلاق محادثة الدعم مع الاحتفاظ بالسجل.'),
            action: t('نقل إلى CRM'),
        });

        if (ok) post('super-admin.conversations.toCrm', {});
    };

    return (
        <ConversationDetailsPanel title={t('التفاصيل')} onBack={onBack}>
            {confirmDialog}

            <DetailIdentity
                avatar={<Avatar name={active.business.name} src={active.business.logo} size="xl" />}
                name={active.business.name}
                subtitle={<span dir="ltr">{active.reference}</span>}
            >
                <Pill className={statusTone(active.status)}>{active.statusLabel}</Pill>
                {active.business.status && <Pill className="bg-[#0d2b22] text-[#6ee7b7]">{t(active.business.status)}</Pill>}
            </DetailIdentity>

            <DetailSection title={t('معلومات النشاط')}>
                <dl>
                    <DetailLine label={t('فتحها')} value={active.business.owner} icon={<User className="size-3.5" />} />
                    <DetailLine label={t('البريد الإلكتروني')} value={active.business.email} ltr icon={<Mail className="size-3.5" />} />
                    <DetailLine label={t('رقم التواصل')} value={active.business.phone} ltr icon={<Phone className="size-3.5" />} />
                </dl>

                {active.business.url && (
                    <Button variant="outline" size="sm" className={cn('mt-3 w-full', DARK_BTN)} asChild>
                        <a href={active.business.url}>
                            <ExternalLink />
                            {t('فتح صفحة النشاط')}
                        </a>
                    </Button>
                )}
            </DetailSection>

            <DetailSection title={t('المحادثة')}>
                <dl>
                    <DetailLine label={t('رقم المحادثة')} value={active.reference} ltr icon={<Hash className="size-3.5" />} />
                    <DetailLine label={t('القناة')} value={active.channelLabel} />
                    <DetailLine label={t('التصنيف')} value={active.category} icon={<Tag className="size-3.5" />} />
                </dl>
            </DetailSection>

            <DetailSection title={t('الإدارة')}>
                <div className="space-y-2.5">
                    <DetailSelect
                        label={t('الحالة')}
                        value={active.status}
                        onChange={(status) => post('super-admin.conversations.status', { status })}
                        options={statuses}
                    />
                    <DetailSelect
                        label={t('المسؤول')}
                        value={active.assigneeId === null ? '' : String(active.assigneeId)}
                        onChange={(v) =>
                            post('super-admin.conversations.assign', { user_id: v === '' ? null : Number(v) })
                        }
                        options={[
                            { value: '', label: t('غير معيّن') },
                            ...staff.map((s) => ({ value: String(s.id), label: s.name })),
                        ]}
                    />
                    <DetailSelect
                        label={t('الأولوية')}
                        value={active.priority}
                        onChange={(priority) => post('super-admin.conversations.priority', { priority })}
                        options={priorities}
                    />
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        className={DARK_BTN}
                        onClick={() => post('super-admin.conversations.status', { status: 'resolved' })}
                        disabled={active.status === 'resolved'}
                    >
                        {t('تم الحل')}
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        className={DARK_BTN}
                        onClick={() =>
                            post('super-admin.conversations.status', {
                                status: active.status === 'closed' ? 'open' : 'closed',
                            })
                        }
                    >
                        {active.status === 'closed' ? t('إعادة فتح') : t('إغلاق المحادثة')}
                    </Button>
                </div>
            </DetailSection>

            <DetailFiles title={t('الملفات')} files={files} />

            {active.channel === 'whatsapp' && (
                <DetailSection title={t('ليست دعمًا؟')}>
                    <p className="mb-2 text-[11.5px] text-[var(--cv-muted)]">
                        {t('سيتم نقل المحادثة إلى مسار المبيعات وإغلاق محادثة الدعم مع الاحتفاظ بالسجل.')}
                    </p>
                    <Button variant="outline" size="sm" className={cn('w-full', DARK_BTN)} onClick={handover}>
                        <ArrowLeftRight />
                        {t('نقل إلى CRM')}
                    </Button>
                </DetailSection>
            )}
        </ConversationDetailsPanel>
    );
}
