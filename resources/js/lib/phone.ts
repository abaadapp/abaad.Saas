/** أهاتفٌ هذا أو لوح؟ — «النافذة» فيه تبويبٌ آخر لا نافذة. وiPad يقول عن نفسه إنّه Mac، ويُعرف بلمسه */
export function onPhone(): boolean {
    if (typeof navigator === 'undefined') return false;

    return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}
