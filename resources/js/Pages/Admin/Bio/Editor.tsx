import { useMemo, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { ArrowRight, Check, CloudOff, History, Loader2, Monitor, MonitorSmartphone, Plus, QrCode, Smartphone, Tablet, TriangleAlert, Undo2 } from 'lucide-react';
import { toast } from 'sonner';

import AdminLayout from '@/Layouts/AdminLayout';
import { useConfirm } from '@/Components/ConfirmDialog';
import PageHeader from '@/Components/PageHeader';
import Tabs from '@/Components/Tabs';
import { Button } from '@/Components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { useTranslate } from '@/lib/i18n';
import { matches } from '@/lib/search';
import { cn } from '@/lib/utils';
import BlockFields from './partials/BlockFields';
import BlockList, { type Tool } from './partials/BlockList';
import { useWide } from './partials/controls';
import Numbers from './partials/Numbers';
import { at, change, changeData, type Choices, type Data, type Doc, insert, moveTo, newId, type SavedPage, without } from './partials/document';
import { BLOCK, GROUPS } from './partials/meta';
import { HeaderFields, LookPanel, PagePanel } from './partials/Panels';
import Preview, { DEVICES, Screens } from './partials/Preview';
import { ShareDialog, VersionsDialog, when, WHY } from './partials/Publish';
import Start from './partials/Start';
import { latest, type Saving, send, useDraft } from './partials/useDraft';

interface Props {
    page: SavedPage | null;
    empty: string[];
    mayConfigure: boolean;
    /** قبل أن تُنشأ: أنواعُ النشاط، واسمٌ مقترحٌ للرابط */
    kinds: string[];
    suggested: string | null;
    choices: Choices;
    categories: { id: number; name: string }[];
}

export default function BioEditor(props: Props) {
    const t = useTranslate();
    const { mayConfigure, choices } = props;
    const { page, empty } = props.page ? latest(props.page, props.empty) : props;

    return (
        <AdminLayout title={t('صفحة الروابط')}>
            {page ? (
                <Workspace {...props} page={page} empty={empty} />
            ) : mayConfigure ? (
                <Start kinds={props.kinds} suggested={props.suggested ?? ''} choices={choices} />
            ) : (
                <div className="mx-auto max-w-[520px]">
                    <PageHeader title={t('صفحة الروابط')} subtitle={t('صفحة واحدة لمحلك تضع رابطها في بايو إنستغرام.')} />
                    <p className="text-[14px] text-[#62666d]">{t('لم تُنشأ الصفحة بعد. ينشئها من له صلاحية ضبطها.')}</p>
                </div>
            )}
        </AdminLayout>
    );
}

const STATUS: Record<Saving, [string, string]> = {
    saved: ['تم الحفظ', 'text-[#62666d]'],
    waiting: ['جارٍ الحفظ…', 'text-[#62666d]'],
    saving: ['جارٍ الحفظ…', 'text-[#62666d]'],
    invalid: ['لم يُحفظ: صحّح الحقل المشار إليه', 'text-[#b91c1c]'],
    offline: ['لا اتصال. نعيد الحفظ تلقائيًا', 'text-[#92400e]'],
    conflict: ['الحفظ متوقف', 'text-[#b91c1c]'],
    ended: ['لم يُحفظ. حدّث الصفحة وسجّل الدخول', 'text-[#b91c1c]'],
};
const HEAD = 'head';
const ICONS = { phone: Smartphone, tablet: Tablet, desktop: Monitor } as const;

function Workspace({ page, empty: firstEmpty, mayConfigure, choices, categories }: Omit<Props, 'page'> & { page: SavedPage }) {
    const t = useTranslate();
    const draft = useDraft(page, firstEmpty, t('في الصفحة تعديل لم يُحفظ. إن خرجت الآن ضاع. أتخرج؟'));
    const { doc, commit, errors } = draft;
    const [tab, setTab] = useState('blocks');
    /** ضغطاتُ كلّ عنصر، تُرى على المعاينة وتبويبُ «الأرقام» مفتوح */
    const [presses, setPresses] = useState<Record<string, number>>({});
    const [selected, setSelected] = useState<string | null>(null);
    const [device, setDevice] = useState('phone');
    /** `after`: موضعُ الإضافة، وnull آخرُ الصفحة */
    const [adding, setAdding] = useState<{ after: string | null } | null>(null);
    const [testing, setTesting] = useState(false);
    const { locale } = usePage<{ locale: string }>().props;
    const { meta } = draft;
    const [ask, confirm] = useConfirm();
    /** نافذةُ الرابط: `just` بعد نشرٍ وقع الآن */
    const [sharing, setSharing] = useState<{ just: boolean } | null>(null);
    const [older, setOlder] = useState(false);
    const [busy, setBusy] = useState(false);
    /** لماذا لم يُنشر */
    const [refused, setRefused] = useState<{ what: string; why: string } | null>(null);
    const three = useWide('(min-width: 1280px)');
    const beside = useWide('(min-width: 768px)');

    const block = doc.blocks.find((b) => b.id === selected) ?? null;
    const order = useMemo(() => doc.blocks.map((b) => b.id), [doc.blocks]);
    const full = doc.blocks.length >= choices.limits.blocks;
    const faulty = [...new Set(Object.keys(errors).flatMap((k) => /^blocks\.([a-z0-9]+)\./.exec(k)?.[1] ?? []))];
    const under = (prefix: string) => (field: string) => {
        const key = Object.keys(errors).find((k) => k === prefix + field || k.startsWith(`${prefix}${field}.`));

        return key ? errors[key] : undefined;
    };
    const part = (name: 'header' | 'look' | 'page') => (data: Data, key?: string) => commit((d) => ({ ...d, [name]: { ...d[name], ...data } }), key ? `${name}.${key}` : '');
    const pick = (id: string) => {
        setSelected(id);
        setTab('blocks');
    };
    const add = (type: string, after: string | null) => {
        const id = newId();
        commit((d) => insert(d, { id, type, hidden: false, data: structuredClone(choices.defaults[type]) }, after));
        setAdding(null);
        // فاصلٌ أُضيف بضغطةٍ لا يسرق العنصرَ الذي بين يديك
        if (type !== 'divider' || after === null) pick(id);
    };
    const tool = (what: Tool, id: string) => {
        const i = at(doc, id);

        if (what === 'add') setAdding({ after: id });
        if (what === 'divider') add('divider', id);
        if (what === 'up' || what === 'down') commit((d) => moveTo(d, id, i + (what === 'up' ? -1 : 1)));
        if (what === 'copy') {
            const twin = newId();
            commit((d) => insert(d, { ...structuredClone(d.blocks[at(d, id)]), id: twin }, id));
            pick(twin);
        }
        if (what === 'hide') commit((d) => change(d, id, { hidden: !d.blocks[at(d, id)].hidden }));
        if (what === 'remove') {
            const gone = doc.blocks[i];
            commit((d) => without(d, id));
            setSelected(null);
            // يعيد هذا العنصرَ بعينه، ولو كُتب شيءٌ بعد حذفه
            toast(t('حُذف «:name»', { name: t(BLOCK[doc.blocks[i].type].name) }), { action: { label: t('تراجع'), onClick: () => commit((d) => (at(d, id) >= 0 ? d : { ...d, blocks: [...d.blocks.slice(0, i), gone, ...d.blocks.slice(i)] })) } });
        }
    };
    const act = async (name: string, body: object, failed: string): Promise<SavedPage | null> => {
        // انقطع قبل الجواب: قد يكون الخادمُ فعلها. والطلبان آمنان إن أُعيدا، فيُعاد مرّةً ثمّ يُقال «لا نعرف» لا «لم يحدث»
        for (let i = 0; i < 2; i++) {
            const r = await send('POST', name, body).catch(() => null);
            const json = await r?.json().catch(() => null);

            if (r?.ok && json?.page) {
                draft.learn(json.page);

                return json.page;
            }
            if (r && r.status < 500 && !r.ok) {
                // حفظ غيرُه بين حفظي ونشري: كما لو حفظتُ بعده، ويُعرض جمعُ العملين
                if (r.status === 409 && json?.page) draft.clash(json.page);
                setRefused({ what: failed, why: r.status === 409 && json?.page ? WHY.conflict! : [401, 419].includes(r.status) ? 'انتهت الجلسة. حدّث الصفحة وسجّل الدخول ثم أعد المحاولة.' : 'رفض الخادم الطلب. حدّث الصفحة ثم أعد المحاولة.' });

                return null;
            }
        }
        setRefused({ what: 'لم يصل جواب الخادم.', why: 'قد يكون طلبك نُفّذ وقد لا يكون. حدّث الصفحة لترى حالها.' });

        return null;
    };
    const publish = async () => {
        setBusy(true);
        setRefused(null);
        const state = await draft.settle();

        if (state !== 'saved') setRefused({ what: 'لم تُنشر.', why: WHY[state] ?? 'لم يكتمل حفظ آخر تعديلاتك. انتظر لحظة ثم انشر.' });
        else if (await act('admin.bio.publish', { revision: draft.at() }, 'لم تُنشر.')) setSharing({ just: true });
        setBusy(false);
    };
    const pause = async (paused: boolean) => {
        if (paused && !(await ask({ message: 'إيقاف الصفحة؟ لن يفتح رابطها لزبائنك حتى تعيد تشغيلها. لا يُحذف منها شيء.', action: 'أوقف الصفحة' }))) return;
        setRefused(null);
        if (await act('admin.bio.pause', { paused }, paused ? 'لم تتوقف الصفحة.' : 'لم تعد الصفحة إلى العمل.')) toast.success(t(paused ? 'أُوقفت الصفحة.' : 'عادت الصفحة إلى العمل.'));
    };
    const restore = (old: Doc, number: number) => {
        commit(() => old);
        setSelected(null);
        setOlder(false);
        toast(t('النسخة :n في مسودتك الآن. راجعها ثم انشر.', { n: number }), { duration: 10000 });
    };
    const rejoin = () => {
        const kept = draft.rejoin();
        const name = (k: string) => t(k === 'header' ? 'الملف التعريفي' : k === 'look' ? 'المظهر' : k === 'page' ? 'الصفحة' : k === 'order' ? 'ترتيب العناصر' : (BLOCK[doc.blocks.find((b) => b.id === k)?.type ?? '']?.name ?? k));

        if (kept.length) toast.warning(t('بقي ما كتبه غيرك في: :names. راجعه وأعد تعديلك إن أردت.', { names: kept.map(name).join(t('، ')) }), { duration: 12000 });
        else toast.success(t('اجتمع تعديلك مع تعديل غيرك.'));
    };

    const settings =
        selected === HEAD ? <HeaderFields data={doc.header} error={under('header.')} set={part('header')} />
        : block ? <BlockFields key={block.id} block={block} choices={choices} categories={categories} error={under(`blocks.${block.id}.data.`)} set={(data, key) => commit((d) => changeData(d, block.id, data), key ? `${block.id}.${key}` : '')} />
        : null;
    const title = selected === HEAD ? t('الملف التعريفي') : block ? t(BLOCK[block.type].name) : '';
    const inside = !three && tab === 'blocks' && settings;
    const [says, tone] = STATUS[draft.saving];
    const Mark = draft.saving === 'saved' ? Check : draft.saving === 'saving' || draft.saving === 'waiting' ? Loader2 : draft.saving === 'offline' ? CloudOff : TriangleAlert;

    const preview = (
        <section aria-label={t('معاينة الصفحة')} className={cn('relative min-w-0 bg-[#f7f8f9]', beside ? 'flex flex-1 flex-col gap-3 p-4' : 'h-[40%] shrink-0 px-4 pt-3')}>
            <div className="min-h-0 flex-1 max-md:h-full">
                <Preview html={draft.html} device={beside ? device : 'phone'} selected={selected} order={order} onPick={pick} onTool={mayConfigure && beside ? tool : undefined} presses={tab === 'numbers' ? presses : undefined} />
            </div>
            {beside && (
                <div role="group" aria-label={t('مقاس المعاينة')} className="mx-auto flex shrink-0 gap-0.5 rounded-[14px] bg-white p-1 shadow-[0_0_0_1px_#e8e8e8,0_4px_14px_rgba(0,0,0,0.06)]">
                    {DEVICES.map(([key, name]) => {
                        const Icon = ICONS[key as keyof typeof ICONS];

                        return <button key={key} type="button" aria-pressed={key === device} onClick={() => setDevice(key)} className={cn('flex h-10 items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-semibold text-[#111] touch:h-11', key === device && 'bg-[#ececea]')}><Icon aria-hidden className="size-4" />{t(name)}</button>;
                    })}
                </div>
            )}
        </section>
    );
    const tools = (
        <section aria-label={t('أدوات الصفحة')} className={cn('flex min-h-0 flex-col bg-white', beside ? 'w-[300px] shrink-0 border-e border-[#e8e8e8]' : 'flex-1 rounded-t-[20px] shadow-[0_-6px_22px_rgba(0,0,0,0.08)]')}>
            <Tabs className="shrink-0 px-2 [&>button]:flex-1 [&>button]:px-2" current={tab} onChange={setTab} tabs={[{ key: 'blocks', label: 'العناصر', alert: faulty.length > 0 }, { key: 'look', label: 'المظهر' }, { key: 'page', label: 'الصفحة', alert: Object.keys(errors).some((k) => k.startsWith('page.')) }, { key: 'numbers', label: 'الأرقام' }]} />
            {/* من له القسمُ بلا «ضبط صفحة الروابط» يقرأ ولا يكتب */}
            <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain">
                {!mayConfigure && tab !== 'numbers' && <p className="mx-4 mt-3 rounded-[10px] bg-[#fffbeb] px-3 py-2 text-[13px] text-[#92400e]">{t('للاطلاع فقط. التعديل يحتاج صلاحية «ضبط صفحة الروابط ونشرها».')}</p>}
                {tab === 'numbers' && <Numbers onPresses={setPresses} />}
                {tab === 'blocks' && (inside ? (
                    <div className="space-y-3.5 p-4">
                        <div className="flex items-center gap-1">
                            <Button type="button" variant="ghost" size="icon-sm" aria-label={t('ارجع إلى العناصر')} onClick={() => setSelected(null)}><ArrowRight className="ltr:rotate-180" /></Button>
                            <h2 className="text-[15px] font-bold text-[#111]">{title}</h2>
                        </div>
                        <fieldset disabled={!mayConfigure} className="min-w-0 space-y-3.5">
                        {block && <InlineTools id={block.id} hidden={block.hidden} first={at(doc, block.id) === 0} last={at(doc, block.id) === order.length - 1} full={full} onTool={tool} />}
                        {settings}
                        </fieldset>
                    </div>
                ) : (
                    <>
                        <BlockList blocks={doc.blocks} selected={selected} empty={draft.empty} faulty={faulty} full={full} readOnly={!mayConfigure} onSelect={pick} onTool={tool} onMove={(id, to) => commit((d) => moveTo(d, id, to))} />
                        <div className="px-3.5 pb-4">
                            <button type="button" disabled={full || !mayConfigure} onClick={() => setAdding({ after: null })} className="flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-[#a9a9a5] text-[14px] font-semibold text-[#111] hover:bg-[#fafafa] disabled:opacity-50"><Plus aria-hidden className="size-4" />{t('إضافة عنصر')}</button>
                            {full && <p className="mt-1.5 text-[12px] text-[#62666d]">{t('وصلت إلى الحد: 40 عنصرًا.')}</p>}
                        </div>
                    </>
                ))}
                <fieldset disabled={!mayConfigure} className="min-w-0">
                {tab === 'look' && <LookPanel look={doc.look} header={doc.header} choices={choices} setLook={part('look')} setHeader={part('header')} />}
                {tab === 'page' && <PagePanel data={doc.page} handle={meta.handle} choices={choices} error={under('page.')} set={part('page')} onHandle={(p) => { draft.learn(p); void draft.redraw(); toast.success(t('تغيّر رابط صفحتك.')); }} />}
                </fieldset>
                {tab === 'page' && (
                    <div className="space-y-3 border-t border-[#e8e8e8] p-4">
                        <p className="text-[15px] font-bold text-[#111]">{t('النشر')}</p>
                        <p className="text-[13px] text-[#62666d]">{!meta.published_at ? t('لم تُنشر الصفحة بعد. لا يفتح رابطها للزبائن.') : meta.paused ? t('الصفحة موقوفة. لا يفتح رابطها للزبائن.') : t('آخر نشر: :when', { when: when(meta.published_at, locale) })}</p>
                        <div className="grid gap-2">
                            <Button type="button" variant="outline" onClick={() => setSharing({ just: false })}><QrCode />{t('الرابط وQR')}</Button>
                            <Button type="button" variant="outline" onClick={() => setOlder(true)}><History />{t('النسخ السابقة')}</Button>
                            {mayConfigure && meta.published_at && <Button type="button" variant={meta.paused ? 'primary' : 'outline'} onClick={() => void pause(!meta.paused)}>{t(meta.paused ? 'أعد تشغيل الصفحة' : 'أوقف الصفحة مؤقتًا')}</Button>}
                        </div>
                    </div>
                )}
            </div>
        </section>
    );

    return (
        <div className="-m-4 flex h-[calc(100dvh-64px-var(--kb,0px))] min-h-[420px] flex-col overflow-hidden bg-[#f7f8f9] lg:-m-6">
            {confirm}
            <header className="flex shrink-0 flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-[#e8e8e8] bg-white px-4 py-2">
                <h1 className="text-[16px] font-bold text-[#111]">{t('صفحة الروابط')}</h1>
                <Standing page={meta} pending={draft.saving !== 'saved'} />
                <p role="status" className={cn('me-auto flex items-center gap-1 text-[13px]', tone)}><Mark aria-hidden className={cn('size-3.5', Mark === Loader2 && 'animate-spin')} />{t(says)}</p>
                <Button type="button" variant="ghost" size="icon" aria-label={t('تراجع')} title={t('تراجع')} disabled={!draft.canUndo || !mayConfigure} onClick={draft.undo}><Undo2 className="rtl:-scale-x-100" /></Button>
                <Button type="button" variant="outline" size={beside ? 'md' : 'icon'} aria-label={t('جرّب الشاشات')} title={t('جرّب الشاشات')} onClick={() => void draft.save().then(() => setTesting(true))}>{beside ? t('جرّب الشاشات') : <MonitorSmartphone />}</Button>
                {beside && <Button type="button" variant="outline" onClick={() => setSharing({ just: false })}><QrCode />{t('الرابط وQR')}</Button>}
                {mayConfigure && <Button type="button" loading={busy} onClick={() => void publish()}>{t(meta.published_at && meta.changed ? 'انشر التعديلات' : 'نشر')}</Button>}
            </header>
            {refused && (
                <div role="alert" className="flex shrink-0 items-center gap-2 border-b border-[#fecaca] bg-[#fef2f2] px-4 py-2.5 text-[13px] text-[#991b1b]">
                    <TriangleAlert aria-hidden className="size-4 shrink-0" />
                    <p className="min-w-0 flex-1"><b className="font-semibold">{t(refused.what)}</b> {t(refused.why)}</p>
                    {draft.saving === 'invalid' && faulty[0] && <Button type="button" size="sm" variant="outline" onClick={() => { pick(faulty[0]); setRefused(null); }}>{t('اذهب إلى الحقل')}</Button>}
                    <Button type="button" size="sm" variant="ghost" onClick={() => setRefused(null)}>{t('إغلاق')}</Button>
                </div>
            )}
            {draft.theirs && (
                <div role="alert" className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[#fecaca] bg-[#fef2f2] px-4 py-2.5 text-[13px] text-[#991b1b]">
                    <p className="min-w-0 flex-1">{t('حفظ شخص آخر الصفحة بعد أن فتحتها. توقف الحفظ، وتعديلك ما زال هنا ولم يُمسح عمل أحد.')}</p>
                    <Button type="button" size="sm" onClick={rejoin}>{t('اجمع تعديلي مع تعديله')}</Button>
                </div>
            )}
            <div className={cn('flex min-h-0 flex-1', !beside && 'flex-col')}>
                {/* على الجوال المعاينةُ أعلى، وهي أوّلًا في القراءة أيضًا */}
                {beside ? <>{tools}{preview}</> : <>{preview}{tools}</>}
                {three && settings && tab === 'blocks' && (
                    <aside aria-label={t('إعدادات العنصر')} className="flex w-[304px] shrink-0 flex-col border-s border-[#e8e8e8] bg-white">
                        <h2 className="shrink-0 border-b border-[#e8e8e8] px-4 py-3 text-[15px] font-bold text-[#111]">{title}</h2>
                        <fieldset disabled={!mayConfigure} className="min-h-0 min-w-0 flex-1 space-y-3.5 overflow-y-auto p-4">{settings}</fieldset>
                    </aside>
                )}
            </div>

            <ShareDialog page={sharing ? meta : null} just={sharing?.just ?? false} onClose={() => setSharing(null)} onResume={mayConfigure ? () => void pause(false) : undefined} />
            <VersionsDialog open={older} locale={locale} readOnly={!mayConfigure} onClose={() => setOlder(false)} onRestore={restore} />
            <AddBlock open={adding !== null} onClose={() => setAdding(null)} onAdd={(type) => add(type, adding?.after ?? null)} />
            <Dialog open={testing} onOpenChange={setTesting}>
                <DialogContent tabIndex={-1} onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }} className="inset-0 start-0 top-0 flex h-dvh max-h-none max-w-none translate-x-0 translate-y-0 flex-col rounded-none border-0 bg-[#ececea] rtl:translate-x-0">
                    <DialogHeader className="shrink-0">
                        <DialogTitle>{t('صفحتك على كل الشاشات')}</DialogTitle>
                        <DialogDescription>{t('مرّر داخل كل شاشة لترى الصفحة كما يراها زبونك.')}</DialogDescription>
                    </DialogHeader>
                    <Screens revision={draft.revision} onClose={() => setTesting(false)} />
                </DialogContent>
            </Dialog>
        </div>
    );
}

