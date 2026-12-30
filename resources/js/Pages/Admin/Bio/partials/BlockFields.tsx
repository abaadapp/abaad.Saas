import { useState } from 'react';
import { ArrowDown, ArrowUp, Loader2, Plus, X } from 'lucide-react';
import Field from '@/Components/Field';
import Toggle from '@/Components/Toggle';
import { Button } from '@/Components/ui/button';
import { SelectBox } from '@/Components/ui/device-free';
import { Input } from '@/Components/ui/input';
import { useLatestJson } from '@/hooks/useLatestJson';
import { useTranslate } from '@/lib/i18n';
import { Choice, Note, Text, Tick } from './controls';
import type { Block, Choices, Data } from './document';
import { DAY_NAME, NETWORK_NAME } from './meta';

export interface FieldsProps {
    block: Block;
    choices: Choices;
    categories: { id: number; name: string }[];
    error: (field: string) => string | undefined;
    /** `key` للحقول التي تُكتب: كلُّ حروفها خطوةٌ واحدة في التراجع */
    set: (data: Data, key?: string) => void;
}
const select = 'h-10 w-full rounded-[10px] border border-[#e8e8e8] bg-white px-3 text-sm text-[#111] touch:h-11';
/** «example.om» كما يكتبه الناس، يصير رابطًا حين يترك الحقل */
const withScheme = (v: string) => (/^[a-z][a-z0-9+.-]*:/i.test(v.trim()) || !/^[^\s/@]+\.[^\s@]+$/.test(v.trim()) ? v : `https://${v.trim()}`);

