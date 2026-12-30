import { useCallback, useEffect, useRef, useState } from 'react';
import { SelectBox } from '@/Components/ui/device-free';
import { Archive as ArchiveIcon, Download, FileStack, MessageCircle, Send } from 'lucide-react';
import CopyButton from '@/Components/CopyButton';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { csrfHeaders } from '@/lib/csrf';
import { useTranslate } from '@/lib/i18n';

type Kind = 'invoice' | 'contract' | 'file' | 'link';

type Archive = 'not_due' | 'kept' | 'regenerated' | 'lost' | 'missing';

interface InvoiceRow {
    id: number;
    number: string;
    amount: string | number | null;
    issued_at: string | null;
    paid: boolean;
    kind: string;
    note: string | null;
    new_paper: boolean;
    archive: Archive;
}

interface Doc {
    number: string;
    signer?: string | null;
    signer_role?: string | null;
    signed_at: string | null;
    url: string;
}

interface Pending {
    required: boolean;
    number: string | null;
    status: string;
    show_url: string | null;
    blockers: string[];
}

interface State {
    file: {
        invoice: (InvoiceRow & { url: string }) | null;
        invoices: InvoiceRow[];
        agreement: Doc | null;
        own: Doc[];
        addenda: Doc[];
        pending_addendum: Pending | null;
        missing: string[];
        full_url: string;
        send_url: string;
        archive_url: string;
        addendum_url: string;
        link_revoke_url: string | null;
        link_reissue_url: string | null;
    };
    line: boolean;
    window_open: boolean;
    blocked: Record<Kind, string | null>;
    has: Record<Kind, boolean>;
    chat_url: string | null;
    link_url: string | null;
    /** الإرسالُ للعميل لما بعد تأكيد السداد */
    paid?: boolean;
    link?: { state: 'unavailable' | 'none' | 'active' | 'expired' | 'revoked'; expires_at: string | null; days: number } | null;
    sends: {
        id: number;
        kind: string;
        status: string;
        error: string | null;
        invoice?: string | null;
        at: string | null;
    }[];
    made?: { kind: string; state: string; message: string | null }[];
}

const INVOICE_KIND: Record<string, string> = {
    first: 'الاشتراك الأول',
    renewal: 'تجديد',
    upgrade: 'ترقية',
    addon: 'إضافات',
    addon_renewal: 'تجديد إضافة',
    messages: 'حزمة رسائل',
    subscription: 'اشتراك',
};

const ARCHIVE: Record<string, { label: string; variant: 'neutral' | 'warning' | 'danger' }> = {
    kept: { label: 'محفوظة بأصلها', variant: 'neutral' },
    regenerated: {
        label: 'محفوظة — أُعيد توليدها (الأصل الأول ضاع)',
        variant: 'warning',
    },
    lost: {
        label: 'الأصل المحفوظ ضاع أو تغيّر — لا يُقدَّم على أنه الأصل',
        variant: 'danger',
    },
    missing: { label: 'لم تُحفظ بعد', variant: 'warning' },
};

/** ما يختاره المدير — «الفاتورة والاتفاقية» ملفّان برسالتين، لكلٍّ حالُها */
const CHOICES: { key: string; label: string; kinds: Kind[] }[] = [
    { key: 'invoice', label: 'الفاتورة النهائية PDF', kinds: ['invoice'] },
    { key: 'contract', label: 'الاتفاقية الموقّعة', kinds: ['contract'] },
    {
        key: 'both',
        label: 'الفاتورة والاتفاقية معًا',
        kinds: ['invoice', 'contract'],
    },
    { key: 'file', label: 'ملف الاشتراك الكامل', kinds: ['file'] },
    { key: 'link', label: 'الرابط الآمن', kinds: ['link'] },
];

const KIND_LABEL: Record<string, string> = {
    invoice: 'الفاتورة النهائية',
    contract: 'الاتفاقية الموقّعة',
    file: 'ملف الاشتراك الكامل',
    link: 'الرابط الآمن',
    pdf: 'ملف الوثيقة المبدئية',
};

