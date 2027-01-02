import { useContext, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, LayoutTemplate, SwatchBook } from 'lucide-react';
import Field from '@/Components/Field';
import { SelectBox } from '@/Components/ui/device-free';
import Toggle from '@/Components/Toggle';
import { Button } from '@/Components/ui/button';
import { useTranslate } from '@/lib/i18n';
import { useAsciiDigits } from '@/lib/numerals';
import { cn } from '@/lib/utils';
import { Bi, Choice, Colors, Text, Tick } from './controls';
import ImageField, { Pictures } from './ImageDrop';
import { inspect } from './pictures';
import type { Choices, Data, SavedPage } from './document';
import { ACCENTS, FONT_AR_NAME, GROUNDS, HIDE_NAME, ICON_NAME, LOOK_NAME, PART_NAME, SPOKEN_NAME, STATE_NAME } from './meta';
import { send } from './useDraft';

type Set = (data: Data, key?: string) => void;
interface Common { data: Data; error: (field: string) => string | undefined; set: Set }

const select = 'h-10 w-full rounded-[10px] border border-[#e8e8e8] bg-white px-3 text-sm text-[#111] touch:h-11';
const head = (name: string, t: (s: string) => string) => <h3 className="border-t border-[#efefee] pt-3 text-[14px] font-bold text-[#111] first:border-t-0 first:pt-0">{t(PART_NAME[name] ?? name)}</h3>;

