import { cpSync, mkdirSync, readFileSync } from 'node:fs'
import { instrument } from './instrument.mjs'
mkdirSync('c11/results/mut', { recursive: true }); cpSync('server/app/purchases', 'c11/results/mut', { recursive: true })
const s = instrument('c11/results/mut'); console.log(s.length - 1); const k = {}; for (const x of s.slice(1)) k[x.kind] = (k[x.kind] ?? 0) + 1; console.log(k)
console.log(readFileSync('c11/results/mut/support/totals.ts', 'utf8').slice(0, 1500))
