import { useEffect, useMemo, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { ArrowRight, Check, CloudOff, Copy, Eye, EyeOff, History, LayoutTemplate, Loader2, Maximize2, Minimize2, Monitor, MonitorSmartphone, Plus, QrCode, Smartphone, Tablet, Trash2, TriangleAlert, Undo2, UserRound, X } from 'lucide-react';
import { toast } from 'sonner';

import AdminLayout from '@/Layouts/AdminLayout';
import { useConfirm } from '@/Components/ConfirmDialog';
import PageHeader from '@/Components/PageHeader';
import Tabs from '@/Components/Tabs';
import Toggle from '@/Components/Toggle';
import { Button } from '@/Components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { useTranslate } from '@/lib/i18n';
import { matches } from '@/lib/search';
import { cn } from '@/lib/utils';
import BlockFields from './partials/BlockFields';
import BlockList, { type Tool } from './partials/BlockList';
import { Lang, useWide } from './partials/controls';
import Gallery, { BLANK, forgetTemplates, type Template } from './partials/Gallery';
import { Drop, Pictures, UsageLine } from './partials/ImageDrop';
import { inspect, upload, type Usage } from './partials/pictures';
import { apply, arrange, type Place, PLACE_NAMES, type Placed, taken } from './partials/placing';
import { at, type Block, change, changeData, type Choices, type Data, type Doc, insert, moveTo, newId, type SavedPage, timing, without } from './partials/document';
import { BLOCK, GROUPS, PART_NAME } from './partials/meta';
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
    images?: Usage;
}