export default function BlockFields({ block, choices, categories, error, set }: FieldsProps) {
    const t = useTranslate();
    const d = block.data;
    const id = (k: string) => `bio-${block.id}-${k}`;
    const text = (label: string, k: string, max: number, more: Partial<Parameters<typeof Text>[0]> = {}) => <Text key={k} id={id(k)} label={label} max={max} value={d[k] ?? ''} error={error(k)} onChange={(v) => set({ [k]: v }, k)} {...more} />;
    const url = (label: string, hint?: string) => text(label, 'url', 500, { ltr: true, hint, placeholder: 'https://', onBlur: () => withScheme(d.url ?? '') !== d.url && set({ url: withScheme(d.url ?? '') }) });

    switch (block.type) {
        case 'whatsapp':
            return <>{text('نص الزر', 'text', 40)}{text('رقم واتساب', 'number', 20, { ltr: true, hint: 'مع رمز الدولة، مثل 96890000000' })}{text('الرسالة الجاهزة', 'message', 300, { area: true })}</>;
        case 'link':
            return <>{text('نص الزر', 'text', 60)}{url('الرابط')}</>;
        case 'products':
            return (
                <>
                    {text('عنوان القسم', 'title', 60)}
                    <Choice label="طريقة العرض" value={d.view} options={[['grid', 'مربعات'], ['list', 'صفوف'], ['strip', 'تمرير']]} onChange={(view) => set({ view })} />
                    <Toggle label="زر «اطلب» عبر واتساب" on={d.order} onChange={(order) => set({ order })} />
                    <Products ids={d.ids ?? []} max={choices.limits.products} onChange={(ids) => set({ ids })} />
                </>
            );
        case 'menu':
            return (
                <>
                    {text('عنوان القائمة', 'title', 60)}
                    <Field label="التصنيف" htmlFor={id('category')} hint={categories.length ? 'تظهر أصنافه وأسعاره كما هي في أبعاد' : 'لا تصنيفات في متجرك بعد. أضفها من المنتجات.'}>
                        <SelectBox id={id('category')} value={d.category_id ?? ''} onChange={(e) => set({ category_id: e.target.value === '' ? null : Number(e.target.value) })} className={select}>
                            <option value="">{t('اختر تصنيفًا')}</option>
                            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </SelectBox>
                    </Field>
                </>
            );
        case 'offer':
            return (
                <>
                    {text('نص العرض', 'text', 120)}
                    {url('الرابط (اختياري)')}
                    <Field label="ينتهي في (اختياري)" htmlFor={id('ends')} error={error('ends_at')} hint="يختفي العرض وحده بعد هذا الوقت">
                        <div className="flex gap-2">
                            <Input id={id('ends')} type="datetime-local" value={d.ends_at ?? ''} onChange={(e) => set({ ends_at: e.target.value === '' ? null : e.target.value.slice(0, 16) })} />
                            {d.ends_at && <Button type="button" variant="ghost" size="icon" aria-label={t('أزل وقت الانتهاء')} onClick={() => set({ ends_at: null })}><X /></Button>}
                        </div>
                    </Field>
                </>
            );
        case 'social':
            return <Rows items={d.accounts ?? []} max={choices.limits.accounts} add="أضف حسابًا" blank={{ network: choices.networks[0], handle: '' }} onChange={(accounts, key) => set({ accounts }, key)}>
                {(a, put, i) => (
                    <>
                        <SelectBox aria-label={t('الشبكة')} value={a.network} onChange={(e) => put({ network: e.target.value })} className={select}>{choices.networks.map((n) => <option key={n} value={n}>{t(NETWORK_NAME[n] ?? n)}</option>)}</SelectBox>
                        <Text id={id(`handle-${i}`)} label="اسم الحساب" ltr max={61} value={a.handle} error={error(`accounts.${i}.handle`)} onChange={(handle) => put({ handle }, `handle-${i}`)} />
                    </>
                )}
            </Rows>;
        case 'map':
            return <>{text('العنوان', 'title', 80)}{url('رابط الخريطة', 'افتح موقعك في خرائط Google، ثم مشاركة، ثم انسخ الرابط')}</>;
        case 'hours':
            return <Hours d={d} choices={choices} error={error} set={set} top={text('العنوان', 'title', 60, { placeholder: t('ساعات العمل') })} bottom={text('ملاحظة', 'note', 120)} />;
        case 'delivery':
            return (
                <>
                    {text('العنوان', 'title', 60, { placeholder: t('التوصيل') })}
                    <Rows items={d.areas ?? []} max={choices.limits.areas} add="أضف منطقة" blank={{ name: '', fee: '', duration: '' }} onChange={(areas, key) => set({ areas }, key)}>
                        {(a, put, i) => (
                            <>
                                <Text id={id(`area-${i}`)} label="المنطقة" max={60} value={a.name} error={error(`areas.${i}.name`)} onChange={(name) => put({ name }, `name-${i}`)} />
                                <div className="grid grid-cols-2 gap-2">
                                    <Text id={id(`fee-${i}`)} label="الرسوم" ltr max={10} value={a.fee} placeholder="1.000" error={error(`areas.${i}.fee`)} onChange={(fee) => put({ fee }, `fee-${i}`)} />
                                    <Text id={id(`time-${i}`)} label="المدة" max={40} value={a.duration} error={error(`areas.${i}.duration`)} onChange={(duration) => put({ duration }, `time-${i}`)} />
                                </div>
                            </>
                        )}
                    </Rows>
                </>
            );
        case 'registration':
            return <><Choice label="النوع" value={d.kind} options={[['cr', 'سجل تجاري'], ['license', 'ترخيص']]} onChange={(kind) => set({ kind })} />{text('الرقم', 'number', 30, { ltr: true })}</>;
        default:
            return <Choice label="شكل الفاصل" value={d.shape} options={[['line', 'خط'], ['short', 'قصير'], ['dots', 'نقاط'], ['space', 'مسافة']]} onChange={(shape) => set({ shape })} />;
    }
}

