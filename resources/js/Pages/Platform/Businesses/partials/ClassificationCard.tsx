import { type FormEvent } from 'react';
import { useForm } from '@inertiajs/react';
import { Check } from 'lucide-react';
import Field from '@/Components/Field';
import SectorIcon from '@/Components/SectorIcon';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Input } from '@/Components/ui/input';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export interface Classification {
    type: string | null;
    sector_ids: number[];
    /** قطاعُ باقتها — لا تخرج منه إلّا بترقية */
    plan_sector_id: number | null;
    sectors: { id: number; name: string; name_en: string | null; icon: string; active: boolean }[];
}

/** القطاعُ ونوعُ النشاط — تصنيفٌ وحدَه: لا باقةَ تتبدّل ولا ميزةَ تُفتح */
export default function ClassificationCard({ businessId, data }: { businessId: number; data: Classification }) {
    const t = useTranslate();
    const form = useForm({ type: data.type ?? '', sector_ids: data.sector_ids });
    const shown = data.sectors.filter((s) => s.active || data.sector_ids.includes(s.id));
    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.put(route('super-admin.businesses.classify', businessId), { preserveScroll: true });
    };

    return (
        <Card className="mb-6 p-5" data-testid="classification">
            <form onSubmit={submit} className="space-y-5">
                <Field label="القطاع" required error={form.errors.sector_ids}>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {shown.map((s) => {
                            const on = form.data.sector_ids.includes(s.id);
                            const fixed = s.id === data.plan_sector_id;

                            return (
                                <button
                                    key={s.id}
                                    type="button"
                                    aria-pressed={on}
                                    disabled={fixed && on}
                                    onClick={() => form.setData('sector_ids', on ? form.data.sector_ids.filter((x) => x !== s.id) : [...form.data.sector_ids, s.id])}
                                    className={cn(
                                        'flex items-center gap-3 rounded-[14px] border p-4 text-start transition-colors',
                                        on ? 'border-[#111] bg-[#f7f7f5]' : 'border-[var(--border-strong,#dcdcdc)] hover:bg-[#fafafa]',
                                    )}
                                >
                                    <SectorIcon icon={s.icon} className="size-5 shrink-0" />
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-sm font-semibold text-[#111]">{t(s.name)}</span>
                                        {fixed && <span className="block text-[12px] text-[#9ca3af]">{t('قطاع باقتها الحالية')}</span>}
                                    </span>
                                    {on && <Check className="size-4" />}
                                </button>
                            );
                        })}
                    </div>
                </Field>
                <Field label="نوع النشاط" required hint="اكتبه كما هو — مثال: ورد وهدايا، عطور وبخور" error={form.errors.type}>
                    <Input className="max-w-md" value={form.data.type} maxLength={100} onChange={(e) => form.setData('type', e.target.value)} />
                </Field>
                <p className="text-[12.5px] text-[#6b7280]">{t('تصنيفٌ لا يغيّر الباقة ولا المميزات ولا الأسعار.')}</p>
                <Button type="submit" loading={form.processing} disabled={!form.isDirty}>
                    {t('حفظ')}
                </Button>
            </form>
        </Card>
    );
}
