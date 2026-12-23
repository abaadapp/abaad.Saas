export type Preset = {
  width: number
  height: number
  side: number
  top: number
  bottom: number
  footer: number
}
export type Job = { html: string; locale: string } & (
  | {
      kind: 'sheet'
      preset: Preset
      landscape: boolean
      header: string | null
      context: string | null
    }
  | { kind: 'strip'; widthMm: number }
)