function Rows<T extends Data>({ items, max, add, blank, onChange, children }: { items: T[]; max: number; add: string; blank: T; onChange: (items: T[], key?: string) => void; children: (item: T, put: (to: Partial<T>, key?: string) => void, i: number) => React.ReactNode }) {
    const t = useTranslate();

    return (
        <div className="space-y-2.5">
            {items.map((item, i) => (
                <div key={i} className="relative space-y-2.5 rounded-[10px] border border-[#e8e8e8] p-3 pe-11">
                    {children(item, (to, key) => onChange(items.map((x, j) => (j === i ? { ...x, ...to } : x)), key), i)}
                    <button type="button" aria-label={t('احذف')} title={t('احذف')} onClick={() => onChange(items.filter((_, j) => j !== i))} className="absolute end-1 top-1 grid size-9 place-items-center rounded-[8px] text-[#6b7280] hover:bg-[#f2f2f0] touch:size-11"><X aria-hidden className="size-4" /></button>
                </div>
            ))}
            <Button type="button" variant="outline" className="w-full" disabled={items.length >= max} onClick={() => onChange([...items, { ...blank }])}><Plus />{t(add)}</Button>
        </div>
    );
}

function Hours({ d, choices, error, set, top, bottom }: { d: Data; choices: Choices; error: FieldsProps['error']; set: FieldsProps['set']; top: React.ReactNode; bottom: React.ReactNode }) {
    const t = useTranslate();
    const days: Record<string, [string, string][]> = Object.fromEntries(choices.days.map((k) => [k, d.days?.[k] ?? []]));
    const put = (k: string, periods: [string, string][]) => set({ days: { ...days, [k]: periods } });
    const first = choices.days.find((k) => days[k].length);

    return (
        <>
            {top}
            <Toggle label="مغلق اليوم" hint="يرجع وحده غدًا" on={d.closed_on === choices.today} onChange={(on) => set({ closed_on: on ? choices.today : null })} />
            <div className="divide-y divide-[#efefee]">
                {choices.days.map((k) => (
                    <div key={k} className="space-y-2 py-2.5" role="group" aria-label={t(DAY_NAME[k])}>
                        <div className="flex min-h-9 items-center justify-between gap-2">
                            <span className="text-[14px] font-medium text-[#111]">{t(DAY_NAME[k])}</span>
                            {days[k].length === 0 && <span className="ms-auto text-[13px] text-[#62666d]">{t('مغلق')}</span>}
                            {days[k].length < 2 && <Button type="button" variant="ghost" size="sm" onClick={() => put(k, [...days[k], days[k].length ? ['16:00', '22:00'] : ['09:00', '13:00']])}><Plus />{t(days[k].length ? 'فترة ثانية' : 'أضف دوامًا')}</Button>}
                        </div>
                        {days[k].map(([a, z], i) => (
                            <div key={i} className="flex items-center gap-1.5">
                                <Input type="time" aria-label={t('من')} value={a} onChange={(e) => e.target.value && put(k, days[k].map((p, j) => (j === i ? [e.target.value.slice(0, 5), z] : p)))} />
                                <span aria-hidden className="text-[#62666d]">–</span>
                                <Input type="time" aria-label={t('إلى')} value={z} onChange={(e) => e.target.value && put(k, days[k].map((p, j) => (j === i ? [a, e.target.value.slice(0, 5)] : p)))} />
                                <Button type="button" variant="ghost" size="icon-sm" aria-label={t('احذف الفترة')} onClick={() => put(k, days[k].filter((_, j) => j !== i))}><X /></Button>
                            </div>
                        ))}
                        {error(`days.${k}`) && <p className="text-[12px] text-[#b91c1c]">{error(`days.${k}`)}</p>}
                    </div>
                ))}
            </div>
            {first && <Button type="button" variant="outline" className="w-full" onClick={() => set({ days: Object.fromEntries(choices.days.map((k) => [k, days[first]])) })}>{t('كرّر دوام :day على كل الأيام', { day: t(DAY_NAME[first]) })}</Button>}
            {bottom}
        </>
    );
}

