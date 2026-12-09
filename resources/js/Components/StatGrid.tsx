import { useEffect, useState, type HTMLAttributes } from 'react';
import { Link } from '@inertiajs/react';
import { Check, Plus, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import StatCard, { type Stat } from '@/Components/StatCard';
import { Button } from '@/Components/ui/button';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** بطاقة اختيارية من مقاييس التقارير */
export interface CatalogStat extends Stat {
    key: string;
    /** قسمها في التقارير — البطاقة سؤال، وقسمها الجواب المفصَّل */
    url?: string | null;
}

interface Props {
    stats: Stat[];
    storageKey: string;
    /** ما يمكن إضافته: يُعرض في وضع التخصيص ولا يظهر ما لم يُختر */
    catalog?: CatalogStat[];
}

/**
 * شبكةُ بطاقات المؤشرات الموحَّدة — لكلّ صفحةٍ فيها بطاقات (قرار المالك 2026-12-09).
 *
 * عمودٌ على الشاشة الضيّقة، وعمودان من 420px (الجوّال العريض والجهاز اللوحيّ)،
 * وأربعةٌ من 1280px حين تتّسع مساحةُ المحتوى بجوار القائمة الجانبيّة. والمسافةُ
 * 16px (`gap-4`) بين البطاقات والصفوف. و`auto-rows-fr` — من عمودين فصاعدًا، فالعمودُ الواحد على الجوّال لا يُمدّ بلا داعٍ — يسوّي ارتفاعَ الصفوف
 * المتجاورة بأطولها — والبطاقةُ تملأ خليّتها (`StatCard`)، فلا يُقصّ شيء.
 */
export const STAT_GRID = 'grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 min-[420px]:auto-rows-fr xl:grid-cols-4';

export function StatCards({ children, className, ...rest }: HTMLAttributes<HTMLDivElement>) {
    return (
        <div className={cn(STAT_GRID, className)} {...rest}>
            {children}
        </div>
    );
}

/** معرّفُ البطاقة في التخصيص — مفتاحُها الثابت، وإلّا عنوانُها كما كان */
export const statId = (s: Stat): string => s.key ?? s.label;

/**
 * إخفاءٌ حُفظ بعنوانٍ قديم يُنقل إلى مفتاح البطاقة — فلا يفقد التاجرُ تخصيصَه
 * حين صار العنوانُ يتبع الفترة («مبيعات الشهر» ← «مبيعات السنة»).
 */
export function migrateHidden(hidden: string[], stats: Stat[]): string[] {
    const next = hidden.map((h) => {
        const owner = stats.find((s) => s.key && s.key !== h && (s.aliases ?? []).includes(h));

        return owner?.key ?? h;
    });

    return Array.from(new Set(next));
}

/**
 * شبكة المؤشرات القابلة للتخصيص.
 *
 * لكل تاجر أرقامه التي تهمّه: مقهى لا يعنيه «العملاء المتعثّرون»، ومتجر
 * جملة لا يعنيه «متوسط الطلب». فيخفي ما لا يريد، ويضيف ما يريد من مقاييس
 * التقارير — لا قائمة ثابتة يرضى بها كما هي.
 *
 * الحفظ في localStorage عن قصد لا في الخادم: هذا تفضيل عرض لا بيانات
 * عمل — ولا يستحق طلب شبكة عند كل نقرة. التسمية هي المفتاح لأن ترتيب
 * البطاقات قد يتغيّر بين الإصدارات بينما تسمياتها ثابتة.
 */
export default function StatGrid({ stats, storageKey, catalog = [] }: Props) {
    const t = useTranslate();
    const key = `abaad:stats:${storageKey}:hidden`;
    const addedKey = `abaad:stats:${storageKey}:added`;

    const [editing, setEditing] = useState(false);
    const [hidden, setHidden] = useState<string[]>([]);
    const [added, setAdded] = useState<string[]>([]);

    // القراءة بعد التركيب: localStorage غير متاح أثناء التصيير الأول
    useEffect(() => {
        const read = (k: string): string[] => {
            try {
                const raw = localStorage.getItem(k);
                return raw ? (JSON.parse(raw) as string[]) : [];
            } catch {
                // تخزين معطّل أو قيمة تالفة — نعود إلى الافتراضي
                return [];
            }
        };
        setHidden(read(key));
        setAdded(read(addedKey));
    }, [key, addedKey]);

    const write = (k: string, next: string[], set: (v: string[]) => void) => {
        set(next);
        try {
            localStorage.setItem(k, JSON.stringify(next));
        } catch {
            // وضع التصفّح الخاص قد يمنع الكتابة — الاختيار يبقى لهذه الجلسة
        }
    };

    /**
     * العودة إلى الافتراضي — بضغطة، لا بطاقةً بطاقة.
     *
     * من أخفى ستّ بطاقاتٍ وأراد ردَّها كان يضغط ستّ مرّات على أسمائها في شريط
     * «أضف»، ولا شيء يقول له إنّ الافتراضيّ شيءٌ يُستعاد. والحفظ في المتصفّح
     * وحده — لا سبيل إلى ردّه من الخادم، فالسبيل زرٌّ هنا.
     */
    const customised = hidden.length > 0 || added.length > 0;

    const restore = () => {
        write(key, [], setHidden);
        write(addedKey, [], setAdded);
    };

    // بطاقة أُزيلت من الخادم لا يجوز أن تبقى عالقة في قائمة المخفيّات
    const migrated = migrateHidden(hidden, stats);
    const ids = stats.map(statId);
    const hiddenNow = migrated.filter((l) => ids.includes(l));
    const catalogKeys = catalog.map((c) => c.key);
    const addedNow = added.filter((k) => catalogKeys.includes(k));

    const visible = stats.filter((s) => !hiddenNow.includes(statId(s)));
    const extras = catalog.filter((c) => addedNow.includes(c.key));
    const available = catalog.filter((c) => !addedNow.includes(c.key));

    interface Shown {
        stat: Stat;
        id: string;
        url?: string | null;
        remove: () => void;
    }

    const shown: Shown[] = [
        ...visible.map((s) => ({ stat: s, id: statId(s), remove: () => write(key, [...hiddenNow, statId(s)], setHidden) })),
        ...extras.map((c) => ({
            stat: c as Stat,
            id: c.key,
            url: c.url,
            remove: () => write(addedKey, addedNow.filter((k) => k !== c.key), setAdded),
        })),
    ];

    return (
        <div>
            <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
                {editing && (
                    <div className="me-auto flex flex-wrap items-center gap-1.5">
                        <span className="text-[12px] text-[#9ca3af]">{t('أضف:')}</span>
                        {hiddenNow.length === 0 && available.length === 0 ? (
                            <span className="text-[12px] text-[#c4c4c4]">{t('لا شيء')}</span>
                        ) : (
                            <>
                                {/* المخفيّة تعود، والاختيارية تُضاف — كلاهما «إضافة» عند التاجر */}
                                {hiddenNow.map((id) => (
                                    <button
                                        key={id}
                                        type="button"
                                        onClick={() => write(key, hiddenNow.filter((l) => l !== id), setHidden)}
                                        className="inline-flex items-center gap-1 rounded-full bg-[#f2f2f0] px-2.5 py-1 text-[12px] text-[#6b7280] transition-colors hover:bg-[#e8e8e6]"
                                    >
                                        <Plus className="size-3" />
                                        {t(stats.find((s) => statId(s) === id)?.label ?? id)}
                                    </button>
                                ))}
                                {available.map((c) => (
                                    <button
                                        key={c.key}
                                        type="button"
                                        onClick={() => write(addedKey, [...addedNow, c.key], setAdded)}
                                        className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#d1d5db] px-2.5 py-1 text-[12px] text-[#6b7280] transition-colors hover:border-[#111] hover:text-[#111]"
                                    >
                                        <Plus className="size-3" />
                                        {c.label}
                                    </button>
                                ))}
                            </>
                        )}
                    </div>
                )}
                {editing && customised && (
                    <Button type="button" variant="outline" size="sm" onClick={restore}>
                        <RotateCcw />
                        {t('إعادة الافتراضي')}
                    </Button>
                )}
                <Button
                    type="button"
                    variant={editing ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => setEditing(!editing)}
                >
                    {editing ? <Check /> : <SlidersHorizontal />}
                    {t(editing ? 'تم' : 'تخصيص')}
                </Button>
            </div>

            <div className={STAT_GRID} data-testid="stat-grid">
                {shown.map((item, i) => {
                    const card = <StatCard stat={item.stat} index={i} />;

                    return (
                        <div key={item.id} className="relative h-full">
                            {/* البطاقة المضافة تقود إلى قسمها — ما لم نكن نخصّص،
                                فالنقر حينها يعني الحذف لا التنقّل */}
                            {item.url && !editing ? (
                                <Link href={item.url} className="block h-full">
                                    {card}
                                </Link>
                            ) : (
                                card
                            )}
                            {editing && (
                                <button
                                    type="button"
                                    onClick={item.remove}
                                    title={t('إخفاء البطاقة')}
                                    className="absolute end-2 top-2 z-10 flex size-6 items-center justify-center rounded-full bg-[#111] text-white transition-opacity hover:opacity-80"
                                >
                                    <X className="size-3.5" />
                                    <span className="sr-only">{t('إخفاء البطاقة')}</span>
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>

            {shown.length === 0 && (
                <p className="rounded-[14px] border border-dashed border-[var(--ui-border,#e8e8e8)] py-10 text-center text-sm text-[#9ca3af]">
                    {t('كل البطاقات مخفية — اضغط «تخصيص» ثمّ «إعادة الافتراضي».')}
                </p>
            )}
        </div>
    );
}
