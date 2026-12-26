/** C12 — مفاتيحُ المنصّة: ‎InvoiceCorrectionsSwitch::set‎ و‎TillCatalogSwitch::set‎ و‎PayrollExpenseSwitch::set‎. الثلاثةُ دالّةٌ واحدة بثلاثة أسماء */
import { K } from '../constants.js'
import type { P } from './ctx.js'

type Words = { KEY: string; TURNED_ON: string; TURNED_OFF: string }
/** لا صفّ = مشغَّل: «شغّل» عليه لا يصنع صفًّا ولا سطرًا */
const flip = (words: Words, off: string) => async (x: P, on: boolean): Promise<{ changed: boolean; now: boolean }> =>
  x.tx(async () => {
    let row = await x.one('select * from settings where business_id is null and key = $1 order by id desc limit 1 for update', [words.KEY])
    const was = row?.value !== '0'
    if (was === on) return { changed: false, now: on }
    const value = on ? '1' : '0'
    if (row) await x.save('settings', row, { value })
    else row = await x.create('settings', { business_id: null, key: words.KEY, value })
    await x.log('settings', (on ? words.TURNED_ON : words.TURNED_OFF) + ' — كان ' + (was ? 'مشغّلًا' : off) + ' وصار ' + (on ? 'مشغّلًا' : off), { subject_type: 'App\\Models\\Setting', subject_id: row.id })
    return { changed: true, now: on }
  })
export const setCorrections = flip(K.InvoiceCorrectionsSwitch, 'موقوفًا')
export const setTillCatalog = flip(K.TillCatalogSwitch, 'مطفأً')
export const setPayrollExpenses = flip(K.PayrollExpenseSwitch, 'موقوفًا')
