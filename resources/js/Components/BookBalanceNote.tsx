import { useTranslate } from '@/lib/i18n';

/**
 * ما الذي يقوله هذا الرقم — وما لا يقوله.
 *
 * رصيدُ الشاشة مجموعُ ما سُجّل في النظام لا ما يقوله البنك. فيُقال هل قوبل بكشف، والسالبُ يُشرح ولا يُخفى ولا يُصفَّر:
 * قد يكون سحبًا على المكشوف، وقد يكون داخلًا لم يُسجَّل أو خارجًا سُجّل مرّتين — والكشفُ وحده يفصل.
 */
export default function BookBalanceNote({ balance, lines, matched, until }: {
    balance: number;
    lines: number;
    matched: number;
    until: string | null;
}) {
    const t = useTranslate();

    return (
        <div data-testid="book-balance-note" className="mt-1 space-y-1 text-[12px]">
            <p className="text-[#6b7280]">
                {lines === 0
                    ? t('لم يُطابَق بكشف البنك بعد')
                    : matched === lines
                      ? t('طوبقت كل سطور الكشف المستورد حتى :date — وهي مطابقة سطور لا مطابقة رصيد', { date: until ?? '—' })
                      : t('طوبق :m من :n سطرًا في الكشف حتى :date', { m: matched, n: lines, date: until ?? '—' })}
            </p>
            {balance < 0 && (
                <p className="rounded-[8px] bg-[#fffbeb] px-2.5 py-2 leading-5 text-[#92400e]">
                    {t('المسجَّل خارجًا من هذا الحساب أكبر من المسجَّل داخلًا إليه. قارنه بكشف البنك: إن كان البنك موجبًا فراجع الرصيد الافتتاحي وتحويلات Paymob والإيداعات غير المسجّلة والمدفوعات المكررة.')}
                </p>
            )}
        </div>
    );
}
