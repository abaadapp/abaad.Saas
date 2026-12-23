// C6 — مشترك: مجلّد النتائج، وتحميلُ وحدات server/app/invoices كما هي (أو نسخةٍ مطفَّرة منها: C6_SRC)
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
export const POC = resolve(import.meta.dirname, '..')
export const OUT = resolve(POC, 'c6/results')
mkdirSync(OUT, { recursive: true })
export const SRC = process.env.C6_SRC ?? resolve(POC, 'server/app/invoices')
export const M = async (file) => {
  await import(pathToFileURL(createRequire(resolve(POC, 'server/package.json')).resolve('@poppinss/ts-exec')).href)
  return import(pathToFileURL(resolve(SRC, file.replace(/\.ts$/, '.js'))).href)
}
