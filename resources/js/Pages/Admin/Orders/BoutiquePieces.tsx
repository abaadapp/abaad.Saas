import { useState } from 'react';
import { router } from '@inertiajs/react';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { useTranslate } from '@/lib/i18n';
import type { VatWarning } from '@/lib/vat-review';
import ArchivedBoutiqueBadge from '@/Components/ArchivedBoutiqueBadge';

/**
 * قطعُ البوتيك في طلبٍ يُلغى — يُسأل عن كلّ قطعةٍ وكمّيّتها على حدة.
 *
 * عادت إلى الرفّ، أو تالفة، أو لم تعد، وما بقي «لم يُتحقَّق منه». ولا يُفترض أنّ
 * القطع كلَّها حالٌ واحدة: فضّةٌ عادت وعطرٌ تلف في باقةٍ واحدة. وما عاد
 * يُعكس مستحقُّه، وما لم يعد يبقى للبوتيك وخسارتُه على المتجر — يحسبه
 * الخادم (`BoutiqueDues::cancel`)، والشاشةُ تسأل فقط.
 */

export type BoutiquePiece = {
    id: number;
    product: string;
    boutique: string | null;
    quantity: number;
    /** لمن يقرأ مالَ البوتيك وحده */
    unit_price?: number;
    source: string;
    /** `null` لقطعةٍ حيّة في طلبٍ قائم، و`lost` أو `damaged` أو `unverified` لما بقي بعد الإلغاء */
    state: string | null;
};

type PieceKey = 'returned' | 'damaged' | 'lost';
/** و`damaged` يُرسل حين يُكتب فقط — فجوابٌ بلا تالفٍ كما كان يُرسل */
type Answer = Record<number, { returned: number; lost: number; damaged?: number }>;

/** بندُ بوتيكٍ حملته ورقةُ تسوية — مرتجعُه إشعارٌ مرتبطٌ بها (`BoutiqueReturns`) */
export type SheetLine = { id: number; name: string; quantity: number; sheet: string | null };

type LineAnswer = Record<number, { sellable: number; damaged: number }>;

/**
 * بندُ بوتيكٍ منفردٌ لم تحمله ورقةٌ بعد، في طلبٍ خرج من المحلّ — يُسأل عن حاله ولا إشعارَ له
 * (`BoutiqueReturns::onCancelBeforeSheet`): السليمةُ وحدها تعود إلى الرفّ، والتالفةُ والتي لم تعد
 * لا تدخله، وما لم يُقل حالُه «لم يُتحقَّق منها» — خارجَ الرفّ تُستلم بعدُ. والمالُ كما هو.
 * وقبل خروج الطلب لا يُرسله الخادم أصلًا: القطعةُ لم تغادر الرفّ.
 */
export type UnsettledLine = { id: number; name: string; quantity: number };

type UnsettledKey = 'sellable' | 'damaged' | 'lost';
type UnsettledAnswer = Record<number, Record<UnsettledKey, number>>;

const NO_UNSETTLED = { sellable: 0, damaged: 0, lost: 0 };

/** جوابُ البنود المنفردة يُرسل مع بنود الورقة في `lines` — أرقامُ البنود لا تتقاطع. ولا سليمَ إلّا ما كُتب */
export function linesPayload(lineAnswer: LineAnswer, unsettled: UnsettledLine[], unsettledAnswer: UnsettledAnswer) {
    const out: Record<number, { sellable: number; damaged: number; lost?: number }> = { ...lineAnswer };
    for (const l of unsettled) {
        const a = unsettledAnswer[l.id] ?? NO_UNSETTLED;
        out[l.id] = { sellable: a.sellable, damaged: a.damaged, lost: a.lost };
    }
    return out;
}

