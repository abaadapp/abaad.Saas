import { useEffect, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import { Check, Loader2, TriangleAlert, X } from 'lucide-react';
import { Button } from '@/Components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { useLatestJson } from '@/hooks/useLatestJson';
import { useTranslate } from '@/lib/i18n';
import { useAsciiDigits } from '@/lib/numerals';
import { cn } from '@/lib/utils';
import type { Choices } from './document';
import Gallery, { arranged, BLANK, Card, forgetTemplates, KIND_NAMES } from './Gallery';
import { Drop } from './ImageDrop';
import { BLOCK } from './meta';
import { waiting } from './placing';
import { send } from './useDraft';

const KIND_HINTS: Record<string, string> = {
    shop: 'منتجات وتوصيل وواتساب',
    food: 'قائمة أسعار ودوام وموقع',
    salon: 'خدمات ومواعيد عبر واتساب',
    services: 'تعريف وأعمال وتواصل',
};

/** البداية: نوعُ النشاط، فالتصميمُ من كلّ التصاميم مرسومةً ببيانات المتجر، فالرابط. والنوعُ يقترح ترتيبَها ولا يحدّها، والضغطُ يبدّل المعاينةَ حالًا */
export default function Start({ kinds, suggested, choices }: { kinds: string[]; suggested: string; choices: Choices }) {
    const t = useTranslate();
    const [kind, setKind] = useState(kinds[0]);
    const [design, setDesign] = useState('');
    const [filter, setFilter] = useState('');
    const [browsing, setBrowsing] = useState(false);
    const [handle, setHandle] = useState(suggested);
    const [files, setFiles] = useState<File[]>([]);
    const attach = useAsciiDigits<HTMLInputElement>();
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const short = handle.length < 3;
    const free = useLatestJson<{ handle: string | null; free: boolean }>(short ? null : `${route('admin.bio.available')}?handle=${encodeURIComponent(handle)}`);
    const drawn = useLatestJson<{ html: string; empty: string[] }>(`${route('admin.bio.template')}?kind=${kind}${design ? `&design=${design}` : ''}&handle=${encodeURIComponent(handle)}`);
    // المعاينةُ السابقةُ تبقى حتى تصل التالية: لا يبيضّ الإطارُ مع كلّ حرف
    const last = useRef<{ html: string; empty: string[] } | null>(null);
    if (drawn.data) last.current = drawn.data;
    const shown = drawn.data ?? last.current;

    const query = (key: string) => new URLSearchParams({ kind, ...(key ? { design: key } : {}), handle: suggested }).toString();
    const named = design === '' ? 'المقترح لنشاطك' : design === BLANK ? 'صفحة فارغة' : (choices.designs.find((d) => d.key === design)?.name ?? '');

    useEffect(() => forgetTemplates, []);
    useEffect(() => setError(''), [handle, kind]);
    const state = short ? 'short' : free.loading ? 'asking' : free.failed ? 'failed' : !free.data?.handle ? 'invalid' : free.data.free ? 'free' : 'taken';
    const SAYS = {
        short: ['اكتب 3 أحرف إنجليزية على الأقل', 'text-[#92400e]'],
        asking: ['نتحقق من الرابط…', 'text-[#62666d]'],
        failed: ['تعذّر التحقق من الرابط. تأكد من الاتصال.', 'text-[#92400e]'],
        invalid: ['هذا الاسم غير متاح للحجز. اختر غيره.', 'text-[#b91c1c]'],
        taken: ['هذا الاسم محجوز. اختر اسمًا آخر.', 'text-[#b91c1c]'],
        free: ['الرابط متاح', 'text-[#047857]'],
    } as const;
    const [says, tone] = SAYS[state];
    const create = async (picked = design) => {
        setBusy(true);
        try {
            const r = await send('POST', 'admin.bio.start', { handle, kind, ...(picked ? { design: picked } : {}) });
            const json = await r.json().catch(() => ({}));

            // 409: أنشأها غيرُه الآن، فتُفتح
            if (r.ok || r.status === 409) {
                waiting(files);
                return router.reload();
            }
            setError(String([json.errors?.handle ?? json.errors?.kind].flat()[0] ?? t('تعذّر الحفظ. أعد المحاولة.')));
        } catch {
            setError(t('لا اتصال بالخادم. أعد المحاولة.'));
        }
        setBusy(false);
    };

    return (
        <div className="-m-4 bg-white lg:-m-6">
            <div className="flex flex-col lg:flex-row">
                <form className="flex min-w-0 flex-1 flex-col justify-center gap-7 px-5 py-8 lg:px-[clamp(20px,5vw,80px)]" onSubmit={(e) => { e.preventDefault(); void create(); }}>
                    <div>
                        <h1 className="text-[28px] font-bold leading-snug text-[#111] lg:text-[32px]">{t('جهّز صفحة محلك')}</h1>
                        <p className="mt-1 text-[15px] text-[#62666d]">{t('نبدأ لك بصفحة جاهزة من بياناتك في أبعاد، وتعدّلها كما تحب.')}</p>
                    </div>
                    <fieldset className="min-w-0">
                        <legend className="mb-2.5 text-[15px] font-semibold text-[#111]">{t('ما نوع نشاطك؟')}</legend>
                        <div className="grid grid-cols-2 gap-2.5">
                            {kinds.map((k) => (
                                <button key={k} type="button" aria-pressed={k === kind} onClick={() => setKind(k)} className={cn('min-h-[78px] rounded-[14px] border-[1.5px] px-4 py-3 text-start text-[15px] font-semibold text-[#111]', k === kind ? 'border-[#111] bg-[#f7f8f9]' : 'border-[#e0e0de] bg-white hover:bg-[#fafafa]')}>
                                    {t(KIND_NAMES[k])}
                                    <span className="block text-[13px] font-normal text-[#62666d]">{t(KIND_HINTS[k])}</span>
                                </button>
                            ))}
                        </div>
                    </fieldset>
                    <section aria-label={t('التصاميم')} className="min-w-0 space-y-2.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                            <h2 className="text-[15px] font-semibold text-[#111]">{t('اختر شكل صفحتك')}</h2>
                            <button type="button" onClick={() => setBrowsing(true)} className="min-h-9 text-[13px] font-semibold text-[#111] underline underline-offset-4">{t('شاهدها كبيرة')}</button>
                        </div>
                        <p className="text-[13px] text-[#62666d]">{t('اضغط أي شكل لتراه ببيانات محلك. وتغيّره في أي وقت بعد الإنشاء.')}</p>
                        <div className="-mx-1 flex no-scrollbar gap-2.5 overflow-x-auto px-1 pb-3">
                            <Card design="auto" name="المقترح لنشاطك" query={query('')} on={design === ''} onOpen={() => setDesign('')} width={112} height={194} />
                            {arranged(choices, kind).map((d) => <Card key={d.key} design={d.key} name={d.name} query={query(d.key)} on={design === d.key} onOpen={() => setDesign(d.key)} width={112} height={194} />)}
                        </div>
                    </section>
                    <div className="space-y-2">
                        <label htmlFor="bio-handle" className="block text-[15px] font-semibold text-[#111]">{t('رابط صفحتك')}</label>
                        <span dir="ltr" className="flex h-[52px] items-center rounded-[12px] border border-[#dcdcdc] px-4 text-[15px] focus-within:border-[#111]">
                            <span className="max-w-[60%] shrink-0 truncate text-[#62666d]">{choices.address}</span>
                            <input ref={attach} id="bio-handle" value={handle} maxLength={40} autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-describedby="bio-handle-says" aria-invalid={['invalid', 'taken'].includes(state) || !!error} onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} className="min-w-0 flex-1 bg-transparent font-semibold text-[#111] outline-none" />
                        </span>
                        <p id="bio-handle-says" role="status" className={cn('flex min-h-5 items-center gap-1.5 text-[13px] font-medium', error ? 'text-[#b91c1c]' : tone)}>
                            {!error && state === 'free' && <Check aria-hidden className="size-3.5" />}
                            {!error && state === 'asking' && <Loader2 aria-hidden className="size-3.5 animate-spin" />}
                            {error || t(says)}
                        </p>
                    </div>
                    <div className="space-y-2">
                        <Drop many label="ضع صورك هنا: شعارك وصور محلك" onFiles={(f) => setFiles((old) => [...old, ...f].slice(0, 10))} />
                        {files.length > 0 && <p className="flex items-center gap-2 text-[13px] text-[#111]">{t(':n صور ستوضع في أماكنها بعد الإنشاء', { n: files.length })}<button type="button" aria-label={t('أزل الصور')} onClick={() => setFiles([])} className="grid size-9 place-items-center rounded-[8px] hover:bg-[#f2f2f0]"><X aria-hidden className="size-4" /></button></p>}
                    </div>
                    {shown && shown.empty.length > 0 && (
                        <div className="flex gap-2.5 rounded-[12px] bg-[#fffbeb] px-4 py-3 text-[13px] text-[#92400e]" data-testid="missing">
                            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                            <p>{t('لم نجد في أبعاد بيانات: :names. تجدها فارغة في المحرر، ولا تظهر لزبائنك حتى تكملها.', { names: shown.empty.map((k) => t(BLOCK[k].name)).join(t('، ')) })}</p>
                        </div>
                    )}
                    <Button type="submit" size="lg" className="w-full" loading={busy} disabled={state !== 'free'}>{t('أنشئ الصفحة وابدأ التعديل')}</Button>
                </form>
                <section aria-label={t('معاينة الصفحة')} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-3 bg-[#f2f2f0] px-6 pt-6 lg:sticky lg:top-0 lg:h-[calc(100dvh-64px)] lg:self-start">
                    <p className="rounded-full bg-white px-3.5 py-1 text-[13px] font-semibold text-[#111]">{t(named)}</p>
                    <div className="relative h-[560px] w-full max-w-[390px] overflow-hidden rounded-t-[26px] bg-white shadow-[0_0_0_1px_#dcdcda,0_10px_30px_rgba(0,0,0,0.06)] lg:min-h-0 lg:flex-1">
                        {shown ? <iframe title={t('معاينة الصفحة')} srcDoc={shown.html} onLoad={(e) => e.currentTarget.contentDocument?.addEventListener('click', (x) => x.preventDefault())} className="h-full w-full border-0" /> : <p className="grid h-full place-items-center text-[13px] text-[#62666d]">{t(drawn.failed ? 'تعذّر عرض المعاينة. حدّث الصفحة.' : 'نجهّز المعاينة…')}</p>}
                    </div>
                </section>
            </div>
            <Dialog open={browsing} onOpenChange={setBrowsing}>
                <DialogContent className="max-w-[calc(100vw-1.5rem)] sm:max-w-[920px]">
                    <DialogHeader>
                        <DialogTitle>{t('اختر شكل صفحتك')}</DialogTitle>
                        <DialogDescription>{t('تصفّح الأشكال وافتح ما يعجبك، ثم ارجع وشاهد غيره. وكل شيء فيه تبدّله بعد الإنشاء.')}</DialogDescription>
                    </DialogHeader>
                    <div className="px-5 pb-5">
                        <Gallery choices={choices} kind={kind} handle={suggested} filter={filter} onFilter={setFilter} actions={(key) => (
                            <Button type="button" size="lg" onClick={() => { setDesign(key); setBrowsing(false); }}>{t('اختر هذا الشكل')}</Button>
                        )} />
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
