import { useCallback, useEffect, useState } from 'react';
import { Download, FileStack, MessageCircle, Send } from 'lucide-react';
import CopyButton from '@/Components/CopyButton';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { csrfHeaders } from '@/lib/csrf';
import { useTranslate } from '@/lib/i18n';

type Kind = 'invoice' | 'contract' | 'file' | 'link';

interface State {
    file: {
        invoice: { number: string; paid: boolean; archived: boolean; url: string } | null;
        agreement: { number: string; signer: string | null; signer_role: string | null; signed_at: string | null; url: string } | null;
        addenda: { number: string; signed_at: string | null; url: string }[];
        missing: string[];
        full_url: string;
        send_url: string;
    };
    line: boolean;
    window_open: boolean;
    blocked: Record<Kind, string | null>;
    chat_url: string | null;
    link_url: string | null;
    sends: { id: number; kind: string; status: string; error: string | null; at: string | null }[];
    made?: { kind: string; state: string; message: string | null; manual_url: string | null }[];
}

/** ما يختاره المدير — «الفاتورة والاتفاقية» ملفّان برسالتين، لكلٍّ حالُها */
const CHOICES: { key: string; label: string; kinds: Kind[] }[] = [
    { key: 'invoice', label: 'الفاتورة النهائية PDF', kinds: ['invoice'] },
    { key: 'contract', label: 'الاتفاقية الموقّعة', kinds: ['contract'] },
    { key: 'both', label: 'الفاتورة والاتفاقية معًا', kinds: ['invoice', 'contract'] },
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
    const [open, setOpen] = useState(false);
    const [choice, setChoice] = useState('invoice');
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        try {
            const r = await fetch(stateUrl, { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
            if (!r.ok) throw new Error(String(r.status));
            setS((await r.json()) as State);
            setError(null);
        } catch {
            setError('تعذّر تحميل ملف الاشتراك — أعد المحاولة.');
        }
    }, [stateUrl]);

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
    const picked = CHOICES.find((c) => c.key === choice) ?? CHOICES[0];
    const why = picked.kinds.map((k) => s.blocked[k]).find((w) => !!w) ?? null;

    const send = async () => {
        setBusy(true);
        try {
            const r = await fetch(file.send_url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...csrfHeaders() },
                credentials: 'same-origin',
                body: JSON.stringify({ kinds: picked.kinds }),
            });
            const body = await r.json().catch(() => ({}));
            if (!r.ok) {
                setError((body as { message?: string }).message ?? 'تعذّر الإرسال.');
                return;
            }
            setError(null);
            setS(body as State);
        } catch {
            setError('تعذّر الإرسال.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <Card className="mt-6 space-y-4 p-5" data-testid="subscription-file">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="text-[15px] font-semibold text-[#111]">{t('ملف الاشتراك')}</h2>
                    <p className="text-sm text-[#6b7280]">{t('الفاتورة النهائية والاتفاقية الموقّعة وملحقاتها — محفوظةٌ بأصولها، وكلٌّ منها يُحمَّل وحده.')}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {file.missing.length === 0 ? (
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
                    <Button size="sm" variant="outline" onClick={() => setOpen((v) => !v)} data-testid="send-documents-toggle">
                        <Send />
                        {t('إرسال الفاتورة للعميل')}
                    </Button>
                </div>
            </div>

            {file.missing.length > 0 && (
                <ul className="rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-[13px] text-[#92400e]" data-testid="subscription-file-missing">
                    {file.missing.map((m) => (
                        <li key={m}>{m}</li>
                    ))}
                </ul>
            )}

            <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-lg border border-[var(--ui-border,#ececec)] p-3">
                    <dt className="text-[12px] text-[#6b7280]">{t('الفاتورة النهائية')}</dt>
                    <dd className="mt-1 flex flex-wrap items-center gap-2">
                        {file.invoice ? (
                            <>
                                <span dir="ltr" className="font-mono text-[13px]">
                                    {file.invoice.number}
                                </span>
                                <Badge variant={file.invoice.paid ? 'success' : 'warning'}>{t(file.invoice.paid ? 'مدفوعة' : 'غير مدفوعة')}</Badge>
                                {file.invoice.paid && (
                                    <Badge variant={file.invoice.archived ? 'neutral' : 'warning'} data-testid="invoice-archive-state">
                                        {t(file.invoice.archived ? 'محفوظة بأصلها' : 'لم تُحفظ بعد — تُحفظ عند التحميل')}
                                    </Badge>
                                )}
                                <a href={file.invoice.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline" data-testid="final-invoice-pdf">
                                    <Download className="size-3.5" />
                                    PDF
                                </a>
                            </>
                        ) : (
                            <span className="text-[#6b7280]">—</span>
                        )}
                    </dd>
                </div>
                <div className="rounded-lg border border-[var(--ui-border,#ececec)] p-3">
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
                                <a href={file.agreement.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline" data-testid="signed-agreement-pdf">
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

            {file.addenda.length > 0 && (
                <div className="text-sm" data-testid="subscription-file-addenda">
                    <div className="mb-1 text-[12px] text-[#6b7280]">{t('الملحقات الموقّعة')}</div>
                    <ul className="space-y-1">
                        {file.addenda.map((a) => (
                            <li key={a.number} className="flex flex-wrap items-center gap-2">
                                <span dir="ltr" className="font-mono text-[13px]">
                                    {a.number}
                                </span>
                                <span dir="ltr" className="text-[12px] text-[#6b7280]">
                                    {a.signed_at}
                                </span>
                                <a href={a.url} target="_blank" rel="noopener noreferrer" className="underline">
                                    PDF
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {open && (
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
                                {picked.kinds.includes('invoice') && file.invoice && (
                                    <Button size="sm" variant="outline" asChild>
                                        <a href={file.invoice.url} target="_blank" rel="noopener noreferrer">
                                            <Download />
                                            {t('تحميل الفاتورة PDF')}
                                        </a>
                                    </Button>
                                )}
                                {picked.kinds.includes('contract') && file.agreement && (
                                    <Button size="sm" variant="outline" asChild>
                                        <a href={file.agreement.url} target="_blank" rel="noopener noreferrer">
                                            <Download />
                                            {t('تحميل الاتفاقية PDF')}
                                        </a>
                                    </Button>
                                )}
                                {picked.kinds.includes('file') && file.missing.length === 0 && (
                                    <Button size="sm" variant="outline" asChild>
                                        <a href={file.full_url} target="_blank" rel="noopener noreferrer">
                                            <Download />
                                            {t('تحميل ملف الاشتراك الكامل')}
                                        </a>
                                    </Button>
                                )}
                                {s.link_url && <CopyButton text={s.link_url} label={t('نسخ الرابط الآمن')} />}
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

                    {error && (
                        <p role="alert" className="text-[13px] text-[#b91c1c]">
                            {t(error)}
                        </p>
                    )}

                    {s.sends.length > 0 && (
                        <ul className="space-y-1 text-[13px]" data-testid="send-log">
                            {s.sends.map((x) => {
                                const st = SEND_STATUS[x.status] ?? { label: x.status, variant: 'neutral' as const };
                                return (
                                    <li key={x.id} className="flex flex-wrap items-center gap-2">
                                        <span>{t(KIND_LABEL[x.kind] ?? x.kind)}</span>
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
