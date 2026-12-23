// طفرات تُثبت أنّ المشغّل يلتقط الفرق: كلّ طفرة تُحقن على جانب Node وحده (لا تمسّ كود Laravel ولا كود Node):
//  amount-plus: يزيد حقل amount في طلب Node (يحاكي خطأ تقريب) · db-inject: يحقن UPDATE بعد تشغيل Node (يحاكي كتابة عمود خاطئ)
export default {
  'amount-plus': { mutate: { node: (st) => (st.body?.amount !== undefined && !isNaN(Number(st.body.amount)) ? { ...st, body: { ...st.body, amount: String(Number(st.body.amount) + 0.001) } } : st) } },
  'qty-plus': { mutate: { node: (st) => (st.body?.quantity_delta !== undefined ? { ...st, body: { ...st.body, quantity_delta: st.body.quantity_delta - 1 } } : st) } },
  'db-inject': { afterNode: "update journal_lines set debit = debit + 0.001 where id = (select max(id) from journal_lines where debit > 0)" },
}
