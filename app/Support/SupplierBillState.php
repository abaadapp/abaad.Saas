<?php

namespace App\Support;

use App\Models\SupplierInvoice;
use Illuminate\Database\Eloquent\Builder;

/**
 * الحالةُ المعروضة لسند المورّد — مصدرٌ واحد للواجهة والتصفية، تُشتقّ ولا تُخزَّن.
 *
 * الترتيب (من الأعلى): ملغى ← مرفوض ← مسوّدة ← مدفوع بالكامل ← مدفوع جزئيًا ← ضمن التسوية الشهرية
 * ← مستحق ← معتمد.
 *
 * ═══ «ضمن التسوية» و«مستحق» (قرارٌ لتناقضٍ في المواصفة §6) ═══
 *
 * المواصفةُ ترتّب «ضمن التسوية» فوق «مستحق» وتجعل «مستحق» يشمل «التسويةُ جاهزة» — فلا يبلغه أبدًا. والقاعدةُ هنا:
 * سندٌ اعتُمد بوضع «التسوية الشهرية» وتسويةُ شهره لم تبلغ بدايةَ الشهر التالي بتوقيت مسقط = «ضمن التسوية الشهرية»؛
 * فإن بلغتها (جاهزةً أو معتمدةً) ولم يُسدَّد منه شيء = «مستحق». وغيرُ الشهريّ (مباشرٌ أو قديم): «مستحق» إن حلّ تاريخُ
 * استحقاقه، وإلّا «معتمد». والمدفوعُ بعضُه «مدفوع جزئيًا» أيًّا كان وضعُه.
 *
 * والتصفيةُ على الخادم (`scope`) تعكس `of` بالشروط نفسها — ويحرسهما اختبارٌ يقارن الاثنين على كلّ حالة.
 */
final class SupplierBillState
{
    public const DRAFT = 'مسودة';

    public const APPROVED = 'معتمد';

    public const IN_SETTLEMENT = 'ضمن التسوية الشهرية';

    public const DUE = 'مستحق';

    public const PARTLY_PAID = 'مدفوع جزئيًا';

    public const PAID = 'مدفوع بالكامل';

    public const CANCELLED = 'ملغى';

    public const REJECTED = 'مرفوض';

    /** @var list<string> */
    public const ALL = [self::DRAFT, self::APPROVED, self::IN_SETTLEMENT, self::DUE, self::PARTLY_PAID, self::PAID, self::CANCELLED, self::REJECTED];

    /**
     * ما يُترجَم للحالة: «ملغى» مفتاحٌ مشتركٌ تُترجمه الإنجليزيّةُ «Revoked» (للأجهزة)، وسندُ المورّد «Cancelled» — فبمفتاح «ملغي» القائم.
     */
    public static function label(string $state): string
    {
        return __($state === self::CANCELLED ? 'ملغي' : $state);
    }

    // حدُّ الفرق بالبيسة — حرفيٌّ في SQL: ربطُه معاملًا يُقارَن نصًّا على SQLite فيكذب

    public static function of(SupplierInvoice $i): string
    {
        $approval = $i->approval_status;

        if ($approval === SupplierInvoices::CANCELLED) {
            return self::CANCELLED;
        }
        if ($approval === SupplierInvoices::REJECTED) {
            return self::REJECTED;
        }
        if ($approval !== SupplierInvoices::APPROVED) {
            return self::DRAFT;
        }

        if ($i->outstanding() <= 0.0005) {
            return self::PAID;
        }
        if ((float) $i->paid > 0.0005) {
            return self::PARTLY_PAID;
        }

        $monthly = $i->settlement_mode === SupplierBillMode::MONTHLY && $i->settlement_id !== null;

        if ($monthly) {
            return SupplierSettlements::isReady($i->settlement) ? self::DUE : self::IN_SETTLEMENT;
        }

        return $i->due_at !== null && $i->due_at->toDateString() <= SupplierSettlements::today()->toDateString()
            ? self::DUE : self::APPROVED;
    }

    /**
     * يقيّد استعلامًا بسندات حالةٍ بعينها — بالقاعدة نفسِها التي في `of`.
     *
     * @param  Builder<SupplierInvoice>  $q
     * @return Builder<SupplierInvoice>
     */
    public static function scope(Builder $q, string $state): Builder
    {
        $month = SupplierSettlements::today()->format('Y-m');
        $today = SupplierSettlements::today()->toDateString();

        // اعتُمد بالشهريّ وله تسويةٌ — وتسويةُ شهره لم تبلغ بدايةَ الشهر التالي (`month >= الشهر الجاري`)
        $monthly = fn (Builder $w) => $w->where('settlement_mode', SupplierBillMode::MONTHLY)->whereNotNull('settlement_id');
        $inSettlement = fn (Builder $w) => $monthly($w)->whereHas('settlement', fn ($s) => $s->where('month', '>=', $month));
        $readyMonthly = fn (Builder $w) => $monthly($w)->whereHas('settlement', fn ($s) => $s->where('month', '<', $month));
        $dueByDate = fn (Builder $w) => $w->whereNotNull('due_at')->whereDate('due_at', '<=', $today);
        // لا يُسدَّد منه شيء وعليه باقٍ
        $unpaid = fn (Builder $w) => $w->where('approval_status', SupplierInvoices::APPROVED)
            ->whereRaw('(total - paid) > 0.0005')->whereRaw('paid <= 0.0005');
        $due = fn (Builder $w) => $w->where(fn ($x) => $x->where(fn ($r) => $readyMonthly($r))
            ->orWhere(fn ($n) => $n->whereNot(fn ($m) => $monthly($m))->where(fn ($d) => $dueByDate($d))));

        return match ($state) {
            self::DRAFT => $q->where('approval_status', SupplierInvoices::PENDING),
            self::REJECTED => $q->where('approval_status', SupplierInvoices::REJECTED),
            self::CANCELLED => $q->where('approval_status', SupplierInvoices::CANCELLED),
            self::PAID => $q->where('approval_status', SupplierInvoices::APPROVED)->whereRaw('(total - paid) <= 0.0005'),
            self::PARTLY_PAID => $q->where('approval_status', SupplierInvoices::APPROVED)
                ->whereRaw('(total - paid) > 0.0005')->whereRaw('paid > 0.0005'),
            self::IN_SETTLEMENT => $unpaid($q)->where(fn ($w) => $inSettlement($w)),
            self::DUE => $unpaid($q)->where(fn ($w) => $due($w)),
            self::APPROVED => $unpaid($q)->whereNot(fn ($w) => $inSettlement($w))->whereNot(fn ($w) => $due($w)),
            default => $q->whereRaw('1 = 0'),
        };
    }
}