/** ما يراه الزبونُ الآن قياسًا إلى ما على الشاشة */
function Standing({ page, pending }: { page: SavedPage; pending: boolean }) {
    const t = useTranslate();
    const [says, look] = !page.published_at ? ['مسودة', 'bg-[#fffbeb] text-[#92400e]'] : page.paused ? ['موقوفة', 'bg-[#f2f2f0] text-[#4b4b4b]'] : page.changed || pending ? ['تعديلات لم تُنشر', 'bg-[#fffbeb] text-[#92400e]'] : ['منشورة', 'bg-[#ecfdf5] text-[#047857]'];

    return <span data-testid="standing" className={cn('whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-semibold', look)}>{t(says)}</span>;
}

/** على ما دون ثلاثة أعمدة تحلّ الإعداداتُ محلَّ القائمة، فأدواتُ العنصر معها */
function InlineTools({ id, hidden, first, last, full, onTool }: { id: string; hidden: boolean; first: boolean; last: boolean; full: boolean; onTool: (tool: Tool, id: string) => void }) {
    const t = useTranslate();
    const go = (tool: Tool, label: string, off = false) => <Button key={tool} type="button" variant="outline" size="sm" disabled={off} onClick={() => onTool(tool, id)}>{t(label)}</Button>;

    return <div role="group" aria-label={t('أدوات العنصر')} className="flex flex-wrap gap-1.5">{[go('up', 'ارفع', first), go('down', 'أنزل', last), go('add', 'أضف بعده', full), go('divider', 'فاصل بعده', full), go('copy', 'كرّر', full), go('hide', hidden ? 'أظهر' : 'أخفِ'), go('remove', 'احذف')]}</div>;
}

