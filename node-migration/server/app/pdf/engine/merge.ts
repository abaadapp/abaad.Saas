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

/** دفعةٌ مرسومة، وفي كلّ صفحةٍ أرقامُ الصفوف الموسومة فيها بترتيبها (layout.ts §6) */
export type Opened = { pdf: any; pages: number[][] }
const MARK = /^http:\/\/row\.invalid\/(\d+)$/
/** يقرأ الأوسمةَ ويمحوها: لا يبقى في الورقة رابطٌ لم يكن فيها */
export async function open(file: Buffer): Promise<Opened> {
  const { PDFDocument, PDFName, PDFDict, PDFArray } = await import('pdf-lib' as string)
  const pdf = await PDFDocument.load(file)
  const pages = pdf.getPages().map((page: any) => {
    const all = page.node.lookupMaybe(PDFName.of('Annots'), PDFArray), rows: number[] = [], rest: any[] = []
    for (let i = 0; i < (all?.size() ?? 0); i++) {
      const uri = all.lookup(i, PDFDict).lookupMaybe(PDFName.of('A'), PDFDict)?.lookup(PDFName.of('URI')), m = MARK.exec(uri?.asString?.() ?? '')
      if (m) rows.push(Number(m[1]))
      else rest.push(all.get(i))
    }
    if (rows.length) rest.length ? page.node.set(PDFName.of('Annots'), pdf.context.obj(rest)) : page.node.delete(PDFName.of('Annots'))
    return [...new Set(rows)].sort((a, b) => a - b)
  })
  return { pdf, pages }
}
/** يجمع الدفعاتِ واحدةً واحدة: لا يُمسك في الذاكرة إلّا ما ضُمّ. والتذييلُ يوضع فوق كلّ صفحةٍ في آخره */
export async function gather() {
  const { PDFDocument } = await import('pdf-lib' as string)
  const out = await PDFDocument.create({ updateMetadata: false })
  return {
    pages: (): number => out.getPageCount(),
    async add(doc: Opened, pages: number): Promise<void> {
      for (const p of await out.copyPages(doc.pdf, Array.from({ length: pages }, (_, i) => i))) out.addPage(p)
    },
    async save(footer: Buffer | null): Promise<Buffer> {
      if (footer) {
        const feet = await out.embedPdf(footer, out.getPageIndices())
        out.getPages().forEach((p: any, i: number) => p.drawPage(feet[i], { x: 0, y: 0 }))
      }
      return Buffer.from(await out.save())
    },
  }
}