/** ما يُسأل عنه عند الإلغاء من بابٍ لا يحمل القطع — يُطلب ساعةَ الضغط (`BoutiqueReturns::cancelQuestion`) */
export type CancelQuestion = { pieces: BoutiquePiece[]; lines: SheetLine[]; unsettled: UnsettledLine[]; maybe_left?: UnsettledLine[]; left_shop: boolean; /** ضريبةٌ تبقى مستحقّةً حتى تُراجع: تُقال ولا تمنع */ vat?: VatWarning };

export const asksSomething = (q: CancelQuestion | null) =>
    !!q && (q.pieces.length > 0 || q.lines.length > 0 || q.unsettled.length > 0 || (q.maybe_left?.length ?? 0) > 0);

export async function fetchCancelQuestion(url: string): Promise<CancelQuestion | null> {
    try {
        const res = await fetch(url, {
            headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            credentials: 'same-origin',
        });
        return res.ok ? ((await res.json()) as CancelQuestion) : null;
    } catch {
        return null;
    }
}

const clamp = (n: number, max: number) => Math.max(0, Math.min(max, Math.floor(Number.isFinite(n) ? n : 0)));

/**
 * نافذةُ الإلغاء: لكلّ قطعةٍ كم عاد وكم لم يعد — والباقي لم يُتحقَّق منه.
 *
 * وبنودُ البوتيك التي حملتها ورقةٌ يُسأل عنها كذلك: كم عاد سليمًا وكم تالفًا،
 * والباقي لم يُستلم بعد فيبقى خارجَ الرفّ. ومَن يتحمّل حصّتَها يحسمه الخادم
 * بشرط الاتّفاقية أو يعرضه للمراجعة — الشاشةُ تسأل فقط.
 */