/** حالُ الإرسال كما قالها Meta — «في الطابور» ليست تسليمًا */
const SEND_STATUS: Record<string, { label: string; variant: 'success' | 'warning' | 'neutral' | 'danger' }> = {
    queued: { label: 'في الطابور — لم يؤكَّد التسليم', variant: 'warning' },
    sent: { label: 'أُرسلت', variant: 'neutral' },
    delivered: { label: 'وصلت', variant: 'success' },
    read: { label: 'قُرئت', variant: 'success' },
    failed: { label: 'فشلت', variant: 'danger' },
    unavailable: { label: 'لم تُرسل', variant: 'danger' },
};

/**
 * ملفُّ اشتراك الشركة: الفاتورةُ النهائيّة والاتفاقيةُ الموقّعة والملحقات — كلٌّ يُحمَّل وحدَه، أو كلُّها في ملفٍّ واحد.
 *
 * و«إرسال الفاتورة للعميل» باختيار المدير، من رقم أبعاد، **داخل نافذة المحادثة وحدَها** وبلا قالب Meta. خارجَ
 * النافذة لا إرسالَ آليًّا: يُقال السببُ ويُعرض التحميلُ ونسخُ الرابط وفتحُ المحادثة — وهذه مشاركةٌ يدويّةٌ لا
 * تُسجَّل إرسالًا. وحالُ كلّ رسالةٍ ما قاله Meta لا ما ضُغط.
 */
