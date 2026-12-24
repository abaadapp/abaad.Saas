import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pocRoot } from '../t4/env.js'

/** ثوابت T3D المولَّدة من Laravel (t3d/oracle.php): نصوص الرسائل بكلتا اللغتين وأسماء المصادر */
export const D = JSON.parse(readFileSync(resolve(pocRoot, 't3d/data/constants.json'), 'utf8'))
