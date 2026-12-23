// T12 — صمّام الفتحة: لا يعمل أيّ سكربت هنا إلّا على فتحة t12 (قاعدة ومنفذان). تسرّب متغيّرات الفتحة الافتراضيّة ضرب فتحةَ مسارٍ آخر مرّةً (8000)؛ هذا يمنعه.
const SLOT = { ABAAD_POC_DB: 'abaad_t12', ABAAD_LARAVEL_PORT: '8012', ABAAD_NODE_PORT: '3412' }
for (const [k, v] of Object.entries(SLOT)) {
  if (process.env[k] !== v) {
    console.error(`REFUSED: ${k}=${process.env[k] ?? '(unset)'} — هذا السكربت يعمل على فتحة t12 فقط (${Object.entries(SLOT).map(([a, b]) => `${a}=${b}`).join(' ')})`)
    process.exit(2)
  }
}
