import { useForm } from '@inertiajs/react';
import Field, { Select } from '@/Components/Field';
import { Button } from '@/Components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { useTranslate } from '@/lib/i18n';

export interface ProjectRow {
    id: number;
    number: string;
    name: string;
    kind: string | null;
    status: string;
    customer: { id: number; name: string } | null;
    customer_id: number | null;
    location: string | null;
    starts_at: string | null;
    ends_at: string | null;
    budget: number | null;
    notes: string | null;
}

export const projectTone = (status: string) =>
    status === 'مكتمل' ? 'bg-[#ecfdf5] text-[#047857]'
    : status === 'ملغى' ? 'bg-[#f4f4f5] text-[#71717a]'
    : status === 'معلّق' ? 'bg-[#fff7ed] text-[#c2410c]'
    : 'bg-[#eff6ff] text-[#1d4ed8]';

/** إنشاءُ مشروعٍ أو تعديلُه — نافذةٌ واحدة للبابين */
export default function ProjectDialog({
    open,
    onClose,
    project,
    customers,
    statuses,
    kinds,
}: {
    open: boolean;
    onClose: () => void;
    project?: ProjectRow | null;
    customers: { id: number; name: string }[];
    statuses: string[];
    kinds: string[];
}) {
    const t = useTranslate();
    const form = useForm({
        name: project?.name ?? '',
        customer_id: project?.customer_id ?? '',
        kind: project?.kind ?? kinds[0] ?? '',
        status: project?.status ?? statuses[0],
        location: project?.location ?? '',
        starts_at: project?.starts_at ?? '',
        ends_at: project?.ends_at ?? '',
        budget: project?.budget ?? '',
        notes: project?.notes ?? '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        const done = { onSuccess: () => onClose(), preserveScroll: true };
        if (project) form.put(route('admin.projects.update', project.id), done);
        else form.post(route('admin.projects.store'), done);
    };

    return (
        <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
            <DialogContent className="max-w-2xl">
                <DialogHeader>
                    <DialogTitle>{t(project ? 'تعديل المشروع' : 'مشروع جديد')}</DialogTitle>
                </DialogHeader>
                <form onSubmit={submit} className="grid grid-cols-1 gap-3 px-5 pb-5 md:grid-cols-2">
                    <Field label="اسم المشروع" required className="md:col-span-2" error={form.errors.name}>
                        <Input value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} placeholder={t('توريد مواد معالجة المياه — محطة صحار')} />
                    </Field>
                    <Field label="العميل" error={form.errors.customer_id}>
                        <Select
                            value={form.data.customer_id}
                            placeholder="بلا عميل محدد"
                            options={customers.map((c) => ({ label: c.name, value: c.id }))}
                            onChange={(e) => form.setData('customer_id', e.target.value)}
                        />
                    </Field>
                    <Field label="نوع المشروع" hint="نص حر — توريد، تركيب، صيانة، عقد سنوي…" error={form.errors.kind}>
                        <Input value={form.data.kind} onChange={(e) => form.setData('kind', e.target.value)} />
                        {/* والأنواعُ الشائعة أزرارٌ تحته — لا قائمةَ يرسمها نظامُ التشغيل */}
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {kinds.map((k) => (
                                <button
                                    key={k}
                                    type="button"
                                    onClick={() => form.setData('kind', k)}
                                    className={`rounded-full border px-2.5 py-0.5 text-[12px] transition-colors ${
                                        form.data.kind === k ? 'border-[#111] bg-[#111] text-white' : 'border-[#e5e7eb] text-[#374151] hover:bg-[#f9fafb]'
                                    }`}
                                >
                                    {t(k)}
                                </button>
                            ))}
                        </div>
                    </Field>
                    <Field label="الحالة">
                        <Select value={form.data.status} options={statuses.map((s) => ({ label: s, value: s }))} onChange={(e) => form.setData('status', e.target.value)} />
                    </Field>
                    <Field label="الموقع" error={form.errors.location}>
                        <Input value={form.data.location} onChange={(e) => form.setData('location', e.target.value)} />
                    </Field>
                    <Field label="تاريخ البدء" error={form.errors.starts_at}>
                        <Input type="date" dir="ltr" value={form.data.starts_at} onChange={(e) => form.setData('starts_at', e.target.value)} />
                    </Field>
                    <Field label="تاريخ الانتهاء" error={form.errors.ends_at}>
                        <Input type="date" dir="ltr" value={form.data.ends_at} onChange={(e) => form.setData('ends_at', e.target.value)} />
                    </Field>
                    <Field label="قيمة المشروع / الميزانية" hint="اختياري — يُقاس عليه ما فُوتر" error={form.errors.budget}>
                        <Input type="number" step="0.001" min="0" dir="ltr" value={form.data.budget} onChange={(e) => form.setData('budget', e.target.value)} />
                    </Field>
                    <Field label="ملاحظات" className="md:col-span-2">
                        <textarea className="min-h-[70px] w-full rounded-lg border border-[#e5e7eb] p-3 text-[13px]" value={form.data.notes} onChange={(e) => form.setData('notes', e.target.value)} />
                    </Field>
                    <div className="flex justify-end gap-2 md:col-span-2">
                        <Button type="button" variant="outline" onClick={onClose}>
                            {t('إلغاء')}
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            {t('حفظ')}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