export default function BioEditor(props: Props) {
    const t = useTranslate();
    const { mayConfigure, choices } = props;
    const { page, empty } = props.page ? latest(props.page, props.empty) : props;

    return (
        <AdminLayout title={t('صفحتي')}>
            {page ? (
                <Workspace {...props} page={page} empty={empty} />
            ) : mayConfigure ? (
                <Start kinds={props.kinds} suggested={props.suggested ?? ''} choices={choices} />
            ) : (
                <div className="mx-auto max-w-[520px]">
                    <PageHeader title={t('صفحتي')} subtitle={t('صفحة واحدة لمحلك تضع رابطها في بايو إنستغرام.')} />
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

function Workspace({ page, empty: firstEmpty, mayConfigure, choices, categories, images, kinds }: Omit<Props, 'page'> & { page: SavedPage }) {
    const t = useTranslate();
    const draft = useDraft(page, firstEmpty, t('في الصفحة تعديل لم يُحفظ. إن خرجت الآن ضاع. أتخرج؟'));
    const { doc, commit, errors } = draft;
    const [tab, setTab] = useState('blocks');
    const [selected, setSelected] = useState<string | null>(null);
    const [device, setDevice] = useState('phone');
    /** `after`: موضعُ الإضافة، وnull آخرُ الصفحة */
    const [adding, setAdding] = useState<{ after: string | null } | null>(null);
    const [part, setPart] = useState<string | null>(null);
    const [usage, setUsage] = useState<Usage | null>(images ?? null);
    const [speaking, setSpeaking] = useState<'ar' | 'en'>('ar');
    /** عرضٌ هادئ: المعاينةُ وحدَها */
    const [focus, setFocus] = useState(false);
    const [designing, setDesigning] = useState(false);
    const [filter, setFilter] = useState('');
    /** صورٌ وُضعت معًا: من أين بدأنا، وأين وضعنا كلًّا، ليُبدَّل مكانُها */
    const [placed, setPlaced] = useState<{ base: Doc; id: string; pictures: Placed[] } | null>(null);
    const [placing, setPlacing] = useState(false);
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
    const section = (name: 'header' | 'look' | 'page') => (data: Data, key?: string) => commit((d) => ({ ...d, [name]: { ...d[name], ...data } }), key ? `${name}.${key}` : '');
    const pick = (id: string, at_?: string) => {
        setSelected(id);
        setPart(id === HEAD ? (at_ ?? null) : null);
        setTab('blocks');
    };
    const two = !!doc.page.both;
    useEffect(() => {
        if (!two && speaking === 'en') setSpeaking('ar');
    }, [two]);
    const speak = (lang: 'ar' | 'en') => {
        setSpeaking(lang);
        void draft.speak(lang);
    };
    const place = async (files: File[]) => {
        setPlacing(true);
        setRefused(null);
        const made: { path: string; facts: Placed['facts'] }[] = [];
        let failed = '';
        const facts = await Promise.all(files.slice(0, 8).map((f) => inspect(f).catch(() => null)));
        const wanted = arrange(facts);
        for (const [i, file] of files.slice(0, 8).entries()) {
            try {
                const up = await upload(file, wanted[i] === 'logo' ? 'logo' : wanted[i] === 'cover' ? 'cover' : 'photo');
                setUsage(up.usage);
                made.push({ path: up.path, facts: up.facts ?? facts[i] });
            } catch (e) {
                failed = (e as Error).message;
            }
        }
        setPlacing(false);
        if (failed) toast.error(t(failed));
        if (!made.length) return;
        const pictures = made.map((m, i) => ({ ...m, place: arrange(made.map((x) => x.facts))[i] }));
        const next = { base: draft.current(), id: newId(), pictures };
        setPlaced(next);
        commit((d) => apply(d, next.pictures, next.id));
    };
    const replace = (i: number, where: Place) => {
        if (!placed) return;
        const pictures = placed.pictures.map((p, j) => (j === i ? { ...p, place: where } : p));
        setPlaced({ ...placed, pictures });
        commit(() => apply(placed.base, pictures, placed.id));
    };
    // ما اختير في شاشة البداية يوضع حين يُفتح المحرّر
    const started = useRef(false);
    useEffect(() => {
        if (started.current) return;
        started.current = true;
        const files = taken();
        if (files.length) void place(files);
    }, []);
    const design = async (template: Template | null, whole: boolean) => {
        if (!template) return;
        if (whole && !(await ask({ message: 'تطبيق التصميم كله يستبدل عناصر صفحتك بعناصره. اسمك وشعارك يبقيان، ويمكنك التراجع. أتطبقه؟', action: 'طبّق التصميم كله' }))) return;
        const { look, header, blocks } = template.draft;
        commit((d) => ({ ...d, look, header: { ...d.header, shape: header.shape, avatar: header.avatar }, ...(whole ? { blocks } : {}) }));
        setSelected(null);
        setDesigning(false);
        toast(t(whole ? 'طُبّق التصميم كله على مسودتك.' : 'طُبّق الشكل، ومحتواك كما هو.'), { action: { label: t('تراجع'), onClick: () => draft.undo() } });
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

    const setBlock = (id: string, to: Partial<Block>) => commit((d) => change(d, id, to), `${id}.time`);
    const settings =
        selected === HEAD ? <HeaderFields data={doc.header} choices={choices} part={part} error={under('header.')} set={section('header')} onShape={() => { setSelected(null); setTab('look'); }} />
        : block ? (
            <>
                <BlockFields key={block.id} block={block} choices={choices} categories={categories} error={under(`blocks.${block.id}.data.`)} set={(data, key) => commit((d) => changeData(d, block.id, data), key ? `${block.id}.${key}` : '')} />
                <Schedule block={block} error={errors[`blocks.${block.id}.until`]} set={(to) => setBlock(block.id, to)} />
            </>
        )
        : null;
    const title = selected === HEAD ? t('الملف التعريفي') : block ? t(BLOCK[block.type].name) : '';
    const hint = selected === HEAD ? t('صورتك واسمك ونبذتك') : block ? t(BLOCK[block.type].hint) : '';
    const Sign = selected === HEAD ? UserRound : block ? BLOCK[block.type].icon : null;
    const inside = beside && !three && tab === 'blocks' && settings;
    const panelHead = Sign && (
        <div className="flex shrink-0 items-center gap-2 border-b border-[#e8e8e8] px-3 py-2">
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[#f2f2f0]"><Sign className="size-[18px]" /></span>
            <div className="min-w-0 flex-1">
                <h2 className="truncate text-[15px] font-bold leading-tight text-[#111]">{title}</h2>
                <p className="truncate text-[12px] text-[#62666d]">{hint}</p>
            </div>
            {block && mayConfigure && (
                <>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={t('كرّر هذا العنصر')} title={t('كرّر')} disabled={full} onClick={() => tool('copy', block.id)}><Copy /></Button>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={t(block.hidden ? 'أظهر هذا العنصر' : 'أخفِ هذا العنصر')} title={t(block.hidden ? 'أظهر' : 'أخفِ')} onClick={() => tool('hide', block.id)}>{block.hidden ? <Eye /> : <EyeOff />}</Button>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={t('احذف هذا العنصر')} title={t('احذف')} onClick={() => tool('remove', block.id)}><Trash2 /></Button>
                </>
            )}
            <Button type="button" variant="ghost" size="icon-sm" aria-label={t('أغلق الإعدادات')} title={t('إغلاق')} onClick={() => setSelected(null)}><X /></Button>
        </div>
    );
    const [says, tone] = STATUS[draft.saving];
    const Mark = draft.saving === 'saved' ? Check : draft.saving === 'saving' || draft.saving === 'waiting' ? Loader2 : draft.saving === 'offline' ? CloudOff : TriangleAlert;

    const preview = (
        <section aria-label={t('معاينة الصفحة')} className={cn('relative min-w-0 bg-[#f7f8f9]', beside ? 'flex flex-1 flex-col gap-2 p-3' : 'h-[44%] shrink-0 px-4 pt-2')}>
            {beside && <p className="shrink-0 text-center text-[12px] text-[#62666d]">{t('اضغط أي شيء في الصفحة لتعدله. الأزرار تعمل في الصفحة المنشورة.')}</p>}
            <div className="min-h-0 flex-1 max-md:h-full">
                <Preview html={draft.html} device={beside ? device : 'phone'} selected={selected} order={order} onPick={pick} onTool={mayConfigure && beside ? tool : undefined} name={block ? title : selected === HEAD ? (part ? t(PART_NAME[part]) : title) : undefined} part={part} />
            </div>
            {beside && (
                <div className="mx-auto flex shrink-0 gap-2">
                    <div role="group" aria-label={t('مقاس المعاينة')} className="flex gap-0.5 rounded-[14px] bg-white p-1 shadow-[0_0_0_1px_#e8e8e8,0_4px_14px_rgba(0,0,0,0.06)]">
                        {DEVICES.map(([key, name]) => {
                            const Icon = ICONS[key as keyof typeof ICONS];

                            return <button key={key} type="button" aria-pressed={key === device} onClick={() => setDevice(key)} className={cn('flex h-10 items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-semibold text-[#111] touch:h-11', key === device && 'bg-[#ececea]')}><Icon aria-hidden className="size-4" />{t(name)}</button>;
                        })}
                    </div>
                    <button type="button" aria-pressed={focus} aria-label={t(focus ? 'أظهر الأدوات' : 'عرض هادئ')} title={t(focus ? 'أظهر الأدوات' : 'عرض هادئ')} onClick={() => setFocus(!focus)} className="grid size-12 place-items-center rounded-[14px] bg-white text-[#111] shadow-[0_0_0_1px_#e8e8e8,0_4px_14px_rgba(0,0,0,0.06)]">{focus ? <Minimize2 aria-hidden className="size-4" /> : <Maximize2 aria-hidden className="size-4" />}</button>
                </div>
            )}
        </section>
    );
    const tools = (
        <section aria-label={t('أدوات الصفحة')} className={cn('flex min-h-0 flex-col bg-white', beside ? 'w-[300px] shrink-0 border-e border-[#e8e8e8]' : 'flex-1 rounded-t-[20px] shadow-[0_-6px_22px_rgba(0,0,0,0.08)]')}>
            <Tabs className="shrink-0 px-2 [&>button]:flex-1" current={tab} onChange={setTab} tabs={[{ key: 'blocks', label: 'العناصر', alert: faulty.length > 0 }, { key: 'look', label: 'المظهر' }, { key: 'page', label: 'الصفحة', alert: Object.keys(errors).some((k) => k.startsWith('page.')) }]} />
            {/* من له القسمُ بلا «ضبط صفحة الروابط» يقرأ ولا يكتب */}
            <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain">
                {!mayConfigure && <p className="mx-4 mt-3 rounded-[10px] bg-[#fffbeb] px-3 py-2 text-[13px] text-[#92400e]">{t('للاطلاع فقط. التعديل يحتاج صلاحية «ضبط صفحتي ونشرها».')}</p>}
                {tab === 'blocks' && (inside ? (
                    <div>
                        <button type="button" onClick={() => setSelected(null)} className="flex min-h-11 items-center gap-1 px-4 text-[13px] font-semibold text-[#111]"><ArrowRight aria-hidden className="size-4 ltr:rotate-180" />{t('ارجع إلى العناصر')}</button>
                        {panelHead}
                        <fieldset disabled={!mayConfigure} className="min-w-0 space-y-3.5 p-4">
                            {block && <InlineTools id={block.id} hidden={block.hidden} first={at(doc, block.id) === 0} last={at(doc, block.id) === order.length - 1} full={full} onTool={tool} />}
                            {settings}
                        </fieldset>
                    </div>
                ) : (
                    <>
                        <BlockList blocks={doc.blocks} selected={selected} empty={draft.empty} faulty={faulty} full={full} readOnly={!mayConfigure} onSelect={(id) => pick(id)} part={part} onPart={(k) => pick(HEAD, k)} onTool={tool} onMove={(id, to) => commit((d) => moveTo(d, id, to))} />
                        <div className="px-3.5 pb-4">
                            <button type="button" disabled={full || !mayConfigure} onClick={() => setAdding({ after: null })} className="flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-[#a9a9a5] text-[14px] font-semibold text-[#111] hover:bg-[#fafafa] disabled:opacity-50"><Plus aria-hidden className="size-4" />{t('إضافة عنصر')}</button>
                            {full && <p className="mt-1.5 text-[12px] text-[#62666d]">{t('وصلت إلى الحد: 40 عنصرًا.')}</p>}
                        </div>
                        <div className="border-t border-[#efefee] px-3.5 py-3">
                            <p className="px-2.5 pb-1 text-[13px] text-[#62666d]">{t('التذييل')}</p>
                            <div className="px-2.5"><Toggle label="«صُنعت بأبعاد»" on={doc.page.badge} disabled={!mayConfigure} onChange={(badge) => commit((d) => ({ ...d, page: { ...d.page, badge } }))} /></div>
                        </div>
                        {mayConfigure && (
                            <div className="space-y-2 border-t border-[#efefee] px-3.5 py-3">
                                <Drop many busy={placing} label="ضع صورك هنا" onFiles={(f) => void place(f)} />
                                {placed && (
                                    <div role="group" aria-label={t('أين وضعنا صورك')} className="space-y-1.5 rounded-[10px] bg-[#f7f8f9] p-2.5">
                                        <p className="text-[13px] font-semibold text-[#111]">{t('وضعناها لك. بدّل المكان إن شئت.')}</p>
                                        {placed.pictures.map((p, i) => (
                                            <div key={p.path} className="flex items-center gap-2">
                                                <img src={choices.storage + p.path} alt="" className="size-10 shrink-0 rounded-[8px] bg-white object-cover" />
                                                <select aria-label={t('مكان الصورة :n', { n: i + 1 })} value={p.place} onChange={(e) => replace(i, e.target.value as Place)} className="h-10 min-w-0 flex-1 rounded-[10px] border border-[#e8e8e8] bg-white px-2 text-[13px] touch:h-11">
                                                    {Object.entries(PLACE_NAMES).map(([k, name]) => <option key={k} value={k}>{t(name)}</option>)}
                                                </select>
                                            </div>
                                        ))}
                                        <Button type="button" size="sm" variant="ghost" onClick={() => setPlaced(null)}>{t('تم')}</Button>
                                    </div>
                                )}
                                <UsageLine usage={usage} />
                            </div>
                        )}
                    </>
                ))}
                <fieldset disabled={!mayConfigure} className="min-w-0">
                {tab === 'look' && <LookPanel look={doc.look} header={doc.header} choices={choices} setLook={section('look')} setHeader={section('header')} />}
                {tab === 'page' && <PagePanel data={doc.page} handle={meta.handle} choices={choices} error={under('page.')} set={section('page')} onHandle={(p) => { draft.learn(p); void draft.redraw(); toast.success(t('تغيّر رابط صفحتك.')); }} />}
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
        <Pictures.Provider value={{ storage: choices.storage, usage, setUsage }}>
        <Lang.Provider value={two ? speaking : 'ar'}>
        <div className="-m-4 flex h-[calc(100dvh-64px-var(--kb,0px))] min-h-[420px] flex-col overflow-hidden bg-[#f7f8f9] lg:-m-6">
            {confirm}
            <header className="flex shrink-0 flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-[#e8e8e8] bg-white px-4 py-2">
                <h1 className="text-[16px] font-bold text-[#111]">{t('صفحتي')}</h1>
                <Standing page={meta} pending={draft.saving !== 'saved'} />
                <p role="status" className={cn('me-auto flex items-center gap-1 text-[13px]', tone)}><Mark aria-hidden className={cn('size-3.5', Mark === Loader2 && 'animate-spin')} />{t(says)}</p>
                {two && (
                    <div role="group" aria-label={t('لغة الكتابة والمعاينة')} dir="ltr" className="flex rounded-[10px] border border-[#e0e0de] p-0.5">
                        {(['ar', 'en'] as const).map((l) => <button key={l} type="button" aria-pressed={speaking === l} aria-label={t(l === 'ar' ? 'العربية' : 'الإنجليزية')} onClick={() => speak(l)} className={cn('h-8 min-w-10 rounded-[8px] px-2 text-[13px] font-bold touch:h-10', speaking === l ? 'bg-[#111] text-white' : 'text-[#111]')}>{l === 'ar' ? 'ع' : 'EN'}</button>)}
                    </div>
                )}
                {mayConfigure && <Button type="button" variant="outline" size={beside ? 'md' : 'icon'} aria-label={t('التصاميم')} title={t('التصاميم')} onClick={() => { forgetTemplates(); setDesigning(true); }}>{beside ? t('التصاميم') : <LayoutTemplate />}</Button>}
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
            <div className={cn('relative flex min-h-0 flex-1', !beside && 'flex-col')}>
                {/* على الجوال المعاينةُ أعلى، وهي أوّلًا في القراءة أيضًا */}
                {beside ? <>{focus ? null : tools}{preview}</> : <>{preview}{tools}</>}
                {three && !focus && settings && tab === 'blocks' && (
                    <aside aria-label={t('إعدادات العنصر')} className="flex w-[320px] shrink-0 flex-col border-s border-[#e8e8e8] bg-white">
                        {panelHead}
                        <fieldset disabled={!mayConfigure} className="min-h-0 min-w-0 flex-1 space-y-3.5 overflow-y-auto p-4">{settings}</fieldset>
                    </aside>
                )}
                {/* على الجوال تعلو الإعداداتُ لوحًا من أسفل، والمعاينةُ تبقى فوقه */}
                {!beside && settings && tab === 'blocks' && (
                    <div role="group" aria-label={t('إعدادات العنصر')} className="absolute inset-x-0 bottom-0 z-20 flex h-[60%] flex-col rounded-t-[20px] bg-white shadow-[0_-10px_30px_rgba(0,0,0,0.18)]">
                        <span aria-hidden className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-[#dcdcda]" />
                        {panelHead}
                        <fieldset disabled={!mayConfigure} className="min-h-0 min-w-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain p-4">
                            {block && <InlineTools brief id={block.id} hidden={block.hidden} first={at(doc, block.id) === 0} last={at(doc, block.id) === order.length - 1} full={full} onTool={tool} />}
                            {settings}
                        </fieldset>
                    </div>
                )}
            </div>

            <Dialog open={designing} onOpenChange={setDesigning}>
                <DialogContent className="max-h-[90dvh] max-w-[calc(100vw-1.5rem)] overflow-y-auto sm:max-w-[920px]">
                    <DialogHeader>
                        <DialogTitle>{t('التصاميم')}</DialogTitle>
                        <DialogDescription>{t('لا يتغير المنشور قبل أن تضغط نشر.')}</DialogDescription>
                    </DialogHeader>
                    <div className="px-5 pb-5">
                        <Gallery choices={choices} kind={kinds[0] ?? 'shop'} handle={meta.handle} filter={filter} onFilter={setFilter} actions={(key, template) => (
                            <div className="flex flex-wrap justify-center gap-2">
                                {key !== BLANK && <Button type="button" size="lg" disabled={!template} onClick={() => void design(template, false)}>{t('طبّق الشكل وأبقِ محتواي')}</Button>}
                                <Button type="button" size="lg" variant="outline" disabled={!template} onClick={() => void design(template, true)}>{t(key === BLANK ? 'أفرغ الصفحة وابدأ من جديد' : 'طبّق التصميم كله')}</Button>
                            </div>
                        )} />
                    </div>
                </DialogContent>
            </Dialog>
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
        </Lang.Provider>
        </Pictures.Provider>
    );
}

/** الظهورُ في أوقاتٍ محدّدة: من، وحتى، بتوقيت مسقط. ويلتزم به المنشورُ وحدَه بلا نشرٍ جديد */
function Schedule({ block, error, set }: { block: Block; error?: string; set: (to: Partial<Block>) => void }) {
    const t = useTranslate();
    const [on, setOn] = useState(!!(block.from || block.until));
    useEffect(() => setOn(!!(block.from || block.until)), [block.id]);
    const state = timing(block);
    const field = (key: 'from' | 'until', label: string) => (
        <div className="space-y-1.5">
            <label htmlFor={`bio-${block.id}-${key}`} className="block text-[13px] font-medium text-[#4b4b4b]">{t(label)}</label>
            <Input id={`bio-${block.id}-${key}`} type="datetime-local" value={block[key] ?? ''} onChange={(e) => set({ [key]: e.target.value ? e.target.value.slice(0, 16) : undefined })} />
        </div>
    );

    return (
        <div className="space-y-2.5 border-t border-[#efefee] pt-2">
            <Toggle label="الظهور في أوقات محددة" hint="يظهر ويختفي من صفحتك وحده" on={on} onChange={(v) => { setOn(v); if (!v) set({ from: undefined, until: undefined }); }} />
            {on && (
                <>
                    {field('from', 'يظهر من (اختياري)')}
                    {field('until', 'يظهر حتى (اختياري)')}
                    {error && <p className="text-[12px] text-[#b91c1c]">{error}</p>}
                    <p className="text-[12px] text-[#62666d]">{t('الأوقات بتوقيت مسقط.')}{state && ` ${t(state === 'waiting' ? 'هذا العنصر ينتظر موعده.' : 'هذا العنصر انتهى وقته.')}`}</p>
                </>
            )}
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
/** `brief`: ما ليس في رأس اللوح */
function InlineTools({ id, hidden, first, last, full, onTool, brief }: { brief?: boolean; id: string; hidden: boolean; first: boolean; last: boolean; full: boolean; onTool: (tool: Tool, id: string) => void }) {
    const t = useTranslate();
    const go = (tool: Tool, label: string, off = false) => <Button key={tool} type="button" variant="outline" size="sm" disabled={off} onClick={() => onTool(tool, id)}>{t(label)}</Button>;

    return <div role="group" aria-label={t('أدوات العنصر')} className="flex flex-wrap gap-1.5">{[go('up', 'ارفع', first), go('down', 'أنزل', last), go('add', 'أضف بعده', full), go('divider', 'فاصل بعده', full), ...(brief ? [] : [go('copy', 'كرّر', full), go('hide', hidden ? 'أظهر' : 'أخفِ'), go('remove', 'احذف')])]}</div>;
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
