// store:fulfil-paid-intents — ما يختاره الأمرُ وما يعدّه وما يكتبه على نيّةٍ لا يُكتب طلبُها. المنطقُ شيفرةُ C9 (وسيناريوهاتُ الطلب نفسِه عنده: c9/scenarios_checkout.mjs) فلا تُقارَن إلّا في شجرةٍ فيها شيفرتُه
import { existsSync } from 'node:fs'
const FP = 'store:fulfil-paid-intents', NOW = '2026-03-10 10:25:00', C9 = existsSync(new URL('../../server/app/website/front/generated/classes/PaidIntents.ts', import.meta.url))
let n = 0
const intent = (h, o = {}) => h.ins('store_payment_intents', { business_id: 1, reference: 'c3-' + ++n, status: 'paid', provider_transaction_id: 'T' + n, paid_at: '2026-03-10 10:20:00', amount: '5.000', payload: {}, lang: 'ar', ...o })
const t = (name, setup, extra = {}) => ({ name: `${FP}/${name}`, now: NOW, run: [[FP], [FP]], setup: async (h) => { n = 0; await h.q('delete from store_payment_intents'); await setup(h) }, ...extra })
const touched = (k) => (d) => { const got = d.store_payment_intents?.updated.length ?? 0; return got === k ? null : `expected ${k} intents touched, got ${got}` }
export default C9 ? [
  t('nothing', async () => {}, { writes: false }),
  t('only-what-may-be-retried', async (h) => { for (const o of [{}, { error: 'SQLSTATE[08006] connection' }, { error: 'نفد الصنف' }, { paid_at: '2026-03-10 09:54:59' }, { paid_at: '2026-03-10 09:55:00' }, { status: 'pending' }, { provider_transaction_id: null }, { refund_status: 'pending' }]) await intent(h, o) }, { expect: touched(3) }),
  t('two-at-once', async (h) => { for (let i = 0; i < 3; i++) await intent(h) }, { run: [{ parallel: [[FP], [FP]] }], maskOut: () => '', expect: touched(3) }),
] : [{ ...t('left-to-laravel', (h) => intent(h), { run: [[FP]] }), nodeOnly: true, debt: { why: 'PaidIntents belongs to C9 and is not in this branch: Node exits 1 and writes nothing', node: (d, o) => (o[0].code === 1 && !d.store_payment_intents ? null : 'must refuse: ' + o[0].out) } }]
