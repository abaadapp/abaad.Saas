/** C15 — ضمُّ ملفّات PDF صفحةً صفحة كما هي (MpdfDriver::merge): بلا إعادة رسم، وكلُّ صفحةٍ بمقاس أصلها */
export async function mergePdf(files: Buffer[]): Promise<Buffer> {
  const { PDFDocument } = await import('pdf-lib' as string)
  const out = await PDFDocument.create()
  for (const f of files) {
    const src = await PDFDocument.load(f)
    for (const p of await out.copyPages(src, src.getPageIndices())) out.addPage(p)
  }
  return Buffer.from(await out.save())
}