interface Found { id: number; name: string; price: string; state: 'ok' | 'gone' | 'off' }
function Products({ ids, max, onChange }: { ids: number[]; max: number; onChange: (ids: number[]) => void }) {
    const t = useTranslate();
    const [q, setQ] = useState('');
    const picked = useLatestJson<{ items: Found[] }>(ids.length ? `${route('admin.bio.products')}?ids=${ids.join(',')}` : null, 0);
    const found = useLatestJson<{ items: Found[]; more: boolean }>(`${route('admin.bio.products')}?q=${encodeURIComponent(q)}`);
    // ما كان معروفًا يبقى مكتوبًا ريثما يصل الجواب: القائمةُ لا تومض مع كلّ ضغطة
    const [known, setKnown] = useState<Record<number, Found>>({});
    const fresh = [...(picked.data?.items ?? []), ...(found.data?.items ?? [])].filter((p) => JSON.stringify(known[p.id]) !== JSON.stringify(p));

    if (fresh.length) setKnown({ ...known, ...Object.fromEntries(fresh.map((p) => [p.id, p])) });
    const step = (i: number, by: number) => { const next = [...ids]; [next[i], next[i + by]] = [next[i + by], next[i]]; onChange(next); };
    const says = (p?: Found) => (!p ? '' : p.state === 'off' ? t('موقوف، لا يظهر') : p.state === 'gone' ? t('نفد') : p.price);

    return (
        <div className="space-y-2.5">
            <Note title={t('المصدر: منتجات أبعاد')}>{t('يتحدث الاسم والسعر والتوفر تلقائيًا')}</Note>
            {ids.length > 0 && (
                <div>
                    <p className="text-[13px] font-medium text-[#4b4b4b]">{t('المنتجات الظاهرة')} <span className="font-normal text-[#62666d]">{ids.length}/{max}</span></p>
                    <ol>
                        {ids.map((id, i) => (
                            <li key={id} className="flex min-h-11 items-center gap-0.5 border-b border-[#efefee] text-[14px]">
                                <span className="min-w-0 flex-1 truncate font-medium">{known[id]?.name ?? '…'}</span>
                                <span className="shrink-0 px-1 text-[13px] text-[#62666d]">{says(known[id])}</span>
                                <Button type="button" variant="ghost" size="icon-sm" disabled={i === 0} aria-label={t('ارفع :name', { name: known[id]?.name ?? '' })} onClick={() => step(i, -1)}><ArrowUp /></Button>
                                <Button type="button" variant="ghost" size="icon-sm" disabled={i === ids.length - 1} aria-label={t('أنزل :name', { name: known[id]?.name ?? '' })} onClick={() => step(i, 1)}><ArrowDown /></Button>
                                <Button type="button" variant="ghost" size="icon-sm" aria-label={t('أزل :name', { name: known[id]?.name ?? '' })} onClick={() => onChange(ids.filter((x) => x !== id))}><X /></Button>
                            </li>
                        ))}
                    </ol>
                </div>
            )}
            <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('ابحث في منتجاتك')} placeholder={t('ابحث في منتجاتك')} />
            {found.loading && <p className="flex items-center gap-2 text-[13px] text-[#62666d]"><Loader2 aria-hidden className="size-4 animate-spin" />{t('جارٍ البحث…')}</p>}
            {found.failed && <p className="text-[13px] text-[#b91c1c]">{t('تعذّر جلب المنتجات. تحقق من الاتصال ثم أعد البحث.')}</p>}
            {found.data && !found.data.items.length && <p className="text-[13px] text-[#62666d]">{t(q ? 'لا منتج بهذا الاسم.' : 'لا منتجات منشورة للزبائن بعد.')}</p>}
            {(found.data?.items ?? []).map((p) => {
                const on = ids.includes(p.id);

                return (
                    <button key={p.id} type="button" aria-pressed={on} disabled={!on && ids.length >= max} onClick={() => onChange(on ? ids.filter((x) => x !== p.id) : [...ids, p.id])} className="flex min-h-11 w-full items-center gap-2.5 border-b border-[#efefee] text-start text-[14px] font-medium text-[#111] disabled:opacity-40">
                        <Tick on={on} />
                        <span className="min-w-0 flex-1 truncate">{p.name}</span>
                        <span className="shrink-0 text-[13px] font-normal text-[#62666d]">{says(p)}</span>
                    </button>
                );
            })}
            {found.data?.more && <p className="text-[13px] text-[#62666d]">{t('هذه أول 30 نتيجة. اكتب جزءًا من الاسم لتصل إلى غيرها.')}</p>}
        </div>
    );
}
