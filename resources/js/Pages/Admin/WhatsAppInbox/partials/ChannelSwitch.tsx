import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** قناةٌ مربوطة — `App\Support\ConversationChannels::of` (بلا رمزٍ ولا معرّف) */
export interface Channel {
    /** `whatsapp_api` و`whatsapp_business` اليوم — ومفتاحٌ لا نعرفه يُرسم باسمه الذي أرسله الخادم */
    key: string;
    provider: string;
    label: string;
    number: string | null;
    state: string;
    state_label: string;
    /** أيخرج منها ردٌّ الآن؟ — بفحص الإرسال نفسِه */
    sends: boolean;
    /** البداية المجانيّة: `open` يردّ بلا بطاقة، و`spent` انتهت ردودُ الشهر */
    free?: 'open' | 'spent' | null;
    unread: number;
    settings_url: string;
}

/** حالُ القناة نقطةً وكلمة — «متصل» لما يُرسل، وما سواه بحاله كما قالها الخادم */
export function ChannelState({ channel }: { channel: Channel }) {
    const t = useTranslate();

    return (
        <span className={cn('inline-flex items-center gap-1 text-[12px]', channel.sends ? 'text-[#047857]' : 'text-[#b45309]')} data-testid={`channel-state-${channel.key}`}>
            <span aria-hidden className={cn('size-1.5 rounded-full', channel.sends ? 'bg-[#10b981]' : 'bg-[#f59e0b]')} />
            {channel.sends ? t('متصل') : channel.free === 'spent' ? t('انتهت ردودك المجانية لهذا الشهر') : channel.state === 'connected' ? t('لا يُرسل الآن') : t(channel.state_label)}
        </span>
    );
}

/**
 * ‏‏مبدّلُ القنوات — ضغطةٌ واحدة بين «واتساب API» و«واتساب بزنس»، وكلٌّ برقمه وحاله وما لم يُقرأ فيه.
 *
 * ومن له قناةٌ واحدة لا يُرسم له: زرٌّ لا بديلَ له لا يُدير شيئًا.
 */
export default function ChannelSwitch({ channels, active, onSwitch }: { channels: Channel[]; active: string | null; onSwitch: (key: string) => void }) {
    const t = useTranslate();

    if (channels.length < 2) {
        return null;
    }

    return (
        <div role="group" aria-label={t('قنوات المحادثات')} className="mb-2 grid shrink-0 grid-cols-2 gap-2 sm:flex sm:flex-wrap" data-testid="channel-switch">
            {channels.map((c) => {
                const on = c.key === active;

                return (
                    <button
                        key={c.key}
                        type="button"
                        aria-pressed={on}
                        onClick={() => !on && onSwitch(c.key)}
                        data-testid={`channel-${c.key}`}
                        className={cn(
                            'flex min-w-0 flex-col items-start gap-0.5 rounded-[8px] border px-3 py-2 text-start transition-colors sm:min-w-[200px]',
                            on ? 'border-[#111] bg-white' : 'border-[var(--cv-border,#e9edef)] bg-[#fafafa] hover:bg-white',
                        )}
                    >
                        <span className="flex w-full items-center justify-between gap-2">
                            <span className={cn('truncate text-[13px]', on ? 'font-bold text-[#111]' : 'font-medium text-[#54656f]')}>{c.label}</span>
                            {c.unread > 0 && (
                                <span className="rounded-full bg-[var(--cv-unread,#25d366)] px-1.5 text-[11px] font-bold leading-[18px] text-white tabular-nums" aria-label={t('غير المقروءة')}>
                                    {c.unread}
                                </span>
                            )}
                        </span>
                        <span className="flex flex-wrap items-center gap-x-2">
                            {c.number && <span dir="ltr" className="text-[12px] text-[#6b7280] tabular-nums">{c.number}</span>}
                            <ChannelState channel={c} />
                        </span>
                    </button>
                );
            })}
        </div>
    );
}
