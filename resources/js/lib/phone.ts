/** أهاتفٌ هذا أو لوح؟ — «النافذة» فيه تبويبٌ آخر لا نافذة. وiPad يقول عن نفسه إنّه Mac، ويُعرف بلمسه */
export function onPhone(): boolean {
    if (typeof navigator === 'undefined') return false;

    return onApple() || /Android/i.test(navigator.userAgent);
}

export function onApple(): boolean {
    return /iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

/** عنوانٌ يفتح Safari نفسَه من أيقونة أبعاد على iPhone. غيرُ موثّقٍ عند Apple ولا يعمل على كل إصدار: فلا يُعرض وحدَه، ومعه نسخُ الرابط */
export const inSafari = (address: string): string => address.replace(/^https:/, 'x-safari-https:');