function AddBlock({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (type: string) => void }) {
    const t = useTranslate();
    const [q, setQ] = useState('');
    const groups = GROUPS.map(([name, types]) => [name, types.filter((k) => matches(q, t(BLOCK[k].name), t(BLOCK[k].hint)))] as const).filter(([, types]) => types.length);

    return (
        <Dialog open={open} onOpenChange={(on) => { if (!on) { onClose(); setQ(''); } }}>
            <DialogContent className="max-w-[calc(100vw-1.5rem)] sm:max-w-[760px]">
                <DialogHeader>
                    <DialogTitle>{t('إضافة عنصر')}</DialogTitle>
                    <DialogDescription>{t('اختر عنصرًا ليظهر في صفحتك مباشرة.')}</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 px-5 pb-5">
                    <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('ابحث في العناصر')} placeholder={t('ابحث في العناصر')} />
                    {!groups.length && <p className="text-[13px] text-[#62666d]">{t('لا عنصر بهذا الاسم.')}</p>}
                    {groups.map(([name, types]) => (
                        <div key={name} className="space-y-2">
                            <p className="text-[13px] text-[#62666d]">{t(name)}</p>
                            <div className="grid gap-2 sm:grid-cols-3">
                                {types.map((k) => {
                                    const Icon = BLOCK[k].icon;

                                    return (
                                        <button key={k} type="button" onClick={() => { onAdd(k); setQ(''); }} className="flex min-h-14 items-center gap-3 rounded-[12px] border border-[#e8e8e8] bg-white p-2.5 text-start hover:bg-[#fafafa]">
                                            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[9px] bg-[#f2f2f0]"><Icon className="size-[18px]" /></span>
                                            <span className="min-w-0"><b className="block text-[14px] font-semibold text-[#111]">{t(BLOCK[k].name)}</b><span className="block text-[12px] text-[#62666d]">{t(BLOCK[k].hint)}</span></span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            </DialogContent>
        </Dialog>
    );
}