export function CancelWithPieces({ open, pieces, lines = [], unsettled: asked = [], maybeLeft = [], vat, onClose, onConfirm }: {
    /** جملةُ الضريبة التي تبقى، إن بقيت */
    vat?: string;
    open: boolean;
    pieces: BoutiquePiece[];
    lines?: SheetLine[];
    unsettled?: UnsettledLine[];
    /**
     * طلبٌ لا يُعرف أنّه خرج من المحلّ (قديمٌ عاد إلى «جاهز» قبل أن يُكتب خروجُه): بنودُه تُعرض خلف
     * «خرجت سابقًا» — فإن اختيرت سُئل عن حالها كما بعد الخروج، وإلّا بقيت كما اليوم (`cancelQuestion`).
     */
    maybeLeft?: UnsettledLine[];
    onClose: () => void;
    onConfirm: (answer: Answer, lineAnswer: ReturnType<typeof linesPayload>) => void;
}) {
    const t = useTranslate();
    const [answer, setAnswer] = useState<Answer>({});
    const [lineAnswer, setLineAnswer] = useState<LineAnswer>({});
    const [unsettledAnswer, setUnsettledAnswer] = useState<UnsettledAnswer>({});
    const [leftBefore, setLeftBefore] = useState(false);
    const unsettled = asked.length > 0 ? asked : leftBefore ? maybeLeft : [];

    const setUnsettled = (l: UnsettledLine, key: UnsettledKey, raw: string) =>
        setUnsettledAnswer((a) => {
            const cur = a[l.id] ?? NO_UNSETTLED;
            const other = cur.sellable + cur.damaged + cur.lost - cur[key];
            return { ...a, [l.id]: { ...cur, [key]: clamp(Number(raw), l.quantity - other) } };
        });

    const setLine = (l: SheetLine, key: 'sellable' | 'damaged', raw: string) =>
        setLineAnswer((a) => {
            const cur = a[l.id] ?? { sellable: 0, damaged: 0 };
            const other = key === 'sellable' ? cur.damaged : cur.sellable;
            return { ...a, [l.id]: { ...cur, [key]: clamp(Number(raw), l.quantity - other) } };
        });

    const set = (p: BoutiquePiece, key: PieceKey, raw: string) =>
        setAnswer((a) => {
            const cur = a[p.id] ?? { returned: 0, lost: 0 };
            const other = cur.returned + (cur.damaged ?? 0) + cur.lost - (cur[key] ?? 0);
            return { ...a, [p.id]: { ...cur, [key]: clamp(Number(raw), p.quantity - other) } };
        });

    return (
        <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
            <DialogContent data-testid="cancel-boutique-pieces">
                <DialogHeader>
                    <DialogTitle>{t('إلغاء الطلب — قطع البوتيك')}</DialogTitle>
                </DialogHeader>
                <div className="px-5 pb-5">
                {vat && <p className="mb-3 rounded-md bg-[#fffbeb] p-3 text-[13px] text-[#92400e]" data-testid="cancel-vat">{vat}</p>}
                {pieces.length > 0 && (
                    <p className="text-[13px] text-[#6b7280]">
                        {t('ما عاد إلى الرفّ يُعكس مستحقُّه. وما لم يعد أو لم يُتحقَّق منه يبقى للبوتيك وخسارتُه على المتجر.')}
                    </p>
                )}
                {asked.length === 0 && maybeLeft.length > 0 && (
                    <label className="mt-3 flex items-start gap-2 text-[13px] text-[#374151]" data-testid="cancel-left-before">
                        <input type="checkbox" className="mt-1" checked={leftBefore} onChange={(e) => setLeftBefore(e.target.checked)} />
                        <span>{t('خرجت قطع البوتيك من المحل سابقًا ثم عادت (طلب قديم): اسألني عن حالها. وبلا ذلك تعود إلى الرف كما هي.')}</span>
                    </label>
                )}
                {unsettled.length > 0 && (
                    <>
                        <p className="mt-3 text-[13px] text-[#6b7280]" data-testid="cancel-unsettled-lines-hint">
                            {t('قطع بوتيك خرجت إلى الزبون ولم تدخل ورقة تسوية: السليمة وحدها تعود إلى الرف، والتالفة والتي لم تعد لا تدخله، وما لم يُتحقَّق منه يبقى خارج الرف حتى يُستلم. ولا يتغيّر شيء من المال.')}
                        </p>
                        <ul className="mt-3 space-y-3">
                            {unsettled.map((l) => {
                                const a = unsettledAnswer[l.id] ?? NO_UNSETTLED;
                                return (
                                    <li key={l.id} className="rounded-[10px] border border-[var(--ui-border,#e8e8e8)] p-3" data-testid="cancel-unsettled-line">
                                        <p className="text-sm font-medium">{l.name} × {l.quantity}</p>
                                        <div className="mt-2 grid grid-cols-2 gap-2 text-[12px] sm:grid-cols-4">
                                            <label>{t('سليمة تعود إلى الرف')}
                                                <Input type="number" min="0" max={l.quantity} dir="ltr" value={String(a.sellable)}
                                                    onChange={(e) => setUnsettled(l, 'sellable', e.target.value)} aria-label={t('سليمة تعود إلى الرف')} />
                                            </label>
                                            <label>{t('تالفة')}
                                                <Input type="number" min="0" max={l.quantity} dir="ltr" value={String(a.damaged)}
                                                    onChange={(e) => setUnsettled(l, 'damaged', e.target.value)} aria-label={t('تالفة')} />
                                            </label>
                                            <label>{t('لم تعد')}
                                                <Input type="number" min="0" max={l.quantity} dir="ltr" value={String(a.lost)}
                                                    onChange={(e) => setUnsettled(l, 'lost', e.target.value)} aria-label={t('لم تعد')} />
                                            </label>
                                            <p className="self-end pb-2" data-testid="cancel-unsettled-line-open">
                                                {t('لم يُتحقَّق منها')}: {l.quantity - a.sellable - a.damaged - a.lost}
                                            </p>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    </>
                )}
                {lines.length > 0 && (
                    <>
                        <p className="mt-3 text-[13px] text-[#6b7280]" data-testid="cancel-sheet-lines-hint">
                            {t('بنود في ورقة تسوية صدرت: لا تُعدَّل الورقة، ويُكتب إشعار مرتجع مرتبط بها. وما لم يُستلم يبقى خارج الرفّ حتى يُستلم.')}
                        </p>
                        <ul className="mt-3 space-y-3">
                            {lines.map((l) => {
                                const a = lineAnswer[l.id] ?? { sellable: 0, damaged: 0 };
                                return (
                                    <li key={l.id} className="rounded-[10px] border border-[var(--ui-border,#e8e8e8)] p-3" data-testid="cancel-sheet-line">
                                        <p className="text-sm font-medium">{l.name} × {l.quantity} <span className="text-[#6b7280]">— {t('ورقة :sheet', { sheet: l.sheet ?? '—' })}</span></p>
                                        <div className="mt-2 grid grid-cols-3 gap-2 text-[12px]">
                                            <label>{t('عادت سليمة')}
                                                <Input type="number" min="0" max={l.quantity} dir="ltr" value={String(a.sellable)}
                                                    onChange={(e) => setLine(l, 'sellable', e.target.value)} aria-label={t('عادت سليمة')} />
                                            </label>
                                            <label>{t('تالفة أو لم تعد')}
                                                <Input type="number" min="0" max={l.quantity} dir="ltr" value={String(a.damaged)}
                                                    onChange={(e) => setLine(l, 'damaged', e.target.value)} aria-label={t('تالفة أو لم تعد')} />
                                            </label>
                                            <p className="self-end pb-2" data-testid="cancel-sheet-line-open">
                                                {t('لم تُستلم بعد')}: {l.quantity - a.sellable - a.damaged}
                                            </p>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    </>
                )}
                <ul className="mt-3 space-y-3">
                    {pieces.map((p) => {
                        const a = { damaged: 0, ...(answer[p.id] ?? { returned: 0, lost: 0 }) };
                        return (
                            <li key={p.id} className="rounded-[10px] border border-[var(--ui-border,#e8e8e8)] p-3" data-testid="cancel-piece">
                                <p className="text-sm font-medium">{p.product} × {p.quantity} <span className="text-[#6b7280]">— {p.boutique}</span> <ArchivedBoutiqueBadge name={p.boutique} /></p>
                                <div className="mt-2 grid grid-cols-2 gap-2 text-[12px] sm:grid-cols-4">
                                    <label>{t('عادت')}
                                        <Input type="number" min="0" max={p.quantity} dir="ltr" value={String(a.returned)}
                                            onChange={(e) => set(p, 'returned', e.target.value)} aria-label={t('عادت')} />
                                    </label>
                                    <label>{t('عادت تالفة')}
                                        <Input type="number" min="0" max={p.quantity} dir="ltr" value={String(a.damaged)}
                                            onChange={(e) => set(p, 'damaged', e.target.value)} aria-label={t('عادت تالفة')} />
                                    </label>
                                    <label>{t('لم تعد')}
                                        <Input type="number" min="0" max={p.quantity} dir="ltr" value={String(a.lost)}
                                            onChange={(e) => set(p, 'lost', e.target.value)} aria-label={t('لم تعد')} />
                                    </label>
                                    <p className="self-end pb-2" data-testid="cancel-piece-open">
                                        {t('لم يُتحقَّق منها')}: {p.quantity - a.returned - a.damaged - a.lost}
                                    </p>
                                </div>
                            </li>
                        );
                    })}
                </ul>
                <div className="mt-4 flex justify-end gap-2">
                    <Button variant="ghost" onClick={onClose}>{t('رجوع')}</Button>
                    <Button variant="danger" onClick={() => onConfirm(answer, linesPayload(lineAnswer, unsettled, unsettledAnswer))} data-testid="cancel-confirm">{t('ألغِ الطلب')}</Button>
                </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

/** بعد الإلغاء: قطعٌ بقي مستحقُّها — عادت الآن، أو تأكّد أنّها لن تعود */
export function KeptPieces({ orderNumber, pieces }: { orderNumber: string; pieces: BoutiquePiece[] }) {
    const t = useTranslate();
    const [back, setBack] = useState<Record<number, string>>({});
    const kept = pieces.filter((p) => p.state !== null);
    if (kept.length === 0) return null;

    const post = (action: 'returned' | 'lost' | 'damaged', id: number, qty: number) =>
        router.post(route('admin.orders.boutique-pieces', orderNumber), { action, pieces: { [id]: qty } }, { preserveScroll: true });

    return (
        <Card className="p-4" data-testid="kept-boutique-pieces">
            <p className="mb-2 text-sm font-semibold text-[#111]">{t('قطع بوتيك بقي مستحقُّها بعد الإلغاء')}</p>
            <ul className="space-y-2 text-sm">
                {kept.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                            {p.product} × {p.quantity} — {p.boutique} <ArchivedBoutiqueBadge name={p.boutique} />
                            <span className="text-[#6b7280]"> ({p.state === 'lost' ? t('لم تعد') : p.state === 'damaged' ? t('عادت تالفة') : t('لم يُتحقَّق منها')})</span>
                        </span>
                        <span className="flex items-center gap-2">
                            <Input className="w-16" type="number" min="1" max={p.quantity} dir="ltr"
                                value={back[p.id] ?? String(p.quantity)} aria-label={t('كم عاد')}
                                onChange={(e) => setBack((b) => ({ ...b, [p.id]: e.target.value }))} />
                            <Button size="sm" variant="outline" onClick={() => post('returned', p.id, clamp(Number(back[p.id] ?? p.quantity), p.quantity))}>
                                {t('عادت إلى الرفّ')}
                            </Button>
                            {p.state === 'unverified' && (
                                <>
                                    <Button size="sm" variant="ghost" onClick={() => post('damaged', p.id, p.quantity)}>{t('عادت تالفة')}</Button>
                                    <Button size="sm" variant="ghost" onClick={() => post('lost', p.id, p.quantity)}>{t('لن تعود')}</Button>
                                </>
                            )}
                        </span>
                    </li>
                ))}
            </ul>
        </Card>
    );
}

/** بعد المرتجع: قطعٌ من بنودٍ حملتها ورقةٌ لم تُستلم — كم عاد سليمًا وكم تالفًا */
export function AwaitingReturns({ orderNumber, notes }: { orderNumber: string; notes: SheetLine[] }) {
    const t = useTranslate();
    const [answer, setAnswer] = useState<LineAnswer>({});
    if (notes.length === 0) return null;

    const set = (n: SheetLine, key: 'sellable' | 'damaged', raw: string) =>
        setAnswer((a) => {
            const cur = a[n.id] ?? { sellable: 0, damaged: 0 };
            const other = key === 'sellable' ? cur.damaged : cur.sellable;
            return { ...a, [n.id]: { ...cur, [key]: clamp(Number(raw), n.quantity - other) } };
        });

    return (
        <Card className="p-4" data-testid="awaiting-boutique-returns">
            <p className="mb-2 text-sm font-semibold text-[#111]">{t('قطع بوتيك مرتجعة لم تُستلم بعد')}</p>
            <ul className="space-y-2 text-sm">
                {notes.map((n) => {
                    const a = answer[n.id] ?? { sellable: 0, damaged: 0 };
                    return (
                        <li key={n.id} className="flex flex-wrap items-center justify-between gap-2">
                            <span>{n.name} × {n.quantity} <span className="text-[#6b7280]">— {t('ورقة :sheet', { sheet: n.sheet ?? '—' })}</span></span>
                            <span className="flex items-center gap-2">
                                <Input className="w-16" type="number" min="0" max={n.quantity} dir="ltr" value={String(a.sellable)}
                                    aria-label={t('عادت سليمة')} onChange={(e) => set(n, 'sellable', e.target.value)} />
                                <Input className="w-16" type="number" min="0" max={n.quantity} dir="ltr" value={String(a.damaged)}
                                    aria-label={t('تالفة أو لم تعد')} onChange={(e) => set(n, 'damaged', e.target.value)} />
                                <Button size="sm" variant="outline" disabled={a.sellable + a.damaged === 0}
                                    onClick={() => router.post(route('admin.orders.boutique-returns', orderNumber),
                                        { note: n.id, sellable: a.sellable, damaged: a.damaged }, { preserveScroll: true })}>
                                    {t('سجّل الاستلام')}
                                </Button>
                            </span>
                        </li>
                    );
                })}
            </ul>
        </Card>
    );
}

/**
 * بعد الإلغاء: قطعُ بوتيكٍ منفردةٌ خرجت إلى الزبون و«لم يُتحقَّق منها» — تُستلم مرّةً:
 * كم سليمةً (تعود إلى الرفّ)، وكم تالفةً، وكم لم تعد — معًا بكمّيّتها (`BoutiqueReturns::receiveChecked`).
 */
export function UncheckedPieces({ orderNumber, checks }: { orderNumber: string; checks: UnsettledLine[] }) {
    const t = useTranslate();
    const [answer, setAnswer] = useState<UnsettledAnswer>({});
    if (checks.length === 0) return null;

    const set = (c: UnsettledLine, key: UnsettledKey, raw: string) =>
        setAnswer((a) => {
            const cur = a[c.id] ?? NO_UNSETTLED;
            const other = cur.sellable + cur.damaged + cur.lost - cur[key];
            return { ...a, [c.id]: { ...cur, [key]: clamp(Number(raw), c.quantity - other) } };
        });

    return (
        <Card className="p-4" data-testid="unchecked-boutique-pieces">
            <p className="mb-2 text-sm font-semibold text-[#111]">{t('قطع بوتيك لم يُتحقَّق منها بعد الإلغاء')}</p>
            <p className="mb-2 text-[12px] text-[#6b7280]">{t('السليمة وحدها تعود إلى الرف، ويمكن استلام بعضها والباقي ينتظر. ولا يتغيّر شيء من المال.')}</p>
            <ul className="space-y-2 text-sm">
                {checks.map((c) => {
                    const a = answer[c.id] ?? NO_UNSETTLED;
                    const total = a.sellable + a.damaged + a.lost;
                    return (
                        <li key={c.id} className="flex flex-wrap items-center justify-between gap-2" data-testid="unchecked-boutique-piece">
                            <span>{c.name} × {c.quantity}</span>
                            <span className="flex flex-wrap items-center gap-2">
                                <Input className="w-16" type="number" min="0" max={c.quantity} dir="ltr" value={String(a.sellable)}
                                    aria-label={t('سليمة تعود إلى الرف')} onChange={(e) => set(c, 'sellable', e.target.value)} />
                                <Input className="w-16" type="number" min="0" max={c.quantity} dir="ltr" value={String(a.damaged)}
                                    aria-label={t('تالفة')} onChange={(e) => set(c, 'damaged', e.target.value)} />
                                <Input className="w-16" type="number" min="0" max={c.quantity} dir="ltr" value={String(a.lost)}
                                    aria-label={t('لم تعد')} onChange={(e) => set(c, 'lost', e.target.value)} />
                                {/* كلُّها أو بعضُها — والباقي ينتظر. و`remaining` ما يراه الآن: نقرتان لا تستلمان مرّتين */}
                                <Button size="sm" variant="outline" disabled={total < 1 || total > c.quantity}
                                    onClick={() => router.post(route('admin.orders.boutique-checks', orderNumber),
                                        { check: c.id, remaining: c.quantity, sellable: a.sellable, damaged: a.damaged, lost: a.lost },
                                        { preserveScroll: true, onSuccess: () => setAnswer((x) => ({ ...x, [c.id]: NO_UNSETTLED })) })}>
                                    {t('سجّل الاستلام')}
                                </Button>
                            </span>
                        </li>
                    );
                })}
            </ul>
        </Card>
    );
}