export default function SubscriptionFileCard({ stateUrl }: { stateUrl: string }) {
    const t = useTranslate();
    const [s, setS] = useState<State | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [signLink, setSignLink] = useState<string | null>(null);
    const [open, setOpen] = useState(false);
    const [choice, setChoice] = useState('invoice');
    const [busy, setBusy] = useState(false);
    const [invoiceId, setInvoiceId] = useState<number | null>(null);
    const seq = useRef(0);

    const load = useCallback(
        async (invoice: number | null = null) => {
            const mine = ++seq.current;
            const url = invoice ? `${stateUrl}${stateUrl.includes('?') ? '&' : '?'}invoice=${invoice}` : stateUrl;
            try {
                const r = await fetch(url, {
                    headers: { Accept: 'application/json' },
                    credentials: 'same-origin',
                });
                if (!r.ok) throw new Error(String(r.status));
                const body = (await r.json()) as State;
                if (mine !== seq.current) return;
                setS(body);
                setInvoiceId(body.file.invoice?.id ?? invoice);
                setError(null);
            } catch {
                if (mine === seq.current) setError('تعذّر تحميل ملف الاشتراك — أعد المحاولة.');
            }
        },
        [stateUrl],
    );

    useEffect(() => {
        void load();
    }, [load]);

    if (error && !s)
        return (
            <Card className="mt-6 p-5 text-sm text-[#b91c1c]" data-testid="subscription-file-error">
                {t(error)}{' '}
                <button type="button" className="underline" onClick={() => void load()}>
                    {t('إعادة المحاولة')}
                </button>
            </Card>
        );
    if (!s) return null;

    const { file } = s;
    const inv = file.invoice;
    const picked = CHOICES.find((c) => c.key === choice) ?? CHOICES[0];
    const why = picked.kinds.map((k) => s.blocked[k]).find((w) => !!w) ?? null;
    const canFull = file.missing.length === 0 && s.has?.file !== false;

    const choose = (id: number) => {
        setNotice(null);
        setSignLink(null);
        setInvoiceId(id);
        void load(id);
    };

    /** يُرسل طلبًا ويقرأ ردَّه: ما فيه `file` يحلّ محلّ الحالة، وما سواه رسالة */
    const post = async (url: string, payload: Record<string, unknown>, fail: string) => {
        setBusy(true);
        setNotice(null);
        try {
            const r = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...csrfHeaders(),
                },
                credentials: 'same-origin',
                body: JSON.stringify(payload),
            });
            const body = (await r.json().catch(() => ({}))) as Partial<State> & {
                message?: string;
                sign_url?: string | null;
            };
            if (!r.ok) {
                setError(body.message ?? fail);
                return null;
            }
            setError(null);
            if (body.file) setS(body as State);

            return body;
        } catch {
            setError(fail);

            return null;
        } finally {
            setBusy(false);
        }
    };

    const send = async () => {
        if (!inv) return;
        await post(file.send_url, { kinds: picked.kinds, invoice: inv.id }, 'تعذّر الإرسال.');
    };

    const keep = async () => {
        const body = await post(file.archive_url, {}, 'تعذّرت إعادة حفظ النسخة.');
        if (body?.message) setNotice(body.message);
    };

    const revokeLink = async () => {
        if (!file.link_revoke_url) return;
        const body = await post(file.link_revoke_url, {}, 'تعذّر إلغاء الرابط.');
        if (body?.message) setNotice(body.message);
    };

    const reissueLink = async () => {
        if (!file.link_reissue_url) return;
        const body = await post(file.link_reissue_url, {}, 'تعذّر إصدار رابط جديد.');
        if (body?.message) setNotice(body.message);
    };

    const prepare = async () => {
        const body = await post(file.addendum_url, {}, 'تعذّر تجهيز الملحق.');
        if (body) setSignLink(body.sign_url ?? null);
    };

    const pending = file.pending_addendum && file.pending_addendum.status !== 'signed' ? file.pending_addendum : null;
    const docLink = (d: Doc) => (
        <a href={d.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline">
            <Download className="size-3.5" />
            PDF
        </a>
    );
    const docRow = (d: Doc, label: string) => (
        <li key={`${label}-${d.number}`} className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-[#6b7280]">{t(label)}</span>
            <span dir="ltr" className="font-mono text-[13px]">
                {d.number}
            </span>
            <span dir="ltr" className="text-[12px] text-[#6b7280]">
                {d.signed_at}
            </span>
            {docLink(d)}
        </li>
    );
    const arch = inv ? ARCHIVE[inv.archive] : undefined;

    return (
        <Card className="mt-6 space-y-4 p-5" data-testid="subscription-file">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="text-[15px] font-semibold text-[#111]">{t('ملف الاشتراك')}</h2>
                    <p className="text-sm text-[#6b7280]">{t('الفاتورة النهائية والاتفاقية الموقّعة وملحقاتها — محفوظةٌ بأصولها، وكلٌّ منها يُحمَّل وحده.')}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {canFull ? (
                        <Button size="sm" asChild>
                            <a href={file.full_url} target="_blank" rel="noopener noreferrer" data-testid="subscription-file-full">
                                <FileStack />
                                {t('تحميل ملف الاشتراك الكامل')}
                            </a>
                        </Button>
                    ) : (
                        <Button size="sm" disabled data-testid="subscription-file-full">
                            <FileStack />
                            {t('تحميل ملف الاشتراك الكامل')}
                        </Button>
                    )}
                    <Button size="sm" variant="outline" onClick={() => setOpen((v) => !v)} data-testid="send-documents-toggle" disabled={!inv || s.paid === false}>
                        <Send />
                        {t('إرسال الفاتورة للعميل')}
                    </Button>
                </div>
            </div>

            {file.invoices.length > 0 && (
                <label className="block text-sm">
                    <span className="mb-1 block text-[12px] text-[#6b7280]">{t('الفاتورة')}</span>
                    <SelectBox
                        className="w-full max-w-full rounded-lg border border-[#d1d5db] bg-white px-3 py-2 text-[13px] sm:max-w-xl"
                        value={invoiceId ?? inv?.id ?? ''}
                        onChange={(e) => choose(Number(e.target.value))}
                        data-testid="invoice-chooser"
                    >
                        {file.invoices.map((i) => (
                            <option key={i.id} value={i.id}>
                                {`${i.number} — ${t(INVOICE_KIND[i.kind] ?? i.kind)}${i.amount != null ? ` — ${i.amount}` : ''} — ${t(i.paid ? 'مدفوعة' : 'غير مدفوعة')}`}
                            </option>
                        ))}
                    </SelectBox>
                </label>
            )}

            {file.missing.length > 0 && (
                <ul className="rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-[13px] text-[#92400e]" data-testid="subscription-file-missing">
                    {file.missing.map((m) => (
                        <li key={m}>{m}</li>
                    ))}
                </ul>
            )}

            <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div className="min-w-0 rounded-lg border border-[var(--ui-border,#ececec)] p-3">
                    <dt className="text-[12px] text-[#6b7280]">{t('الفاتورة النهائية')}</dt>
                    <dd className="mt-1 flex flex-wrap items-center gap-2">
                        {inv ? (
                            <>
                                <span dir="ltr" className="font-mono text-[13px]">
                                    {inv.number}
                                </span>
                                <Badge variant={inv.paid ? 'success' : 'warning'}>{t(inv.paid ? 'مدفوعة' : 'غير مدفوعة')}</Badge>
                                {arch && (
                                    <Badge variant={arch.variant} data-testid="invoice-archive-state" className="max-w-full whitespace-normal">
                                        {t(arch.label)}
                                    </Badge>
                                )}
                                <a href={inv.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline" data-testid="final-invoice-pdf">
                                    <Download className="size-3.5" />
                                    PDF
                                </a>
                                {(inv.archive === 'lost' || inv.archive === 'missing') && (
                                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void keep()} data-testid="archive-retry">
                                        <ArchiveIcon />
                                        {t('أعد حفظ النسخة')}
                                    </Button>
                                )}
                            </>
                        ) : (
                            <span className="text-[#6b7280]">—</span>
                        )}
                    </dd>
                    {notice && (
                        <p className="mt-2 text-[12.5px] text-[#4b4b4b]" role="status" data-testid="archive-notice">
                            {notice}
                        </p>
                    )}
                </div>
                <div className="min-w-0 rounded-lg border border-[var(--ui-border,#ececec)] p-3">
                    <dt className="text-[12px] text-[#6b7280]">{t('الاتفاقية الموقّعة')}</dt>
                    <dd className="mt-1 flex flex-wrap items-center gap-2">
                        {file.agreement ? (
                            <>
                                <span dir="ltr" className="font-mono text-[13px]">
                                    {file.agreement.number}
                                </span>
                                <span className="text-[13px] text-[#4b4b4b]">
                                    {file.agreement.signer}
                                    {file.agreement.signer_role ? ` — ${file.agreement.signer_role}` : ''}
                                </span>
                                <span dir="ltr" className="text-[12px] text-[#6b7280]">
                                    {file.agreement.signed_at}
                                </span>
                                <a
                                    href={file.agreement.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 underline"
                                    data-testid="signed-agreement-pdf"
                                >
                                    <Download className="size-3.5" />
                                    PDF
                                </a>
                            </>
                        ) : (
                            <span className="text-[#6b7280]">{t('لا اتفاقية موقّعة')}</span>
                        )}
                    </dd>
                </div>
            </dl>

            {(file.own.length > 0 || file.addenda.length > 0) && (
                <div className="text-sm" data-testid="subscription-file-addenda">
                    <div className="mb-1 text-[12px] text-[#6b7280]">{t('الملحقات الموقّعة')}</div>
                    <ul className="space-y-1">
                        {file.own.map((d) => docRow(d, 'ملحق هذه الفاتورة'))}
                        {file.addenda.map((d) => docRow(d, 'ملاحق أخرى للاتفاقية'))}
                    </ul>
                </div>
            )}

            {pending && (
                <div className="space-y-2 rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3 py-3 text-[13px] text-[#92400e]" data-testid="pending-addendum">
                    {pending.status === 'sent' ? (
                        <p className="font-semibold">
                            {t('الملحق :n بانتظار توقيع العميل', {
                                n: pending.number ?? '',
                            })}
                        </p>
                    ) : (
                        <p className="font-semibold">{t('ملحق هذه الفاتورة لم يُجهَّز')}</p>
                    )}
                    {pending.blockers.length > 0 && (
                        <ul className="list-disc ps-5" data-testid="pending-addendum-blockers">
                            {pending.blockers.map((b) => (
                                <li key={b}>{b}</li>
                            ))}
                        </ul>
                    )}
                    {pending.required && <p>{t('شرط التوقيع مفعّل: لا تُفعَّل الخدمات الجديدة قبل توقيع الملحق وسداد الفاتورة')}</p>}
                    <div className="flex flex-wrap items-center gap-2">
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => void prepare()} data-testid="pending-addendum-go">
                            {t(pending.status === 'sent' ? 'رابط توقيع جديد' : 'جهّز الملحق')}
                        </Button>
                        {pending.show_url && (
                            <a href={pending.show_url} target="_blank" rel="noopener noreferrer" className="underline">
                                {t('فتح الملحق')}
                            </a>
                        )}
                    </div>
                    {signLink && (
                        <div className="space-y-1" data-testid="addendum-sign-link">
                            <div className="flex flex-wrap items-center gap-2">
                                <span dir="ltr" className="max-w-full break-all text-[12px]">
                                    {signLink}
                                </span>
                                <CopyButton text={signLink} label={t('نسخ رابط التوقيع')} />
                            </div>
                            <p className="text-[12px]">{t('الرابط السابق لم يعد يعمل.')}</p>
                        </div>
                    )}
                </div>
            )}

            {error && (
                <p role="alert" className="text-[13px] text-[#b91c1c]" data-testid="subscription-file-alert">
                    {t(error)}
                </p>
            )}

            {inv && s.paid === false && (
                <p className="text-[12.5px] text-[#6b7280]" data-testid="send-after-payment">
                    {t('إرسال الفاتورة النهائية للعميل بعد تأكيد السداد. قبله: عاين الفاتورة أو حمّلها وشاركها يدويًّا.')}
                </p>
            )}

            {inv && s.link && s.link.state !== 'unavailable' && (
                <div className="space-y-2 rounded-lg border border-[var(--ui-border,#ececec)] p-3" data-testid="invoice-link">
                    <div className="flex flex-wrap items-center gap-2 text-[13px]">
                        <span className="font-medium">{t('الرابط الآمن للفاتورة النهائية')}</span>
                        {s.link.state === 'active' && s.link.expires_at && (
                            <span className="text-[12px] text-[#6b7280]">
                                {t('صالح حتى')}{' '}
                                <span dir="ltr">{s.link.expires_at}</span>
                            </span>
                        )}
                        {s.link.state === 'revoked' && (
                            <span className="rounded-full bg-[#fef2f2] px-2 py-0.5 text-[12px] text-[#b91c1c]">{t('ملغى')}</span>
                        )}
                        {s.link.state === 'expired' && (
                            <span className="rounded-full bg-[#fffbeb] px-2 py-0.5 text-[12px] text-[#92400e]">{t('انتهت صلاحيته')}</span>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {s.link.state === 'active' && s.link_url && <CopyButton text={s.link_url} label={t('نسخ رابط الفاتورة النهائية')} />}
                        {s.link.state === 'active' && (
                            <Button size="sm" variant="outline" disabled={busy} onClick={() => void revokeLink()} data-testid="invoice-link-revoke">
                                {t('إلغاء الرابط')}
                            </Button>
                        )}
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => void reissueLink()} data-testid="invoice-link-reissue">
                            {t('إصدار رابط جديد')}
                        </Button>
                    </div>
                    <p className="text-[12px] text-[#6b7280]">
                        {t('الرابط الجديد يُبطل السابق، ويعيش :n يومًا. لا تتغيّر الفاتورة ولا نسختها المحفوظة.', { n: s.link.days })}
                    </p>
                </div>
            )}

            {open && inv && s.paid !== false && (
                <div className="space-y-3 rounded-lg border border-[var(--ui-border,#ececec)] bg-[#fafafa] p-4" data-testid="send-documents">
                    <p className="text-[12.5px] text-[#6b7280]">
                        {t('يُرسَل من رقم أبعاد داخل نافذة محادثة واتساب المفتوحة فقط (24 ساعة من آخر رسالة للعميل) — بلا قالب. لا شيء يُرسَل آليًّا.')}
                    </p>
                    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('ما الذي تريد إرساله؟')}>
                        {CHOICES.map((c) => (
                            <button
                                key={c.key}
                                type="button"
                                role="radio"
                                aria-checked={choice === c.key}
                                onClick={() => setChoice(c.key)}
                                data-testid={`send-choice-${c.key}`}
                                className={`rounded-full border px-3 py-1.5 text-[13px] ${choice === c.key ? 'border-[#111] bg-[#111] text-white' : 'border-[#d1d5db] bg-white text-[#111]'}`}
                            >
                                {t(c.label)}
                            </button>
                        ))}
                    </div>

                    {why ? (
                        <div className="space-y-2" data-testid="send-manual">
                            <p role="alert" className="rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-[13px] text-[#92400e]">
                                {why}
                            </p>
                            <p className="text-[12.5px] text-[#6b7280]">{t('المشاركة اليدوية لا تُسجَّل إرسالًا:')}</p>
                            <div className="flex flex-wrap items-center gap-2">
                                {picked.kinds.includes('invoice') && s.has?.invoice && (
                                    <Button size="sm" variant="outline" asChild>
                                        <a href={inv.url} target="_blank" rel="noopener noreferrer">
                                            <Download />
                                            {t('تحميل الفاتورة PDF')}
                                        </a>
                                    </Button>
                                )}
                                {picked.kinds.includes('contract') && s.has?.contract && file.agreement && (
                                    <Button size="sm" variant="outline" asChild>
                                        <a href={file.agreement.url} target="_blank" rel="noopener noreferrer">
                                            <Download />
                                            {t('تحميل الاتفاقية PDF')}
                                        </a>
                                    </Button>
                                )}
                                {picked.kinds.includes('file') && s.has?.file && canFull && (
                                    <Button size="sm" variant="outline" asChild>
                                        <a href={file.full_url} target="_blank" rel="noopener noreferrer">
                                            <Download />
                                            {t('تحميل ملف الاشتراك الكامل')}
                                        </a>
                                    </Button>
                                )}
                                {s.chat_url && (
                                    <Button size="sm" variant="outline" asChild>
                                        <a href={s.chat_url} target="_blank" rel="noopener noreferrer" data-testid="open-chat">
                                            <MessageCircle />
                                            {t('فتح المحادثة للمشاركة يدويًّا')}
                                        </a>
                                    </Button>
                                )}
                            </div>
                        </div>
                    ) : (
                        <Button size="sm" disabled={busy} onClick={() => void send()} data-testid="send-documents-go">
                            <Send />
                            {t('إرسال من رقم أبعاد')}
                        </Button>
                    )}

                    {s.sends.length > 0 && (
                        <ul className="space-y-1 text-[13px]" data-testid="send-log">
                            {s.sends.map((x) => {
                                const st = SEND_STATUS[x.status] ?? {
                                    label: x.status,
                                    variant: 'neutral' as const,
                                };
                                return (
                                    <li key={x.id} className="flex flex-wrap items-center gap-2">
                                        <span>{t(KIND_LABEL[x.kind] ?? x.kind)}</span>
                                        {x.invoice && (
                                            <span dir="ltr" className="font-mono text-[12px]">
                                                {x.invoice}
                                            </span>
                                        )}
                                        <Badge variant={st.variant}>{t(st.label)}</Badge>
                                        <span dir="ltr" className="text-[12px] text-[#6b7280]">
                                            {x.at}
                                        </span>
                                        {x.error && <span className="text-[12px] text-[#b91c1c]">{x.error}</span>}
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            )}
        </Card>
    );
}
