import { useEffect, useState } from 'react';
import { Check, Download, Loader2, RotateCcw } from 'lucide-react';
import CopyButton from '@/Components/CopyButton';
import { Button } from '@/Components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { useTranslate } from '@/lib/i18n';
import type { Doc, SavedPage } from './document';
import type { Saving } from './useDraft';

/** لماذا لا تُنشر الآن. الصفحةُ المنشورةُ لا تتبدّل في أيٍّ منها */
export const WHY: Partial<Record<Saving, string>> = {
    invalid: 'في الصفحة حقل يحتاج تصحيحًا، فلم تُحفظ آخر تعديلاتك. صحّحه ثم انشر.',
    offline: 'لا اتصال بالخادم، فلم تُحفظ آخر تعديلاتك. انشر بعد أن يعود الاتصال.',
    conflict: 'حفظ شخص آخر الصفحة بعد أن فتحتها. اجمع التعديلين من التنبيه أعلى الشاشة ثم انشر.',
    ended: 'توقف الحفظ. حدّث الصفحة وسجّل الدخول ثم انشر.',
};
const when = (iso: string | null, locale: string) => (iso ? new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'ar-u-nu-latn-ca-gregory', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Muscat' }).format(new Date(iso)) : '');

/** الرابطُ ورمزُه وأين يوضع. `just`: نُشرت الآن */
export function ShareDialog({ page, just, onClose, onResume }: { page: SavedPage | null; just: boolean; onClose: () => void; onResume?: () => void }) {
    const t = useTranslate();
    const live = page && page.published_at && !page.paused;

    return (
        <Dialog open={page !== null} onOpenChange={(on) => !on && onClose()}>
            {page && (
                <DialogContent className="max-w-[calc(100vw-1.5rem)] sm:max-w-[440px]">
                    <DialogHeader className="items-center px-6 pt-7 text-center">
                        <DialogTitle className="text-[20px] font-bold">{t(!page.published_at ? 'رابط صفحتك' : page.paused ? 'صفحتك موقوفة' : just ? 'صفحتك منشورة' : 'رابط صفحتك')}</DialogTitle>
                        <DialogDescription>{t(!page.published_at ? 'لن يفتح الرابط للزبائن قبل أن تنشر الصفحة.' : page.paused ? (just ? 'حُفظ ما نشرته، ولن يراه زبائنك حتى تعيد تشغيل الصفحة.' : 'لا يفتح الرابط للزبائن حتى تعيد تشغيلها.') : 'انسخ الرابط وضعه في البايو، أو اطبع الرمز في محلك.')}</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 px-6 pb-6">
                        {page.paused && onResume && <Button type="button" className="w-full" onClick={onResume}>{t('أعد تشغيل الصفحة')}</Button>}
                        <img src={`${route('admin.bio.qr')}?h=${page.handle}`} width={208} height={208} alt={t('رمز QR لرابط الصفحة')} className="mx-auto block size-[208px] rounded-[12px] border border-[#e8e8e8]" />
                        <p dir="ltr" className="break-all rounded-[10px] bg-[#f7f8f9] px-3 py-3 text-center text-[14px] font-semibold text-[#111]">{page.url.replace(/^https?:\/\//, '')}</p>
                        <div className="grid grid-cols-2 gap-2">
                            <CopyButton text={page.url} label="نسخ الرابط" variant={live ? 'primary' : 'outline'} size="md" className="w-full" />
                            <Button asChild variant="outline"><a href={`${route('admin.bio.qr')}?download=1`} download><Download />{t('تنزيل QR')}</a></Button>
                        </div>
                        <ol aria-label={t('أضفه في إنستغرام')} className="space-y-1.5 text-[13px] text-[#4b4b4b]">
                            <li className="font-semibold text-[#111]">{t('أضفه في إنستغرام')}</li>
                            {['افتح ملفك الشخصي واضغط «تعديل الملف الشخصي».', 'اضغط «الروابط» ثم «إضافة رابط خارجي».', 'الصق الرابط واضغط «تم».'].map((s, i) => (
                                <li key={s} className="flex gap-2"><span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-[#f2f2f0] text-[12px] font-semibold">{i + 1}</span>{t(s)}</li>
                            ))}
                        </ol>
                        <Button type="button" variant="ghost" className="w-full" onClick={onClose}>{t('رجوع إلى المحرر')}</Button>
                    </div>
                </DialogContent>
            )}
        </Dialog>
    );
}

interface Version { id: number; number: number; published_at: string; by: string | null; live: boolean }
/** ما نُشر من قبل. الاستعادةُ تضع النسخةَ في المسودة، والمنشورُ كما هو حتى تنشر */
export function VersionsDialog({ open, locale, readOnly, onClose, onRestore }: { open: boolean; locale: string; readOnly: boolean; onClose: () => void; onRestore: (draft: Doc, number: number) => void }) {
    const t = useTranslate();
    const [items, setItems] = useState<Version[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [busy, setBusy] = useState(0);
    const ask = (url: string) => fetch(url, { credentials: 'same-origin', headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' } }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));

    useEffect(() => {
        if (!open) return;
        let on = true;
        setItems(null);
        setFailed(false);
        ask(route('admin.bio.versions')).then((j) => on && setItems(j.items), () => on && setFailed(true));

        return () => { on = false; };
    }, [open]);
    const restore = async (v: Version) => {
        setBusy(v.id);
        setFailed(false);
        try {
            const { draft } = await ask(route('admin.bio.version', { version: v.id }));
            onRestore(draft, v.number);
        } catch {
            setFailed(true);
        }
        setBusy(0);
    };

    return (
        <Dialog open={open} onOpenChange={(on) => !on && onClose()}>
            <DialogContent className="max-w-[calc(100vw-1.5rem)] sm:max-w-[520px]">
                <DialogHeader>
                    <DialogTitle>{t('النسخ السابقة')}</DialogTitle>
                    <DialogDescription>{t('الاستعادة تضع النسخة في مسودتك لتراجعها. لا يتغير ما يراه زبائنك حتى تنشر.')}</DialogDescription>
                </DialogHeader>
                <div className="px-5 pb-5">
                    {failed && <p role="alert" className="mb-2 rounded-[10px] bg-[#fef2f2] px-3 py-2 text-[13px] text-[#b91c1c]">{t('تعذّر جلب النسخ. أعد المحاولة.')}</p>}
                    {!items && !failed && <p className="flex items-center gap-2 text-[13px] text-[#62666d]"><Loader2 aria-hidden className="size-4 animate-spin" />{t('جارٍ التحميل…')}</p>}
                    {items?.length === 0 && <p className="text-[13px] text-[#62666d]">{t('لا نسخ بعد. تُحفظ نسخة مع كل نشر.')}</p>}
                    <ul className="divide-y divide-[#efefee]">
                        {items?.map((v) => (
                            <li key={v.id} className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                                <div className="min-w-0 flex-1 basis-full sm:basis-0">
                                    <p className="text-[14px] font-semibold text-[#111]">{when(v.published_at, locale)}</p>
                                    <p className="text-[13px] text-[#62666d]">{[t('النسخة :n', { n: v.number }), v.by].filter(Boolean).join(' · ')}</p>
                                </div>
                                {v.live && <span className="inline-flex items-center gap-1 rounded-full bg-[#ecfdf5] px-2.5 py-0.5 text-[12px] font-semibold text-[#047857]"><Check aria-hidden className="size-3" />{t('المنشورة')}</span>}
                                {!readOnly && <Button type="button" variant="outline" size="sm" loading={busy === v.id} disabled={busy !== 0} aria-label={t('استعد النسخة :n إلى المسودة', { n: v.number })} onClick={() => void restore(v)}><RotateCcw />{t('استعد إلى المسودة')}</Button>}
                            </li>
                        ))}
                    </ul>
                    {items && items.length > 0 && <p className="mt-2 text-[12px] text-[#62666d]">{t('نحتفظ بآخر 10 نسخ.')}</p>}
                </div>
            </DialogContent>
        </Dialog>
    );
}
export { when };