export function HeaderFields({ data, error, set, choices, part, onShape }: Common & { choices: Choices; part?: string | null; onShape: () => void }) {
    const t = useTranslate();
    useEffect(() => {
        if (part) document.getElementById(`bio-part-${part}`)?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    }, [part]);
    const icons: string[] = data.icons?.length ? data.icons : ['instagram', 'map', 'call'].filter((k) => data[k]);
    const putIcons = (next: string[]) => set({ icons: next, instagram: next.includes('instagram'), map: next.includes('map'), call: next.includes('call') });
    const move = (i: number, by: number) => { const next = [...icons]; [next[i], next[i + by]] = [next[i + by], next[i]]; putIcons(next); };
    const hide: string[] = data.hide ?? [];
    const languages: string[] = data.languages ?? [];

    return (
        <>
            <section id="bio-part-picture" className="scroll-mt-3 space-y-3">
                {head('picture', t)}
                <ImageField label="الشعار أو الصورة" purpose="logo" path={data.logo ?? ''} focus={data.logo_focus} onChange={(logo, logo_focus) => set({ logo, logo_focus })} />
                {!data.logo && <p className="text-[12px] text-[#62666d]">{t('بلا صورة هنا يظهر شعار متجرك من إعدادات أبعاد.')}</p>}
                <Choice label="شكل الشعار" value={data.avatar} options={[['circle', 'دائري'], ['soft', 'ناعم'], ['square', 'مربع'], ['free', 'كما هو']]} onChange={(avatar) => set({ avatar })} />
                <Text id="bio-logo-url" label="الشعار يفتح (اختياري)" ltr max={500} value={data.logo_url ?? ''} placeholder="https://" error={error('logo_url')} onChange={(logo_url) => set({ logo_url }, 'logo_url')} />
            </section>
            <section id="bio-part-name" className="scroll-mt-3 space-y-3">
                {head('name', t)}
                <Bi id="bio-name" label="اسم المحل" max={80} field="name" data={data} set={set} error={error} />
                <Bi id="bio-headline" label="المسمّى" max={60} field="headline" data={data} set={set} error={error} placeholder="عطور وعود عُماني" />
                <Bi id="bio-bio" label="نبذة قصيرة" area max={280} field="bio" data={data} set={set} error={error} hint="سطر أو سطران قصيران يكفيان" />
                <Bi id="bio-place" label="المدينة" max={60} field="place" data={data} set={set} error={error} />
                <button type="button" onClick={onShape} className="min-h-9 text-[13px] font-semibold text-[#111] underline underline-offset-4">{t('تغيير شكل الترويسة')}</button>
                <details className="rounded-[10px] border border-[#e8e8e8] px-3">
                    <summary className="flex min-h-11 cursor-pointer items-center text-[13px] font-semibold text-[#111]">{t('إخفاء أجزاء من الترويسة')}</summary>
                    <div className="flex flex-wrap gap-1.5 pb-3">
                        {choices.parts.map((k) => (
                            <button key={k} type="button" aria-pressed={hide.includes(k)} onClick={() => set({ hide: hide.includes(k) ? hide.filter((x) => x !== k) : [...hide, k] })} className={cn('h-9 rounded-full border px-3 text-[13px] touch:h-11', hide.includes(k) ? 'border-[#111] bg-[#111] text-white' : 'border-[#e0e0de] bg-white text-[#111]')}>{t(HIDE_NAME[k])}</button>
                        ))}
                    </div>
                </details>
            </section>
            <section id="bio-part-badges" className="scroll-mt-3 space-y-3">
                {head('badges', t)}
                <Toggle label="إظهار الشارات تحت الاسم" hint="حبّات صغيرة هادئة: البلد، وحال المحل، واللغات" on={!!data.badges} onChange={(badges) => set({ badges })} />
                {data.badges && (
                    <>
                        <Bi id="bio-country" label="الدولة (تظهر بعد المدينة)" max={40} field="country" data={data} set={set} error={error} placeholder="سلطنة عُمان" />
                        <Field label="حال المحل" htmlFor="bio-state">
                            <SelectBox id="bio-state" value={data.state ?? ''} onChange={(e) => set({ state: e.target.value })} className={select}>
                                {choices.states.map((k) => <option key={k} value={k}>{t(STATE_NAME[k])}</option>)}
                            </SelectBox>
                        </Field>
                        {data.state === 'own' && <Bi id="bio-state-text" label="عبارتك" max={30} field="state_text" data={data} set={set} error={error} />}
                        <div role="group" aria-label={t('لغات نتحدثها')} className="space-y-1.5">
                            <p className="text-[13px] font-medium text-[#4b4b4b]">{t('لغات نتحدثها')} <span className="font-normal text-[#85888d]">{languages.length}/4</span></p>
                            <div className="flex flex-wrap gap-1.5">
                                {choices.languages.map((k) => {
                                    const on = languages.includes(k);

                                    return <button key={k} type="button" aria-pressed={on} disabled={!on && languages.length >= 4} onClick={() => set({ languages: on ? languages.filter((x) => x !== k) : [...languages, k] })} className={cn('h-9 rounded-full border px-3 text-[13px] disabled:opacity-40 touch:h-11', on ? 'border-[#111] bg-[#111] text-white' : 'border-[#e0e0de] bg-white text-[#111]')}>{t(SPOKEN_NAME[k])}</button>;
                                })}
                            </div>
                        </div>
                        <Bi id="bio-note" label="ملاحظة قصيرة" max={30} field="note" data={data} set={set} error={error} placeholder="التوصيل لكل الولايات" />
                    </>
                )}
            </section>
            <section id="bio-part-icons" className="scroll-mt-3 space-y-3">
                {head('icons', t)}
                <ul className="divide-y divide-[#efefee]">
                    {[...icons, ...choices.icons.filter((k) => !icons.includes(k))].map((k) => {
                        const i = icons.indexOf(k), on = i >= 0;

                        return (
                            <li key={k} className="flex min-h-11 items-center gap-2">
                                <button type="button" role="checkbox" aria-checked={on} onClick={() => putIcons(on ? icons.filter((x) => x !== k) : [...icons, k])} className="flex min-h-11 flex-1 items-center gap-2.5 text-start text-[14px] font-medium text-[#111]"><Tick on={on} />{t(ICON_NAME[k])}</button>
                                {on && <Button type="button" variant="ghost" size="icon-sm" disabled={i === 0} aria-label={t('ارفع :name', { name: t(ICON_NAME[k]) })} onClick={() => move(i, -1)}><ArrowUp /></Button>}
                                {on && <Button type="button" variant="ghost" size="icon-sm" disabled={i === icons.length - 1} aria-label={t('أنزل :name', { name: t(ICON_NAME[k]) })} onClick={() => move(i, 1)}><ArrowDown /></Button>}
                            </li>
                        );
                    })}
                </ul>
                <Text id="bio-phone" label="هاتف الصفحة (اختياري)" ltr max={20} value={data.phone ?? ''} placeholder="96890000000" hint="إن تركته فارغًا فهاتف متجرك" error={error('phone')} onChange={(phone) => set({ phone }, 'phone')} />
                <Text id="bio-ig" label="حساب إنستغرام (اختياري)" ltr max={30} value={data.ig ?? ''} hint="إن تركته فارغًا فحساب متجرك" error={error('ig')} onChange={(ig) => set({ ig }, 'ig')} />
                <Text id="bio-map-url" label="رابط الخريطة (اختياري)" ltr max={500} value={data.map_url ?? ''} placeholder="https://" hint="إن تركته فارغًا فرابط عنصر «موقع المحل»" error={error('map_url')} onChange={(map_url) => set({ map_url }, 'map_url')} />
                <Text id="bio-email" label="البريد (اختياري)" ltr max={120} value={data.email ?? ''} error={error('email')} onChange={(email) => set({ email }, 'email')} />
            </section>
        </>
    );
}

