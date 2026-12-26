/** C12 — المبالغ: Baisa ‏(t3) وround()/number_format() كما في PHP */
import { numberFormat } from '../../console/support/money.js'
import { baisa, round3, spread } from '../../t3/money.js'
export { baisa, round3, spread, numberFormat }
/** Baisa::toMoney */
export const toMoney = (b: number): number => b / 1000
/** number_format($v, 3, '.', '') */
export const plain3 = (v: number): string => numberFormat(v, 3).replace(/,/g, '')
/** cast ‎`decimal:3`‎ إلى نصّ */
export const dec3 = plain3
