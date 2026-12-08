import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** ما يرسله الخادم (`EmployeeController::moneyField`) — لكلّ الباقات */
export interface DashboardMoneyAccess {
    /** العمودُ كما هو: فارغٌ = كما كان قبل العمود (يرى)، و`false` = لا يرى */
    value: boolean | null;
    /** ما يراه فعلًا الآن (`Permissions::seesDashboardMoney`) */
    sees: boolean;
    /** صاحبُ النشاط وحده، على غيره */
    can_grant: boolean;
    /** صاحبُ النشاط نفسُه — يراها بدوره */
    always: boolean;
}

/**
 * «عرض الأرقام المالية في لوحة التحكم» — تحت «لوحة التحكم» في لوحة الصلاحيات.
 *
 * مفتاحٌ مستقلّ عن قائمة الأقسام: لا تحرسه باقةُ «الصلاحيات المخصّصة»، ولا
 * يتبدّل بتبدّل الوظيفة، ولا يشمله «تحديد الكل». والمؤشَّرُ ما يُرسل: يُرسل
 * `true` أو `false` حين يُبدَّل، وما لم يُبدَّل يُرسل كما وصل فيبقى كما هو.
 *
 * والخادمُ هو الحَكَم (`EmployeeController::moneyGrant`): من ليس صاحبَ النشاط
 * يُردّ ولو أرسل — فالمعطَّلُ هنا قولٌ لما يقوله الباب، لا الحمايةُ نفسُها.
 */
export default function DashboardMoneyField({
    access,
    value,
    onChange,
    error,
}: {
    access: DashboardMoneyAccess;
    value: boolean | null;
    onChange: (on: boolean) => void;
    error?: string;
}) {
    const t = useTranslate();
    const checked = access.always || value !== false;
    const enabled = access.can_grant;

    const note = access.always
        ? t('صاحب النشاط يرى الأرقام المالية دائمًا.')
        : enabled
            ? t('المبيعات والمقبوضات والمستحقات والأرباح والمصروفات والرسوم البيانية في لوحة التحكم وشاشة التطبيق. ولا تمسّ الأقسام الأخرى.')
            : t('يمنحها صاحب النشاط وحده.');

    return (
        <div className="ms-6 space-y-1 rounded-[10px] bg-[#f9fafb] px-3 py-2" data-testid="dashboard-money">
            <label className={cn('flex items-start gap-2.5', enabled ? 'cursor-pointer' : 'cursor-not-allowed opacity-70')}>
                <input
                    type="checkbox"
                    aria-label={t('عرض الأرقام المالية في لوحة التحكم')}
                    data-testid="dashboard-money-toggle"
                    checked={checked}
                    disabled={!enabled}
                    onChange={(e) => onChange(e.target.checked)}
                    className="mt-0.5 size-4 shrink-0 rounded border-[#d1d5db] accent-[#111]"
                />
                <span className="min-w-0">
                    <span className="block text-sm text-[#374151]">{t('عرض الأرقام المالية في لوحة التحكم')}</span>
                    <span className="mt-0.5 block text-[12px] leading-5 text-[#6b7280]" data-testid="dashboard-money-note">
                        {note}
                    </span>
                </span>
            </label>
            {error && <p className="text-[12px] text-[#b91c1c]">{error}</p>}
        </div>
    );
}
