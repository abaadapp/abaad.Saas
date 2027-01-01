import { useState } from 'react';
import { ArrowDown, ArrowUp, Loader2, Plus, X } from 'lucide-react';
import Field from '@/Components/Field';
import Toggle from '@/Components/Toggle';
import { Button } from '@/Components/ui/button';
import { SelectBox } from '@/Components/ui/device-free';
import { Input } from '@/Components/ui/input';
import { useLatestJson } from '@/hooks/useLatestJson';
import { useTranslate } from '@/lib/i18n';
import { Bi, Choice, Note, Text, Tick } from './controls';
import ImageField from './ImageDrop';
import type { Block, Choices, Data } from './document';
import { DAY_NAME, LINK_ICON_NAME, NETWORK_NAME } from './meta';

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
    const bi = (label: string, k: string, max: number, more: Partial<Parameters<typeof Bi>[0]> = {}) => <Bi key={k} id={id(k)} label={label} max={max} field={k} data={d} set={set} error={error} {...more} />;
    const picture = (label = 'الصورة', k = 'image', key = 'focus') => <ImageField label={label} purpose="photo" path={d[k] ?? ''} focus={d[key]} onChange={(path, focus) => set({ [k]: path, [key]: focus })} />;

    switch (block.type) {
        case 'whatsapp':
            return <>{bi('نص الزر', 'text', 40, { placeholder: 'اطلب عبر واتساب' })}{text('رقم واتساب', 'number', 20, { ltr: true, hint: 'مع رمز الدولة، مثل 96890000000' })}{bi('الرسالة الجاهزة', 'message', 300, { area: true, hint: 'يجدها زبونك مكتوبة حين يفتح المحادثة' })}</>;
        case 'link':
            return (
                <>
                    {bi('نص الزر', 'text', 80, { placeholder: 'أحدث تشكيلاتنا' })}
                    {url('الرابط')}
                    {bi('وصف قصير', 'desc', 100, { hint: 'سطر تحت نص الزر، إن شئت' })}
                    <Choice label="الشكل" value={d.shape ?? ''} options={[['', 'صف'], ['card', 'بطاقة بصورة'], ['tile', 'مربع']]} onChange={(shape) => set({ shape })} />
                    <Choice label="الأيقونة" value={!d.icon ? '' : d.icon === 'none' || d.icon === 'own' ? d.icon : 'pick'} options={[['', 'تلقائي'], ['pick', 'أختارها'], ['own', 'صورتي'], ['none', 'بدون']]} onChange={(v) => set({ icon: v === 'pick' ? 'link' : v })} />
                    {!d.icon && <p className="text-[12px] text-[#62666d]">{t('نعرف المنصة من الرابط ونضع أيقونتها.')}</p>}
                    {d.icon && d.icon !== 'none' && d.icon !== 'own' && (
                        <Field label="المنصة" htmlFor={id('icon')}>
                            <SelectBox id={id('icon')} value={d.icon} onChange={(e) => set({ icon: e.target.value })} className={select}>
                                {Object.entries(LINK_ICON_NAME).map(([k, name]) => <option key={k} value={k}>{t(name)}</option>)}
                            </SelectBox>
                        </Field>
                    )}
                    {(d.shape || d.icon === 'own') && picture('صورة الزر')}
                    {d.shape === 'tile' && <p className="text-[12px] text-[#62666d]">{t('مربعان متتاليان يقفان جنبًا إلى جنب.')}</p>}
                </>
            );
        case 'product':
            return <ProductCard d={d} id={id} set={set} bi={bi} url={url('رابط (اختياري)', 'بلا رابط يطلبه زبونك عبر واتساب')} price={text('السعر', 'price', 10, { ltr: true, placeholder: '1.000' })} picture={picture()} />;
        case 'text':
            return <>{bi('العنوان', 'title', 60)}{bi('النص', 'body', 1000, { area: true })}<Choice label="المحاذاة" value={d.align} options={[['start', 'البداية'], ['center', 'وسط']]} onChange={(align) => set({ align })} /></>;
        case 'image':
            return <>{picture()}{bi('وصف الصورة لمن لا يراها', 'alt', 120)}{bi('تعليق تحتها', 'caption', 120)}{url('الرابط (اختياري)')}</>;
        case 'video':
            return <>{bi('العنوان', 'title', 100)}{url('رابط الفيديو', 'يفتح في موقعه حين يضغط زبونك')}{picture('صورة مصغرة (اختياري)')}</>;
        case 'gallery':
            return (
                <>
                    {bi('العنوان', 'title', 60)}
                    <Rows items={d.images ?? []} max={choices.limits.images} add="أضف صورة" blank={{ image: '', alt: '', url: '' } as Data} onChange={(images, key) => set({ images }, key)}>
                        {(a, put, i) => (
                            <>
                                <ImageField label={t('الصورة :n', { n: i + 1 })} purpose="photo" path={a.image ?? ''} focus={a.focus} onChange={(image, focus) => put({ image, focus })} />
                                <Bi id={id(`alt-${i}`)} label="وصف الصورة لمن لا يراها" max={120} field="alt" data={a} set={(x, key) => put(x, `${key}-${i}`)} />
                                <Text id={id(`url-${i}`)} label="الرابط (اختياري)" ltr max={500} value={a.url ?? ''} placeholder="https://" error={error(`images.${i}.url`)} onChange={(u) => put({ url: u }, `url-${i}`)} />
                            </>
                        )}
                    </Rows>
                </>
            );
        case 'items':
            return (
                <>
                    {bi('عنوان القسم', 'title', 60)}
                    <Choice label="طريقة العرض" value={d.view} options={[['grid', 'مربعات'], ['list', 'صفوف']]} onChange={(view) => set({ view })} />
                    <Rows items={d.items ?? []} max={choices.limits.items} add="أضف صنفًا" blank={{ name: '', price: '', image: '', url: '' } as Data} onChange={(items, key) => set({ items }, key)}>
                        {(a, put, i) => (
                            <>
                                <Bi id={id(`name-${i}`)} label="اسم الصنف" max={80} field="name" data={a} set={(x, key) => put(x, `${key}-${i}`)} />
                                <Text id={id(`price-${i}`)} label="السعر" ltr max={10} value={a.price ?? ''} placeholder="1.000" error={error(`items.${i}.price`)} onChange={(price) => put({ price }, `price-${i}`)} />
                                <Bi id={id(`note-${i}`)} label="ملاحظة" max={120} field="note" data={a} set={(x, key) => put(x, `${key}-${i}`)} />
                                <ImageField label="صورة الصنف" purpose="photo" path={a.image ?? ''} focus={a.focus} onChange={(image, focus) => put({ image, focus })} />
                                <Text id={id(`url-${i}`)} label="رابط (اختياري)" ltr max={500} value={a.url ?? ''} placeholder="https://" error={error(`items.${i}.url`)} onChange={(u) => put({ url: u }, `url-${i}`)} />
                            </>
                        )}
                    </Rows>
                </>
            );
        case 'contact':
            return <>{bi('العنوان', 'title', 60, { placeholder: 'تواصل معنا' })}{text('رقم الاتصال', 'phone', 20, { ltr: true, hint: 'مع رمز الدولة، مثل 96890000000' })}{text('البريد الإلكتروني', 'email', 120, { ltr: true, placeholder: 'name@example.com' })}</>;
        case 'products':
            return (
                <>
                    {bi('عنوان القسم', 'title', 60)}
                    <Choice label="طريقة العرض" value={d.view} options={[['grid', 'مربعات'], ['list', 'صفوف'], ['strip', 'تمرير']]} onChange={(view) => set({ view })} />
                    <Toggle label="زر «اطلب» عبر واتساب" on={d.order} onChange={(order) => set({ order })} />
                    <Products ids={d.ids ?? []} max={choices.limits.products} onChange={(ids) => set({ ids })} />
                </>
            );
        case 'menu':
            return (
                <>
                    {bi('عنوان القائمة', 'title', 60)}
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
                    {bi('نص العرض', 'text', 120, { placeholder: 'خصم على أول طلب' })}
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
            return <>{bi('العنوان', 'title', 80)}{url('رابط الخريطة', 'افتح موقعك في خرائط Google، ثم مشاركة، ثم انسخ الرابط')}</>;
        case 'hours':
            return <Hours d={d} choices={choices} error={error} set={set} top={bi('العنوان', 'title', 60, { placeholder: 'ساعات العمل' })} bottom={bi('ملاحظة', 'note', 120)} />;
        case 'delivery':
            return (
                <>
                    {bi('العنوان', 'title', 60, { placeholder: 'التوصيل' })}
                    <Rows items={d.areas ?? []} max={choices.limits.areas} add="أضف منطقة" blank={{ name: '', fee: '', duration: '' }} onChange={(areas, key) => set({ areas }, key)}>
                        {(a, put, i) => (
                            <>
                                <Bi id={id(`area-${i}`)} label="المنطقة" max={60} field="name" data={a} set={(x, key) => put(x, `${key}-${i}`)} />
                                <div className="grid grid-cols-2 gap-2">
                                    <Text id={id(`fee-${i}`)} label="الرسوم" ltr max={10} value={a.fee} placeholder="1.000" error={error(`areas.${i}.fee`)} onChange={(fee) => put({ fee }, `fee-${i}`)} />
                                    <Bi id={id(`time-${i}`)} label="المدة" max={40} field="duration" data={a} set={(x, key) => put(x, `${key}-${i}`)} />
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

interface Found_ { id: number; name: string; price: string; state: 'ok' | 'gone' | 'off' }
/** بطاقةُ منتجٍ واحد: من مخزون المتجر (اسمُه وسعرُه وصورتُه تتبعه) أو مكتوبةٌ باليد */
function ProductCard({ d, id, set, bi, url, price, picture }: { d: Data; id: (k: string) => string; set: FieldsProps['set']; bi: (label: string, k: string, max: number, more?: Partial<Parameters<typeof Bi>[0]>) => React.ReactNode; url: React.ReactNode; price: React.ReactNode; picture: React.ReactNode }) {
    const t = useTranslate();
    const [q, setQ] = useState('');
    const found = useLatestJson<{ items: Found_[] }>(`${route('admin.bio.products')}?q=${encodeURIComponent(q)}`);
    const picked = useLatestJson<{ items: Found_[] }>(d.product ? `${route('admin.bio.products')}?ids=${d.product}` : null, 0);

    return (
        <>
            {d.product ? (
                <div className="flex items-center gap-2 rounded-[10px] bg-[#f7f8f9] px-3 py-2 text-[13px]">
                    <span className="min-w-0 flex-1"><b className="block truncate text-[14px] text-[#111]">{picked.data?.items[0]?.name ?? '…'}</b>{t('من منتجات أبعاد: الاسم والسعر والصورة تتبعه')}</span>
                    <Button type="button" variant="ghost" size="sm" onClick={() => set({ product: null })}>{t('اكتبه بيدي')}</Button>
                </div>
            ) : (
                <div className="space-y-1">
                    <Input type="search" id={id('find')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('ابحث في منتجاتك')} placeholder={t('ابحث في منتجاتك')} />
                    {q !== '' && (found.data?.items ?? []).slice(0, 6).map((p) => (
                        <button key={p.id} type="button" onClick={() => { set({ product: p.id, name: '', price: '', image: '' }); setQ(''); }} className="flex min-h-11 w-full items-center justify-between gap-2 border-b border-[#efefee] text-start text-[14px] text-[#111]"><span className="truncate">{p.name}</span><span className="shrink-0 text-[13px] text-[#62666d]">{p.price}</span></button>
                    ))}
                </div>
            )}
            {!!d.product && picked.data && (picked.data.items[0]?.state ?? 'off') === 'off' && <p role="alert" className="rounded-[10px] bg-[#fffbeb] px-3 py-2 text-[12px] text-[#92400e]">{t('منتجه لم يعد معروضًا في متجرك: لا يراه زبونك')}</p>}
            {bi('اسم المنتج', 'name', 80, d.product ? { hint: 'اتركه فارغًا ليبقى اسمه في أبعاد' } : {})}
            {!d.product && price}
            {picture}
            {url}
            {bi('نص الزر', 'button', 20, { placeholder: 'اطلب' })}
            <Toggle label="اكتب «رابط إعلاني» بجانب الزر" on={!!d.ad} onChange={(ad) => set({ ad })} />
        </>
    );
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
