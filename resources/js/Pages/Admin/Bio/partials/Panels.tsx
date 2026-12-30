import { useState } from 'react';
import Toggle from '@/Components/Toggle';
import { Button } from '@/Components/ui/button';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { Choice, Colors, Note, Text } from './controls';
import type { Choices, Data } from './document';
import { ACCENTS, FONT_AR_NAME, GROUNDS, LOOK_NAME } from './meta';
import { send } from './useDraft';

type Set = (data: Data, key?: string) => void;
interface Common { data: Data; error: (field: string) => string | undefined; set: Set }

export function HeaderFields({ data, error, set }: Common) {
    const t = useTranslate();

    return (
        <>
            <Note title={t('الشعار')}>{t('من إعدادات متجرك في أبعاد')}</Note>
            <Text id="bio-name" label="اسم المحل" max={80} value={data.name} error={error('name')} onChange={(name) => set({ name }, 'name')} />
            <Text id="bio-bio" label="نبذة قصيرة" area max={160} value={data.bio} error={error('bio')} onChange={(bio) => set({ bio }, 'bio')} />
            <Text id="bio-place" label="المدينة" max={60} value={data.place} error={error('place')} onChange={(place) => set({ place }, 'place')} />
            <Toggle label="أيقونة إنستغرام" hint="من حساب متجرك في الموقع الإلكتروني" on={data.instagram} onChange={(instagram) => set({ instagram })} />
            <Toggle label="أيقونة الموقع" hint="من رابط عنصر «موقع المحل»" on={data.map} onChange={(map) => set({ map })} />
            <Toggle label="أيقونة الاتصال" hint="من هاتف متجرك في الإعدادات" on={data.call} onChange={(call) => set({ call })} />
        </>
    );
}

export function LookPanel({ look, header, choices, setLook, setHeader }: { look: Data; header: Data; choices: Choices; setLook: Set; setHeader: Set }) {
    const t = useTranslate();
    const mine = choices.looks.find((l) => l.key === look.key) ?? choices.looks[0];

    return (
        <div className="space-y-4 p-4">
            <div role="group" aria-label={t('مظاهر جاهزة')} className="space-y-2">
                <p className="text-[15px] font-bold text-[#111]">{t('مظاهر جاهزة')}</p>
                <div className="grid grid-cols-3 gap-2">
                    {choices.looks.map((l) => (
                        <button key={l.key} type="button" aria-pressed={l.key === look.key} onClick={() => setLook({ key: l.key, background: null, accent: null })} className={cn('flex flex-col gap-1 rounded-[12px] border-[1.5px] bg-white p-1 pb-1.5 text-[13px] font-semibold text-[#111]', l.key === look.key ? 'border-[#111]' : 'border-[#e8e8e8]')}>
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
            <Colors label="الخلفية" value={look.background} own={mine.ground} options={GROUNDS} onChange={(background) => setLook({ background }, 'background')} />
            <p className="text-[12px] text-[#62666d]">{t('لون النص فوق اختيارك يُحسب تلقائيًا ليبقى مقروءًا.')}</p>
            <Choice label="الترويسة" value={header.shape} options={[['center', 'وسط'], ['side', 'جانبية'], ['cover', 'بغلاف']]} onChange={(shape) => setHeader({ shape })} />
            <Choice label="شكل الشعار" value={header.avatar} options={[['circle', 'دائري'], ['soft', 'ناعم'], ['square', 'مربع']]} onChange={(avatar) => setHeader({ avatar })} />
            <Choice label="الزوايا" value={look.corners} options={[['sharp', 'حادة'], ['mid', 'متوسطة'], ['soft', 'ناعمة']]} onChange={(corners) => setLook({ corners })} />
            <Choice label="الزر الرئيسي" value={look.button} options={[['fill', 'ممتلئ'], ['line', 'بإطار']]} onChange={(button) => setLook({ button })} />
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

export function PagePanel({ data, handle, url, choices, error, set, onHandle }: Common & { handle: string; url: string; choices: Choices; onHandle: (page: { handle: string; url: string }) => void }) {
    const t = useTranslate();

    return (
        <div className="space-y-4 p-4">
            <Handle handle={handle} address={choices.address} label="غيّر الرابط" method="PUT" name="admin.bio.handle" onDone={onHandle} hint={t('اسمك القديم يبقى لك ويحوّل زوارك إلى الجديد.')} />
            <Text id="bio-title" label="العنوان عند المشاركة" max={80} value={data.title} error={error('title')} hint="إن تركته فارغًا يظهر اسم المحل" onChange={(title) => set({ title }, 'title')} />
            <Text id="bio-description" label="الوصف عند المشاركة" area max={200} value={data.description} error={error('description')} hint="إن تركته فارغًا تظهر النبذة" onChange={(description) => set({ description }, 'description')} />
            <Choice label="لغة الصفحة" value={data.locale} options={[['ar', 'العربية'], ['en', 'الإنجليزية']]} onChange={(locale) => set({ locale })} />
            <Toggle label="إظهار الأسعار" hint="في المنتجات وقائمة الأسعار ورسالة واتساب" on={data.prices} onChange={(prices) => set({ prices })} />
            <Toggle label="إظهار «صُنعت بأبعاد»" on={data.badge} onChange={(badge) => set({ badge })} />
            <Note title={url.replace(/^https?:\/\//, '')}>{t('لا يفتح الرابط للزبائن قبل نشر الصفحة.')}</Note>
        </div>
    );
}

/** اسمُ الرابط: للحجز الأوّل وللتبديل بعده. يُرسل بزرّه لا تلقائيًّا، فكلُّ تبديلٍ يحجز اسمًا */
export function Handle({ handle, address, label, method, name, hint, onDone }: { handle: string; address: string; label: string; method: 'POST' | 'PUT'; name: string; hint?: string; onDone: (page: any) => void }) {
    const t = useTranslate();
    const [value, setValue] = useState(handle);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const go = async () => {
        setBusy(true);
        setError('');
        try {
            const r = await send(method, name, { handle: value });
            const json = await r.json().catch(() => ({}));

            if (r.ok) {
                setValue(json.page.handle);
                onDone(json.page);
            } else setError(String([json.errors?.handle].flat()[0] ?? json.message ?? t('تعذّر الحفظ. أعد المحاولة.')));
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
                <input id="bio-handle" value={value} maxLength={40} autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-invalid={!!error} aria-describedby="bio-handle-says" onChange={(e) => setValue(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} className="min-w-0 flex-1 bg-transparent font-semibold text-[#111] outline-none" />
            </span>
            <p id="bio-handle-says" className={cn('text-[12px]', error ? 'text-[#b91c1c]' : 'text-[#62666d]')}>{error || hint || t('أحرف إنجليزية صغيرة وأرقام وشرطة')}</p>
            <Button type="submit" variant={method === 'POST' ? 'primary' : 'outline'} className="w-full" loading={busy} disabled={value.length < 3 || (method === 'PUT' && value === handle)}>{t(label)}</Button>
        </form>
    );
}
