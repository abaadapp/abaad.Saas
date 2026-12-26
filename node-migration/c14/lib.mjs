// C14 — مشترك
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
export const POC = resolve(import.meta.dirname, '..')
export const OUT = resolve(POC, 'c14/results'); mkdirSync(OUT, { recursive: true })