const channel = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lightOf = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a: string, b: string) => { const [x, y] = [lightOf(a), lightOf(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** تنبيهٌ لا منع: لونُ صاحب الصفحة يُحترم */
const Weak = ({ on }: { on: boolean }) => {
    const t = useTranslate();

    return on ? <p role="note" className="rounded-[10px] bg-[#fffbeb] px-3 py-2 text-[12px] text-[#92400e]">{t('التباين ضعيف: قد يصعب على بعض زبائنك قراءته.')}</p> : null;
};
const INKS: [string, string][] = [['#111111', 'أسود'], ['#2b2723', 'فحمي'], ['#12302a', 'أخضر داكن'], ['#ffffff', 'أبيض']];
const CARDS: [string, string][] = [['#ffffff', 'أبيض'], ['#fbf9f6', 'عاجي'], ['#f3efe8', 'رملي'], ['#17191c', 'داكن']];

export function LookPanel({ look, header, choices, setLook, setHeader, onDesigns }: { look: Data; header: Data; choices: Choices; setLook: Set; setHeader: Set; onDesigns?: () => void }) {
    const t = useTranslate();
    const mine = choices.looks.find((l) => l.key === look.key) ?? choices.looks[0];
    const card = look.card ?? mine.card, ink = look.ink ?? mine.ink, button = look.btn ?? look.accent ?? mine.accent;
    const { storage } = useContext(Pictures);
    const [mineColours, setMineColours] = useState<string | null>(null);
    useEffect(() => {
        if (!header.logo) return setMineColours(null);
        let live = true;
        fetch(storage + header.logo).then((r) => (r.ok ? r.blob() : null)).then((b) => b && inspect(b)).then((f) => live && setMineColours(f ? f.colour : null)).catch(() => {});

        return () => { live = false; };
    }, [header.logo, storage]);

    return (
        <div className="space-y-4 p-4">
            {onDesigns && (
                <div className="space-y-2.5 rounded-[12px] bg-[#f7f8f9] p-3.5">
                    <p className="flex flex-wrap items-baseline gap-x-2 text-[15px] font-bold text-[#111]"><span>{t('التصميم')}</span><span className="text-[13px] font-normal text-[#62666d]">{t(choices.designs.find((d) => d.key === (look.layout || 'classic'))?.name ?? '')}</span></p>
                    <p className="text-[13px] text-[#62666d]">{t('غيّره في أي وقت: تتبدل الألوان والخطوط والترويسة، وتبقى نصوصك وعناصرك كما هي.')}</p>
                    <Button type="button" className="w-full" onClick={onDesigns}><LayoutTemplate />{t('اختر تصميمًا آخر')}</Button>
                </div>
            )}
            {mineColours && mineColours !== look.accent && (
                <button type="button" onClick={() => setLook({ accent: mineColours, btn: null, btn_ink: null })} className="flex min-h-11 w-full items-center gap-2.5 rounded-[10px] border border-[#e8e8e8] px-3 text-[14px] font-semibold text-[#111]">
                    <SwatchBook aria-hidden className="size-4" />{t('ألوان من شعارك')}<span aria-hidden className="ms-auto size-6 rounded-full border border-black/15" style={{ background: mineColours }} />
                </button>
            )}
            <div role="group" aria-label={t('مظاهر جاهزة')} className="space-y-2">
                <p className="text-[15px] font-bold text-[#111]">{t('مظاهر جاهزة')}</p>
                <div className="grid grid-cols-3 gap-2">
                    {choices.looks.map((l) => (
                        <button key={l.key} type="button" aria-pressed={l.key === look.key} onClick={() => setLook({ key: l.key, background: null, accent: null, ink: null, card: null, btn: null, btn_ink: null, background_to: null })} className={cn('flex flex-col gap-1 rounded-[12px] border-[1.5px] bg-white p-1 pb-1.5 text-[13px] font-semibold text-[#111]', l.key === look.key ? 'border-[#111]' : 'border-[#e8e8e8]')}>
                            <span aria-hidden className="flex h-[78px] flex-col items-center gap-[5px] rounded-[8px] p-2" style={{ background: l.ground }}>
                                <i className="size-[18px] shrink-0 rounded-full" style={{ background: l.accent }} />
                                <i className="h-3 w-full rounded-[4px]" style={{ background: l.accent }} />
                                <i className="h-3 w-full rounded-[4px]" style={{ background: l.card }} />
                            </span>
                            {t(LOOK_NAME[l.key] ?? l.key)}
                        </button>
                    ))}
                </div>
            </div>
            <Fonts look={look} choices={choices} setLook={setLook} />
            <Colors label="اللون الأساسي" value={look.accent} own={mine.accent} options={ACCENTS} onChange={(accent) => setLook({ accent }, 'accent')} />
            <Colors label="لون النص" value={look.ink ?? null} own={mine.ink} options={INKS} onChange={(v) => setLook({ ink: v }, 'ink')} />
            <Colors label="لون البطاقة" value={look.card ?? null} own={mine.card} options={CARDS} onChange={(v) => setLook({ card: v }, 'card')} />
            <Weak on={contrast(ink, card) < 4.5} />
            <Colors label="لون الزر" value={look.btn ?? null} own={button} options={ACCENTS} onChange={(btn) => setLook({ btn }, 'btn')} />
            <Colors label="نص الزر" value={look.btn_ink ?? null} own="#ffffff" options={INKS} onChange={(btn_ink) => setLook({ btn_ink }, 'btn_ink')} />
            <Weak on={!!look.btn_ink && contrast(look.btn_ink, button) < 4.5} />
            <Colors label="الخلفية" value={look.background} own={mine.ground} options={GROUNDS} onChange={(background) => setLook({ background }, 'background')} />
            <Colors label="تدرّج الخلفية إلى" value={look.background_to ?? null} own={look.background ?? mine.ground} options={GROUNDS} onChange={(background_to) => setLook({ background_to }, 'background_to')} />
            <ImageField label="صورة الخلفية" purpose="cover" path={look.image ?? ''} onChange={(image) => setLook({ image })} />
            <Choice label="الترويسة" value={header.shape} options={[['center', 'وسط'], ['side', 'جانبية'], ['cover', 'بغلاف']]} onChange={(shape) => setHeader({ shape })} />
            {header.shape === 'cover' && (
                <>
                    <ImageField label="صورة الغلاف" purpose="cover" path={header.cover ?? ''} focus={header.cover_focus} onChange={(cover, cover_focus) => setHeader({ cover, cover_focus })} />
                    <Colors label="لون الغلاف" value={header.cover_a ?? null} own={look.accent ?? mine.accent} options={ACCENTS} onChange={(cover_a) => setHeader({ cover_a }, 'cover_a')} />
                    <Colors label="تدرّج الغلاف إلى" value={header.cover_b ?? null} own={look.accent ?? mine.accent} options={ACCENTS} onChange={(cover_b) => setHeader({ cover_b }, 'cover_b')} />
                </>
            )}
            <Choice label="الزوايا" value={look.corners} options={[['none', 'بلا'], ['sharp', 'حادة'], ['mid', 'متوسطة'], ['soft', 'ناعمة'], ['pill', 'دائرية']]} onChange={(corners) => setLook({ corners })} />
            <Choice label="الزر الرئيسي" value={look.button} options={[['fill', 'ممتلئ'], ['line', 'بإطار'], ['soft', 'هادئ'], ['raised', 'بارز']]} onChange={(button) => setLook({ button })} />
            <Choice label="المسافات" value={look.spacing ?? ''} options={[['tight', 'متقاربة'], ['', 'عادية'], ['airy', 'واسعة']]} onChange={(spacing) => setLook({ spacing })} />
        </div>
    );
}

/** كلُّ اسمٍ بخطّه: ملفُّ الوزن العاديّ من ملفّاتنا نفسِها، ولا يُحمَّل إلّا حين يُفتح «المظهر» */
function Fonts({ look, choices, setLook }: { look: Data; choices: Choices; setLook: Set }) {
    const t = useTranslate();
    const face = (lang: 'ar' | 'en') => Object.keys(choices.fonts[lang]).map((k) => `@font-face{font-family:"pick-${lang}-${k}";src:url(${choices.fonts.at}/${lang}-${k}-400.woff2) format("woff2");font-display:swap}`).join('');
    const pick = (lang: 'ar' | 'en', label: string) => (
        <div role="group" aria-label={t(label)} className="space-y-1.5">
            <p className="text-[13px] font-medium text-[#4b4b4b]">{t(label)}</p>
            <div className="grid grid-cols-2 gap-1.5">
                {Object.entries(choices.fonts[lang]).map(([k, name]) => {
                    const on = look[`font_${lang}`] === k;

                    return (
                        <button key={k} type="button" aria-pressed={on} aria-label={name} title={name} onClick={() => setLook({ [`font_${lang}`]: k })} className={cn('h-12 min-w-0 truncate rounded-[10px] border px-1', lang === 'ar' ? 'text-[17px]' : 'text-[15px]', on ? 'border-[#111] bg-[#111] text-white' : 'border-[#e0e0de] bg-white text-[#111] hover:bg-[#fafafa]')} style={{ fontFamily: `"pick-${lang}-${k}", system-ui` }}>
                            {lang === 'ar' ? FONT_AR_NAME[k] : name}
                        </button>
                    );
                })}
            </div>
        </div>
    );
    const both = { fontFamily: `"pick-en-${look.font_en}", "pick-ar-${look.font_ar}", system-ui` };

    return (
        <div className="space-y-3">
            <style>{face('ar') + face('en')}</style>
            {pick('ar', 'الخط العربي')}
            {pick('en', 'الخط الإنجليزي')}
            <div data-testid="font-sample" className="space-y-0.5 rounded-[10px] bg-[#f7f8f9] px-3.5 py-3 text-[17px] leading-relaxed text-[#111]" style={both}>
                <p dir="rtl" lang="ar">قهوة عُمانية بالهيل 3.800</p>
                <p dir="ltr" lang="en">Omani coffee with cardamom 3.800</p>
            </div>
        </div>
    );
}

export function PagePanel({ data, handle, choices, error, set, onHandle }: Common & { handle: string; choices: Choices; onHandle: (page: SavedPage) => void }) {
    const t = useTranslate();

    return (
        <div className="space-y-4 p-4">
            <Handle key={handle} handle={handle} address={choices.address} onDone={onHandle} hint={t('اسمك القديم يبقى لك ويحوّل زوارك إلى الجديد.')} />
            <Bi id="bio-title" label="العنوان عند المشاركة" max={80} field="title" data={data} set={set} error={error} hint="إن تركته فارغًا يظهر اسم المحل" />
            <Bi id="bio-description" label="الوصف عند المشاركة" area max={200} field="description" data={data} set={set} error={error} hint="إن تركته فارغًا تظهر النبذة" />
            <Choice label="لغة الصفحة" value={data.both ? 'both' : data.locale} options={[['ar', 'العربية'], ['en', 'الإنجليزية'], ['both', 'الاثنتان']]} onChange={(v) => set(v === 'both' ? { both: true } : { both: false, locale: v })} />
            {data.both && <Choice label="تفتح أولًا بالـ" value={data.locale} options={[['ar', 'العربية'], ['en', 'الإنجليزية']]} onChange={(locale) => set({ locale })} />}
            {data.both && <p className="text-[12px] text-[#62666d]">{t('يرى زبونك زرًا يبدل اللغة. وما لم تكتب له إنجليزية يظهر بالعربية.')}</p>}
            <Toggle label="إظهار الأسعار" hint="في المنتجات وقائمة الأسعار ورسالة واتساب" on={data.prices} onChange={(prices) => set({ prices })} />
            <Toggle label="إظهار «صُنعت بأبعاد»" on={data.badge} onChange={(badge) => set({ badge })} />
        </div>
    );
}

/** تبديلُ اسم الرابط. يُرسل بزرّه لا تلقائيًّا، فكلُّ تبديلٍ يحجز اسمًا */
function Handle({ handle, address, hint, onDone }: { handle: string; address: string; hint: string; onDone: (page: SavedPage) => void }) {
    const t = useTranslate();
    const attach = useAsciiDigits<HTMLInputElement>();
    const [value, setValue] = useState(handle);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const go = async () => {
        setBusy(true);
        setError('');
        try {
            const r = await send('PUT', 'admin.bio.handle', { handle: value });
            const json = await r.json().catch(() => ({}));

            if (r.ok) onDone(json.page);
            else setError(String([json.errors?.handle].flat()[0] ?? json.message ?? t('تعذّر الحفظ. أعد المحاولة.')));
        } catch {
            setError(t('لا اتصال بالخادم. أعد المحاولة.'));
        }
        setBusy(false);
    };

    return (
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void go(); }}>
            <label htmlFor="bio-handle" className="block text-[13px] font-medium text-[#4b4b4b]">{t('رابط الصفحة')}</label>
            <span dir="ltr" className="flex h-11 items-center rounded-[10px] border border-[#e0e0de] bg-white px-3 text-[14px] focus-within:border-[#111]">
                <span className="max-w-[60%] shrink-0 truncate text-[#62666d]">{address}</span>
                <input ref={attach} id="bio-handle" value={value} maxLength={40} autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-invalid={!!error} aria-describedby="bio-handle-says" onChange={(e) => setValue(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} className="min-w-0 flex-1 bg-transparent font-semibold text-[#111] outline-none" />
            </span>
            <p id="bio-handle-says" className={cn('text-[12px]', error ? 'text-[#b91c1c]' : 'text-[#62666d]')}>{error || hint}</p>
            <Button type="submit" variant="outline" className="w-full" loading={busy} disabled={value.length < 3 || value === handle}>{t('غيّر الرابط')}</Button>
        </form>
    );
}
