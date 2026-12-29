import { useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import { Eye, History, Pencil, ShieldCheck } from 'lucide-react';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Input, Textarea } from '@/Components/ui/input';
import { useTranslate } from '@/lib/i18n';

export interface ServiceTerm {
    id: number;
    code: string;
    title: string;
    title_en: string | null;
    section_sort: number;
    version: number;
    terms: { h: string; b: string }[];
    terms_en: { h: string; b: string }[];
    /** معتمدٌ قانونيًّا بإصداره الحاليّ بنصّه، وإلّا مسوّدة */
    status: 'draft' | 'approved';
    draft_marker: boolean;
    approved_by: string | null;
    approved_at: string | null;
    approved_version: number | null;
    preview_url: string;
    versions: { version: number; hash: string; saved_at: string; saved_by: string | null }[];
}

/**
 * «شروط الخدمات» — شروطُ كلّ خدمةٍ مفتاحُها رمزُها الحقيقيّ، تدخل الاتفاقية الموحّدة.
 *
 * الاعتمادُ القانونيّ لإصدارٍ بعينه: تعديلُ النصّ إصدارٌ جديدٌ يعود مسوّدةً. والزرّ لمدير المنصّة العامّ وحدَه.
 */
export default function ServiceTerms({ rows, canApprove }: { rows: ServiceTerm[]; canApprove: boolean }) {
    const t = useTranslate();
    const [editing, setEditing] = useState<ServiceTerm | null>(null);
    const [history, setHistory] = useState<ServiceTerm | null>(null);

    if (rows.length === 0) {
        return null;
    }

    return (
        <section className="mt-8" data-testid="service-terms">
            <h2 className="text-[16px] font-semibold text-[#111]">{t('شروط الخدمات')}</h2>
            <p className="mb-3 text-[12.5px] text-[#6b7280]">
                {t('شروطُ كلّ خدمةٍ بمفتاح رمزها. تدخل الاتفاقية الموحّدة بحسب ما يشتريه العميل، ولا تُصدر اتفاقيةٌ ملزمةٌ بنصٍّ لم يُعتمد قانونيًّا بإصداره الحاليّ.')}
            </p>
            <div className="mb-3 flex flex-wrap gap-2" data-testid="terms-book">
                <Button variant="outline" size="sm" asChild>
                    <a href={route('super-admin.service-terms.book')} target="_blank" rel="noopener noreferrer" data-testid="terms-book-pdf">
                        {t('تحميل كل الشروط PDF')}
                    </a>
                </Button>
                <Button variant="outline" size="sm" asChild>
                    <a href={route('super-admin.service-terms.book', { format: 'docx' })} data-testid="terms-book-doc">
                        {t('نسخة Word قابلة للتعديل')}
                    </a>
                </Button>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {rows.map((r) => (
                    <Card key={r.id} className="flex flex-col gap-2 p-4" data-testid={`terms-${r.code}`}>
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <div className="break-words text-[14px] font-semibold text-[#111] md:truncate" dir="auto">{r.title}</div>
                                <div className="text-[12px] text-[#6b7280]" dir="ltr">
                                    {r.code} · #{r.section_sort}
                                </div>
                            </div>
                            <div className="flex gap-1">
                                <Button variant="ghost" size="icon-sm" onClick={() => setHistory(r)} aria-label={t('سجل الإصدارات')} data-testid={`terms-history-${r.code}`}>
                                    <History />
                                </Button>
                                <Button variant="ghost" size="icon-sm" asChild>
                                    <a href={r.preview_url} target="_blank" rel="noopener noreferrer" aria-label={t('معاينة')} data-testid={`terms-preview-${r.code}`}>
                                        <Eye />
                                    </a>
                                </Button>
                                <Button variant="ghost" size="icon-sm" onClick={() => setEditing(r)} aria-label={t('تعديل')} data-testid={`terms-edit-${r.code}`}>
                                    <Pencil />
                                </Button>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant={r.status === 'approved' ? 'success' : 'danger'} data-testid={`terms-status-${r.code}`}>
                                {r.status === 'approved' ? t('معتمد قانونيًّا') : t('مسوّدة — لم تُعتمد')} · {t('الإصدار :n', { n: String(r.version) })}
                            </Badge>
                            {r.status === 'approved' && r.approved_by && (
                                <span className="text-[11.5px] text-[#6b7280]">
                                    {r.approved_by} · {r.approved_at?.slice(0, 10)} · {t('الإصدار :n', { n: String(r.approved_version) })}
                                </span>
                            )}
                        </div>
                        {canApprove && r.status !== 'approved' && (
                            <Button
                                size="sm"
                                variant="outline"
                                disabled={r.draft_marker}
                                title={r.draft_marker ? t('احذف وسم «مسوّدة» من النص أولًا') : undefined}
                                onClick={() => router.post(route('super-admin.service-terms.approve', r.id), { version: r.version }, { preserveScroll: true })}
                                data-testid={`terms-approve-${r.code}`}
                            >
                                <ShieldCheck />
                                {t('اعتماد قانونيّ')}
                            </Button>
                        )}
                    </Card>
                ))}
            </div>
            {editing && <TermsDialog row={editing} onClose={() => setEditing(null)} />}
            {history && (
                <Dialog open onOpenChange={(o) => !o && setHistory(null)}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>{history.title}</DialogTitle>
                        </DialogHeader>
                        <ul className="space-y-1 px-5 pb-5 text-[13px]" data-testid="terms-versions">
                            {history.versions.map((v) => (
                                <li key={v.version} dir="ltr" className="flex justify-between gap-3">
                                    <span>v{v.version}</span>
                                    <span className="font-mono text-[12px]">{v.hash}</span>
                                    <span>{v.saved_at}</span>
                                    <span>{v.saved_by ?? '—'}</span>
                                </li>
                            ))}
                        </ul>
                    </DialogContent>
                </Dialog>
            )}
        </section>
    );
}

