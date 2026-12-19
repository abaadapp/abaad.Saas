import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pocRoot } from '../t4/env.js'

/** ثوابت T3C المولَّدة من Laravel (t3c/oracle.php): نصوص الرسائل بكلتا اللغتين */
export const T = JSON.parse(readFileSync(resolve(pocRoot, 't3c/data/constants.json'), 'utf8'))
