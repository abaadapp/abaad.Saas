/**
 * مفتاحُ محاولة التحصيل — يبقى حتّى يُرى نجاحُها.
 *
 * كان المفتاحُ يولد مع النافذة (`useState`): فإغلاقُها وفتحُها، أو تحديثُ الصفحة بعد
 * ردٍّ ضاع، يولّد مفتاحًا جديدًا — وتحصيلٌ جزئيٌّ (عشرةٌ من خمسةٍ وعشرين) يُعاد بمفتاحٍ
 * جديد يصير تحصيلًا ثانيًا لا يردّه شيء، والموظّف لا يعلم.
 *
 * فصار يُحفظ في ذاكرة الجلسة (`sessionStorage`) لكلّ متجرٍ ومستخدمٍ وفاتورة، ومعه
 * بصمةُ ما أُرسل به. فإعادةٌ بالمدخلات نفسِها — بعد إغلاقٍ وفتح، أو بعد تحديث —
 * تحمل المفتاحَ نفسَه، فيردّ الخادمُ التحصيلَ الأوّل ويقول «سُجّل من قبل». ومدخلاتٌ
 * أخرى عمليّةٌ أخرى بمفتاحٍ جديد. ويُمحى حين يُرى ردُّ النجاح، فما بعده تحصيلٌ جديد.
 *
 * وذاكرةُ الجلسة قد تُمنع (تصفّحٌ خاصّ، إعداداتُ المتصفّح): فتبقى في ذاكرة الصفحة
 * حتّى تُحدَّث — والخادمُ يسأل عن التحصيل المطابق بمفتاحٍ آخر بعدها
 * (`CustomerPayments::REPEAT_WINDOW_SECONDS`).
 */

const PREFIX = 'abaad.collect.pending';

export type CollectionAttempt = Record<string, string | number | boolean | null>;

type Held = { print: string; key: string };

const memory = new Map<string, Held>();

/** بصمةُ المدخلات — بترتيبٍ ثابت، فالترتيبُ لا يصنع عمليّةً أخرى */
export function attemptPrint(fields: CollectionAttempt): string {
    return JSON.stringify(
        Object.keys(fields)
            .sort()
            .map((k) => [k, fields[k]]),
    );
}

function mint(): string {
    return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/*
 * وذاكرةُ الصفحة بديلٌ لا مرآة: تُقرأ حين تُمنع ذاكرةُ الجلسة وحدها. فما مُحي من
 * ذاكرة الجلسة مُحي — لا يبقى منه مفتاحٌ قديمٌ في الصفحة يردّ به الخادمُ تحصيلًا سابقًا.
 */
function read(scope: string): Held | null {
    let raw: string | null;
    try {
        if (!globalThis.sessionStorage) {
            return memory.get(scope) ?? null;
        }
        raw = globalThis.sessionStorage.getItem(`${PREFIX}:${scope}`);
    } catch {
        return memory.get(scope) ?? null;
    }

    try {
        const held = raw ? (JSON.parse(raw) as Partial<Held>) : null;

        return typeof held?.key === 'string' && typeof held?.print === 'string' ? { key: held.key, print: held.print } : null;
    } catch {
        // تالفة — كأن لم تكن
        return null;
    }
}

function hold(scope: string, held: Held): void {
    try {
        if (globalThis.sessionStorage) {
            globalThis.sessionStorage.setItem(`${PREFIX}:${scope}`, JSON.stringify(held));
            memory.delete(scope);

            return;
        }
    } catch {
        // ممنوعة — فذاكرةُ الصفحة
    }
    memory.set(scope, held);
}

/** المفتاحُ لهذه المدخلات في هذا النطاق — المحفوظُ إن طابقت بصمتُه، وإلّا جديدٌ يُحفظ */
export function attemptKey(scope: string, fields: CollectionAttempt): string {
    const print = attemptPrint(fields);
    const held = read(scope);

    if (held && held.print === print) {
        return held.key;
    }

    const key = mint();
    hold(scope, { print, key });

    return key;
}

/**
 * رمزُ نموذجٍ معلَّق — المحفوظُ إن كان، وإلّا الجديدُ يُحفظ ويُرسل.
 *
 * لنموذج الإصدار (`CustomerInvoices/Create`): رمزُه يولد مع الصفحة في الخادم، فتحديثُها
 * بعد ردٍّ ضاع يعطي رمزًا جديدًا — ومن يعيد كتابة الفاتورة يُصدر ثانيةً ويُحصِّلها ثانيةً.
 * فالرمزُ المرسَل يبقى حتّى يُرى النجاح: والإرسالُ التالي بعد تحديثٍ يحمله، فيردّ الخادمُ
 * الفاتورةَ الأولى («هذا النموذج أُرسل من قبل») ولا يكتب غيرَها. ويُمحى بـ`attemptDone`.
 */
export function pendingToken(scope: string, fresh: string): string {
    const held = read(scope);

    if (held?.key) {
        return held.key;
    }

    if (fresh) {
        hold(scope, { print: 'token', key: fresh });
    }

    return fresh;
}

/** رُئي النجاح — فما يُرسل بعده تحصيلٌ جديد بمفتاحٍ جديد */
export function attemptDone(scope: string): void {
    memory.delete(scope);
    try {
        globalThis.sessionStorage?.removeItem(`${PREFIX}:${scope}`);
    } catch {
        // لا شيء يُمحى
    }
}

/** نطاقُ المفتاح: المتجرُ والمستخدمُ وما يُحصَّل عليه */
export function attemptScope(businessId: number | null | undefined, userId: number | null | undefined, target: string): string {
    return `${businessId ?? 0}:${userId ?? 0}:${target}`;
}