function TermsDialog({ row, onClose }: { row: ServiceTerm; onClose: () => void }) {
    const t = useTranslate();
    const form = useForm({
        title: row.title,
        title_en: row.title_en ?? '',
        section_sort: row.section_sort,
        terms: row.terms.length ? row.terms : [{ h: '', b: '' }],
        terms_en: row.terms_en.length ? row.terms_en : [{ h: '', b: '' }],
    });
    const [lang, setLang] = useState<'ar' | 'en'>('ar');
    const key = lang === 'ar' ? 'terms' : 'terms_en';
    const rowsOf = form.data[key];
    const set = (i: number, field: 'h' | 'b', value: string) => form.setData(key, rowsOf.map((x, j) => (j === i ? { ...x, [field]: value } : x)));

    return (
        <Dialog open onOpenChange={(o) => !o && onClose()}>
            <DialogContent className="overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>
                        {t('شروط الخدمة')} · <span dir="ltr">{row.code}</span>
                    </DialogTitle>
                </DialogHeader>
                <form
                    className="space-y-3 px-5 pb-5"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.put(route('super-admin.service-terms.update', row.id), { preserveScroll: true, onSuccess: onClose });
                    }}
                >
                    <p className="rounded-[10px] bg-[#fffbeb] px-3 py-2 text-[12.5px] text-[#92400e]">
                        {t('تعديل النص إصدارٌ جديد يعود مسوّدةً حتى يعتمده المراجع القانوني. تغيير الترتيب وحده لا يُسقط الاعتماد.')}
                    </p>
                    <div className="grid gap-2 sm:grid-cols-3">
                        <Input value={form.data.title} onChange={(e) => form.setData('title', e.target.value)} aria-label={t('العنوان')} placeholder={t('العنوان')} />
                        <Input dir="ltr" value={form.data.title_en} onChange={(e) => form.setData('title_en', e.target.value)} aria-label="Title" placeholder="Title" />
                        <Input type="number" dir="ltr" value={form.data.section_sort} onChange={(e) => form.setData('section_sort', Number(e.target.value))} aria-label={t('الترتيب')} />
                    </div>
                    <div className="flex gap-1 rounded-[10px] bg-[#f4f4f5] p-1 text-[13px]" role="tablist">
                        {(['ar', 'en'] as const).map((k) => (
                            <button
                                key={k}
                                type="button"
                                role="tab"
                                aria-selected={lang === k}
                                onClick={() => setLang(k)}
                                className={`flex-1 rounded-[8px] px-3 py-1.5 ${lang === k ? 'bg-white font-medium shadow-sm' : 'text-[#6b7280]'}`}
                            >
                                {k === 'ar' ? t('العربية') : 'English'}
                            </button>
                        ))}
                    </div>
                    {(form.errors.terms || form.errors.terms_en) && <p className="text-[12px] text-[#b91c1c]">{form.errors.terms ?? form.errors.terms_en}</p>}
                    {rowsOf.map((term, i) => (
                        <div key={i} className="space-y-1 rounded-[10px] border border-[#e7e8ea] p-2" dir={lang === 'en' ? 'ltr' : 'rtl'}>
                            <Input value={term.h} onChange={(e) => set(i, 'h', e.target.value)} placeholder={t('عنوان البند')} aria-label={t('عنوان البند')} />
                            <Textarea rows={3} value={term.b} onChange={(e) => set(i, 'b', e.target.value)} aria-label={t('نص البند')} />
                            <Button type="button" variant="ghost" size="sm" onClick={() => form.setData(key, rowsOf.filter((_, j) => j !== i))} disabled={rowsOf.length === 1}>
                                {t('حذف البند')}
                            </Button>
                        </div>
                    ))}
                    <Button type="button" variant="outline" size="sm" onClick={() => form.setData(key, [...rowsOf, { h: '', b: '' }])}>
                        {t('إضافة بند')}
                    </Button>
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={onClose}>
                            {t('إلغاء')}
                        </Button>
                        <Button type="submit" disabled={form.processing} data-testid="terms-save">
                            {t('حفظ')}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
